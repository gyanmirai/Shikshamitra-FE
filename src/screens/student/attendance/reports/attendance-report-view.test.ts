import { it, expect } from 'vitest';
import { attendanceRegisterConfigurationHref } from 'src/constants/attendance-report-links';

import { readAttendanceReportView } from './attendance-report-view';
import {
  attendancePickerHref,
  attendanceHistoryHref,
  attendanceReportRequest,
  readAttendanceReportType,
} from './attendance-report-model';

it.each([
  ['', 'history'],
  ['search=register&page=1', 'history'],
  ['view=register', 'picker'],
  ['year=linked-year&class=class-id&from=2026-11-23&to=2026-11-29&belowTarget=1', 'picker'],
  ['assignedOnly=1', 'picker'],
  ['view=picker&year=linked-year&assignedOnly=1', 'picker'],
])('routes %s to the %s view', (query, view) => {
  expect(readAttendanceReportView(new URLSearchParams(query))).toBe(view);
});

it('reopens saved filters and preserves assignment scope and file format', () => {
  const href = attendancePickerHref({
    academicYearId: 'year',
    standardId: 'class-id',
    divisionId: 'division-id',
    startDate: '2026-11-23T00:00:00',
    endDate: '2026-11-29T00:00:00',
    assignedClassesOnly: true,
    belowTargetOnly: true,
    format: 'excel',
  });
  const params = new URL(href, 'https://student.invalid').searchParams;
  expect(readAttendanceReportView(params)).toBe('picker');
  expect(Object.fromEntries(params)).toEqual({
    view: 'picker',
    report: 'EligibleRegister',
    year: 'year',
    class: 'class-id',
    division: 'division-id',
    from: '2026-11-23',
    to: '2026-11-29',
    assignedOnly: '1',
    format: 'excel',
  });
  expect(params.has('board')).toBe(false);
  expect(params.has('medium')).toBe(false);
});

it('opens dashboard and notification register links in configuration and retains their scope', () => {
  const href = attendanceRegisterConfigurationHref(
    '/student/attendance/reports?year=year&class=class&division=division&from=2026-11-23&to=2026-11-29&assignedOnly=1&belowTarget=1&view=register'
  );
  expect(Object.fromEntries(new URL(href, 'https://student.invalid').searchParams)).toEqual({
    view: 'picker',
    report: 'EligibleRegister',
    year: 'year',
    class: 'class',
    division: 'division',
    from: '2026-11-23',
    to: '2026-11-29',
    assignedOnly: '1',
    belowTarget: '1',
  });
  expect(attendanceRegisterConfigurationHref('/student/profile')).toBe('/student/profile');
});

it('returns from the picker with history filters and pagination intact', () => {
  const history =
    'search=Excel&type=EligibleRegister&page=2&size=25&sort=creationTime&direction=desc';
  const href = attendancePickerHref(undefined, new URLSearchParams(`${history}&assignedOnly=1`));
  const params = new URL(href, 'https://student.invalid').searchParams;
  expect(attendanceHistoryHref(params.get('history') ?? '')).toBe(
    '/student/attendance/reports?type=EligibleRegister&search=Excel&page=2&size=25&sort=creationTime&direction=desc'
  );
});

it.each(['DailyStrengthAttendanceSummary', 'DailyStrengthGenderSummary'] as const)(
  'queues and reopens %s with one date and the selected class scope',
  (reportType) => {
    const request = attendanceReportRequest(
      {
        academicYearId: 'year',
        standardId: 'class-id',
        divisionId: 'division-id',
        startDate: '2026-12-07',
        endDate: '2026-12-08',
        assignedClassesOnly: true,
        belowTargetOnly: true,
      },
      reportType,
      'excel'
    );
    expect(request).toMatchObject({
      reportType,
      startDate: '2026-12-07',
      endDate: '2026-12-07',
      format: 'excel',
      assignedClassesOnly: true,
      belowTargetOnly: false,
    });
    const params = new URL(attendancePickerHref(request), 'https://student.invalid').searchParams;
    expect(readAttendanceReportType(params.get('report'))).toBe(reportType);
    expect(params.get('attendanceDate')).toBe('2026-12-07');
    expect(params.get('from')).toBeNull();
    expect(params.get('to')).toBeNull();
    expect(params.get('class')).toBe('class-id');
    expect(params.get('division')).toBe('division-id');
    expect(params.get('format')).toBe('excel');
  }
);

it('rejects unrecognized report types in URLs', () => {
  expect(readAttendanceReportType('UnconfiguredReport')).toBeUndefined();
});

it.each(['MonthlyStrengthAttendanceSummary', 'MonthlyStrengthSummary'] as const)(
  'queues %s for the whole selected calendar month and restores its optional gender',
  (reportType) => {
    const request = attendanceReportRequest(
      {
        academicYearId: 'year',
        startDate: '2028-02-16',
        endDate: '2028-02-16',
        belowTargetOnly: true,
      },
      reportType,
      'excel',
      'NotRecorded'
    );
    expect(request).toMatchObject({
      reportType,
      startDate: '2028-02-01',
      endDate: '2028-02-29',
      belowTargetOnly: false,
      gender: 'NotRecorded',
    });
    const params = new URL(attendancePickerHref(request), 'https://student.invalid').searchParams;
    expect(params.get('month')).toBe('2028-02');
    expect(params.get('gender')).toBe('NotRecorded');
    expect(params.get('from')).toBeNull();
    expect(params.get('attendanceDate')).toBeNull();
  }
);

it('retains both inclusive custom dates without changing the register range', () => {
  const request = attendanceReportRequest(
    {
      academicYearId: 'year',
      startDate: '2026-11-20',
      endDate: '2026-12-05',
      belowTargetOnly: false,
    },
    'MonthlyStrengthSummaryDateRange',
    'pdf'
  );
  expect(request).toMatchObject({ startDate: '2026-11-20', endDate: '2026-12-05' });
  const params = new URL(attendancePickerHref(request), 'https://student.invalid').searchParams;
  expect(params.get('monthlyFrom')).toBe('2026-11-20');
  expect(params.get('monthlyTo')).toBe('2026-12-05');
  expect(params.get('month')).toBeNull();
  expect(params.get('gender')).toBeNull();
});
