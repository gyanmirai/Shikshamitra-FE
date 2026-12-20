import { AttendanceRowStatus } from 'src/enums/attendance-row-status';
import {
  type AttendanceImportRow,
  AttendanceImportRowStatusCode,
  type AttendanceImportRowsSaveEntry,
} from 'src/redux/hr/attendanceImportApi';

export type ImportRowStatusType = AttendanceRowStatus | 'Pending';

export const IMPORT_ROW_STATUS = {
  Present: AttendanceRowStatus.Present,
  Absent: AttendanceRowStatus.Absent,
  HalfDay: AttendanceRowStatus.HalfDay,
  Pending: 'Pending' as const,
};

export type EditableAttendanceImportRow = AttendanceImportRow & {
  attendanceStatus: ImportRowStatusType;
  savedTimeIn?: string;
  savedTimeOut?: string;
};

export const toEditableImportRow = (row: AttendanceImportRow): EditableAttendanceImportRow => {
  const timeIn = (row.hasSavedAttendance ? row.schoolLocalTimeIn ?? row.savedAttendanceTimeIn : row.timeIn) ?? '';
  const timeOut = (row.hasSavedAttendance ? row.schoolLocalTimeOut ?? row.savedAttendanceTimeOut : row.timeOut) ?? '';
  return {
    ...row,
    timeIn,
    timeOut,
    savedTimeIn: timeIn,
    savedTimeOut: timeOut,
    attendanceStatus: row.hasSavedAttendance
      ? mapImportRowStatusToUi(null, row.savedAttendanceStatus)
      : mapImportRowStatusToUi(row.statusCode, row.status),
  };
};

export const importPunchClock = (value: string): string =>
  value.match(/T(\d{2}:\d{2}:\d{2}(?:\.\d+)?)/)?.[1] ?? value;

export const isValidAttendanceImportTime = (value?: string | null): boolean =>
  typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value.trim());

export const hasCompleteValidAttendanceImportTimes = (
  row: Pick<EditableAttendanceImportRow, 'timeIn' | 'timeOut'>
): boolean => isValidAttendanceImportTime(row.timeIn) && isValidAttendanceImportTime(row.timeOut);

export const promotePendingImportRowToPresentWhenTimesComplete = <
  T extends Pick<EditableAttendanceImportRow, 'attendanceStatus' | 'timeIn' | 'timeOut'>,
>(
  row: T
): T =>
  row.attendanceStatus === IMPORT_ROW_STATUS.Pending && hasCompleteValidAttendanceImportTimes(row)
    ? { ...row, attendanceStatus: IMPORT_ROW_STATUS.Present }
    : row;

export const mapImportRowStatusToUi = (
  statusCode?: number | null,
  statusText?: string | null
): ImportRowStatusType => {
  if (statusCode === AttendanceImportRowStatusCode.Present) return IMPORT_ROW_STATUS.Present;
  if (statusCode === AttendanceImportRowStatusCode.Absent) return IMPORT_ROW_STATUS.Absent;
  if (statusCode === AttendanceImportRowStatusCode.HalfDay) return IMPORT_ROW_STATUS.HalfDay;

  const normalizedStatus = (statusText || '')
    .trim()
    .toUpperCase()
    .replace(/[\s_-]/g, '');
  if (normalizedStatus === 'PRESENT') return IMPORT_ROW_STATUS.Present;
  if (normalizedStatus === 'ABSENT' || normalizedStatus === 'FULLDAYLEAVE') {
    return IMPORT_ROW_STATUS.Absent;
  }
  if (normalizedStatus === 'HALFDAY' || normalizedStatus === 'HALFDAYLEAVE') {
    return IMPORT_ROW_STATUS.HalfDay;
  }
  return IMPORT_ROW_STATUS.Pending;
};

export const mapImportRowStatusToWire = (status: ImportRowStatusType): string | null => {
  if (status === IMPORT_ROW_STATUS.Present) return 'Present';
  if (status === IMPORT_ROW_STATUS.Absent) return 'Absent';
  if (status === IMPORT_ROW_STATUS.HalfDay) return 'HalfDay';
  return null;
};

export const buildAttendanceImportRowsSaveEntries = (
  rows: EditableAttendanceImportRow[]
): AttendanceImportRowsSaveEntry[] => {
  const entries: AttendanceImportRowsSaveEntry[] = [];

  rows.forEach((row) => {
    const statusWire = mapImportRowStatusToWire(row.attendanceStatus);
    if (!statusWire || !row.employeeId || row.canEditAttendance === false) return;

    const statusChanged = !row.hasSavedAttendance || row.attendanceStatus !== mapImportRowStatusToUi(null, row.savedAttendanceStatus);
    const punchesChanged = (row.timeIn || '') !== (row.savedTimeIn || '') ||
      (row.timeOut || '') !== (row.savedTimeOut || '');
    if (row.requiresExplicitPunchEdit || (!statusChanged && !punchesChanged)) {
      const side = (value: string, original?: string): AttendanceImportRowsSaveEntry['inPunchEdit'] => {
        if ((value || '') === (original || '')) return { operation: 'keep' };
        return value ? { operation: 'replace', value } : { operation: 'clear' };
      };
      const clearBoth = statusChanged && (row.isStatusOnly ||
        (row.attendanceStatus === IMPORT_ROW_STATUS.Absent && !row.timeIn && !row.timeOut));
      const inPunchEdit = clearBoth ? { operation: 'clear' as const } : side(row.timeIn, row.savedTimeIn);
      const outPunchEdit = clearBoth ? { operation: 'clear' as const } : side(row.timeOut, row.savedTimeOut);
      entries.push({
        rowId: row.id,
        employeeId: row.employeeId,
        attendanceDate: row.attendanceDate,
        ...(statusChanged || inPunchEdit?.operation !== 'keep' || outPunchEdit?.operation !== 'keep' ? { statusWire } : {}),
        inPunchEdit,
        outPunchEdit,
        remarks: row.remarks ?? '',
      });
      return;
    }

    entries.push({
      rowId: row.id,
      employeeId: row.employeeId,
      attendanceDate: row.attendanceDate || '',
      statusWire,
      inTime: row.isStatusOnly ? undefined : row.timeIn || undefined,
      outTime: row.isStatusOnly ? undefined : row.timeOut || undefined,
      remarks: row.remarks || undefined,
    });
  });

  return entries;
};
