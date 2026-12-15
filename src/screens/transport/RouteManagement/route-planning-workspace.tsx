import type { IColumn } from 'src/components/customizabaleTable/types';

import Link from 'next/link';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useId, useState, useEffect } from 'react';
import { CustomTabs } from 'src/components/custom-tabs';
import SubmitButton from 'src/components/submit-button';
import { Box, Tab, Stack, Button } from '@mui/material';
import { shikshaMitraToast } from 'src/components/toast';
import { useRouter, useSearchParams } from 'next/navigation';
import { transportPaths } from 'src/constants/transport-menu';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import ThreeDotsActions from 'src/components/three-dots-actions';
import CustomizableTable from 'src/components/customizabaleTable';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useGetRouteByIdQuery } from 'src/redux/transport/vehicle-management/route-management-api';
import {
  useGetRoutePlanQuery,
  usePublishRouteMutation,
} from 'src/redux/transport/vehicle-management/route-planning-api';

import { RouteStopsDrawer } from './route-stops-drawer';
import { getPlanningError } from './route-planning-model';
import { RouteDetailsDrawer } from './route-details-drawer';
import { RouteMigrationPanel } from './route-migration-panel';
import { RouteFareDistanceDrawer } from './route-fare-distance-drawer';
import { operatingDays, ScheduledTripDrawer } from './scheduled-trip-drawer';
import { routeListHref, routeSetupHref, routeWorkspaceHref } from './route-planning-paths';

import type { RouteView } from './route-planning-paths';
import type { RouteStopPricing } from './route-setup-model';
import type { PlanningStop, ScheduledTrip } from './route-planning-model';

type Editor =
  | { kind: 'details' | 'stops' }
  | { kind: 'trip'; trip?: ScheduledTrip }
  | { kind: 'fareDistance'; stopId: string };

const views = [
  { id: 'stops', label: 'Route Stops', icon: 'mdi:map-marker-multiple-outline' },
  { id: 'trips', label: 'Scheduled Trips', icon: 'mdi:calendar-clock' },
  { id: 'migration', label: 'Migration Review', icon: 'mdi:clipboard-check-outline' },
] as const;

const activePanel = {
  flex: 1,
  minHeight: 0,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
} as const;
const tableWrapper = { sx: { flex: 1, minHeight: 0 } };
const tableContainer = { sx: { height: 1 } };

export function RoutePlanningWorkspace({
  routeId,
  academicMediumId,
  academicYearId,
  view,
  canEdit,
  canEditFareDistance,
  stopPricing,
  editDetails,
  canReviewMigration,
  onEditLegacy,
}: {
  routeId: string;
  academicMediumId: string;
  academicYearId?: string;
  view: RouteView;
  canEdit: boolean;
  canEditFareDistance: boolean;
  stopPricing?: RouteStopPricing;
  editDetails: boolean;
  canReviewMigration: boolean;
  onEditLegacy: () => void;
}) {
  const router = useRouter();
  const query = useSearchParams().toString();
  const prefix = useId();
  const scope = { routeId, academicMediumId };
  const detail = useGetRouteByIdQuery(scope);
  const plan = useGetRoutePlanQuery(scope);
  const [publish, publishState] = usePublishRouteMutation();
  const [editor, setEditor] = useState<Editor>();
  const [confirmPublish, setConfirmPublish] = useState(false);
  const closeEditor = () => {
    setEditor(undefined);
    if (editDetails) router.replace(routeWorkspaceHref(routeId, view, query), { scroll: false });
  };
  const route = detail.currentData;
  const planning = plan.currentData;
  const routeStops: PlanningStop[] = route?.stopData ?? [];
  const trips = planning?.scheduledTrips ?? [];
  const isBusy = detail.isFetching || plan.isFetching;
  const error = detail.error || plan.error;
  useEffect(() => {
    if (error)
      shikshaMitraToast.error({
        message: getPlanningError(error, 'Unable to load the route workspace. Try again.'),
        dedupeKey: 'transport-route-workspace',
      });
  }, [error]);
  const isLegacy = planning?.publicationStatus === 'Legacy';
  const canPublish =
    planning?.canPublish && !(isLegacy && (route?.status === 1 || route?.status === 'Inactive'));
  const canEditDetails = canEdit || isLegacy;
  const visibleEditor =
    editor ?? (editDetails && canEdit && !isLegacy ? { kind: 'details' as const } : undefined);
  const fareDistanceStop =
    visibleEditor?.kind === 'fareDistance'
      ? routeStops.find((stop) => stop.stopId === visibleEditor.stopId)
      : undefined;
  const fareDistanceActions: IColumn[] = canEditFareDistance
    ? [
        {
          id: 'actions',
          label: 'Actions',
          align: 'right',
          isFilter: false,
          isSort: false,
          excludeFromExport: true,
          render: (_, stop) => (
            <ThreeDotsActions
              showEditIcon
              showDeleteIcon={false}
              showThreeDots={false}
              editLabel={`Set distance to school for ${stop.stopName}`}
              handleEditClick={() => setEditor({ kind: 'fareDistance', stopId: stop.stopId })}
            />
          ),
        },
      ]
    : [];
  const readyTrip = trips.some(
    (trip) =>
      !trip.publishedAt &&
      !trip.needsReview &&
      trip.startTime &&
      trip.endTime &&
      trip.seatCapacity &&
      trip.operatingDays.length > 0 &&
      trip.stops.length > 0
  );
  const showPublish = canPublish && (planning?.publicationStatus === 'Draft' || readyTrip);

  async function handlePublish() {
    try {
      await publish(scope).unwrap();
      shikshaMitraToast.success({ message: 'Route published.' });
      setConfirmPublish(false);
    } catch (failure) {
      setConfirmPublish(false);
      shikshaMitraToast.error({
        message: getPlanningError(
          failure,
          'Unable to publish this route. Check the schedule and try again.'
        ),
      });
    }
  }

  return (
    <Box sx={{ ...activePanel, height: 1, overflow: 'hidden' }}>
      <CustomBreadcrumbs
        heading={route?.routeName ?? 'Route Details'}
        description="Manage a route’s ordered stops and pickup or drop schedules."
        isBack
        onBack={() => router.push(routeListHref(query))}
        links={[
          { name: 'Transport', href: transportPaths.dashboard },
          { name: 'Routes', href: routeListHref(query) },
          { name: route?.routeName ?? 'Route Details' },
        ]}
        action={
          route &&
          planning && (
            <Stack direction="row" gap={1} flexWrap="wrap">
              {canEditDetails && (
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<Iconify icon={GlobalIcons.edit} />}
                  onClick={isLegacy ? onEditLegacy : () => setEditor({ kind: 'details' })}
                >
                  Edit route details
                </Button>
              )}
              {canEdit && planning.publicationStatus === 'Draft' && (
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => router.push(routeSetupHref(routeId, query))}
                >
                  Resume setup
                </Button>
              )}
              {showPublish && (
                <Button
                  size="small"
                  variant="contained"
                  disabled={!readyTrip}
                  onClick={() => setConfirmPublish(true)}
                >
                  {planning.publicationStatus === 'Published'
                    ? 'Publish ready trips'
                    : 'Publish route'}
                </Button>
              )}
            </Stack>
          )
        }
        sx={{ px: 1 }}
      />
      {route && planning && (
        <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1} sx={{ px: 1, pb: 1 }}>
          <Label color={planning.publicationStatus === 'Published' ? 'success' : 'default'}>
            {isLegacy ? 'Existing route' : planning.publicationStatus}
          </Label>
          {planning.farePending && <Label color="warning">Fare pending</Label>}
          {showPublish && !readyTrip && (
            <Box component="span" sx={{ typography: 'body2', color: 'text.secondary' }}>
              Complete a scheduled trip to publish this route.
            </Box>
          )}
        </Stack>
      )}
      <CustomTabs aria-label="Route workspace" density="compact" value={view}>
        {views
          .filter((item) => item.id !== 'migration' || canReviewMigration)
          .map((item) => (
            <Tab
              key={item.id}
              component={Link}
              href={routeWorkspaceHref(routeId, item.id, query)}
              id={`${prefix}-${item.id}-tab`}
              aria-controls={`${prefix}-${item.id}-panel`}
              value={item.id}
              label={item.label}
              icon={<Iconify icon={item.icon} width={18} />}
              iconPosition="start"
            />
          ))}
      </CustomTabs>
      <Box
        role="tabpanel"
        id={`${prefix}-${view}-panel`}
        aria-labelledby={`${prefix}-${view}-tab`}
        sx={{ ...activePanel, pt: 1 }}
      >
        {view === 'migration' && canReviewMigration ? (
          <RouteMigrationPanel {...scope} stops={routeStops} trips={trips} />
        ) : view === 'stops' ? (
          <CustomizableTable
            tableId="transport-planning-route-stops"
            tableTitle="Route stops"
            columns={[
              { id: 'order', label: 'Order', filterType: 'number', minWidth: 64 },
              { id: 'stopName', label: 'Stop', rowHeader: true, minWidth: 200 },
              ...fareDistanceActions,
            ]}
            data={routeStops}
            getRowKey={(row) => row.stopId}
            isPagination={false}
            isLoading={isBusy}
            error={error}
            onRetry={() => {
              detail.refetch();
              plan.refetch();
            }}
            wrapperProps={tableWrapper}
            tableContainerProps={tableContainer}
            showExport={false}
            noDataText="No stops have been added to this route."
            toolbarFilters={
              canEdit &&
              route &&
              !error && (
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<Iconify icon={GlobalIcons.edit} />}
                  onClick={() => setEditor({ kind: 'stops' })}
                >
                  Edit route stops
                </Button>
              )
            }
          />
        ) : (
          <CustomizableTable
            tableId="transport-planning-trips"
            tableTitle="Scheduled trips"
            columns={[
              { id: 'name', label: 'Trip', rowHeader: true, minWidth: 150 },
              { id: 'direction', label: 'Direction', minWidth: 90 },
              { id: 'time', label: 'Time', minWidth: 125 },
              { id: 'days', label: 'Operating days', minWidth: 130 },
              { id: 'seatCapacity', label: 'Capacity', filterType: 'number', minWidth: 90 },
              { id: 'stopCount', label: 'Stops', filterType: 'number', minWidth: 75 },
              {
                id: 'tripStatus',
                label: 'Status',
                minWidth: 110,
                render: (value) => (
                  <Label color={value === 'Needs review' ? 'warning' : 'default'}>{value}</Label>
                ),
              },
              {
                id: 'actions',
                label: 'Actions',
                align: 'right',
                isFilter: false,
                isSort: false,
                sticky: true,
                stickyPosition: 'right',
                excludeFromExport: true,
                render: (_, row) =>
                  canEdit &&
                  (!row.publishedAt || planning?.canPublish) && (
                    <ThreeDotsActions
                      showEditIcon
                      showDeleteIcon={false}
                      showThreeDots={false}
                      editLabel={`Edit ${row.name}`}
                      handleEditClick={() =>
                        setEditor({ kind: 'trip', trip: trips.find((trip) => trip.id === row.id) })
                      }
                    />
                  ),
              },
            ]}
            data={trips.map((trip) => ({
              ...trip,
              time:
                [trip.startTime?.slice(0, 5), trip.endTime?.slice(0, 5)]
                  .filter(Boolean)
                  .join(' – ') || '—',
              days:
                trip.operatingDays
                  .map((day) => operatingDays[day])
                  .filter(Boolean)
                  .join(', ') || '—',
              tripStatus: trip.needsReview
                ? 'Needs review'
                : trip.publishedAt
                  ? 'Published'
                  : 'Draft',
              stopCount: trip.stops.length,
            }))}
            isLoading={isBusy}
            error={error}
            onRetry={() => {
              detail.refetch();
              plan.refetch();
            }}
            wrapperProps={tableWrapper}
            tableContainerProps={tableContainer}
            showExport={false}
            noDataText={
              routeStops.length
                ? 'No scheduled trips yet.'
                : 'Add route stops before scheduling a trip.'
            }
            toolbarFilters={
              canEdit &&
              route &&
              !error &&
              routeStops.length > 0 && (
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<Iconify icon={GlobalIcons.addIcon} />}
                  onClick={() => setEditor({ kind: 'trip' })}
                >
                  Add scheduled trip
                </Button>
              )
            }
          />
        )}
      </Box>
      {visibleEditor?.kind === 'details' && route && (
        <RouteDetailsDrawer
          {...scope}
          details={{
            routeName: route.routeName,
            routeCode: route.routeCode,
            startPoint: route.startPoint ?? '',
            endPoint: route.endPoint ?? '',
            description: route.description ?? '',
          }}
          onSaved={closeEditor}
          onClose={closeEditor}
        />
      )}
      {visibleEditor?.kind === 'stops' && (
        <RouteStopsDrawer
          {...scope}
          stops={routeStops}
          pricing={stopPricing}
          onClose={closeEditor}
        />
      )}
      {fareDistanceStop && academicYearId && canEditFareDistance && (
        <RouteFareDistanceDrawer
          key={`${academicYearId}:${fareDistanceStop.stopId}`}
          {...scope}
          academicYearId={academicYearId}
          stop={fareDistanceStop}
          stops={routeStops}
          trips={trips}
          onClose={closeEditor}
        />
      )}
      {visibleEditor?.kind === 'trip' && (
        <ScheduledTripDrawer
          {...scope}
          routeStops={routeStops}
          trip={visibleEditor.trip}
          onClose={closeEditor}
        />
      )}
      <ConfirmDialog
        open={confirmPublish}
        icon="info"
        title="Publish Route"
        content={
          planning?.farePending
            ? 'This route will be published with its fare marked pending.'
            : 'Publish this route and its ready scheduled trips.'
        }
        onClose={() => setConfirmPublish(false)}
        action={
          <SubmitButton
            buttonText="Publish route"
            loading={publishState.isLoading}
            onClick={() => handlePublish()}
          />
        }
      />
    </Box>
  );
}
