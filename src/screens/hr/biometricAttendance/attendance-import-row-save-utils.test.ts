import { it, expect, describe } from 'vitest';
import { AttendanceRowStatus } from 'src/enums/attendance-row-status';
import { AttendanceImportRowStatusCode } from 'src/redux/hr/attendanceImportApi';

import {
  importPunchClock,
  IMPORT_ROW_STATUS,
  toEditableImportRow,
  mapImportRowStatusToUi,
  mapImportRowStatusToWire,
  isValidAttendanceImportTime,
  buildAttendanceImportRowsSaveEntries,
  hasCompleteValidAttendanceImportTimes,
  promotePendingImportRowToPresentWhenTimesComplete,
} from './attendance-import-row-save-utils';

describe('attendance import row save utils', () => {
  const buildRow = (overrides: Record<string, any> = {}) => ({
    id: 'row-1',
    employeeId: 'employee-1',
    rowNumber: 1,
    action: 'replace',
    attendanceDate: '11-04-2026',
    employeeCode: 'EMP001',
    employeeName: 'A User',
    contactNo: '',
    timeIn: '',
    timeOut: '',
    status: 'Pending',
    statusCode: null,
    remarks: '',
    errors: [],
    warnings: [],
    attendanceStatus: IMPORT_ROW_STATUS.Pending,
    ...overrides,
  });

  it('keeps current saved legacy punches across the UTC date boundary when changing classification', () => {
    const currentIn = '2026-04-10T20:22:43.123456+00:00';
    const row = toEditableImportRow(buildRow({
      hasSavedAttendance: true,
      savedAttendanceStatus: 'Present',
      savedAttendanceTimeIn: currentIn,
      savedAttendanceTimeOut: null,
      timeIn: '09:00',
      timeOut: '17:30',
    }));

    expect(importPunchClock(row.timeIn)).toBe('20:22:43.123456');
    expect(row.timeOut).toBe('');
    const [entry] = buildAttendanceImportRowsSaveEntries([{
      ...row, attendanceStatus: IMPORT_ROW_STATUS.HalfDay,
    }]);
    expect(entry).toMatchObject({
      statusWire: 'HalfDay',
      inPunchEdit: { operation: 'keep' },
      outPunchEdit: { operation: 'keep' },
    });
    expect(entry).not.toHaveProperty('inTime');
    expect(entry).not.toHaveProperty('outTime');
  });

  it.each([
    ['17:30', { operation: 'replace', value: '17:30' }],
    ['', { operation: 'clear' }],
  ])('edits only the changed side (%s) when the other punch was saved on the prior UTC date', (timeOut, outPunchEdit) => {
    const row = toEditableImportRow(buildRow({
      hasSavedAttendance: true,
      savedAttendanceStatus: 'Present',
      savedAttendanceTimeIn: '2026-04-10T20:22:43.123456+00:00',
      savedAttendanceTimeOut: '2026-04-11T10:00:00+00:00',
    }));
    const [entry] = buildAttendanceImportRowsSaveEntries([{ ...row, timeOut }]);

    expect(entry).toMatchObject({
      statusWire: 'Present',
      inPunchEdit: { operation: 'keep' },
      outPunchEdit,
    });
    expect(entry).not.toHaveProperty('inTime');
    expect(entry).not.toHaveProperty('outTime');
  });

  it('uses live canonical clock evidence and leaves a cleared protected side empty', () => {
    const row = toEditableImportRow(buildRow({
      hasSavedAttendance: true,
      savedAttendanceStatus: 'Present',
      requiresExplicitPunchEdit: true,
      savedAttendanceTimeIn: null,
      savedAttendanceTimeOut: '2026-04-11T12:00:00+00:00',
      schoolLocalTimeOut: '17:30:00',
      timeIn: '09:00',
      timeOut: '17:00',
    }));

    expect(row.timeIn).toBe('');
    expect(row.timeOut).toBe('17:30:00');
    const [entry] = buildAttendanceImportRowsSaveEntries([{ ...row, remarks: 'Verified' }]);
    expect(entry).toMatchObject({
      inPunchEdit: { operation: 'keep' },
      outPunchEdit: { operation: 'keep' },
    });
  });

  it('clears both saved punches in an ordinary status-only classification', () => {
    const row = toEditableImportRow(buildRow({
      hasSavedAttendance: true,
      savedAttendanceStatus: 'Present',
      isStatusOnly: true,
      savedAttendanceTimeIn: '2026-04-11T08:22:43+05:30',
      savedAttendanceTimeOut: '2026-04-11T17:00:00+05:30',
    }));

    const [entry] = buildAttendanceImportRowsSaveEntries([{
      ...row, attendanceStatus: IMPORT_ROW_STATUS.Absent,
    }]);
    expect(entry).toMatchObject({
      statusWire: 'Absent',
      inPunchEdit: { operation: 'clear' },
      outPunchEdit: { operation: 'clear' },
    });
    expect(entry).not.toHaveProperty('inTime');
    expect(entry).not.toHaveProperty('outTime');
  });

  it('maps backend status codes and text to editable UI statuses', () => {
    expect(mapImportRowStatusToUi(AttendanceImportRowStatusCode.Present, null)).toBe(
      AttendanceRowStatus.Present
    );
    expect(mapImportRowStatusToUi(AttendanceImportRowStatusCode.Absent, null)).toBe(
      AttendanceRowStatus.Absent
    );
    expect(mapImportRowStatusToUi(AttendanceImportRowStatusCode.HalfDay, null)).toBe(
      AttendanceRowStatus.HalfDay
    );
    expect(mapImportRowStatusToUi(null, 'FullDayLeave')).toBe(AttendanceRowStatus.Absent);
    expect(mapImportRowStatusToUi(null, 'Half Day Leave')).toBe(AttendanceRowStatus.HalfDay);
    expect(mapImportRowStatusToUi(null, 'Pending')).toBe(IMPORT_ROW_STATUS.Pending);
    expect(mapImportRowStatusToUi(null, 'mystery')).toBe(IMPORT_ROW_STATUS.Pending);
  });

  it('maps editable UI statuses to canonical save wire values', () => {
    expect(mapImportRowStatusToWire(IMPORT_ROW_STATUS.Present)).toBe('Present');
    expect(mapImportRowStatusToWire(IMPORT_ROW_STATUS.Absent)).toBe('Absent');
    expect(mapImportRowStatusToWire(IMPORT_ROW_STATUS.HalfDay)).toBe('HalfDay');
    expect(mapImportRowStatusToWire(IMPORT_ROW_STATUS.Pending)).toBeNull();
  });

  it('validates complete HH:mm punch times before auto-promotion', () => {
    expect(isValidAttendanceImportTime('07:00')).toBe(true);
    expect(isValidAttendanceImportTime('23:59')).toBe(true);
    expect(isValidAttendanceImportTime('7:00')).toBe(false);
    expect(isValidAttendanceImportTime('24:00')).toBe(false);
    expect(isValidAttendanceImportTime('07:60')).toBe(false);

    expect(hasCompleteValidAttendanceImportTimes(buildRow({ timeIn: '07:00' }))).toBe(false);
    expect(
      hasCompleteValidAttendanceImportTimes(buildRow({ timeIn: '07:00', timeOut: '17:30' }))
    ).toBe(true);
  });

  it('keeps a pending row pending when only one valid punch exists', () => {
    const row = promotePendingImportRowToPresentWhenTimesComplete(
      buildRow({ timeIn: '07:00', timeOut: '' })
    );

    expect(row.attendanceStatus).toBe(IMPORT_ROW_STATUS.Pending);
    expect(buildAttendanceImportRowsSaveEntries([row])).toEqual([]);
  });

  it('promotes a pending row with valid in and out times to Present for save', () => {
    const row = promotePendingImportRowToPresentWhenTimesComplete(
      buildRow({ timeIn: '07:00', timeOut: '17:30', remarks: 'Corrected punches' })
    );

    expect(row.attendanceStatus).toBe(IMPORT_ROW_STATUS.Present);
    expect(buildAttendanceImportRowsSaveEntries([row])).toEqual([
      {
        rowId: 'row-1',
        employeeId: 'employee-1',
        attendanceDate: '11-04-2026',
        statusWire: 'Present',
        inTime: '07:00',
        outTime: '17:30',
        remarks: 'Corrected punches',
      },
    ]);
  });

  it('does not overwrite explicit non-pending attendance choices when times are complete', () => {
    const absentRow = promotePendingImportRowToPresentWhenTimesComplete(
      buildRow({
        timeIn: '07:00',
        timeOut: '17:30',
        attendanceStatus: IMPORT_ROW_STATUS.Absent,
      })
    );
    const halfDayRow = promotePendingImportRowToPresentWhenTimesComplete(
      buildRow({
        timeIn: '07:00',
        timeOut: '17:30',
        attendanceStatus: IMPORT_ROW_STATUS.HalfDay,
      })
    );

    expect(absentRow.attendanceStatus).toBe(IMPORT_ROW_STATUS.Absent);
    expect(halfDayRow.attendanceStatus).toBe(IMPORT_ROW_STATUS.HalfDay);
  });

  it('clears both sides for a status-only change and keeps both for remarks only', () => {
    const row = buildRow({
      requiresExplicitPunchEdit: true,
      hasSavedAttendance: true,
      savedAttendanceStatus: 'FullDayLeave',
      isStatusOnly: true,
      attendanceStatus: IMPORT_ROW_STATUS.Present,
    });
    const [changed] = buildAttendanceImportRowsSaveEntries([row]);
    expect(changed).toMatchObject({
      statusWire: 'Present',
      inPunchEdit: { operation: 'clear' },
      outPunchEdit: { operation: 'clear' },
    });

    const [annotation] = buildAttendanceImportRowsSaveEntries([{
      ...row, remarks: 'Verified', attendanceStatus: IMPORT_ROW_STATUS.Absent,
    }]);
    expect(annotation).not.toHaveProperty('statusWire');
    expect(annotation).toMatchObject({
      inPunchEdit: { operation: 'keep' },
      outPunchEdit: { operation: 'keep' },
    });
  });

  it('builds a row-scoped save payload when a row is marked absent', () => {
    const entries = buildAttendanceImportRowsSaveEntries([
      buildRow({
        timeIn: '09:00',
        timeOut: '17:30',
        status: 'Present',
        statusCode: AttendanceImportRowStatusCode.Present,
        remarks: 'Changed manually',
        attendanceStatus: IMPORT_ROW_STATUS.Absent,
      }),
      buildRow({
        id: 'row-2',
        employeeId: 'employee-2',
        rowNumber: 2,
        employeeCode: 'EMP002',
        employeeName: 'Pending User',
      }),
    ]);

    expect(entries).toEqual([
      {
        rowId: 'row-1',
        employeeId: 'employee-1',
        attendanceDate: '11-04-2026',
        statusWire: 'Absent',
        inTime: '09:00',
        outTime: '17:30',
        remarks: 'Changed manually',
      },
    ]);
  });
});
