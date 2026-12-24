import type {
  StudentTransportProfileData,
  StudentTransportProfileFee,
  StudentTransportProfileJourney,
  StudentTransportProfileAssignment,
} from 'src/redux/transport/student-transport-profile-api';

import { fDate } from 'src/utils/format-time';
import { formatWallClockTime } from 'src/utils/time-of-day';
import { attendanceTimeZone, eventTime } from 'src/screens/transport/Attendance/attendance-model';

import type {
  StudentTransportFeeView,
  StudentTransportJourneyView,
  StudentTransportProfileModel,
  StudentTransportAssignmentView,
  StudentTransportHistoryEntry,
} from './transport-profile';

const dateLabel = (value?: string | null) =>
  value ? fDate(value.slice(0, 10), 'DD/MM/YYYY') : null;

function submittedDateLabel(value: string, timeZone?: string | null) {
  if (!timeZone || !value.includes('T')) return dateLabel(value);
  const timestamp = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : `${value}Z`;
  return eventTime(timestamp, attendanceTimeZone(timeZone))?.slice(0, 10) ?? null;
}

const serviceLabel = (value?: string | null) =>
  value === 'Both' ? 'Pickup & Drop' : value || 'Not specified';

const modelLabels: Record<string, string> = {
  SchoolFixed: 'School Fixed',
  StopBased: 'Stop-Based',
  DistanceBased: 'Distance-Based',
};

const periodLabels: Record<string, string> = {
  Monthly: 'month',
  Quarterly: 'quarter',
  Yearly: 'year',
};

const statusLabels: Record<string, string> = {
  Hold: 'On hold',
  Boarded: 'Boarded',
  DroppedOff: 'Dropped off',
  DidNotRide: 'Did not ride',
  NotRecorded: 'Not recorded',
  FarePending: 'Fare pending',
  ActionRequired: 'Finance action required',
  Applied: 'Applied',
  ScheduleUnavailable: 'Schedule unavailable',
  NotOperating: 'Not operating',
};

const attentionLabels: Record<string, string> = {
  FarePending: 'Transport fare is pending.',
  ActionRequired: 'The transport fee needs Finance attention.',
  ScheduleUnavailable: 'A schedule is missing for the assigned service.',
  AttendanceFlagged: 'A transport attendance record has been flagged.',
  VehicleUnassigned: 'A vehicle is missing from an assigned schedule.',
};

const statusLabel = (value?: string | null) => (value ? (statusLabels[value] ?? value) : null);

const routeLabel = (routeName: string | null, routeCode?: string | null) =>
  routeName && routeCode
    ? `${routeName} (${routeCode})`
    : routeName || routeCode || 'Route unavailable';

const fareView = (fee?: StudentTransportProfileFee | null): StudentTransportFeeView | null =>
  fee
    ? {
        amount: fee.amount,
        period: fee.period ? (periodLabels[fee.period] ?? fee.period) : null,
        model: fee.model ? (modelLabels[fee.model] ?? fee.model) : null,
        financeStatus: statusLabel(fee.financeSyncStatus),
        effectiveFrom: dateLabel(fee.effectiveFrom),
      }
    : null;

function journeyView(
  journey: StudentTransportProfileJourney,
  timeZone?: string | null
): StudentTransportJourneyView {
  const hasScheduleStatus = ['ScheduleUnavailable', 'NotOperating', 'Scheduled'].includes(
    journey.attendanceStatus ?? ''
  );
  const status =
    journey.attendanceAvailable || hasScheduleStatus ? statusLabel(journey.attendanceStatus) : null;
  const actualTime =
    journey.attendanceAvailable && journey.actualAt && timeZone
      ? eventTime(journey.actualAt, attendanceTimeZone(timeZone))
      : null;
  return {
    direction: journey.direction === 'Pickup' ? 'pickup' : 'drop',
    from: journey.fromName || 'Stop not specified',
    to: journey.toName || 'Stop not specified',
    departureTime: journey.fromTime ? formatWallClockTime(journey.fromTime) : null,
    arrivalTime: journey.toTime ? formatWallClockTime(journey.toTime) : null,
    vehicle: journey.vehicleRegistration,
    seat: journey.seatLabel,
    driver: journey.driverName,
    conductor: journey.conductorName,
    status,
    actualDetail:
      actualTime && status
        ? `${status} · ${actualTime}`
        : journey.serviceDate
          ? `Service date · ${dateLabel(journey.serviceDate)}`
          : null,
  };
}

function assignmentView(
  assignment: StudentTransportProfileAssignment,
  journeys: StudentTransportProfileJourney[],
  fee: StudentTransportProfileFee | null | undefined,
  timeZone?: string | null
): StudentTransportAssignmentView {
  return {
    id: assignment.id,
    status: assignment.status === 'Scheduled' ? 'scheduled' : 'active',
    route: routeLabel(assignment.routeName, assignment.routeCode),
    service: serviceLabel(assignment.service),
    effectiveFrom: dateLabel(assignment.effectiveFrom),
    ...(assignment.discontinuation?.lastServiceDate
      ? { lastServiceDate: dateLabel(assignment.discontinuation.lastServiceDate) }
      : {}),
    journeys: journeys.map((journey) => journeyView(journey, timeZone)),
    fee: fareView(fee),
  };
}

export const profileIdentityMatches = (
  data: StudentTransportProfileData | undefined,
  studentId: string,
  academicYearId: string
) =>
  Boolean(
    data &&
    data.studentId?.toLowerCase() === studentId.toLowerCase() &&
    data.academicYearId?.toLowerCase() === academicYearId.toLowerCase() &&
    Array.isArray(data.journeys) &&
    Array.isArray(data.history?.assignments) &&
    Array.isArray(data.history?.requests)
  );

export function buildStudentTransportProfileModel(
  data: StudentTransportProfileData
): StudentTransportProfileModel {
  const request = data.request;
  const history = data.history;
  const discontinuation =
    data.assignment?.discontinuation ??
    (!data.assignment
      ? history.assignments.find((item) => item.discontinuation)?.discontinuation
      : undefined);
  const attention = (data.attention ?? []).map(
    (issue) => attentionLabels[issue] ?? 'A transport issue needs review.'
  );
  if (data.canViewFinance && discontinuation?.financeStatus === 'ReviewRequired') {
    attention.push(
      discontinuation.reviewMessage || 'Retained transport fees require Finance review.'
    );
  }
  const historyEntries: { entry: StudentTransportHistoryEntry; sortDate: string }[] = [
    ...history.assignments.map((item) => ({
      sortDate: item.effectiveFrom,
      entry: {
        id: item.id,
        kind: 'assignment' as const,
        title: `${routeLabel(item.routeName, item.routeCode)} · ${serviceLabel(item.service)}`,
        date: item.discontinuation?.lastServiceDate
          ? `${dateLabel(item.effectiveFrom)} – ${dateLabel(item.discontinuation.lastServiceDate)}`
          : dateLabel(item.effectiveFrom),
        status:
          item.status === 'Active' && item.discontinuation
            ? 'End scheduled'
            : statusLabel(item.status),
      },
    })),
    ...history.requests.map((item) => ({
      sortDate: item.submittedOn,
      entry: {
        id: item.id,
        kind: 'request' as const,
        title:
          item.applicationType === 'RouteTransfer'
            ? 'Route transfer requested'
            : 'Transport request submitted',
        date: submittedDateLabel(item.submittedOn, data.timeZone),
        status: statusLabel(item.status),
      },
    })),
    ...(data.canViewAttendance ? (history.attendance ?? []) : []).map((item) => ({
      sortDate: item.date,
      entry: {
        id: `${item.runId}-${item.memberId}`,
        kind: 'attendance' as const,
        title: `${item.direction} attendance`,
        date: dateLabel(item.date),
        status: statusLabel(item.status),
      },
    })),
  ];
  return {
    assignment: data.assignment
      ? assignmentView(
          data.assignment,
          data.journeys,
          data.canViewFinance ? data.fee : null,
          data.timeZone
        )
      : null,
    upcomingAssignment: data.upcomingAssignment
      ? assignmentView(data.upcomingAssignment, [], null, data.timeZone)
      : null,
    request: request
      ? {
          id: request.id,
          status: request.status.toLowerCase(),
          submittedOn: submittedDateLabel(request.submittedOn, data.timeZone),
          service: request.service ? serviceLabel(request.service) : null,
          effectiveFrom: dateLabel(request.effectiveFrom),
          route: request.routeName,
          pickupStop: request.pickupStopName,
          dropStop: request.dropStopName,
          estimatedFare: data.canViewFinance ? fareView(request.estimate) : null,
        }
      : null,
    history: historyEntries
      .sort((left, right) => right.sortDate.localeCompare(left.sortDate))
      .map(({ entry }) => entry),
    attention: attention.length
      ? attention
      : data.assignment && data.canViewFinance && data.canViewAttendance
        ? []
        : undefined,
  };
}
