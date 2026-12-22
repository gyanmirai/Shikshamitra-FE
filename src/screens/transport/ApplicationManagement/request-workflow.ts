import type { LabelColor } from 'src/components/label';

import dayjs from 'dayjs';
import * as Yup from 'yup';
import { fNumber } from 'src/utils/format-number';
import { RouteType } from 'src/enums/route-type-options';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { TransportStatus, TransportStatusColor } from 'src/enums/trasnport-status';

import type { ITransportApplicationPayload } from './type';

export const requestStatuses = [
  { value: TransportStatus.Pending, label: 'Pending' },
  { value: TransportStatus.Approve, label: 'Approved' },
  { value: TransportStatus.Reject, label: 'Rejected' },
  { value: TransportStatus.Hold, label: 'On hold' },
  { value: TransportStatus.Cancelled, label: 'Cancelled' },
];

export const requestStatusLabel = (status: TransportStatus) =>
  requestStatuses.find(({ value }) => value === status)?.label ?? 'Unknown';

export const requestStatusColor = (status: TransportStatus) =>
  (TransportStatusColor[status] as LabelColor | undefined) ?? 'default';

export const isReviewable = (status: TransportStatus) =>
  status === TransportStatus.Pending || status === TransportStatus.Hold;

const applicationErrorMessages: Record<string, string> = {
  'TR:Application:080001':
    'This member already has an open transport request or an active assignment.',
  'TR:Application:080002': 'This request has already changed. Return to the list and reopen it.',
  'TR:Application:080003':
    'The route no longer serves the selected stops in the requested direction.',
  'TR:Application:080004': 'The selected route has no available seats. Choose another route.',
  'TR:Application:080005': 'The effective date conflicts with the current transport assignment.',
  'TR:Application:080006':
    'Select a date within the academic year and on or after the requested start date.',
  'TR:Application:080007': 'Enter a reason to put the request on hold.',
  'TR:Application:080008': 'Select the requested location again or clear the location pin.',
  'TR:Application:080009': 'The transfer details have changed. Review the current route, new route, date and fare before confirming.',
  'TR:Application:080010': 'Record the parent’s confirmation before approving the transfer.',
  'TR:Seating:120001':
    'The selected seat or vehicle layout is unavailable. Reopen the seat selection.',
  'TR:Seating:120002':
    'The seat was allocated or changed. Reopen the seat selection and choose an available seat.',
};

export function requestErrorMessage(error: unknown, fallback: string) {
  const problem = parseApiProblemDetail(error);
  if (problem.errorCode && applicationErrorMessages[problem.errorCode])
    return applicationErrorMessages[problem.errorCode];
  return problem.detail && problem.detail !== 'One or more business rules were violated.'
    ? problem.detail
    : fallback;
}

export type RequestStop = {
  id: string;
  stopName: string;
  landmark?: string | null;
  approxKmFromSchool?: number | null;
};

export function requestStopLabel({ stopName, approxKmFromSchool }: RequestStop) {
  return approxKmFromSchool == null
    ? stopName
    : `${stopName} · ${fNumber(approxKmFromSchool, { maximumFractionDigits: 0 })} km`;
}

export const normalizeService = (value?: string | null): RouteType => {
  switch (value?.trim().toLowerCase()) {
    case 'pickup':
    case 'morning':
      return RouteType.pickup;
    case 'drop':
    case 'evening':
      return RouteType.drop;
    default:
      return RouteType.both;
  }
};

export const requestDate = (value?: string | null) => value?.slice(0, 10) || '';

export function initialRequestValues(request?: ITransportApplicationPayload) {
  const service = normalizeService(request?.pickupType);
  const stop = (
    id?: string | null,
    stopName?: string | null,
    approxKmFromSchool?: number | null
  ): RequestStop | null =>
    id ? { id, stopName: stopName || 'Selected stop', approxKmFromSchool } : null;
  const legacyStop = stop(
    request?.requestedStopId || request?.assignedStopId,
    request?.requestedStopName || request?.assignedStopName || request?.searchStop,
    request?.requestedStopId ? request.requestedStopKmFromSchool : request?.assignedStopKmFromSchool
  );
  const pickupStop =
    stop(
      request?.requestedPickupStopId,
      request?.requestedPickupStopName,
      request?.requestedPickupStopKmFromSchool
    ) || (service === RouteType.drop ? null : legacyStop);
  const dropStop =
    stop(
      request?.requestedDropStopId,
      request?.requestedDropStopName,
      request?.requestedDropStopKmFromSchool
    ) || (service === RouteType.pickup ? null : legacyStop);

  return {
    member: request ?? (null as ITransportApplicationPayload | null),
    service,
    pickupStop,
    dropStop,
    sameStop: !(pickupStop && dropStop && pickupStop.id !== dropStop.id),
    routeId: request?.preferredRouteId || request?.assignedRouteId || '',
    startDate: requestDate(request?.requestedStartDate),
    landmark: request?.landmark || '',
    locality: request?.areaLocality || '',
    address: request?.addressLine1 || '',
    notes: request?.description || '',
    latitude: request?.requestedLatitude ?? null,
    longitude: request?.requestedLongitude ?? null,
    locationPlaceId: request?.requestedGooglePlaceId ?? null,
  };
}

export type RequestValues = ReturnType<typeof initialRequestValues>;
export type StopField = 'pickupStop' | 'dropStop';

export function getRequestStops(values: RequestValues) {
  return {
    pickup: values.service === RouteType.drop ? null : values.pickupStop,
    drop:
      values.service === RouteType.pickup
        ? null
        : values.service === RouteType.both && values.sameStop
          ? values.pickupStop
          : values.dropStop,
  };
}

export function hasRequestStops(values: RequestValues) {
  const stops = getRequestStops(values);
  return (
    (values.service === RouteType.drop || Boolean(stops.pickup)) &&
    (values.service === RouteType.pickup || Boolean(stops.drop))
  );
}

const optionalText = (value: string) => value.trim() || undefined;

export function buildRequestBody(values: RequestValues, options: { holdReason?: string } = {}) {
  const { member } = values;
  const { pickup, drop } = getRequestStops(values);
  const memberType = member?.memberType ?? 0;
  return {
    applicationType: member?.applicationType ?? 0,
    memberType,
    memberId: member?.memberId || undefined,
    studentId: memberType === 0 ? member?.studentId || member?.sourceId : undefined,
    employeeId: memberType === 1 ? member?.employeeId || member?.sourceId : undefined,
    pickupType: values.service,
    preferredRouteId: values.routeId || undefined,
    requestedPickupStopId: pickup?.id,
    requestedDropStopId: drop?.id,
    requestedStartDate: values.startDate || undefined,
    requestedGooglePlaceId: values.locationPlaceId || undefined,
    requestedLatitude: values.locationPlaceId ? null : values.latitude,
    requestedLongitude: values.locationPlaceId ? null : values.longitude,
    landmark: optionalText(values.landmark),
    areaLocality: optionalText(values.locality),
    addressLine1: optionalText(values.address),
    description: optionalText(values.notes),
    ...(options.holdReason && { initialStatus: TransportStatus.Hold, remarks: options.holdReason }),
  };
}

export function validateApprovalFields(values: RequestValues, routeAvailable: boolean) {
  const errors: Partial<Record<StopField | 'routeId', string>> = {};
  const { pickup, drop } = getRequestStops(values);
  if (values.service !== RouteType.drop && !pickup) {
    errors.pickupStop =
      values.service === RouteType.both && values.sameStop
        ? 'Select a stop'
        : 'Select a pickup stop';
  }
  if (
    values.service !== RouteType.pickup &&
    !drop &&
    !(values.service === RouteType.both && values.sameStop)
  ) {
    errors.dropStop = 'Select a drop stop';
  }
  if (Object.keys(errors).length === 0 && !routeAvailable) {
    errors.routeId = 'Select an eligible route';
  }
  return errors;
}

export const requestSchema = Yup.object({
  member: Yup.mixed().required('Select a member to continue'),
  service: Yup.string().oneOf(Object.values(RouteType)).required('Select a service'),
  startDate: Yup.string().test(
    'valid-date',
    'Enter a valid start date',
    (value) => !value || (dayjs(value).isValid() && dayjs(value).format('YYYY-MM-DD') === value)
  ),
  landmark: Yup.string().trim().max(250, 'Use 250 characters or fewer'),
  locality: Yup.string().trim().max(250, 'Use 250 characters or fewer'),
  address: Yup.string().trim().max(500, 'Use 500 characters or fewer'),
  notes: Yup.string().trim().max(1000, 'Use 1,000 characters or fewer'),
});
