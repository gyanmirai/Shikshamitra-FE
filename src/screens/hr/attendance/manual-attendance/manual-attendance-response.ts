import { toAttendanceTableTimeValue } from './attendance-clock';

export const TAKE_ATTENDANCE_STATUS = {
  NotMarked: 0,
  Present: 1,
  Absent: 2,
  HalfDay: 3,
  OnLeave: 4,
} as const;

export const MANUAL_ATTENDANCE_UI_STATUS = {
  Present: 'Present',
  HalfDay: 'HalfDay',
  Absent: 'Absent',
  Pending: 'Pending',
  OnLeave: 'OnLeave',
} as const;

export type ManualAttendanceUiStatus =
  (typeof MANUAL_ATTENDANCE_UI_STATUS)[keyof typeof MANUAL_ATTENDANCE_UI_STATUS];

export type ManualAttendanceStatusWire = 'PRESENT' | 'HALF_DAY' | 'ABSENT' | 'NOT_MARKED';
export type ManualAttendanceApiDayResponse = {
  isDayLocked?: boolean;
  isHoliday?: boolean;
  holidayName?: string | null;
  holidayReason?: string | null;
  captureMode?: 'manual_status' | 'manual_with_time' | 'integrated';
  items?: ManualAttendanceApiEmployeeRow[];
};

export type ManualAttendanceApiEmployeeRow = {
  employeeId: string;
  isTeaching?: boolean;
  fullName?: string;
  employeeCode?: string;
  department?: string;
  dateIso?: string;
  inTime?: string | null;
  outTime?: string | null;
  schoolLocalTimeIn?: string | null;
  schoolLocalTimeOut?: string | null;
  shiftStartTime?: string | null;
  shiftEndTime?: string | null;
  remarks?: string | null;
  warnings?: string[];
  errors?: string[];
  isHoliday?: boolean;
  holidayName?: string | null;
  holidayReason?: string | null;
  holidayWorkReason?: string | null;
  isApprovedLeave?: boolean;
  isOwnAttendance?: boolean;
  canEditOwnAttendance?: boolean;
  approvedLeaveId?: string | null;
  approvedLeaveKind?: string | null;
  approvedLeaveLabel?: string | null;
  approvedExpectedWorkStart?: string | null;
  approvedExpectedWorkEnd?: string | null;
  hasApprovedShiftRelativeHalfDay?: boolean;
  hasSavedAttendance?: boolean;
  requiresExplicitPunchEdit?: boolean;
  manualCorrectionBlocked?: boolean;
  captureMode?: 'manual_status' | 'manual_with_time' | 'integrated';
  source?: string | null;
  status?: number;
};

const savedPunchDisplay = (
  legacy?: string | null,
  schoolClock?: string | null,
  explicit?: boolean
) => (explicit && schoolClock ? schoolClock : toAttendanceTableTimeValue(legacy));

export const isTimeBasedCaptureMode = (
  captureMode?: ManualAttendanceApiEmployeeRow['captureMode']
) => captureMode === 'manual_with_time' || captureMode === 'integrated';
export const mapTakeAttendanceStatusToUi = (status?: number): ManualAttendanceUiStatus => {
  if (status === TAKE_ATTENDANCE_STATUS.Present) return MANUAL_ATTENDANCE_UI_STATUS.Present;
  if (status === TAKE_ATTENDANCE_STATUS.HalfDay) return MANUAL_ATTENDANCE_UI_STATUS.HalfDay;
  if (status === TAKE_ATTENDANCE_STATUS.Absent) return MANUAL_ATTENDANCE_UI_STATUS.Absent;
  if (status === TAKE_ATTENDANCE_STATUS.OnLeave) return MANUAL_ATTENDANCE_UI_STATUS.OnLeave;
  return MANUAL_ATTENDANCE_UI_STATUS.Pending;
};

export const mapManualAttendanceStatusToWire = (
  status?: ManualAttendanceUiStatus | string
): ManualAttendanceStatusWire | null => {
  if (status === MANUAL_ATTENDANCE_UI_STATUS.Present) return 'PRESENT';
  if (status === MANUAL_ATTENDANCE_UI_STATUS.HalfDay) return 'HALF_DAY';
  if (status === MANUAL_ATTENDANCE_UI_STATUS.Absent) return 'ABSENT';
  return null;
};

export const mapManualAttendanceDayResponseToRows = (
  data?: ManualAttendanceApiDayResponse | null
) =>
  (data?.items ?? []).map((item) => {
    const timeIn = savedPunchDisplay(
      item.inTime,
      item.schoolLocalTimeIn,
      item.requiresExplicitPunchEdit
    );
    const timeOut = savedPunchDisplay(
      item.outTime,
      item.schoolLocalTimeOut,
      item.requiresExplicitPunchEdit
    );
    const status = mapTakeAttendanceStatusToUi(item.status);
    return {
      id: item.employeeId,
      employeeId: item.employeeId,
      isTeaching: item.isTeaching === true,
      fullName: item.fullName,
      employeeCode: item.employeeCode,
      department: item.department,
      dateIso: item.dateIso,
      timeIn,
      timeOut,
      ...((item.hasSavedAttendance || item.requiresExplicitPunchEdit) && {
        savedTimeIn: timeIn,
        savedTimeOut: timeOut,
      }),
      ...((item.requiresExplicitPunchEdit ||
        isTimeBasedCaptureMode(item.captureMode ?? data?.captureMode)) && {
        requiresExplicitPunchEdit: true,
      }),
      shiftStartTime: item.shiftStartTime,
      shiftEndTime: item.shiftEndTime,
      remarks: item.remarks || '',
      warnings: item.warnings || [],
      errors: item.errors || [],
      // A school holiday can be a working day in some staff calendars, so only the row decides.
      isHoliday: item.isHoliday || false,
      holidayName: item.holidayName,
      holidayReason: item.holidayReason,
      holidayWorkReason: item.holidayWorkReason || '',
      savedHolidayWorkReason: item.holidayWorkReason || '',
      isApprovedLeave: item.isApprovedLeave || false,
      isOwnAttendance: Boolean(item.isOwnAttendance),
      canEditOwnAttendance: Boolean(item.canEditOwnAttendance),
      ...(item.manualCorrectionBlocked && { manualCorrectionBlocked: true }),
      approvedLeaveId: item.approvedLeaveId,
      approvedLeaveKind: item.approvedLeaveKind,
      approvedLeaveLabel: item.approvedLeaveLabel,
      ...(item.hasSavedAttendance && { hasSavedAttendance: true }),
      ...(item.hasApprovedShiftRelativeHalfDay && {
        hasApprovedShiftRelativeHalfDay: true,
        approvedExpectedWorkStart: item.approvedExpectedWorkStart,
        approvedExpectedWorkEnd: item.approvedExpectedWorkEnd,
      }),
      captureMode: item.captureMode || data?.captureMode || 'integrated',
      source:
        item.source ||
        (item.status === TAKE_ATTENDANCE_STATUS.OnLeave ? 'approved_leave' : 'manual'),
      status,
      savedStatus: status,
    };
  });
