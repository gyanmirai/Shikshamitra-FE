import { safeHrText } from '../recovery/hr-failure';
import {
  toWireTime,
  toTimeValue,
  toEditableStatus,
  editableStatusMeta,
} from './attendance-register-model';

import type { PunchOperation, AttendanceRegisterRow } from './attendance-register-model';

export type AttendanceDraft = {
  status: string;
  inTime: string;
  outTime: string;
  remarks: string;
  reason: string;
  inPunchOperation?: PunchOperation;
  outPunchOperation?: PunchOperation;
};

export type AttendanceDraftErrors = {
  inTime?: string;
  outTime?: string;
  remarks?: string;
  reason?: string;
};

type AttendanceCaptureRow = {
  captureMode?: 'manual_status' | 'manual_with_time' | 'integrated';
  canEdit: boolean;
  requiresExplicitPunchEdit?: boolean;
};

export const usesAttendanceAdjustmentTimes = (rows: AttendanceCaptureRow[]) =>
  rows.some((row) => row.canEdit && row.captureMode !== 'manual_status');

export const usesExplicitAttendanceAdjustments = (
  draft: AttendanceDraft,
  rows: AttendanceCaptureRow[]
) =>
  Boolean(
    draft.inPunchOperation ||
    draft.outPunchOperation ||
    rows.some((row) => row.canEdit && row.requiresExplicitPunchEdit)
  );

export const isUnresolvedLegacyHalfDayAdjustment = (row?: AttendanceRegisterRow | null) =>
  Boolean(row?.canEdit && row.attendanceId && row.timing?.reason === 'legacyHalfDayUnresolved');

export const adjustmentInTime = (row: AttendanceRegisterRow) =>
  row.timing?.schoolLocalTimeIn ?? toTimeValue(row.inTime);
export const adjustmentOutTime = (row: AttendanceRegisterRow) =>
  row.timing?.schoolLocalTimeOut ?? toTimeValue(row.outTime);

export const preservesAttendanceAdjustmentPunches = (
  draft: AttendanceDraft,
  row: AttendanceRegisterRow,
  isBulk = false
) => {
  if (row.captureMode === 'manual_status') return true;
  if (usesExplicitAttendanceAdjustments(draft, [row])) {
    return (
      (draft.inPunchOperation ?? 'keep') === 'keep' &&
      (draft.outPunchOperation ?? 'keep') === 'keep'
    );
  }

  if (isBulk) return !draft.inTime && !draft.outTime;

  return draft.inTime === adjustmentInTime(row) && draft.outTime === adjustmentOutTime(row);
};

export const getAttendanceAdjustmentTimes = (
  draft: AttendanceDraft,
  rows: AttendanceCaptureRow[]
) =>
  usesAttendanceAdjustmentTimes(rows)
    ? { inTime: draft.inTime, outTime: draft.outTime }
    : { inTime: '', outTime: '' };

const isClockTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const isExactPunchTime = (value: string) =>
  /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,6})?)?$/.test(value);

export const validateAttendanceDraft = (
  draft: AttendanceDraft,
  rows: AttendanceCaptureRow[]
): AttendanceDraftErrors => {
  const errors: AttendanceDraftErrors = {};
  if (draft.remarks.length > 500) errors.remarks = 'Keep remarks to 500 characters or fewer.';
  if (draft.reason.length > 500) errors.reason = 'Keep the reason to 500 characters or fewer.';
  if (!usesAttendanceAdjustmentTimes(rows)) return errors;
  if (usesExplicitAttendanceAdjustments(draft, rows)) {
    if (draft.inPunchOperation === 'replace' && !isExactPunchTime(draft.inTime.trim()))
      errors.inTime = 'Enter a valid school-local clock time.';
    if (draft.outPunchOperation === 'replace' && !isExactPunchTime(draft.outTime.trim()))
      errors.outTime = 'Enter a valid school-local clock time.';
    return errors;
  }

  return { ...errors, ...validateTimePair(draft) };
};

function validateTimePair(draft: AttendanceDraft): AttendanceDraftErrors {
  const errors: AttendanceDraftErrors = {};
  const inTime = draft.inTime.trim();
  const outTime = draft.outTime.trim();
  const requiresTime = draft.status === 'Present' || draft.status === 'HalfDayLeave';

  if (requiresTime) {
    if (!inTime) errors.inTime = 'In time is required.';
    if (!outTime) errors.outTime = 'Out time is required.';
  }

  if ((inTime && !outTime) || (!inTime && outTime)) {
    if (!inTime) errors.inTime = 'In time is required when out time is provided.';
    if (!outTime) errors.outTime = 'Out time is required when in time is provided.';
  }

  if (inTime && outTime) {
    if (!isClockTime(inTime)) errors.inTime = 'Invalid in time.';
    if (!isClockTime(outTime)) errors.outTime = 'Invalid out time.';
    if (isClockTime(inTime) && isClockTime(outTime) && outTime <= inTime) {
      errors.outTime = 'Out time must be after in time.';
    }
  }
  return errors;
}

export type AttendanceAdjustmentResult = {
  updatedCount?: number;
  skippedCount?: number;
  rows?: {
    attendanceId?: string | null;
    employeeId?: string | null;
    attendanceDate?: string | null;
    updated?: boolean;
    reason?: string | null;
    reasonCode?: string | null;
  }[];
};

const isEditorRefreshRequired = (reasonCode?: string | null) =>
  reasonCode === 'attendanceEditorRefreshRequired' ||
  reasonCode === 'HR:Attendance:AttendanceRegisterEditorRefreshRequired';

export const needsAttendanceAdjustmentRefresh = (result?: AttendanceAdjustmentResult | null) =>
  result?.rows?.some((row) => row.updated === false && isEditorRefreshRequired(row.reasonCode)) ===
  true;

export const getSingleAttendanceAdjustmentFailure = (
  result?: AttendanceAdjustmentResult | null
): string | null => {
  const skipped = result?.rows?.find((row) => row.updated === false);
  if (result?.updatedCount === 1 && result.skippedCount === 0 && !skipped) return null;
  return (
    safeHrText(skipped?.reason) ||
    'Attendance was not adjusted. Refresh the register and check whether the day is still editable.'
  );
};

type AttendanceAdjustmentTarget = {
  attendanceId?: string | null;
  employeeId: string;
  attendanceDate: string;
  employeeName?: string;
  employeeCode?: string;
};

type BulkAdjustmentKind =
  'remarksOnly' | 'statusOnly' | 'timed' | 'legacyStatusOnly' | 'legacyTimed';

export const buildBulkAttendanceAdjustmentBatches = (
  draft: AttendanceDraft,
  rows: AttendanceRegisterRow[]
) => {
  const explicit = usesExplicitAttendanceAdjustments(draft, rows);
  const inOperation = draft.inPunchOperation ?? 'keep';
  const outOperation = draft.outPunchOperation ?? 'keep';
  const partitions = new Map<BulkAdjustmentKind, AttendanceRegisterRow[]>();
  rows.forEach((row) => {
    const statusOnly = row.captureMode === 'manual_status';
    const statusUnchanged = row.isMarked && toEditableStatus(row.status) === draft.status;
    const remarksOnly = statusUnchanged && preservesAttendanceAdjustmentPunches(draft, row, true);
    let kind: BulkAdjustmentKind;
    if (remarksOnly) kind = 'remarksOnly';
    else if (statusOnly) kind = explicit ? 'statusOnly' : 'legacyStatusOnly';
    else kind = explicit ? 'timed' : 'legacyTimed';
    const partition = partitions.get(kind);
    if (partition) partition.push(row);
    else partitions.set(kind, [row]);
  });

  const statusWire = editableStatusMeta(toEditableStatus(draft.status)).wire;
  const punchEdit = (operation: PunchOperation, time: string) => ({
    operation,
    ...(operation === 'replace' && { value: time.trim() }),
  });
  return Array.from(partitions, ([kind, targets]) => {
    const explicitIn =
      kind === 'remarksOnly' ? 'keep' : kind === 'statusOnly' ? 'clear' : inOperation;
    const explicitOut =
      kind === 'remarksOnly' ? 'keep' : kind === 'statusOnly' ? 'clear' : outOperation;
    return {
      targets,
      payload: {
        attendanceIds: targets.flatMap((row) => (row.attendanceId ? [row.attendanceId] : [])),
        employeeDates: targets
          .filter((row) => !row.attendanceId)
          .map(({ employeeId, attendanceDate }) => ({ employeeId, attendanceDate })),
        ...(kind === 'legacyStatusOnly' || kind === 'legacyTimed'
          ? {
              inTime: kind === 'legacyTimed' ? toWireTime(draft.inTime) : null,
              outTime: kind === 'legacyTimed' ? toWireTime(draft.outTime) : null,
            }
          : {
              inPunchEdit: punchEdit(explicitIn, draft.inTime),
              outPunchEdit: punchEdit(explicitOut, draft.outTime),
            }),
        ...(kind !== 'remarksOnly' && { statusWire }),
        remarks: draft.remarks,
        reason: draft.reason,
      },
    };
  });
};

export const reconcileBulkAttendanceAdjustment = <TRow extends AttendanceAdjustmentTarget>(
  batches: { targets: TRow[]; result?: AttendanceAdjustmentResult | null }[]
) => {
  let retryBlocked = batches.length === 0;
  const outcomes = batches.flatMap(({ targets, result }) => {
    const rows = targets.map((target) => {
      const matches = (result?.rows ?? []).filter((row) =>
        target.attendanceId
          ? row.attendanceId === target.attendanceId
          : row.employeeId === target.employeeId && row.attendanceDate === target.attendanceDate
      );
      return { target, response: matches.length === 1 ? matches[0] : undefined };
    });
    retryBlocked ||=
      targets.length === 0 ||
      result?.rows?.length !== targets.length ||
      result?.updatedCount !== rows.filter(({ response }) => response?.updated === true).length ||
      result?.skippedCount !== rows.filter(({ response }) => response?.updated === false).length ||
      rows.some(({ response }) => typeof response?.updated !== 'boolean');
    return rows;
  });
  const updatedCount = outcomes.filter(({ response }) => response?.updated === true).length;
  const skippedCount = outcomes.filter(({ response }) => response?.updated === false).length;
  const pending = outcomes.filter(({ response }) => response?.updated !== true);
  const complete = !retryBlocked && pending.length === 0;
  const details = pending.map(({ target, response }) => {
    const staff = target.employeeName || target.employeeCode || 'Staff';
    const reason =
      response?.updated === false
        ? safeHrText(response.reason) || 'Not adjusted. Check whether the day is still editable.'
        : "The server did not confirm this row's outcome.";
    return `${staff} (${target.attendanceDate}): ${reason}`;
  });
  const summary = `Confirmed ${updatedCount} of ${outcomes.length} update(s); ${skippedCount} skipped.`;
  return {
    complete,
    updatedCount,
    pendingRows: pending.map(({ target }) => target),
    refreshRows: pending
      .filter(({ response }) => isEditorRefreshRequired(response?.reasonCode))
      .map(({ target }) => target),
    retryBlocked,
    message: complete
      ? null
      : [
          summary,
          ...details,
          retryBlocked
            ? 'The response is incomplete or inconsistent. Close and refresh the register before submitting again to avoid repeating successful updates.'
            : 'Your draft is retained. Retry only the remaining days after resolving the reasons above.',
        ].join('\n'),
  };
};
