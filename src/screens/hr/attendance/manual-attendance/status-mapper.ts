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

export const MANUAL_ATTENDANCE_STATUS_FILTER_OPTIONS = [
  { label: 'Present', value: MANUAL_ATTENDANCE_UI_STATUS.Present },
  { label: 'Half Day', value: MANUAL_ATTENDANCE_UI_STATUS.HalfDay },
  { label: 'Absent', value: MANUAL_ATTENDANCE_UI_STATUS.Absent },
  { label: 'On Leave', value: MANUAL_ATTENDANCE_UI_STATUS.OnLeave },
  { label: 'Pending', value: MANUAL_ATTENDANCE_UI_STATUS.Pending },
];

export const APPROVED_LEAVE_EDIT_REASON =
  'Approved leave cannot be changed here. Update the leave request first.';

export type ManualAttendanceUiStatus =
  (typeof MANUAL_ATTENDANCE_UI_STATUS)[keyof typeof MANUAL_ATTENDANCE_UI_STATUS];

export type ManualAttendanceStatusWire = 'PRESENT' | 'HALF_DAY' | 'ABSENT' | 'NOT_MARKED';

type ManualAttendanceTimeStatus =
  | typeof MANUAL_ATTENDANCE_UI_STATUS.Present
  | typeof MANUAL_ATTENDANCE_UI_STATUS.HalfDay;

export type ManualAttendanceTimeSnapshot = {
  timeIn: string;
  timeOut: string;
};

export type ManualAttendanceSaveRow = {
  id?: string;
  employeeId?: string;
  status?: ManualAttendanceUiStatus | string;
  isApprovedLeave?: boolean;
  hasApprovedShiftRelativeHalfDay?: boolean;
  hasSavedAttendance?: boolean;
  requiresExplicitPunchEdit?: boolean;
  savedTimeIn?: string;
  savedTimeOut?: string;
  savedStatus?: ManualAttendanceUiStatus | string;
  warnings?: string[];
  captureMode?: 'manual_status' | 'manual_with_time' | 'integrated';
  timeIn?: string;
  timeOut?: string;
  remarks?: string;
  timeByStatus?: Partial<Record<ManualAttendanceTimeStatus, ManualAttendanceTimeSnapshot>>;
};

export type ManualAttendanceShiftTimeRow = ManualAttendanceSaveRow & {
  shiftStartTime?: string | null;
  shiftEndTime?: string | null;
};

export type ManualAttendanceTimeValidationIssue<TRow extends ManualAttendanceShiftTimeRow> = {
  row: TRow;
  missingShiftTime: boolean;
  invalidShiftTime: boolean;
  missingAttendanceTime: boolean;
  missingAttendanceStatus?: true;
};

export type ManualAttendanceBulkStatusDisabledState = {
  isLocked?: boolean;
  isHoliday?: boolean;
  isFutureDate?: boolean;
  isOutsideAcademicYear?: boolean;
};

export type ManualAttendanceDayActionState = {
  hasDate?: boolean;
  hasCurrentData?: boolean;
  isLoading?: boolean;
  isFetching?: boolean;
  isError?: boolean;
};

export type ManualAttendanceApiDayResponse = {
  canonicalPunchWritesEnabled?: boolean;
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
  isApprovedLeave?: boolean;
  approvedLeaveId?: string | null;
  approvedLeaveKind?: string | null;
  approvedLeaveLabel?: string | null;
  approvedExpectedWorkStart?: string | null;
  approvedExpectedWorkEnd?: string | null;
  hasApprovedShiftRelativeHalfDay?: boolean;
  hasSavedAttendance?: boolean;
  requiresExplicitPunchEdit?: boolean;
  captureMode?: 'manual_status' | 'manual_with_time' | 'integrated';
  source?: string | null;
  status?: number;
};

const savedPunchDisplay = (
  legacy?: string | null,
  schoolClock?: string | null,
  explicit?: boolean
) => (explicit && schoolClock ? schoolClock : toAttendanceTableTimeValue(legacy));

export const canEditManualAttendanceRow = (row: ManualAttendanceSaveRow) =>
  row.hasApprovedShiftRelativeHalfDay ||
  (!row.isApprovedLeave && row.status !== MANUAL_ATTENDANCE_UI_STATUS.OnLeave);

export const mapManualAttendanceDayResponseToRows = (
  data?: ManualAttendanceApiDayResponse | null
) =>
  (data?.items ?? []).map((item) => ({
    id: item.employeeId,
    employeeId: item.employeeId,
    isTeaching: item.isTeaching === true,
    fullName: item.fullName,
    employeeCode: item.employeeCode,
    department: item.department,
    dateIso: item.dateIso,
    timeIn: savedPunchDisplay(item.inTime, item.schoolLocalTimeIn, item.requiresExplicitPunchEdit),
    timeOut: savedPunchDisplay(item.outTime, item.schoolLocalTimeOut, item.requiresExplicitPunchEdit),
    ...((item.hasSavedAttendance || item.requiresExplicitPunchEdit) && {
      savedTimeIn: savedPunchDisplay(item.inTime, item.schoolLocalTimeIn, item.requiresExplicitPunchEdit),
      savedTimeOut: savedPunchDisplay(item.outTime, item.schoolLocalTimeOut, item.requiresExplicitPunchEdit),
    }),
    ...((item.requiresExplicitPunchEdit ||
      (data?.canonicalPunchWritesEnabled && item.captureMode !== 'manual_status')) && {
      requiresExplicitPunchEdit: true,
    }),
    shiftStartTime: item.shiftStartTime,
    shiftEndTime: item.shiftEndTime,
    remarks: item.remarks || '',
    warnings: item.warnings || [],
    errors: item.errors || [],
    isHoliday: item.isHoliday || data?.isHoliday || false,
    holidayName: item.holidayName || data?.holidayName,
    holidayReason: item.holidayReason || data?.holidayReason,
    isApprovedLeave: item.isApprovedLeave || false,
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
      item.source || (item.status === TAKE_ATTENDANCE_STATUS.OnLeave ? 'approved_leave' : 'manual'),
    status: mapTakeAttendanceStatusToUi(item.status),
    savedStatus: mapTakeAttendanceStatusToUi(item.status),
  }));

export const applyManualAttendanceStatusDefaults = <TRow extends ManualAttendanceShiftTimeRow>(
  row: TRow,
  status: ManualAttendanceUiStatus
): TRow => {
  if (row.requiresExplicitPunchEdit) {
    const clearPunches =
      row.captureMode === 'manual_status' || status === MANUAL_ATTENDANCE_UI_STATUS.Absent;
    return clearPunches ? { ...row, status, timeIn: '', timeOut: '' } : { ...row, status };
  }
  if (row.captureMode === 'manual_status') {
    return { ...row, status, timeIn: '', timeOut: '' };
  }

  if (!isTimeBasedCaptureMode(row.captureMode)) {
    return { ...row, status };
  }

  const rowWithRememberedTime = rememberCurrentAttendanceTime(row);

  if (status === MANUAL_ATTENDANCE_UI_STATUS.Pending) {
    return { ...rowWithRememberedTime, status, timeIn: '', timeOut: '' };
  }

  if (status === MANUAL_ATTENDANCE_UI_STATUS.Absent) {
    return {
      ...rowWithRememberedTime,
      status,
      timeIn: '00:00',
      timeOut: '00:00',
    };
  }

  const shiftStart = toAttendanceTableTimeValue(row.shiftStartTime);
  const shiftEnd = toAttendanceTableTimeValue(row.shiftEndTime);
  if (!isValidShiftRange(shiftStart, shiftEnd)) {
    return { ...rowWithRememberedTime, status, timeIn: '', timeOut: '' };
  }

  const rememberedTime =
    status === MANUAL_ATTENDANCE_UI_STATUS.Present || status === MANUAL_ATTENDANCE_UI_STATUS.HalfDay
      ? rowWithRememberedTime.timeByStatus?.[status]
      : undefined;

  if (status === MANUAL_ATTENDANCE_UI_STATUS.Present) {
    return {
      ...rowWithRememberedTime,
      status,
      timeIn: toAttendanceTableTimeValue(rememberedTime?.timeIn) || shiftStart,
      timeOut: toAttendanceTableTimeValue(rememberedTime?.timeOut) || shiftEnd,
    };
  }

  if (status === MANUAL_ATTENDANCE_UI_STATUS.HalfDay) {
    return {
      ...rowWithRememberedTime,
      status,
      timeIn: toAttendanceTableTimeValue(rememberedTime?.timeIn) || shiftStart,
      timeOut:
        toAttendanceTableTimeValue(rememberedTime?.timeOut) ||
        calculateShiftMidpoint(shiftStart, shiftEnd)!,
    };
  }

  return { ...rowWithRememberedTime, status };
};

const rememberCurrentAttendanceTime = <TRow extends ManualAttendanceShiftTimeRow>(
  row: TRow
): TRow => {
  if (
    row.status !== MANUAL_ATTENDANCE_UI_STATUS.Present &&
    row.status !== MANUAL_ATTENDANCE_UI_STATUS.HalfDay
  ) {
    return row;
  }

  const timeIn = toAttendanceTableTimeValue(row.timeIn);
  const timeOut = toAttendanceTableTimeValue(row.timeOut);
  if (!timeIn && !timeOut) {
    return row;
  }

  return {
    ...row,
    timeByStatus: {
      ...row.timeByStatus,
      [row.status]: { timeIn, timeOut },
    },
  };
};

export const restoreManualAttendanceRows = <TRow extends ManualAttendanceSaveRow>(
  originalRows: TRow[]
): TRow[] =>
  originalRows.map((row) => ({
    ...row,
    warnings: row.warnings ? [...row.warnings] : row.warnings,
    timeByStatus: row.timeByStatus
      ? Object.fromEntries(
          Object.entries(row.timeByStatus).map(([status, time]) => [
            status,
            time ? { ...time } : time,
          ])
        )
      : row.timeByStatus,
  })) as TRow[];

const isManualAttendanceRemarksOnly = (row: ManualAttendanceSaveRow) =>
  row.hasSavedAttendance && row.status === row.savedStatus &&
  (row.timeIn || '') === (row.savedTimeIn || '') && (row.timeOut || '') === (row.savedTimeOut || '');

export const normalizeManualAttendanceRowsForSave = <TRow extends ManualAttendanceShiftTimeRow>(
  rows: TRow[]
): TRow[] =>
  rows.map((row) => {
    if (row.requiresExplicitPunchEdit || isManualAttendanceRemarksOnly(row)) return row;

    if (row.status === MANUAL_ATTENDANCE_UI_STATUS.Absent) {
      return applyManualAttendanceStatusDefaults(row, row.status);
    }

    if (
      (row.status === MANUAL_ATTENDANCE_UI_STATUS.Present ||
        row.status === MANUAL_ATTENDANCE_UI_STATUS.HalfDay) &&
      (!toAttendanceWireTime(row.timeIn) || !toAttendanceWireTime(row.timeOut))
    ) {
      const defaulted = applyManualAttendanceStatusDefaults(row, row.status);

      return {
        ...defaulted,
        timeIn: toAttendanceWireTime(row.timeIn) ? row.timeIn : defaulted.timeIn,
        timeOut: toAttendanceWireTime(row.timeOut) ? row.timeOut : defaulted.timeOut,
      };
    }

    return row;
  });

export const getTimeBasedAttendanceTimeIssues = <TRow extends ManualAttendanceShiftTimeRow>(
  rows: TRow[]
): ManualAttendanceTimeValidationIssue<TRow>[] =>
  rows.flatMap((row) => {
    if (isManualAttendanceRemarksOnly(row)) return [];

    if (row.requiresExplicitPunchEdit && !mapManualAttendanceStatusToWire(row.status) && (
      (row.timeIn || '') !== (row.savedTimeIn || '') ||
      (row.timeOut || '') !== (row.savedTimeOut || '')
    )) {
      return [{ row, missingAttendanceStatus: true, missingShiftTime: false,
        invalidShiftTime: false, missingAttendanceTime: false }];
    }
    const needsTime =
      !row.requiresExplicitPunchEdit && isTimeBasedCaptureMode(row.captureMode) &&
      (row.status === MANUAL_ATTENDANCE_UI_STATUS.Present ||
        row.status === MANUAL_ATTENDANCE_UI_STATUS.HalfDay);

    if (!needsTime) {
      return [];
    }

    const shiftStart = toAttendanceTableTimeValue(row.shiftStartTime);
    const shiftEnd = toAttendanceTableTimeValue(row.shiftEndTime);
    const invalidShiftTime = Boolean(
      shiftStart && shiftEnd && !isValidShiftRange(shiftStart, shiftEnd)
    );
    const timeIn = toAttendanceWireTime(row.timeIn);
    const timeOut = toAttendanceWireTime(row.timeOut);
    const issue = {
      row,
      missingShiftTime: !shiftStart || !shiftEnd,
      invalidShiftTime,
      missingAttendanceTime: !timeIn || !timeOut,
    };

    return issue.missingShiftTime || issue.invalidShiftTime || issue.missingAttendanceTime
      ? [issue]
      : [];
  });

export const isManualAttendanceRowDirty = (
  row: ManualAttendanceSaveRow,
  original?: ManualAttendanceSaveRow | null
) => {
  if (!original) return true;

  return (
    row.status !== original.status ||
    (row.remarks || '') !== (original.remarks || '') ||
    (row.timeIn || '') !== (original.timeIn || '') ||
    (row.timeOut || '') !== (original.timeOut || '')
  );
};

export const getDirtyManualAttendanceRows = <TRow extends ManualAttendanceSaveRow>(
  rows: TRow[],
  originalRows: ManualAttendanceSaveRow[]
) => {
  const originalsByStaff = new Map(originalRows.map((row) => [row.employeeId || row.id, row]));
  return rows.filter((row) =>
    isManualAttendanceRowDirty(row, originalsByStaff.get(row.employeeId || row.id))
  );
};

export const reapplyManualAttendanceDraft = <TRow extends ManualAttendanceSaveRow>(
  updated: TRow[],
  drafts: TRow[],
  originals: TRow[]
): TRow[] => {
  const draftByEmployee = new Map(drafts.map((row) => [row.employeeId || row.id, row]));
  const originalByEmployee = new Map(originals.map((row) => [row.employeeId || row.id, row]));
  return updated.map((row) => {
    const key = row.employeeId || row.id;
    const original = originalByEmployee.get(key);
    const draft = draftByEmployee.get(key);
    if (!original || !draft || !canEditManualAttendanceRow(row)) return row;
    return {
      ...row,
      ...(draft.status !== original.status && { status: draft.status }),
      ...(draft.timeIn !== original.timeIn && { timeIn: draft.timeIn }),
      ...(draft.timeOut !== original.timeOut && { timeOut: draft.timeOut }),
      ...(draft.remarks !== original.remarks && { remarks: draft.remarks }),
    };
  });
};

export const toAttendanceTableTimeValue = (value?: string | null) => {
  if (!value) return '';

  // Preserve API clock time and avoid timezone shifts on ISO values.
  const isoTimeMatch = value.match(/T(\d{2}:\d{2}:\d{2})/);
  if (isoTimeMatch?.[1]) {
    return toClockTimeValue(isoTimeMatch[1]);
  }

  const clockTime = toClockTimeValue(value);
  if (clockTime) return clockTime;

  const fallbackDate = new Date(value);
  if (!Number.isNaN(fallbackDate.getTime())) {
    const hours = `${fallbackDate.getHours()}`.padStart(2, '0');
    const minutes = `${fallbackDate.getMinutes()}`.padStart(2, '0');
    return `${hours}:${minutes}`;
  }

  return '';
};

export const toAttendanceWireTime = (value?: string | null) => {
  if (!value) return null;
  const clockTime = toClockTimeValue(value);
  return clockTime ? `${clockTime}:00` : null;
};

const isTimeBasedCaptureMode = (captureMode?: ManualAttendanceSaveRow['captureMode']) =>
  captureMode === 'manual_with_time' || captureMode === 'integrated';

const calculateShiftMidpoint = (shiftStart: string, shiftEnd: string) => {
  if (!isValidShiftRange(shiftStart, shiftEnd)) {
    return null;
  }

  const startMinutes = toMinutes(shiftStart);
  const endMinutes = toMinutes(shiftEnd);

  return toTimeValue(Math.floor((startMinutes + endMinutes) / 2));
};

const isValidShiftRange = (shiftStart: string, shiftEnd: string) =>
  Boolean(shiftStart && shiftEnd) &&
  Number.isFinite(toMinutes(shiftStart)) &&
  Number.isFinite(toMinutes(shiftEnd)) &&
  toMinutes(shiftEnd) > toMinutes(shiftStart);

const toMinutes = (value: string) => {
  const clockTime = toClockTimeValue(value);
  if (!clockTime) return Number.NaN;

  const [hours, minutes] = clockTime.split(':').map(Number);
  return hours * 60 + minutes;
};

const toTimeValue = (minutesOfDay: number) => {
  const hours = `${Math.floor(minutesOfDay / 60)}`.padStart(2, '0');
  const minutes = `${minutesOfDay % 60}`.padStart(2, '0');
  return `${hours}:${minutes}`;
};

const toClockTimeValue = (value: string) => {
  const parsed = value.match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!parsed) return '';

  const [, hoursText, minutesText, secondsText = '00'] = parsed;
  const hours = Number(hoursText);
  const minutes = Number(minutesText);
  const seconds = Number(secondsText);

  if (hours > 23 || minutes > 59 || seconds > 59) return '';

  return `${hoursText}:${minutesText}`;
};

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

export const getManualAttendanceStatusDisabledReason = (
  row: ManualAttendanceSaveRow,
  status: ManualAttendanceUiStatus
): string | null => {
  if (!canEditManualAttendanceRow(row)) {
    return APPROVED_LEAVE_EDIT_REASON;
  }

  if (
    status === MANUAL_ATTENDANCE_UI_STATUS.Pending &&
    (row.savedStatus ?? row.status) !== MANUAL_ATTENDANCE_UI_STATUS.Pending
  ) {
    return 'Saved attendance cannot be reset to Pending. Choose a recorded status instead.';
  }

  return null;
};

export const applyManualAttendanceBulkStatus = <TRow extends ManualAttendanceSaveRow>(
  rows: TRow[],
  status: ManualAttendanceUiStatus
) => rows.map((row) => applyManualAttendanceRowStatus(row, status));

export const isManualAttendanceBulkStatusDisabled = (
  rows: ManualAttendanceSaveRow[],
  status: ManualAttendanceUiStatus,
  state: ManualAttendanceBulkStatusDisabledState
) =>
  Boolean(
    state.isLocked ||
      state.isHoliday ||
      state.isFutureDate ||
      state.isOutsideAcademicYear ||
      rows.length === 0 ||
      rows.every(
        (row) => row.status === status || getManualAttendanceStatusDisabledReason(row, status)
      )
  );

export const canMutateManualAttendanceDay = (state: ManualAttendanceDayActionState) =>
  Boolean(
    state.hasDate && state.hasCurrentData && !state.isLoading && !state.isFetching && !state.isError
  );

export const applyManualAttendanceRowStatus = <TRow extends ManualAttendanceSaveRow>(
  row: TRow,
  status: ManualAttendanceUiStatus
): TRow => {
  if (getManualAttendanceStatusDisabledReason(row, status)) {
    return row;
  }

  return applyManualAttendanceStatusDefaults(
    { ...row, savedStatus: row.savedStatus ?? row.status },
    status
  );
};

type PunchEdit =
  | { operation: 'keep' | 'clear' }
  | { operation: 'replace'; value: string };

type ManualAttendanceSaveEntry = {
  employeeId: string;
  statusWire?: ManualAttendanceStatusWire;
  remarks: string;
} & (
  | { inTime: string | null; outTime: string | null }
  | { inPunchEdit: PunchEdit; outPunchEdit: PunchEdit }
);

const punchEdit = (value?: string, original?: string): PunchEdit => {
  if ((value || '') === (original || '')) return { operation: 'keep' };
  return value ? { operation: 'replace', value } : { operation: 'clear' };
};

export const buildManualAttendanceSaveEntries = (rows: ManualAttendanceSaveRow[]) =>
  rows.flatMap<ManualAttendanceSaveEntry>((row) => {
    const statusWire = mapManualAttendanceStatusToWire(row.status);
    const employeeId = row.employeeId || row.id;

    if (!employeeId || !statusWire || !canEditManualAttendanceRow(row)) {
      return [];
    }

    if (isManualAttendanceRemarksOnly(row)) {
      return [{ employeeId, inPunchEdit: { operation: 'keep' }, outPunchEdit: { operation: 'keep' },
        remarks: row.remarks || '' }];
    }

    if (row.requiresExplicitPunchEdit) {
      const statusChanged = row.status !== row.savedStatus;
      const clearBoth =
        statusChanged && (row.captureMode === 'manual_status' || (statusWire === 'ABSENT' && !row.timeIn && !row.timeOut));
      const inPunchEdit: PunchEdit = clearBoth ? { operation: 'clear' } : punchEdit(row.timeIn, row.savedTimeIn);
      const outPunchEdit: PunchEdit = clearBoth ? { operation: 'clear' } : punchEdit(row.timeOut, row.savedTimeOut);
      const shouldSendStatus = statusChanged || !row.hasSavedAttendance ||
        inPunchEdit.operation !== 'keep' || outPunchEdit.operation !== 'keep';
      return [{
        employeeId,
        ...(shouldSendStatus ? { statusWire } : {}),
        inPunchEdit,
        outPunchEdit,
        remarks: row.remarks || '',
      }];
    }

    return [
      {
        employeeId,
        statusWire,
        inTime: row.captureMode === 'manual_status' ? null : toAttendanceWireTime(row.timeIn),
        outTime: row.captureMode === 'manual_status' ? null : toAttendanceWireTime(row.timeOut),
        remarks: row.remarks || '',
      },
    ];
  });
