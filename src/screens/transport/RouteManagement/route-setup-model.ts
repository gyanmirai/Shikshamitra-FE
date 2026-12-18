import type { PricingModel, PricingFeePeriod } from 'src/redux/transport/pricing-model-api';

import dayjs from 'dayjs';
import * as yup from 'yup';
import isEqual from 'lodash/isEqual';
import { prepareDataForValidation } from 'formik';

import {
  routeEndpointsSchema,
  restoreRouteEndpoints,
  buildRouteEndpointPayload,
} from './route-endpoints-model';
import {
  buildTripPayload,
  createTripValues,
  routeDetailsSchema,
  scheduledTripSchema,
} from './route-planning-model';

import type { RouteEndpoints } from './route-endpoints-model';
import type {
  RoutePlan,
  TripValues,
  PlanningStop,
  ScheduledTrip,
  RouteServiceDirection,
} from './route-planning-model';

export const routeSetupSteps = [
  'Route Details',
  'Assign Stops',
  'Pickup / Drop Timings',
  'Review & Publish',
];
export const setupDirections = ['Pickup', 'Drop'] as const;
export type SetupDirection = (typeof setupDirections)[number];
export const setupOperatingDays = [1, 2, 3, 4, 5, 6, 0];

export function canResumeRouteSetup(plan?: RoutePlan) {
  return (
    plan?.publicationStatus === 'Draft' &&
    !plan.scheduledTrips.some((trip) => trip.publishedAt) &&
    new Set(plan.scheduledTrips.map((trip) => trip.direction)).size === plan.scheduledTrips.length
  );
}

export const setupDetailsSchema = routeDetailsSchema.shape({
  startPoint: yup.string().trim().required('Enter a start point.').max(100),
  endPoint: yup.string().trim().required('Enter an end point.').max(100),
});

export type SetupDetails = yup.InferType<typeof setupDetailsSchema>;
export type SetupTrip = TripValues & { customStopOrder: boolean };
export type RouteSetupValues = SetupDetails & {
  routeEndpoints: RouteEndpoints;
  stops: PlanningStop[];
  direction: RouteServiceDirection;
  pickup: SetupTrip;
  drop: SetupTrip;
};

export type StoredSetupRoute = Partial<SetupDetails> & {
  routeEndpoints?: RouteEndpoints | null;
  stopData?: PlanningStop[];
  serviceDirection?: RouteServiceDirection | null;
  routeType?: string;
  distance?: number;
  duration?: string | null;
  status?: number | string;
  pickupSchedule?: LegacyRouteSchedule | null;
  dropoffSchedule?: LegacyRouteSchedule | null;
};

type LegacyRouteSchedule = { startTime: string | null; endTime: string | null };

export type RouteStopPricing = {
  feePeriod: PricingFeePeriod;
  canEdit?: boolean;
  start: string;
  end: string;
  today: string;
};

export function getRouteStopPricing(
  pricing?: PricingModel,
  canEdit = true
): RouteStopPricing | undefined {
  const model = pricing?.current ?? pricing?.scheduled[0];
  if (!pricing || model?.model !== 'StopBased') return undefined;
  return {
    feePeriod: model.feePeriod,
    canEdit,
    start: model.effectiveFrom,
    end: pricing.academicYearEnd,
    today: pricing.today,
  };
}

export function firstStopFareDate(stop: PlanningStop, pricing: RouteStopPricing) {
  if (!stop.stopFareEffectiveFrom)
    return pricing.start > pricing.today ? pricing.start : pricing.today;
  const latest =
    stop.stopFareEffectiveFrom > pricing.today ? stop.stopFareEffectiveFrom : pricing.today;
  return dayjs(latest).add(1, 'day').format('YYYY-MM-DD');
}

export function getStopFareDraftError(stop: PlanningStop, pricing: RouteStopPricing) {
  if (stop.sharedStopFare || !stop.stopFareDraft) return {};
  const { amount, effectiveFrom } = stop.stopFareDraft;
  return {
    amount:
      amount && !/^\d{1,8}(\.\d{1,2})?$/.test(amount)
        ? 'Enter an amount from ₹0 to ₹99,999,999.99.'
        : undefined,
    effectiveFrom:
      !effectiveFrom ||
      effectiveFrom < firstStopFareDate(stop, pricing) ||
      effectiveFrom > pricing.end
        ? 'Choose an available effective date.'
        : undefined,
  };
}

export function invalidStopFare(stops: PlanningStop[], pricing?: RouteStopPricing) {
  return (
    pricing &&
    stops.find((stop) => {
      const errors = getStopFareDraftError(stop, pricing);
      return errors.amount || errors.effectiveFrom;
    })
  );
}

const assignStopsSchema = yup.object({
  stops: yup
    .array()
    .min(1, 'Assign at least one stop.')
    .max(100, 'Assign up to 100 stops.')
    .required(),
});
const serviceDirectionSchema = yup.object({
  direction: yup
    .mixed<RouteServiceDirection>()
    .oneOf(['Pickup', 'Drop', 'Both'])
    .required('Select a service direction.'),
});
const setupStepDetailsSchema = routeDetailsSchema.concat(serviceDirectionSchema).shape({
  routeEndpoints: yup
    .mixed<RouteEndpoints>()
    .when('direction', ([direction], schema) =>
      direction === 'Pickup' || direction === 'Drop' || direction === 'Both'
        ? routeEndpointsSchema(direction)
        : schema
    ),
});
const scheduleSchema = serviceDirectionSchema.shape({
  pickup: yup.mixed().when('direction', {
    is: (direction: RouteSetupValues['direction']) =>
      direction === 'Pickup' || direction === 'Both',
    then: () => scheduledTripSchema,
  }),
  drop: yup.mixed().when('direction', {
    is: (direction: RouteSetupValues['direction']) => direction === 'Drop' || direction === 'Both',
    then: () => scheduledTripSchema,
  }),
});

const reviewSchema = setupStepDetailsSchema.concat(assignStopsSchema).concat(scheduleSchema);
const savedStopsSchema = yup.object({
  stops: yup.array().max(100, 'Assign up to 100 stops.').required(),
});
const editReviewSchema = setupStepDetailsSchema.concat(savedStopsSchema);
const legacyReviewSchema = setupDetailsSchema.concat(savedStopsSchema);

export type ExistingRouteEditMode = 'edit' | 'legacy-edit';

export function routeSetupSchema(
  step: number,
  editMode?: ExistingRouteEditMode,
  savedTimings?: Pick<RouteSetupValues, 'pickup' | 'drop'>
) {
  if (editMode) {
    if (step === 0) return editMode === 'legacy-edit' ? setupDetailsSchema : setupStepDetailsSchema;
    if (step === 1) return savedStopsSchema;
    if (step === 2) {
      if (editMode === 'legacy-edit' || !savedTimings) return yup.object();
      const timingSchema = (saved: SetupTrip) =>
        yup.lazy((value) =>
          isEqual(prepareDataForValidation({ value }).value, prepareDataForValidation(saved))
            ? yup.mixed()
            : scheduledTripSchema
        );
      return yup.object({
        pickup: timingSchema(savedTimings.pickup),
        drop: timingSchema(savedTimings.drop),
      });
    }
    return editMode === 'legacy-edit' ? legacyReviewSchema : editReviewSchema;
  }
  if (step === 0) return setupStepDetailsSchema;
  if (step === 1) return assignStopsSchema;
  if (step === 2) return scheduleSchema;
  return reviewSchema;
}

export function setupRouteDetailsPayload(values: RouteSetupValues) {
  const { routeName, routeCode, description } = routeDetailsSchema.cast(values);
  return {
    routeName,
    routeCode,
    description,
    serviceDirection: values.direction,
    routeEndpoints: buildRouteEndpointPayload(values.direction, values.routeEndpoints),
  };
}

export function setupTripKey(direction: SetupDirection): 'pickup' | 'drop' {
  return direction === 'Pickup' ? 'pickup' : 'drop';
}

export function getSetupDirections(mode: RouteSetupValues['direction']) {
  return mode === 'Both' ? setupDirections : [mode];
}

export function getTimingPublicationIssue(
  trips: readonly ScheduledTrip[],
  serviceDirection?: RouteServiceDirection | null
) {
  const ready = trips.filter(
    (trip) =>
      !trip.needsReview &&
      trip.startTime &&
      trip.endTime &&
      trip.endTime > trip.startTime &&
      Number(trip.seatCapacity) > 0 &&
      trip.operatingDays.length &&
      trip.stops.length
  );
  if (!serviceDirection) {
    return ready.length ? undefined : 'Complete and save pickup or drop timings before publishing.';
  }
  const directions = getSetupDirections(serviceDirection);
  const missing = directions.filter(
    (direction) => !ready.some((trip) => trip.direction === direction)
  );
  if (missing.length) {
    return `Complete and save ${missing.join(' and ').toLowerCase()} timings before publishing.`;
  }
  if (ready.length !== directions.length || ready.length !== trips.length) {
    return 'Review the saved timings for this route before publishing.';
  }
  return undefined;
}

export function remapSetupTripStops(
  trip: SetupTrip,
  routeStops: PlanningStop[],
  selectNewStops = true
): SetupTrip {
  const existing = new Map(trip.stops.map((stop) => [stop.stopId, stop]));
  const sequence = [...routeStops].sort((first, second) => first.order - second.order);
  if (trip.direction === 'Drop') sequence.reverse();
  const ordered = trip.customStopOrder
    ? [
        ...trip.stops
          .map((stop) => sequence.find((item) => item.stopId === stop.stopId))
          .filter((stop): stop is PlanningStop => Boolean(stop)),
        ...sequence.filter((stop) => !existing.has(stop.stopId)),
      ]
    : sequence;
  return {
    ...trip,
    stops: ordered.map((stop) => ({
      ...(existing.get(stop.stopId) ?? {
        selected: selectNewStops,
        arrivalTime: '',
        departureTime: '',
      }),
      stopId: stop.stopId,
      stopName: stop.stopName,
    })),
  };
}

function initialTrip(direction: SetupDirection, stops: PlanningStop[], saved?: ScheduledTrip) {
  const trip = {
    ...createTripValues([], saved),
    operatingDays: saved?.operatingDays ?? setupOperatingDays.slice(0, 6),
    name: saved?.name ?? direction,
    direction,
    customStopOrder: Boolean(saved),
  };
  const ordered = remapSetupTripStops(trip, stops);
  if (!saved) return ordered;
  const savedOrder = [...saved.stops].sort((first, second) => first.order - second.order);
  const savedStops = new Map(
    createTripValues(stops, saved).stops.map((stop) => [stop.stopId, stop] as const)
  );
  return {
    ...ordered,
    stops: [
      ...savedOrder
        .map(({ stopId }) => savedStops.get(stopId))
        .filter((stop) => stop !== undefined),
      ...ordered.stops
        .filter((stop) => !savedOrder.some(({ stopId }) => stopId === stop.stopId))
        .map((stop) => ({ ...stop, selected: false })),
    ],
  };
}

function initialServiceDirection(
  route: StoredSetupRoute | undefined,
  pickup: ScheduledTrip | undefined,
  drop: ScheduledTrip | undefined
): RouteServiceDirection {
  if (route?.serviceDirection) return route.serviceDirection;
  if (pickup && drop) return 'Both';
  if (pickup) return 'Pickup';
  if (drop) return 'Drop';
  const legacyType = route?.routeType?.toLowerCase();
  if (legacyType === 'both') return 'Both';
  if (legacyType === 'drop') return 'Drop';
  return 'Pickup';
}

export function buildRouteSetupValues(
  route?: StoredSetupRoute,
  trips: ScheduledTrip[] = []
): RouteSetupValues {
  const stops = [...(route?.stopData ?? [])].sort((first, second) => first.order - second.order);
  const pickup = trips.find((trip) => trip.direction === 'Pickup');
  const drop = trips.find((trip) => trip.direction === 'Drop');
  return {
    routeName: route?.routeName ?? '',
    routeCode: route?.routeCode ?? '',
    startPoint: route?.startPoint ?? '',
    endPoint: route?.endPoint ?? '',
    routeEndpoints: restoreRouteEndpoints(route),
    description: route?.description ?? '',
    stops,
    direction: initialServiceDirection(route, pickup, drop),
    pickup: initialTrip('Pickup', stops, pickup),
    drop: initialTrip('Drop', stops, drop),
  };
}

export const buildSetupTripPayload = buildTripPayload;

export function sameSetupTrip(trip: ScheduledTrip, body: ReturnType<typeof buildTripPayload>) {
  return (
    trip.name === body.name &&
    trip.direction === body.direction &&
    (trip.startTime?.slice(0, 5) ?? null) === body.startTime &&
    (trip.endTime?.slice(0, 5) ?? null) === body.endTime &&
    trip.seatCapacity === body.seatCapacity &&
    (trip.vehicleId ?? null) === body.vehicleId &&
    (trip.driverStaffId ?? null) === body.driverStaffId &&
    (trip.attendantStaffId ?? null) === body.attendantStaffId &&
    JSON.stringify(trip.operatingDays) === JSON.stringify(body.operatingDays) &&
    trip.stops.length === body.stops.length &&
    trip.stops.every((stop, index) => {
      const target = body.stops[index];
      return (
        stop.stopId === target.stopId &&
        stop.order === target.order &&
        (stop.arrivalTime?.slice(0, 5) ?? null) === target.arrivalTime &&
        (stop.departureTime?.slice(0, 5) ?? null) === target.departureTime
      );
    })
  );
}

export function isUncertainRouteWrite(error: unknown) {
  if (!error || typeof error !== 'object' || !('status' in error)) return false;
  const { status } = error;
  return (
    status === 'FETCH_ERROR' ||
    status === 'TIMEOUT_ERROR' ||
    status === 'PARSING_ERROR' ||
    (typeof status === 'number' && status >= 500)
  );
}

export function routeStopPayload(stops: PlanningStop[]) {
  return stops.map((stop, index) => ({
    stopId: stop.stopId,
    order: index + 1,
    expectedArrivalTime: stop.expectedArrivalTime ?? null,
    expectedDepartureTime: stop.expectedDepartureTime ?? null,
    distanceFromPrevious: stop.distanceFromPrevious ?? null,
    ...(!stop.sharedStopFare &&
      stop.stopFareDraft && {
        pricing: {
          amount: stop.stopFareDraft.amount === '' ? null : Number(stop.stopFareDraft.amount),
          effectiveFrom: stop.stopFareDraft.effectiveFrom,
        },
      }),
  }));
}

export function applySavedStopFares(stops: PlanningStop[]) {
  return stops.map(({ stopFareDraft, ...stop }) =>
    !stop.sharedStopFare && stopFareDraft
      ? {
          ...stop,
          stopFare: stopFareDraft.amount === '' ? null : Number(stopFareDraft.amount),
          stopFareEffectiveFrom: stopFareDraft.effectiveFrom,
        }
      : stop
  );
}
