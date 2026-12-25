import dayjs from 'dayjs';

export type RegisterStatus =
  'NotMarked' | 'Present' | 'HalfDay' | 'Absent' | 'HalfDayLeave' | 'FullDayLeave';

export type AttendanceRegisterTiming = {
  scheduledStart?: string | null;
  scheduledEnd?: string | null;
  expectedStart?: string | null;
  expectedEnd?: string | null;
  approvedLeaveStart?: string | null;
  approvedLeaveEnd?: string | null;
  schoolLocalTimeIn?: string | null;
  schoolLocalTimeOut?: string | null;
  elapsedPunchSeconds?: number | null;
  coveredScheduledSeconds?: number | null;
  uncoveredStartSeconds?: number | null;
  uncoveredEndSeconds?: number | null;
  countedLateSeconds?: number | null;
  countedEarlySeconds?: number | null;
  countedMissedSeconds?: number | null;
  reason: string;
  earlyExitState: 'enabled' | 'disabled' | 'unavailable';
  attendanceCoverageReviewRequired: boolean;
};

export const formatRegisterDuration = (seconds?: number | null) => {
  if (seconds == null) return '-';
  const micros = Math.round(seconds * 1_000_000);
  const whole = Math.floor(micros / 1_000_000);
  const fraction = String(micros % 1_000_000).padStart(6, '0').replace(/0+$/, '');
  const clock = [Math.floor(whole / 3600), Math.floor(whole / 60) % 60, whole % 60]
    .map((unit) => String(unit).padStart(2, '0'))
    .join(':');
  return fraction ? `${clock}.${fraction}` : clock;
};

export type AttendanceRegisterRow = {
  attendanceId?: string | null;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  department?: string | null;
  employeeGroup?: string | null;
  educationMediumStageId?: string | null;
  educationMediumStageName?: string | null;
  attendanceDate: string;
  payrollMonth: string;
  inTime?: string | null;
  outTime?: string | null;
  hoursWorked?: string | null;
  timing?: AttendanceRegisterTiming | null;
  requiresExplicitPunchEdit?: boolean;
  remarks?: string | null;
  captureMode?: 'manual_status' | 'manual_with_time' | 'integrated';
  source?: string | null;
  status: RegisterStatus | number;
  isMarked?: boolean;
  isDayLocked: boolean;
  isPayrollLocked: boolean;
  isHoliday?: boolean;
  workedOnHoliday?: boolean;
  holidayName?: string | null;
  holidayReason?: string | null;
  canEdit: boolean;
  lockReason?: string | null;
};

export type GroupedAttendanceRegisterRow = {
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  department?: string | null;
  employeeGroup?: string | null;
  educationMediumStageId?: string | null;
  educationMediumStageName?: string | null;
  roleId?: string | null;
  recordedDays: number;
  present: number;
  halfDay: number;
  absent: number;
  editable: number;
  locked: number;
  missingPunch: number;
  holiday?: number;
  hasExceptions: boolean;
  days: AttendanceRegisterRow[];
};

export const STATUS_OPTIONS = [
  { label: 'Present', value: 'Present', wire: 'PRESENT', color: 'success' },
  {
    label: 'Half day',
    value: 'HalfDayLeave',
    wire: 'HALF_DAY',
    color: 'warning',
  },
  { label: 'Absent', value: 'FullDayLeave', wire: 'ABSENT', color: 'error' },
] as const;

const REGISTER_STATUS_OPTIONS = [
  { label: 'Not marked', value: 'NotMarked', color: 'default' },
  { label: 'Present', value: 'Present', color: 'success' },
  { label: 'Half day', value: 'HalfDay', color: 'warning' },
  { label: 'Absent', value: 'Absent', color: 'error' },
] as const;

export const normalizeStatus = (
  value: RegisterStatus | number | string | null | undefined
): RegisterStatus => {
  if (value === 1 || value === 'Present') return 'Present';
  if (value === 2 || value === 'HalfDay' || value === 'HalfDayLeave') return 'HalfDay';
  if (value === 3 || value === 'Absent' || value === 'FullDayLeave') return 'Absent';
  return 'NotMarked';
};

export const labelize = (value?: string | null) =>
  value ? value.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase()) : '-';

export const statusMeta = (value: RegisterStatus | number | string) =>
  REGISTER_STATUS_OPTIONS.find((item) => item.value === normalizeStatus(value)) ||
  REGISTER_STATUS_OPTIONS[0];

export const toEditableStatus = (value: RegisterStatus | number | string): RegisterStatus => {
  const normalized = normalizeStatus(value);
  if (normalized === 'HalfDay') return 'HalfDayLeave';
  if (normalized === 'Absent') return 'FullDayLeave';
  return normalized === 'Present' ? 'Present' : 'FullDayLeave';
};

export const editableStatusMeta = (value: RegisterStatus) =>
  STATUS_OPTIONS.find((item) => item.value === value) || STATUS_OPTIONS[2];

export const toTimeValue = (value?: string | null) => {
  if (!value) return '';

  const isoTimeMatch = value.match(/T(\d{2}:\d{2}:\d{2})/);
  if (isoTimeMatch?.[1]) {
    return dayjs(isoTimeMatch[1], 'HH:mm:ss', true).format('HH:mm');
  }

  const parsed = dayjs(
    value,
    ['HH:mm:ss', 'HH:mm', 'YYYY-MM-DDTHH:mm:ss', 'YYYY-MM-DDTHH:mm:ss[Z]'],
    true
  );
  if (parsed.isValid()) return parsed.format('HH:mm');

  const fallback = dayjs(value);
  return fallback.isValid() ? fallback.format('HH:mm') : '';
};

export const toWireTime = (time?: string) => {
  if (!time) return null;

  const parsed = dayjs(time, ['HH:mm', 'HH:mm:ss'], true);
  return parsed.isValid() ? parsed.format('HH:mm:ss') : null;
};

export type AttendanceDraft = {
  status: RegisterStatus;
  inTime: string;
  outTime: string;
  remarks: string;
  reason: string;
  inPunchOperation?: PunchOperation;
  outPunchOperation?: PunchOperation;
};

export type PunchOperation = 'keep' | 'replace' | 'clear';
export const getDayIdentifier = (day: AttendanceRegisterRow) =>
  day.attendanceId || `${day.employeeId}_${day.attendanceDate}`;

export function getDayLockLabel(
  row: Pick<AttendanceRegisterRow, 'isHoliday' | 'status' | 'isMarked' | 'canEdit'>
) {
  if (row.isHoliday) return 'Holiday';
  if (normalizeStatus(row.status) === 'NotMarked' || !row.isMarked) return 'Not marked';
  return row.canEdit ? 'Editable' : 'Locked';
}
