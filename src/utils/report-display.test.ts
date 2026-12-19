import { it, expect, describe } from 'vitest';

import { formatReportCellValue, formatReportColumnLabel } from './report-display';

describe('Report date and time display', () => {
  it.each([
    ['Assignment as of', '2026-12-18', '18-12-2026'],
    ['Date', '2026-12-18 to 2026-12-21', '18-12-2026 to 21-12-2026'],
    ['Date', '18/12/2026', '18-12-2026'],
    ['Start', '00:05', '12:05 AM'],
    ['End', '12:15', '12:15 PM'],
    ['Completed at', '2026-12-18 17:45', '18-12-2026 5:45 PM'],
    ['Last UDISE export', '2026-12-18T17:05:00.1234567+05:30', '18-12-2026 5:05 PM +05:30'],
    ['Route code', '2026-12-18', '2026-12-18'],
    ['Remarks', '13:30', '13:30'],
    ['Due date', 'Restricted', 'Restricted'],
  ])('formats %s without changing the stored data value', (label, value, expected) => {
    expect(formatReportCellValue(label, value)).toBe(expected);
  });

  it('formats dynamic calendar headers and dates in student detail fields', () => {
    expect(formatReportColumnLabel('2026-12-18')).toBe('18-12-2026');
    expect(formatReportCellValue('Value', '2026-12-18', { Field: 'Date of birth' })).toBe(
      '18-12-2026'
    );
    expect(formatReportCellValue('Value', '2026-12-18', { Field: 'GR number' })).toBe(
      '2026-12-18'
    );
  });
});
