import type { AttendanceTrip, AttendanceRider } from 'src/redux/transport/attendance-api';

import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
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
      message: 'Select an academic medium that belongs to the selected academic year.',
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
  if (rider.didNotRideReason) return 'Did not ride';
  return isBoarding ? 'Unmarked' : 'Awaiting boarding';
}

export const riderStatusColors = {
  'Dropped off': 'success',
  Boarded: 'info',
  'Did not ride': 'default',
  Unmarked: 'default',
  'Awaiting boarding': 'default',
} as const;

export function attendanceTime(value?: string | null) {
  return value?.slice(0, 5);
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
