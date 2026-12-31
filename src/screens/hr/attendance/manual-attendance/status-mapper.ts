import {
  isValidShiftRange,
  toAttendanceWireTime,
  calculateShiftMidpoint,
  toAttendanceTableTimeValue,
} from './attendance-clock';
import {
  isTimeBasedCaptureMode,
  MANUAL_ATTENDANCE_UI_STATUS,
  type ManualAttendanceUiStatus,
  mapManualAttendanceStatusToWire,
  type ManualAttendanceStatusWire,
} from './manual-attendance-response';

export * from './manual-attendance-response';
export { toAttendanceWireTime, toAttendanceTableTimeValue };
export const MANUAL_ATTENDANCE_STATUS_FILTER_OPTIONS = [
  { label: 'Present', value: MANUAL_ATTENDANCE_UI_STATUS.Present },
  { label: 'Half Day', value: MANUAL_ATTENDANCE_UI_STATUS.HalfDay },
  { label: 'Absent', value: MANUAL_ATTENDANCE_UI_STATUS.Absent },
  { label: 'On Leave', value: MANUAL_ATTENDANCE_UI_STATUS.OnLeave },
  { label: 'Pending', value: MANUAL_ATTENDANCE_UI_STATUS.Pending },
];

export const APPROVED_LEAVE_EDIT_REASON =
  'Approved leave cannot be changed here. Update the leave request first.';
export const HOLIDAY_ABSENT_REASON =
  'Nobody is expected on a holiday. Mark Present or Half Day only for staff who worked.';
export const MANUAL_CORRECTION_BLOCKED_REASON =
  'The attendance policy does not allow this mark to be changed by hand.';
export const OWN_ATTENDANCE_READ_ONLY = 'Ask another authorized staff member to record your attendance.';

type ManualAttendanceTimeStatus =
  typeof MANUAL_ATTENDANCE_UI_STATUS.Present | typeof MANUAL_ATTENDANCE_UI_STATUS.HalfDay;

export type ManualAttendanceTimeSnapshot = {
  timeIn: string;
  timeOut: string;
};

export type ManualAttendanceSaveRow = {
  id?: string;
  employeeId?: string;
  status?: ManualAttendanceUiStatus | string;
  isApprovedLeave?: boolean;
  isOwnAttendance?: boolean;
  canEditOwnAttendance?: boolean;
  hasApprovedShiftRelativeHalfDay?: boolean;
  hasSavedAttendance?: boolean;
  isHoliday?: boolean;
  holidayWorkReason?: string;
  savedHolidayWorkReason?: string;
  requiresExplicitPunchEdit?: boolean;
  manualCorrectionBlocked?: boolean;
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

export const canEditManualAttendanceRow = (row: ManualAttendanceSaveRow) =>
  (!row.isOwnAttendance || row.canEditOwnAttendance === true) &&
  (row.hasApprovedShiftRelativeHalfDay ||
    (!row.isApprovedLeave && row.status !== MANUAL_ATTENDANCE_UI_STATUS.OnLeave));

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
        calculateShiftMidpoint(shiftStart, shiftEnd),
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

export const needsHolidayWorkReason = (row: ManualAttendanceSaveRow) =>
  Boolean(
    row.isHoliday &&
    mapManualAttendanceStatusToWire(row.status) &&
    !row.holidayWorkReason?.trim()
  );

// The first reason on a mark saved before the day became a holiday also needs the status.
const addsHolidayWorkReason = (row: ManualAttendanceSaveRow) =>
  Boolean(row.isHoliday && row.holidayWorkReason?.trim() && !row.savedHolidayWorkReason);

const isManualAttendanceRemarksOnly = (row: ManualAttendanceSaveRow) =>
  row.hasSavedAttendance &&
  !addsHolidayWorkReason(row) &&
  row.status === row.savedStatus &&
  (row.timeIn || '') === (row.savedTimeIn || '') &&
  (row.timeOut || '') === (row.savedTimeOut || '');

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

    if (
      row.requiresExplicitPunchEdit &&
      !mapManualAttendanceStatusToWire(row.status) &&
      ((row.timeIn || '') !== (row.savedTimeIn || '') ||
        (row.timeOut || '') !== (row.savedTimeOut || ''))
    ) {
      return [
        {
          row,
          missingAttendanceStatus: true,
          missingShiftTime: false,
          invalidShiftTime: false,
          missingAttendanceTime: false,
        },
      ];
    }
    const needsTime =
      !row.requiresExplicitPunchEdit &&
      isTimeBasedCaptureMode(row.captureMode) &&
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
    (row.holidayWorkReason || '') !== (original.holidayWorkReason || '') ||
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
      ...(!row.manualCorrectionBlocked && {
        ...(draft.status !== original.status && { status: draft.status }),
        ...(draft.timeIn !== original.timeIn && { timeIn: draft.timeIn }),
        ...(draft.timeOut !== original.timeOut && { timeOut: draft.timeOut }),
      }),
      ...(draft.remarks !== original.remarks && { remarks: draft.remarks }),
      ...(row.isHoliday &&
        draft.holidayWorkReason !== original.holidayWorkReason && {
          holidayWorkReason: draft.holidayWorkReason,
        }),
    };
  });
};

export const getManualAttendanceStatusDisabledReason = (
  row: ManualAttendanceSaveRow,
  status: ManualAttendanceUiStatus
): string | null => {
  if (row.isOwnAttendance && !row.canEditOwnAttendance) {
    return OWN_ATTENDANCE_READ_ONLY;
  }
  if (!canEditManualAttendanceRow(row)) {
    return APPROVED_LEAVE_EDIT_REASON;
  }
  if (row.manualCorrectionBlocked) {
    return MANUAL_CORRECTION_BLOCKED_REASON;
  }

  if (
    status === MANUAL_ATTENDANCE_UI_STATUS.Pending &&
    (row.savedStatus ?? row.status) !== MANUAL_ATTENDANCE_UI_STATUS.Pending
  ) {
    return 'Saved attendance cannot be reset to Pending. Choose a recorded status instead.';
  }

  // Absent stays available on a saved mark so holiday work recorded by mistake can be withdrawn.
  if (
    row.isHoliday &&
    status === MANUAL_ATTENDANCE_UI_STATUS.Absent &&
    (row.savedStatus ?? row.status) === MANUAL_ATTENDANCE_UI_STATUS.Pending
  ) {
    return HOLIDAY_ABSENT_REASON;
  }

  return null;
};

export const applyManualAttendanceBulkStatus = <TRow extends ManualAttendanceSaveRow>(
  rows: TRow[],
  status: ManualAttendanceUiStatus
) =>
  rows.map((row) =>
    row.isOwnAttendance || row.isHoliday ? row : applyManualAttendanceRowStatus(row, status)
  );

export const isManualAttendanceBulkStatusDisabled = (
  rows: ManualAttendanceSaveRow[],
  status: ManualAttendanceUiStatus,
  state: ManualAttendanceBulkStatusDisabledState
) =>
  Boolean(
    state.isLocked ||
    state.isFutureDate ||
    state.isOutsideAcademicYear ||
    rows.length === 0 ||
    rows.every(
      (row) =>
        row.isOwnAttendance ||
        row.isHoliday ||
        row.status === status ||
        getManualAttendanceStatusDisabledReason(row, status)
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

type PunchEdit = { operation: 'keep' | 'clear' } | { operation: 'replace'; value: string };

type ManualAttendanceSaveEntry = {
  employeeId: string;
  statusWire?: ManualAttendanceStatusWire;
  remarks: string;
  holidayWorkReason?: string;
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

    const holidayWork = row.isHoliday &&
      row.holidayWorkReason?.trim() && { holidayWorkReason: row.holidayWorkReason.trim() };

    if (isManualAttendanceRemarksOnly(row)) {
      return [
        {
          employeeId,
          ...holidayWork,
          inPunchEdit: { operation: 'keep' },
          outPunchEdit: { operation: 'keep' },
          remarks: row.remarks || '',
        },
      ];
    }

    if (row.requiresExplicitPunchEdit) {
      const statusChanged = row.status !== row.savedStatus;
      const clearBoth =
        statusChanged &&
        (row.captureMode === 'manual_status' ||
          (statusWire === 'ABSENT' && !row.timeIn && !row.timeOut));
      const inPunchEdit: PunchEdit = clearBoth
        ? { operation: 'clear' }
        : punchEdit(row.timeIn, row.savedTimeIn);
      const outPunchEdit: PunchEdit = clearBoth
        ? { operation: 'clear' }
        : punchEdit(row.timeOut, row.savedTimeOut);
      const shouldSendStatus =
        statusChanged ||
        !row.hasSavedAttendance ||
        addsHolidayWorkReason(row) ||
        inPunchEdit.operation !== 'keep' ||
        outPunchEdit.operation !== 'keep';
      return [
        {
          employeeId,
          ...holidayWork,
          ...(shouldSendStatus ? { statusWire } : {}),
          inPunchEdit,
          outPunchEdit,
          remarks: row.remarks || '',
        },
      ];
    }

    return [
      {
        employeeId,
        ...holidayWork,
        statusWire,
        inTime: row.captureMode === 'manual_status' ? null : toAttendanceWireTime(row.timeIn),
        outTime: row.captureMode === 'manual_status' ? null : toAttendanceWireTime(row.timeOut),
        remarks: row.remarks || '',
      },
    ];
  });
