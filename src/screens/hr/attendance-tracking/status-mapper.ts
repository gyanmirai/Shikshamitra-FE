export const ATTENDANCE_TRACKING_STATUS = {
  Present: 0,
  Absent: 1,
  HalfDay: 2,
  RejectedLeave: 3,
  NotMarked: 4,
  Holiday: 5,
  ApprovedLeave: 6,
  ApprovedHalfDayLeave: 7,
  OutsideEmployment: 8,
  WeeklyOff: 9,
} as const;

export const ATTENDANCE_TRACKING_FILTERS = [
  { value: 'PRESENT', label: 'Present', color: 'success' },
  { value: 'ABSENT', label: 'Absent', color: 'error' },
  { value: 'HALF_DAY', label: 'Half Day', color: 'info' },
  { value: 'REJECTED_LEAVE', label: 'Rejected Leave', color: 'warning' },
] as const;

export const getAttendanceTrackingStatusLabel = (status?: number) => {
  switch (Number(status)) {
    case ATTENDANCE_TRACKING_STATUS.Present:
      return 'Present';
    case ATTENDANCE_TRACKING_STATUS.Absent:
      return 'Absent';
    case ATTENDANCE_TRACKING_STATUS.HalfDay:
      return 'Half Day';
    case ATTENDANCE_TRACKING_STATUS.RejectedLeave:
      return 'Rejected Leave';
    case ATTENDANCE_TRACKING_STATUS.NotMarked:
      return 'Not marked';
    case ATTENDANCE_TRACKING_STATUS.Holiday:
      return 'Holiday';
    case ATTENDANCE_TRACKING_STATUS.ApprovedLeave:
      return 'Approved leave';
    case ATTENDANCE_TRACKING_STATUS.ApprovedHalfDayLeave:
      return 'Approved half-day leave';
    case ATTENDANCE_TRACKING_STATUS.OutsideEmployment:
      return 'Outside employment';
    case ATTENDANCE_TRACKING_STATUS.WeeklyOff:
      return 'Weekly off';
    default:
      return 'Unknown';
  }
};

export type AttendanceRegisterStatusValue =
  | 'NotMarked'
  | 'Present'
  | 'HalfDay'
  | 'Absent'
  | 'HalfDayLeave'
  | 'FullDayLeave'
  | number
  | string
  | null
  | undefined;

export type AttendanceRegisterMissingPunchRow = {
  status: AttendanceRegisterStatusValue;
  captureMode?: 'manual_status' | 'manual_with_time' | 'integrated' | string | null;
  inTime?: string | null;
  outTime?: string | null;
};

export const normalizeAttendanceRegisterStatus = (
  value: AttendanceRegisterStatusValue
): 'NotMarked' | 'Present' | 'HalfDay' | 'Absent' => {
  if (value === 1 || value === 'Present') return 'Present';
  if (value === 2 || value === 'HalfDay' || value === 'HalfDayLeave') return 'HalfDay';
  if (value === 3 || value === 'Absent' || value === 'FullDayLeave') return 'Absent';
  return 'NotMarked';
};

export const isRegisterMissingPunch = (row: AttendanceRegisterMissingPunchRow) =>
  normalizeAttendanceRegisterStatus(row.status) === 'Present' &&
  row.captureMode !== 'manual_status' &&
  (!row.inTime || !row.outTime);
