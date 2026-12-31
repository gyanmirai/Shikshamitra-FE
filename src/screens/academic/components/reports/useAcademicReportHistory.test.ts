import { it, expect } from 'vitest';

import { readReportRequest } from './useAcademicReportHistory';

it('restores report filters and uses the export type for older saved requests', () => {
  const filters = { classIds: ['class-1'], teacherIds: ['teacher-1'] };
  expect(readReportRequest({ reportType: 'Timetable', requestJson: JSON.stringify({ filters }) }))
    .toEqual({ reportType: 'Timetable', filters });
  expect(readReportRequest({ reportType: 'Homework', requestJson: null }))
    .toEqual({ reportType: 'Homework', filters: {} });
});

it.each(['null', '[]', '{', '{"filters":[]}', '{"reportType":3}'])(
  'rejects malformed saved parameters %s',
  (requestJson) => {
    expect(() => readReportRequest({ reportType: 'Homework', requestJson })).toThrow();
  }
);
