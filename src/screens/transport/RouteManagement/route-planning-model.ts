import * as yup from 'yup';
import { parseApiProblemDetail, isGenericApiProblemMessage } from 'src/utils/api-problem-details';

export const routeDetailsSchema = yup.object({
  routeName: yup.string().trim().required('Enter a route name.').max(100),
  routeCode: yup.string().trim().required('Enter a route code.').max(20),
  description: yup.string().trim().default('').max(500),
});

export type RouteDetailsValues = yup.InferType<typeof routeDetailsSchema>;

export type RoutePublicationStatus = 'Draft' | 'Published' | 'Legacy';
export type RouteServiceDirection = 'Pickup' | 'Drop' | 'Both';

export type RoutePlan = {
  publicationStatus: RoutePublicationStatus;
  canPublish: boolean;
  farePending: boolean;
  scheduledTrips: ScheduledTrip[];
};

export type StopFareSnapshot = {
  stopFare?: number | null;
  stopFareEffectiveFrom?: string | null;
  sharedStopFare?: boolean;
};

export type PlanningStop = StopFareSnapshot & {
  stopId: string;
  stopName: string;
  order: number;
  latitude?: number | null;
  longitude?: number | null;
  googlePlaceId?: string | null;
  expectedArrivalTime?: string | null;
  expectedDepartureTime?: string | null;
  distanceFromPrevious?: number | null;
  stopFareDraft?: { amount: string; effectiveFrom: string };
};

export function mergeSharedStopFares(
  stops: PlanningStop[],
  prices: readonly (StopFareSnapshot & { id: string })[]
): PlanningStop[] {
  const sharedPrices = new Map(
    prices.filter((price) => price.sharedStopFare).map((price) => [price.id, price])
  );
  if (!sharedPrices.size) return stops;
  let changed = false;
  const updated = stops.map((stop) => {
    const price = sharedPrices.get(stop.stopId);
    if (!price) return stop;
    if (
      stop.sharedStopFare &&
      (stop.stopFareEffectiveFrom ?? '') > (price.stopFareEffectiveFrom ?? '')
    )
      return stop;
    if (
      stop.sharedStopFare &&
      !stop.stopFareDraft &&
      stop.stopFare === price.stopFare &&
      stop.stopFareEffectiveFrom === price.stopFareEffectiveFrom
    )
      return stop;

    changed = true;
    const { stopFareDraft, ...details } = stop;
    return {
      ...details,
      sharedStopFare: true,
      stopFare: price.stopFare,
      stopFareEffectiveFrom: price.stopFareEffectiveFrom,
    };
  });
  return changed ? updated : stops;
}

type TripStop = {
  stopId: string;
  order: number;
  arrivalTime: string | null;
  departureTime: string | null;
};

export type ScheduledTrip = {
  id: string;
  name: string;
  direction: 'Pickup' | 'Drop';
  operatingDays: number[];
  startTime: string | null;
  endTime: string | null;
  seatCapacity: number | null;
  vehicleId?: string | null;
  driverStaffId?: string | null;
  attendantStaffId?: string | null;
  needsReview: boolean;
  publishedAt?: string | null;
  concurrencyStamp?: string;
  stops: TripStop[];
};

export type TripStopValues = {
  stopId: string;
  stopName: string;
  selected: boolean;
  arrivalTime: string;
  departureTime: string;
};

export type TripValues = {
  name: string;
  direction: ScheduledTrip['direction'];
  operatingDays: number[];
  startTime: string;
  endTime: string;
  seatCapacity: string;
  vehicleId: string;
  driverStaffId: string;
  attendantStaffId: string;
  stops: TripStopValues[];
};

const clockPattern = /^([01]\d|2[0-3]):[0-5]\d$/;

function clockField() {
  return yup.string().matches(clockPattern, {
    excludeEmptyString: true,
    message: 'Enter a valid time.',
  });
}

export const scheduledTripSchema = yup
  .object({
    name: yup.string().trim().required('Enter a trip name.').max(100),
    direction: yup.string().oneOf(['Pickup', 'Drop']).required('Select a direction.'),
    operatingDays: yup
      .array()
      .of(yup.number().integer().min(0).max(6))
      .min(1, 'Select at least one day.'),
    startTime: clockField().required('Enter a start time.'),
    endTime: clockField()
      .required('Enter an end time.')
      .test(
        'after-start',
        'End time must be after start time.',
        (value, context) => !value || !context.parent.startTime || value > context.parent.startTime
      ),
    seatCapacity: yup
      .number()
      .typeError('Enter a seat capacity.')
      .required('Enter a seat capacity.')
      .integer('Enter a whole number.')
      .positive('Enter a seat capacity greater than zero.'),
    stops: yup
      .array()
      .of(
        yup.object({
          selected: yup.boolean().required(),
          arrivalTime: clockField().when('selected', { is: false, then: (field) => field.strip() }),
          departureTime: clockField().when('selected', {
            is: false,
            then: (field) => field.strip(),
          }),
        })
      )
      .test('selected-stop', 'Select at least one stop.', (values) =>
        Boolean(values?.some((stop) => stop.selected))
      ),
  })
  .test('stop-timing', (values, context) => {
    const { startTime, endTime, stops } = values;
    if (
      !startTime ||
      !endTime ||
      !clockPattern.test(startTime) ||
      !clockPattern.test(endTime) ||
      endTime <= startTime
    )
      return true;
    const path = context.path ? `${context.path}.stops` : 'stops';
    const errors: yup.ValidationError[] = [];
    let previous = startTime;
    stops?.forEach((stop, index) => {
      if (!stop.selected) return;
      (['arrivalTime', 'departureTime'] as const).forEach((field) => {
        const time = stop[field];
        if (!time || !clockPattern.test(time)) return;
        let message: string | undefined;
        if (time < startTime || time > endTime)
          message =
            field === 'arrivalTime'
              ? 'Enter an arrival within the trip time.'
              : 'Enter a departure within the trip time.';
        else if (time < previous)
          message =
            field === 'departureTime' && stop.arrivalTime && time < stop.arrivalTime
              ? 'Departure time must be at or after arrival.'
              : 'Enter a time at or after the previous stop time.';
        if (message)
          errors.push(context.createError({ path: `${path}[${index}].${field}`, message }));
        else previous = time;
      });
    });
    return errors.length > 1 ? new yup.ValidationError(errors) : (errors[0] ?? true);
  });

export type TripVehicleOption = {
  value: string;
  label: string;
  seatingCapacity?: number | null;
  code?: string | null;
  name?: string | null;
};

export function formatTripVehicleLabel(vehicle: TripVehicleOption) {
  const code = vehicle.code?.trim();
  const name = vehicle.name?.trim();
  if (code && name && code.toLowerCase() === name.toLowerCase()) return code;

  // Older option responses may only include the composed label.
  if (!code || !name) {
    const parts = vehicle.label.split(' - ').map((part) => part.trim());
    if (parts.length === 2 && parts[0] && parts[0].toLowerCase() === parts[1].toLowerCase())
      return parts[0];
  }
  return vehicle.label;
}

export function withTripVehicle<T extends TripValues>(
  trip: T,
  vehicleId: string,
  options: readonly TripVehicleOption[]
): T {
  if (trip.vehicleId === vehicleId) return trip;
  const capacity = options.find((option) => option.value === vehicleId)?.seatingCapacity;
  return {
    ...trip,
    vehicleId,
    seatCapacity: capacity && capacity > 0 ? String(capacity) : trip.seatCapacity,
  };
}

export function createTripValues(routeStops: PlanningStop[], trip?: ScheduledTrip): TripValues {
  const savedStops = new Map(trip?.stops.map((stop) => [stop.stopId, stop]));
  return {
    name: trip?.name ?? '',
    direction: trip?.direction ?? 'Pickup',
    operatingDays: trip?.operatingDays ?? [],
    startTime: trip?.startTime?.slice(0, 5) ?? '',
    endTime: trip?.endTime?.slice(0, 5) ?? '',
    seatCapacity: trip?.seatCapacity?.toString() ?? '',
    vehicleId: trip?.vehicleId ?? '',
    driverStaffId: trip?.driverStaffId ?? '',
    attendantStaffId: trip?.attendantStaffId ?? '',
    stops: [...routeStops]
      .sort((first, second) => first.order - second.order)
      .map((stop) => {
        const saved = savedStops.get(stop.stopId);
        return {
          stopId: stop.stopId,
          stopName: stop.stopName,
          selected: trip ? Boolean(saved) : true,
          arrivalTime: saved?.arrivalTime?.slice(0, 5) ?? '',
          departureTime: saved?.departureTime?.slice(0, 5) ?? '',
        };
      }),
  };
}

export function buildTripPayload(values: TripValues) {
  return {
    name: values.name.trim(),
    direction: values.direction,
    operatingDays: [...values.operatingDays].sort((first, second) => first - second),
    startTime: values.startTime || null,
    endTime: values.endTime || null,
    seatCapacity: values.seatCapacity === '' ? null : Number(values.seatCapacity),
    vehicleId: values.vehicleId || null,
    driverStaffId: values.driverStaffId || null,
    attendantStaffId: values.attendantStaffId || null,
    stops: values.stops
      .filter((stop) => stop.selected)
      .map((stop, index) => ({
        stopId: stop.stopId,
        order: index + 1,
        arrivalTime: stop.arrivalTime || null,
        departureTime: stop.departureTime || null,
      })),
  };
}

export function getPlanningError(error: unknown, fallback: string) {
  if (typeof error !== 'object' || error === null || !('data' in error)) return fallback;
  const { detail } = parseApiProblemDetail(error);
  return isGenericApiProblemMessage(detail) ? fallback : detail;
}
