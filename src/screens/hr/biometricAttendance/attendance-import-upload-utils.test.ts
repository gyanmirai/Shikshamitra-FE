import { it, expect, describe } from 'vitest';

import {
  isSupportedAttendanceImportFile,
  getAttendanceImportFileExtension,
} from './attendance-import-upload-utils';

describe('attendance import upload utils', () => {
  it('reads the extension case-insensitively', () => {
    expect(getAttendanceImportFileExtension('  April_Attendance.XLSX  ')).toBe('xlsx');
  });

  it('accepts CSV and XLSX with known or empty browser MIME types', () => {
    expect(isSupportedAttendanceImportFile({ name: 'attendance.csv', type: 'text/csv' })).toBe(
      true
    );
    expect(
      isSupportedAttendanceImportFile({
        name: 'attendance.xlsx',
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
    ).toBe(true);
    expect(isSupportedAttendanceImportFile({ name: 'attendance.xlsx', type: '' })).toBe(true);
  });

  it('rejects unsupported extensions and mismatched mime types', () => {
    expect(
      isSupportedAttendanceImportFile({ name: 'attendance.pdf', type: 'application/pdf' })
    ).toBe(false);
    expect(
      isSupportedAttendanceImportFile({ name: 'attendance.csv', type: 'application/pdf' })
    ).toBe(false);
  });

  it('rejects legacy XLS files even when the MIME type identifies an Excel file', () => {
    expect(
      isSupportedAttendanceImportFile({ name: 'attendance.xls', type: 'application/vnd.ms-excel' })
    ).toBe(false);
  });
});
