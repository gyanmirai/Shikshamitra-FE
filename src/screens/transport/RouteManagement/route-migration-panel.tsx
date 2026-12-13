import type { MigrationReviewItem } from 'src/redux/transport/vehicle-management/route-migration-api';

import * as yup from 'yup';
import { useFormik } from 'formik';
import { useState, useEffect } from 'react';
import { Iconify } from 'src/components/iconify';
import SubmitButton from 'src/components/submit-button';
import { shikshaMitraToast } from 'src/components/toast';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import CustomizableTable from 'src/components/customizabaleTable';
import { FormSectionCard } from 'src/components/form-section-card';
import {
  Box,
  Stack,
  Button,
  Checkbox,
  Typography,
  FormHelperText,
  FormControlLabel,
} from '@mui/material';
import {
  usePreviewRouteMigrationQuery,
  useApplyRouteMigrationMutation,
  useResolveRouteMigrationMutation,
} from 'src/redux/transport/vehicle-management/route-migration-api';

import { getPlanningError } from './route-planning-model';
import { RoutePlanningDrawer } from './route-planning-drawer';

import type { PlanningStop, ScheduledTrip } from './route-planning-model';

type MigrationPanelProps = {
  routeId: string;
  academicMediumId: string;
  stops: PlanningStop[];
  trips: ScheduledTrip[];
};

function ReviewMappingDrawer({
  routeId,
  academicMediumId,
  trips,
  item,
  onClose,
}: Pick<MigrationPanelProps, 'routeId' | 'academicMediumId' | 'trips'> & {
  item: MigrationReviewItem;
  onClose: () => void;
}) {
  const [resolve] = useResolveRouteMigrationMutation();
  const existing = item.existingScheduledTripIds ?? [];
  const expectedDirections = item.expectedDirections ?? [];
  const options = trips.filter(
    (trip) =>
      existing.includes(trip.id) ||
      ((!expectedDirections.length || expectedDirections.includes(trip.direction)) &&
        trip.stops.some((stop) => stop.stopId === item.stopId))
  );
  const form = useFormik({
    initialValues: { scheduledTripIds: existing },
    validationSchema: yup.object({
      scheduledTripIds: yup
        .array()
        .of(yup.string().defined())
        .min(1, 'Select at least one trip.')
        .test('preserve-direction', 'Select a trip for each approved direction.', (ids) =>
          expectedDirections.every((direction) =>
            options.some((trip) => trip.direction === direction && ids?.includes(trip.id))
          )
        )
        .defined(),
    }),
    onSubmit: async ({ scheduledTripIds }) => {
      try {
        await resolve({
          routeId,
          academicMediumId,
          assignmentId: item.assignmentId,
          scheduledTripIds,
        }).unwrap();
        onClose();
      } catch (error) {
        shikshaMitraToast.error({
          message: getPlanningError(error, 'Unable to save this mapping. Try again.'),
        });
      }
    },
  });
  const error =
    typeof form.errors.scheduledTripIds === 'string' && form.submitCount > 0
      ? form.errors.scheduledTripIds
      : undefined;

  function toggleTrip(trip: ScheduledTrip, checked: boolean) {
    const current = form.values.scheduledTripIds;
    const sameDirection = new Set(
      options.filter((option) => option.direction === trip.direction).map((option) => option.id)
    );
    const updated = checked
      ? [...current.filter((id) => !sameDirection.has(id)), trip.id]
      : current.filter((id) => id !== trip.id);
    form.setFieldValue('scheduledTripIds', updated);
  }

  return (
    <RoutePlanningDrawer
      title="Review Rider Mapping"
      description="Choose the rider’s scheduled trips. Their current route, stop and fare remain in place."
      dirty={form.dirty}
      busy={form.isSubmitting}
      onClose={onClose}
      onSubmit={form.handleSubmit}
      submitDisabled={!options.length}
    >
      <FormSectionCard
        title={item.memberName || 'Rider Assignment'}
        icon="mdi:account-switch-outline"
        descriptionTooltip={`Assignment ID: ${item.assignmentId}`}
      >
        {expectedDirections.length > 0 && (
          <Typography variant="body2" color="text.secondary">
            Approved service: {expectedDirections.join(' and ')}
          </Typography>
        )}
        {!options.length && (
          <Typography variant="body2" color="text.secondary">
            Add this stop to a scheduled trip before mapping the rider.
          </Typography>
        )}
        {options.map((trip) => {
          const fixed = existing.includes(trip.id);
          const directionAlreadyLinked = options.some(
            (option) =>
              option.direction === trip.direction &&
              option.id !== trip.id &&
              existing.includes(option.id)
          );
          return (
            <FormControlLabel
              key={trip.id}
              label={`${trip.name} · ${trip.direction}${fixed ? ' · Already linked' : ''}`}
              control={
                <Checkbox
                  size="small"
                  checked={form.values.scheduledTripIds.includes(trip.id)}
                  disabled={fixed || directionAlreadyLinked}
                  onChange={(_, checked) => toggleTrip(trip, checked)}
                />
              }
            />
          );
        })}
        {error && <FormHelperText error>{error}</FormHelperText>}
      </FormSectionCard>
    </RoutePlanningDrawer>
  );
}

export function RouteMigrationPanel({
  routeId,
  academicMediumId,
  stops,
  trips,
}: MigrationPanelProps) {
  const scope = { routeId, academicMediumId };
  const preview = usePreviewRouteMigrationQuery(scope);
  useEffect(() => {
    if (preview.error)
      shikshaMitraToast.error({
        message: getPlanningError(preview.error, 'Unable to load migration review. Try again.'),
        dedupeKey: 'transport-route-migration-preview',
      });
  }, [preview.error]);
  const report = preview.currentData;
  const scheduleNeedsReview = report?.scheduleNeedsReview;
  useEffect(() => {
    if (scheduleNeedsReview) {
      shikshaMitraToast.warning({
        message: 'Review missing details in Scheduled Trips.',
        dedupeKey: `transport-route-migration-schedule-${routeId}`,
      });
    }
  }, [routeId, scheduleNeedsReview]);
  const [applyMigration, migrationState] = useApplyRouteMigrationMutation();
  const [applyOpen, setApplyOpen] = useState(false);
  const [reviewItem, setReviewItem] = useState<MigrationReviewItem>();
  const pending = Boolean(report && (report.tripsToCreate || report.linksToCreate));

  async function apply() {
    try {
      const response = await applyMigration(scope).unwrap();
      shikshaMitraToast.success({
        message: `Created ${response.createdTrips} scheduled trips and ${response.createdLinks} rider links.`,
      });
    } catch (error) {
      shikshaMitraToast.error({
        message: getPlanningError(error, 'Unable to migrate the route. Try again.'),
      });
    } finally {
      setApplyOpen(false);
    }
  }

  return (
    <>
      {report && (
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          gap={1.5}
          px={1}
          pb={1}
          alignItems={{ sm: 'center' }}
        >
          <Box sx={{ flex: 1 }}>
            <Typography variant="body2">
              {report.tripsToCreate} trips and {report.linksToCreate} rider links ready to migrate.
            </Typography>
          </Box>
          <Button
            size="small"
            variant="outlined"
            startIcon={<Iconify icon="mdi:refresh" />}
            disabled={preview.isFetching}
            onClick={() => preview.refetch()}
          >
            Refresh preview
          </Button>
          {pending && (
            <Button
              size="small"
              variant="contained"
              disabled={preview.isFetching}
              onClick={() => setApplyOpen(true)}
            >
              Apply migration
            </Button>
          )}
        </Stack>
      )}
      <CustomizableTable
        tableId="transport-route-migration"
        tableTitle="Migration review"
        columns={[
          { id: 'rider', label: 'Rider', rowHeader: true, minWidth: 170 },
          { id: 'stop', label: 'Stop', minWidth: 130 },
          { id: 'reviewReason', label: 'Review needed', minWidth: 180 },
          {
            id: 'action',
            label: 'Actions',
            isSort: false,
            isFilter: false,
            align: 'right',
            render: (_, row) => (
              <Button
                size="small"
                aria-label={`Review ${row.rider}`}
                onClick={() =>
                  setReviewItem(
                    report?.reviewItems.find((item) => item.assignmentId === row.assignmentId)
                  )
                }
              >
                Review
              </Button>
            ),
          },
        ]}
        data={(report?.reviewItems ?? []).map((item) => ({
          assignmentId: item.assignmentId,
          rider: item.memberName || `Assignment ${item.assignmentId.slice(0, 8)}`,
          stop: stops.find((stop) => stop.stopId === item.stopId)?.stopName || 'Existing stop',
          reviewReason:
            item.reason === 'DirectionNeedsReview'
              ? 'Confirm pickup or drop service'
              : 'Confirm the scheduled trip',
        }))}
        getRowKey={(row) => row.assignmentId}
        isLoading={preview.isFetching}
        error={preview.error}
        errorContent={
          preview.error ? (
            <Box sx={{ p: 2, textAlign: 'center' }}>
              <Button size="small" variant="outlined" onClick={() => preview.refetch()}>
                Retry loading preview
              </Button>
            </Box>
          ) : undefined
        }
        showExport={false}
        noDataText="No rider mappings need review."
        wrapperProps={{ sx: { flex: 1, minHeight: 0 } }}
        tableContainerProps={{ sx: { height: 1 } }}
      />
      {reviewItem && (
        <ReviewMappingDrawer
          {...scope}
          item={reviewItem}
          trips={trips}
          onClose={() => setReviewItem(undefined)}
        />
      )}
      <ConfirmDialog
        title="Apply Route Migration"
        icon="info"
        content="Create the scheduled trips and rider links shown in this preview. Existing assignments, fares and fee records stay in place."
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        action={
          <SubmitButton
            buttonText="Apply migration"
            loading={migrationState.isLoading}
            onClick={() => apply()}
          />
        }
      />
    </>
  );
}
