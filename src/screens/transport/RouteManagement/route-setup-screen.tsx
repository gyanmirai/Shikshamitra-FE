import dynamic from 'next/dynamic';
import { useFormik } from 'formik';
import isEqual from 'lodash/isEqual';
import { useRouter } from 'next/navigation';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import SubmitButton from 'src/components/submit-button';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { useRef, useState, useEffect, useCallback } from 'react';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { CustomStepperWithFormik } from 'src/components/custom-stepper';
import { Box, Stack, Button, Skeleton, Typography } from '@mui/material';
import { useGetRouteByIdQuery } from 'src/redux/transport/vehicle-management/route-management-api';
import {
  useGetRoutePlanQuery,
  usePublishRouteMutation,
} from 'src/redux/transport/vehicle-management/route-planning-api';

import { RouteSummary } from './route-summary';
import { RouteMapPreview } from './route-map-preview';
import { useRouteSetupSave } from './use-route-setup-save';
import { RouteStopOrderFields } from './route-stops-drawer';
import { RouteDetailsFields } from './route-details-drawer';
import { RouteEndpointFields } from './route-endpoint-fields';
import { RouteSetupSchedules } from './route-setup-schedules';
import { TransportDrawer } from '../components/transport-form-drawer';
import { getPlanningError, mergeSharedStopFares } from './route-planning-model';
import { StopEditorDrawer } from '../StopManagement/AddStopComponents/stop-editor-drawer';
import {
  setupTripKey,
  routeSetupSteps,
  invalidStopFare,
  routeSetupSchema,
  getSetupDirections,
  canResumeRouteSetup,
  applySavedStopFares,
  remapSetupTripStops,
  buildSetupTripPayload,
  buildRouteSetupValues,
  getTimingPublicationIssue,
} from './route-setup-model';

import type { TimingRestriction } from './route-setup-schedules';
import type { IStopData } from '../StopManagement/Components/type';
import type { RoutePlan, PlanningStop } from './route-planning-model';
import type {
  SetupDirection,
  StoredSetupRoute,
  RouteStopPricing,
  RouteSetupValues,
  ExistingRouteEditMode,
} from './route-setup-model';

const RouteMap = dynamic(() => import('../components/transport-stop-map'), {
  ssr: false,
  loading: () => <Skeleton variant="rounded" height={200} aria-label="Loading map preview" />,
});

type RouteSetupFormProps = {
  academicMediumId: string;
  canAddStop: boolean;
  pricing?: RouteStopPricing;
  existingId?: string;
  attachmentStop?: Pick<
    IStopData,
    | 'id'
    | 'stopName'
    | 'latitude'
    | 'longitude'
    | 'googlePlaceId'
    | 'stopFare'
    | 'stopFareEffectiveFrom'
  >;
  onClose: () => void;
  onDraftCreated: (routeId: string) => void;
  onPublished: (routeId: string) => void;
};
type RouteSetupProps = RouteSetupFormProps & { canEditPlanning?: boolean };
const serviceDirections = [
  { label: 'Pickup only', value: 'Pickup' },
  { label: 'Drop only', value: 'Drop' },
  { label: 'Both', value: 'Both' },
] as const;

function timingRestriction(
  direction: SetupDirection,
  plan: RoutePlan | undefined,
  editMode: ExistingRouteEditMode,
  route?: StoredSetupRoute
): TimingRestriction | undefined {
  const matching = plan?.scheduledTrips.filter((trip) => trip.direction === direction) ?? [];
  if (matching.length > 1) {
    return {
      reason:
        'Multiple timings are saved for this direction. Review is required before editing them here.',
    };
  }
  const timing = matching[0];
  if (!timing) {
    const legacy = direction === 'Pickup' ? route?.pickupSchedule : route?.dropoffSchedule;
    return {
      reason: legacy
        ? 'These saved timings are read-only.'
        : 'No timings are saved for this direction.',
      timing: legacy,
    };
  }
  if (editMode === 'legacy-edit' || (timing.publishedAt && !plan?.canPublish)) {
    return { reason: 'You do not have permission to edit these timings.', timing };
  }
  return undefined;
}

function initialStep(values: RouteSetupValues, plan?: RoutePlan) {
  if (!plan) return 0;
  const routeStopIds = new Set(values.stops.map((stop) => stop.stopId));
  const directions = getSetupDirections(values.direction);
  const scheduleNeedsUpdate = plan.scheduledTrips.some(
    (trip) =>
      !directions.includes(trip.direction) ||
      trip.needsReview ||
      trip.stops.some((stop) => !routeStopIds.has(stop.stopId))
  );
  if (!routeSetupSchema(0).isValidSync(values)) return 0;
  if (!routeSetupSchema(1).isValidSync(values)) return 1;
  if (scheduleNeedsUpdate || !routeSetupSchema(2).isValidSync(values)) return 2;
  return 3;
}

function savedValues(
  previous: RouteSetupValues,
  current: RouteSetupValues,
  step: number,
  editing: boolean
) {
  if (step === 0) {
    const { routeName, routeCode, routeEndpoints, startPoint, endPoint, description, direction } =
      current;
    return {
      ...previous,
      routeName,
      routeCode,
      routeEndpoints,
      startPoint,
      endPoint,
      description,
      direction,
    };
  }
  if (step === 1) {
    return {
      ...previous,
      stops: current.stops,
      pickup: remapSetupTripStops(previous.pickup, current.stops, !editing),
      drop: remapSetupTripStops(previous.drop, current.stops, !editing),
    };
  }
  if (step === 2) {
    const { direction, pickup, drop } = current;
    return { ...previous, direction, pickup, drop };
  }
  return previous;
}

function RouteSetupForm({
  academicMediumId,
  canAddStop,
  pricing,
  existingId,
  attachmentStop,
  onClose,
  onDraftCreated,
  onPublished,
  route,
  plan,
  editMode,
}: RouteSetupFormProps & {
  route?: StoredSetupRoute;
  plan?: RoutePlan;
  editMode?: ExistingRouteEditMode;
}) {
  const router = useRouter();
  const [initial] = useState(() => buildRouteSetupValues(route, plan?.scheduledTrips));
  const [initialForm] = useState(() => {
    if (!attachmentStop || initial.stops.some(({ stopId }) => stopId === attachmentStop.id))
      return initial;
    const stops = appendStop(initial.stops, attachmentStop);
    return {
      ...initial,
      stops,
      pickup: remapSetupTripStops(initial.pickup, stops, !editMode),
      drop: remapSetupTripStops(initial.drop, stops, !editMode),
    };
  });
  const [step, setStep] = useState(() => {
    if (attachmentStop && routeSetupSchema(0, editMode).isValidSync(initial)) return 1;
    return editMode ? 0 : initialStep(initial, plan);
  });
  const [completedThrough, setCompletedThrough] = useState(step - 1);
  const [saved, setSaved] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [addingStop, setAddingStop] = useState(false);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const writeInProgress = useRef(false);
  const { routeId, persistStep } = useRouteSetupSave(
    academicMediumId,
    existingId,
    plan,
    editMode && route ? { mode: editMode, route, initialDirection: initial.direction } : undefined
  );
  const [publish] = usePublishRouteMutation();
  const planQuery = useGetRoutePlanQuery(
    { routeId: routeId ?? '', academicMediumId },
    { skip: !routeId || (!editMode ? step !== 3 : step < 2) }
  );
  const readyPlan = planQuery.currentData ?? plan;
  const steps =
    editMode && readyPlan?.publicationStatus !== 'Draft'
      ? [...routeSetupSteps.slice(0, -1), 'Review Changes']
      : routeSetupSteps;
  const inactiveLegacy =
    readyPlan?.publicationStatus === 'Legacy' &&
    (route?.status === 1 || route?.status === 'Inactive');
  const readyTrip = readyPlan?.scheduledTrips.some(
    (trip) =>
      !trip.publishedAt &&
      !trip.needsReview &&
      trip.startTime &&
      trip.endTime &&
      trip.seatCapacity &&
      trip.operatingDays.length &&
      trip.stops.length
  );
  const mayPublish =
    !planQuery.isError &&
    readyPlan?.canPublish === true &&
    editMode !== 'legacy-edit' &&
    !inactiveLegacy &&
    (readyPlan.publicationStatus === 'Draft' || Boolean(editMode && readyTrip));
  const restrictions = editMode
    ? {
        Pickup: timingRestriction('Pickup', readyPlan, editMode, route),
        Drop: timingRestriction('Drop', readyPlan, editMode, route),
      }
    : undefined;
  const validationSchema = routeSetupSchema(step, editMode, saved);
  const form = useFormik({
    initialValues: initialForm,
    validationSchema,
    validateOnChange: false,
    onSubmit: () => {},
  });
  const { setFieldValue } = form;
  const selectedStops = form.values.stops;
  const savedRouteStops = route?.stopData;
  const refreshSharedStopFares = useCallback(
    (stops: PlanningStop[]) => {
      setFieldValue('stops', stops, false);
      const snapshots = stops.map((stop) => ({ ...stop, id: stop.stopId }));
      setSaved((previous) => {
        const updated = mergeSharedStopFares(previous.stops, snapshots);
        return updated === previous.stops ? previous : { ...previous, stops: updated };
      });
    },
    [setFieldValue]
  );
  useEffect(() => {
    if (!savedRouteStops) return;
    const snapshots = savedRouteStops.map((stop) => ({ ...stop, id: stop.stopId }));
    const refreshed = mergeSharedStopFares(selectedStops, snapshots);
    if (refreshed !== selectedStops) refreshSharedStopFares(refreshed);
  }, [refreshSharedStopFares, savedRouteStops, selectedStops]);
  const reviewTrips = editMode
    ? (readyPlan?.scheduledTrips ?? [])
    : getSetupDirections(form.values.direction).map((direction) => {
        const trip = direction === 'Pickup' ? form.values.pickup : form.values.drop;
        return { ...trip, ...buildSetupTripPayload(trip), id: direction };
      });
  const publicationTimingIssue =
    step === 3 && mayPublish && !planQuery.isFetching
      ? getTimingPublicationIssue(
          readyPlan.scheduledTrips,
          readyPlan.publicationStatus === 'Draft' ? form.values.direction : route?.serviceDirection
        )
      : undefined;
  const canPublish = mayPublish && !publicationTimingIssue;
  const dirty = !isEqual(saved, form.values);
  const invalidPricing = step === 1 && Boolean(invalidStopFare(form.values.stops, pricing));
  const navigation = useUnsavedNavigation(dirty, {
    blockNavigation: saving,
    guardContextChanges: true,
    push: router.push,
  });

  useEffect(() => {
    if (planQuery.error) {
      shikshaMitraToast.error({
        message: getPlanningError(
          planQuery.error,
          'Unable to load the publication settings. Try again.'
        ),
      });
    }
  }, [planQuery.error]);

  useEffect(() => {
    if (
      step === 3 &&
      !planQuery.isFetching &&
      readyPlan?.publicationStatus === 'Draft' &&
      !readyPlan.canPublish
    ) {
      shikshaMitraToast.warning({
        message: 'Review the saved route details, stops and timings before publishing.',
        dedupeKey: 'transport-route-publication-readiness',
      });
    }
  }, [step, planQuery.isFetching, readyPlan]);

  function requestClose() {
    navigation.requestNavigation(onClose);
  }

  function changeStops(stops: PlanningStop[]) {
    const ordered = stops.map((stop, index) => ({ ...stop, order: index + 1 }));
    form.setValues({
      ...form.values,
      stops: ordered,
      pickup: remapSetupTripStops(form.values.pickup, ordered, !editMode),
      drop: remapSetupTripStops(form.values.drop, ordered, !editMode),
    });
    form.setFieldError('stops', undefined);
  }

  function addStop(stop: IStopData) {
    if (form.values.stops.some(({ stopId }) => stopId === stop.id)) return;
    changeStops(appendStop(form.values.stops, stop));
  }

  async function saveStep(
    values: RouteSetupValues,
    exit: boolean,
    setLoading: (loading: boolean) => void
  ) {
    if (writeInProgress.current) return;
    if (step === 1 && invalidStopFare(values.stops, pricing)) return;
    writeInProgress.current = true;
    setSaving(true);
    setLoading(true);
    try {
      const acknowledgedValues =
        step === 1 ? { ...values, stops: applySavedStopFares(values.stops) } : values;
      const nextSaved = savedValues(saved, acknowledgedValues, step, Boolean(editMode));
      let id = routeId;
      if (editMode && step === 2) {
        const editedDirections = getSetupDirections(values.direction).filter((direction) => {
          const field = setupTripKey(direction);
          return !restrictions?.[direction] && !isEqual(saved[field], values[field]);
        });
        if (editedDirections.length) id = await persistStep(step, values, editedDirections);
      } else if (!editMode || !isEqual(nextSaved, saved)) {
        id = await persistStep(step, values);
      }
      if (step === 1) form.setValues(acknowledgedValues, false);
      setSaved(nextSaved);
      const stopsChanged = step === 1 && !isEqual(saved.stops, values.stops);
      const directionChanged = step === 0 && saved.direction !== values.direction;
      setCompletedThrough((previous) => {
        if (stopsChanged) return step;
        if (directionChanged) return Math.max(0, Math.min(previous, 1));
        return Math.max(previous, Math.min(step, routeSetupSteps.length - 2));
      });
      if (!exit && step === 0 && !existingId && id) onDraftCreated(id);
      if (exit) {
        if (isEqual(nextSaved, acknowledgedValues)) {
          shikshaMitraToast.success({
            message: editMode ? 'Route changes saved.' : 'Route draft saved.',
          });
          onClose();
        } else {
          shikshaMitraToast.info({
            message:
              'This step is saved. Continue through the timings to save your remaining changes.',
          });
          setStep(step + 1);
        }
      } else {
        setStep(step + 1);
      }
    } catch (error) {
      shikshaMitraToast.error({
        message:
          error instanceof Error
            ? error.message
            : getPlanningError(error, 'Unable to save this step. Try again.'),
      });
    } finally {
      writeInProgress.current = false;
      setSaving(false);
      setLoading(false);
    }
  }

  async function publishRoute() {
    if (writeInProgress.current || !routeId || !canPublish) return;
    writeInProgress.current = true;
    setSaving(true);
    try {
      await publish({ routeId, academicMediumId }).unwrap();
      shikshaMitraToast.success({
        message:
          readyPlan?.publicationStatus === 'Published'
            ? 'Route timings published.'
            : 'Route published.',
      });
      onPublished(routeId);
    } catch (error) {
      shikshaMitraToast.error({
        message: getPlanningError(
          error,
          'Unable to publish the route. Check the timings and try again.'
        ),
      });
    } finally {
      writeInProgress.current = false;
      setSaving(false);
      setConfirmPublish(false);
    }
  }

  function renderStep() {
    if (step === 0) {
      const error = form.touched.direction ? form.errors.direction : undefined;
      const lockDirection = Boolean(
        editMode && (route?.serviceDirection || plan?.scheduledTrips.length)
      );
      const excluded = form.values.direction === 'Pickup' ? 'Drop' : 'Pickup';
      const excludedSchedule =
        form.values.direction !== 'Both' &&
        (plan?.scheduledTrips.some((trip) => trip.direction === excluded) ||
          (saved.direction === 'Both' &&
            (excluded === 'Pickup' ? saved.pickup : saved.drop).startTime));
      return (
        <RouteDetailsFields
          form={form}
          legacyEndpointsReadOnly={editMode === 'legacy-edit' && Boolean(route?.routeEndpoints)}
          endpoints={
            editMode !== 'legacy-edit' && (
              <RouteEndpointFields
                form={form}
                academicMediumId={academicMediumId}
                disabled={saving}
              />
            )
          }
          serviceDirection={
            editMode !== 'legacy-edit' && (
              <ShakingTextField error={Boolean(error)}>
                <CustomSelect
                  name="direction"
                  size="small"
                  label="Service direction"
                  value={form.values.direction}
                  options={[...serviceDirections]}
                  onChange={(value) => form.setFieldValue('direction', value)}
                  formControlProps={{ fullWidth: true, required: true, disabled: lockDirection }}
                  error={Boolean(error)}
                  helperText={
                    error ||
                    (!editMode && excludedSchedule
                      ? `Saving step 3 will remove the draft ${excluded.toLowerCase()} timings.`
                      : undefined)
                  }
                />
              </ShakingTextField>
            )
          }
        />
      );
    }
    if (step === 1) {
      const canPreview = form.values.stops.some(
        ({ latitude, longitude }) => latitude != null && longitude != null
      );
      return (
        <Stack spacing={2}>
          <RouteStopOrderFields
            academicMediumId={academicMediumId}
            selected={form.values.stops}
            pricing={pricing}
            error={
              form.touched.stops && typeof form.errors.stops === 'string'
                ? form.errors.stops
                : undefined
            }
            onChange={(stops) => changeStops(stops)}
            onSharedFaresLoaded={refreshSharedStopFares}
            actions={
              canAddStop && (
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<Iconify icon={GlobalIcons.addIcon} />}
                  onClick={() => setAddingStop(true)}
                >
                  Add stop
                </Button>
              )
            }
          />
          {canPreview && (
            <FormSectionCard
              title="Stop Map Preview"
              icon={GlobalIcons.transportMap}
              descriptionTooltip="Numbered markers follow the assigned pickup order."
              action={
                <Button size="small" onClick={() => setShowMap(!showMap)} aria-expanded={showMap}>
                  {showMap ? 'Hide map' : 'Preview on map'}
                </Button>
              }
            >
              {showMap && (
                <RouteMap
                  ordered
                  stops={form.values.stops.map(({ stopId, stopName, latitude, longitude }) => ({
                    id: stopId,
                    name: stopName,
                    latitude,
                    longitude,
                  }))}
                />
              )}
            </FormSectionCard>
          )}
        </Stack>
      );
    }
    if (step === 2) {
      return (
        <RouteSetupSchedules
          form={form}
          academicMediumId={academicMediumId}
          restrictions={restrictions}
        />
      );
    }
    return (
      <Stack spacing={2}>
        {planQuery.isError && (
          <Button size="small" sx={{ alignSelf: 'flex-start' }} onClick={() => planQuery.refetch()}>
            Retry loading publication settings
          </Button>
        )}
        {publicationTimingIssue && (
          <Typography color="error" variant="body2" role="alert">
            {publicationTimingIssue}
          </Typography>
        )}
        <RouteSummary
          details={{
            name: form.values.routeName,
            code: form.values.routeCode,
            routeEndpoints: editMode === 'legacy-edit' ? undefined : form.values.routeEndpoints,
            serviceDirection: form.values.direction,
            startPoint: form.values.startPoint,
            endPoint: form.values.endPoint,
            description: form.values.description,
            pickupSchedule: route?.pickupSchedule,
            dropoffSchedule: route?.dropoffSchedule,
          }}
          stops={form.values.stops.map(({ stopId, stopName }) => ({ id: stopId, name: stopName }))}
          trips={reviewTrips}
          farePending={readyPlan?.farePending}
          onEdit={(section) => setStep({ details: 0, stops: 1, timings: 2 }[section])}
        />
        <RouteMapPreview
          academicMediumId={academicMediumId}
          stops={form.values.stops}
          routeEndpoints={
            editMode === 'legacy-edit' ? route?.routeEndpoints : form.values.routeEndpoints
          }
          serviceDirection={form.values.direction}
          trips={reviewTrips}
          startPoint={form.values.startPoint}
          endPoint={form.values.endPoint}
        />
      </Stack>
    );
  }

  return (
    <>
      <TransportDrawer
        wide
        title={editMode ? 'Edit Route' : existingId ? 'Resume Route Setup' : 'Create Route'}
        description="Set up route details, stop order and pickup or drop timings."
        busy={saving || addingStop}
        onClose={() => requestClose()}
      >
        <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
          <CustomStepperWithFormik
            steps={steps}
            activeStep={step}
            initialValues={initialForm}
            formikInstance={form}
            validationSchema={validationSchema}
            progressDensity="standard"
            nextButtonLabel="Save & Next"
            saveButtonLabel={editMode ? 'Save changes' : 'Draft'}
            showSaveButton={!editMode || step < 2}
            finalButtonLabel={editMode && !mayPublish ? 'Done' : 'Publish'}
            showFinalButton={step !== 3 || mayPublish || Boolean(editMode)}
            saveButtonProps={{
              disabled: addingStop || saving || invalidPricing,
              startIcon: <Iconify icon={GlobalIcons.sectionSave} />,
            }}
            saveAndNextButtonProps={{
              disabled:
                addingStop ||
                saving ||
                invalidPricing ||
                (step === 3 &&
                  (planQuery.isFetching || Boolean(mayPublish && publicationTimingIssue))),
            }}
            backButtonProps={{
              disabled: addingStop || saving,
              ...(step === 0 ? { startIcon: <Iconify icon={GlobalIcons.cancel} /> } : {}),
            }}
            validateOnChange={false}
            completedSteps={routeSetupSteps.flatMap((_, index) =>
              index <= completedThrough ? [index] : []
            )}
            isStepClickable={(index) =>
              !saving && !addingStop && (index < step || (!dirty && index <= completedThrough + 1))
            }
            onStepClick={(index) => setStep(index)}
            handleBack={() => setStep(Math.max(0, step - 1))}
            onCancel={() => requestClose()}
            handleNext={(last, values, _, setLoading) => {
              if (last && canPublish) setConfirmPublish(true);
              else if (last && editMode) onClose();
              else saveStep(values, false, setLoading);
            }}
            onSave={(_, values, __, setLoading) => saveStep(values, true, setLoading)}
            renderItem={() => (
              <Box
                component="fieldset"
                disabled={saving}
                sx={{ border: 0, m: 0, p: { xs: 1.5, md: 2 }, minWidth: 0 }}
              >
                {renderStep()}
              </Box>
            )}
          />
        </Box>
      </TransportDrawer>
      {addingStop && (
        <StopEditorDrawer onClose={() => setAddingStop(false)} onSaved={(stop) => addStop(stop)} />
      )}
      {navigation.confirmation}
      <ConfirmDialog
        open={confirmPublish}
        onClose={() => {
          if (!saving) setConfirmPublish(false);
        }}
        title="Publish route?"
        content="The route and its saved pickup or drop timings will become active."
        action={
          <SubmitButton loading={saving} onClick={() => publishRoute()} buttonText="Publish" />
        }
      />
    </>
  );
}

function appendStop(
  stops: PlanningStop[],
  stop: NonNullable<RouteSetupFormProps['attachmentStop']>
): PlanningStop[] {
  return [
    ...stops,
    {
      stopId: stop.id,
      stopName: stop.stopName,
      order: stops.length + 1,
      latitude: stop.latitude,
      longitude: stop.longitude,
      googlePlaceId: stop.googlePlaceId,
      ...(stop.stopFare != null && {
        sharedStopFare: true,
        stopFare: stop.stopFare,
        stopFareEffectiveFrom: stop.stopFareEffectiveFrom,
      }),
    },
  ];
}

export function RouteSetupScreen({
  academicMediumId,
  canAddStop,
  pricing,
  canEditPlanning = true,
  existingId,
  attachmentStop,
  onClose,
  onDraftCreated,
  onPublished,
}: RouteSetupProps) {
  const scope = { routeId: existingId ?? '', academicMediumId };
  const detailQuery = useGetRouteByIdQuery(scope, { skip: !existingId });
  const planQuery = useGetRoutePlanQuery(scope, { skip: !existingId });
  const route = detailQuery.currentData;
  const plan = planQuery.currentData;
  const error = detailQuery.error || planQuery.error;
  const editMode: ExistingRouteEditMode | undefined = !canEditPlanning
    ? 'legacy-edit'
    : plan && !canResumeRouteSetup(plan)
      ? 'edit'
      : undefined;

  useEffect(() => {
    if (error)
      shikshaMitraToast.error({
        message: getPlanningError(error, 'Unable to load the route. Try again.'),
      });
  }, [error]);

  if (!existingId || (route && plan)) {
    return (
      <RouteSetupForm
        academicMediumId={academicMediumId}
        canAddStop={canAddStop}
        pricing={pricing}
        existingId={existingId}
        attachmentStop={attachmentStop}
        onClose={onClose}
        onDraftCreated={onDraftCreated}
        onPublished={onPublished}
        route={route}
        plan={plan}
        editMode={editMode}
      />
    );
  }

  return (
    <TransportDrawer
      wide
      title="Edit Route"
      description="Load the route details, stops and timings."
      onClose={onClose}
    >
      <Stack sx={{ p: { xs: 2, sm: 3 }, minHeight: 0, overflow: 'auto' }} spacing={2}>
        {error ? (
          <Button
            size="small"
            sx={{ alignSelf: 'flex-start' }}
            onClick={() => {
              detailQuery.refetch();
              planQuery.refetch();
            }}
          >
            Retry loading route
          </Button>
        ) : (
          <Skeleton variant="rounded" height={220} />
        )}
      </Stack>
    </TransportDrawer>
  );
}
