import type {
  AttendanceMark,
  AttendanceTrip,
  AttendanceRider,
} from 'src/redux/transport/attendance-api';

import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { formatWallClockTime } from 'src/utils/time-of-day';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';

dayjs.extend(utc);
dayjs.extend(timezone);

export const attendanceTripLabels: Record<AttendanceTrip['status'], string> = {
  Scheduled: 'Scheduled',
  InProgress: 'In progress',
  Completed: 'Completed',
};

export function attendanceError(error: unknown, readFallback?: string) {
  const status = (error as { status?: unknown } | null)?.status;
  const { errorCode } = parseApiProblemDetail(error);
  if (errorCode === 'TR:Attendance:110002') {
    return {
      refresh: true,
      message: 'Resolve all attendance exceptions and confirm everyone has left the bus.',
    };
  }
  if (errorCode === 'TR:Attendance:110003') {
    return {
      refresh: false,
      message: 'Check the published trip times and stops in Routes. All stops must be active.',
    };
  }
  if (errorCode === 'TR:Attendance:110004') {
    return {
      refresh: false,
      message: 'Select an valid academic year.',
    };
  }
  if (status === 409) {
    return {
      refresh: true,
      message: 'This trip was updated. Check the refreshed attendance and try again.',
    };
  }
  if (status === 400) {
    return {
      refresh: false,
      message: readFallback ?? 'Check the attendance action and any required fields.',
    };
  }
  return {
    refresh: true,
    message: readFallback ?? 'Attendance could not be saved. Check the trip before trying again.',
  };
}

export function attendanceCounts(riders: AttendanceRider[]) {
  const boarded = riders.filter((rider) => rider.boardedAt).length;
  const dropped = riders.filter((rider) => rider.droppedAt).length;
  const skipped = riders.filter((rider) => rider.didNotRideReason).length;
  const flagged = riders.filter((rider) => rider.flagReason).length;
  return {
    expected: riders.length,
    boarded,
    dropped,
    skipped,
    flagged,
    onBoard: boarded - dropped,
    unmarked: riders.length - boarded - skipped,
  };
}

export function riderStatus(rider: AttendanceRider, isBoarding: boolean) {
  if (rider.droppedAt) return 'Dropped off';
  if (rider.boardedAt) return 'Boarded';
  if (rider.didNotRideReason) return 'Absent';
  return isBoarding ? 'Unmarked' : 'Awaiting boarding';
}

export const riderStatusColors = {
  'Dropped off': 'success',
  Boarded: 'info',
  Absent: 'error',
  Unmarked: 'default',
  'Awaiting boarding': 'default',
} as const;

type AttendanceActionState = {
  mark: AttendanceMark;
  disabledReason?: string;
};

function primaryAttendanceAction(
  rider: AttendanceRider,
  isBoarding: boolean
): AttendanceActionState {
  if (isBoarding) {
    if (rider.didNotRideReason) return { mark: 'UndoDidNotRide' };
    if (rider.boardedAt) {
      return {
        mark: 'UndoBoarding',
        disabledReason: rider.droppedAt ? 'Undo drop-off before undoing boarding.' : undefined,
      };
    }
    return { mark: 'Board' };
  }

  if (rider.droppedAt) return { mark: 'UndoDropOff' };
  if (rider.didNotRideReason) {
    return { mark: 'DropOff', disabledReason: 'Student is marked absent.' };
  }
  return {
    mark: 'DropOff',
    disabledReason: !rider.boardedAt ? 'Mark boarding before drop-off.' : undefined,
  };
}

export function attendanceRowActions(rider: AttendanceRider, isBoarding: boolean) {
  let absentDisabledReason: string | undefined;
  if (rider.boardedAt) absentDisabledReason = 'Mark absent unavailable after boarding.';
  else if (rider.didNotRideReason) absentDisabledReason = 'Student is already marked absent.';
  else if (!isBoarding) absentDisabledReason = 'Mark absent at the boarding stop.';

  const actions: (AttendanceActionState & { id: string })[] = [
    { id: 'attendance-primary', ...primaryAttendanceAction(rider, isBoarding) },
    { id: 'attendance-absent', mark: 'DidNotRide', disabledReason: absentDisabledReason },
    { id: 'attendance-exceptions', mark: rider.flagReason ? 'ClearFlag' : 'Flag' },
  ];
  return actions;
}

export function attendanceTime(value?: string | null) {
  return value ? formatWallClockTime(value) : undefined;
}

export function attendanceTimeZone(timeZone: string) {
  try {
    return new Intl.DateTimeFormat(undefined, { timeZone }).resolvedOptions().timeZone;
  } catch {
    return 'UTC';
  }
}

export function eventTime(value: string | null, timeZone: string) {
  const timestamp = value ? dayjs(value) : null;
  return timestamp?.isValid() ? timestamp.tz(timeZone).format('DD/MM/YYYY HH:mm') : null;
}
