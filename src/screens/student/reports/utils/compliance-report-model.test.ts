import { it, expect, describe } from 'vitest';

import { studentReportHistoryColumns } from '../components/student-report-history-columns';
import {
  reportCellValue,
  reportJobActions,
  getStudentReportError,
  reportRegenerationInput,
  studentReportSourceGrants,
  formatReportBirthdayDates,
} from './compliance-report-model';

describe('Student report lifecycle', () => {
  it.each(['Queued', 'Generating'])(
    'offers cancellation but never download or regeneration while %s',
    (status) => {
      expect(reportJobActions(status, false, true, true)).toEqual({
        download: false,
        cancel: true,
        regenerate: false,
      });
    }
  );
  it.each(['Failed', 'Expired', 'Cancelled'])(
    'offers regeneration but never download for %s',
    (status) => {
      expect(reportJobActions(status, true, true, true)).toEqual({
        download: false,
        cancel: false,
        regenerate: true,
      });
    }
  );
  it('uses server download authority and independent source/action grants', () => {
    expect(reportJobActions('Completed', false, true, false)).toEqual({
      download: false,
      cancel: false,
      regenerate: false,
    });
    expect(reportJobActions('Completed', true, false, true)).toEqual({
      download: true,
      cancel: false,
      regenerate: false,
    });
  });
  it('explains a saved report that fails revalidation on download', () => {
    const error = {
      status: 403,
      data: { error: { code: 'Students:Records:ReportAuthorityChanged' } },
    };
    expect(getStudentReportError(error, 'Could not download')).toBe(
      'The saved report’s data or access has changed. Generate a new report.'
    );
  });
  it('regenerates the entire saved academic scope with a fresh command key', () => {
    expect(
      reportRegenerationInput({
        reportType: 'GujaratCompliance',
        academicYearId: 'year',
        boardId: 'board',
        mediumId: 'medium',
        standardId: 'class',
        divisionId: 'division',
        clientKey: 'old-command',
        skipCount: 25,
        maxResultCount: 25,
      })
    ).toEqual({
      reportType: 'GujaratCompliance',
      academicYearId: 'year',
      boardId: 'board',
      mediumId: 'medium',
      standardId: 'class',
      divisionId: 'division',
      skipCount: 0,
      maxResultCount: 100,
    });
  });
  it('omits unset filters serialized as null by jobs in generated report history', () => {
    const savedRequest = JSON.parse(
      '{"reportType":"GenderSummary","academicYearId":"year","boardId":null,"divisionId":null,"ageAsOf":null}'
    );
    expect(reportRegenerationInput(savedRequest)).toEqual({
      reportType: 'GenderSummary',
      academicYearId: 'year',
      skipCount: 0,
      maxResultCount: 100,
    });
  });
  it.each([
    'UdiseBaseline',
    'GujaratCompliance',
    'IdentityExceptions',
    'EligibilityTracking',
  ] as const)('requires source and sensitive-data view grants for %s', (type) => {
    expect(studentReportSourceGrants(type)).toEqual([
      'Students.Records.StudentList.View',
      'Students.IdentityCompliance.View',
    ]);
  });
  it('formats factual status labels without changing missing or restricted data', () => {
    expect(reportCellValue('APAAR consent', 'NotAsked')).toBe('Not Asked');
    expect(reportCellValue('Student', 'Restricted student')).toBe('Restricted student');
    expect(reportCellValue('PEN (masked)', null)).toBe('—');
  });
  it.each(['StudentContactList', 'ReligionSummary', 'CasteCategorySummary', 'BloodGroupSummary'] as const)(
    'requires Student List view for %s',
    (type) => {
      expect(studentReportSourceGrants(type)).toEqual(['Students.Records.StudentList.View']);
    }
  );
  it('formats the saved Birthday range and retains it when regenerating', () => {
    const request = {
      reportType: 'BirthdayWishList' as const,
      academicYearId: 'year',
      birthdayFrom: '2026-12-31',
      birthdayTo: '2027-01-07',
      clientKey: 'previous',
    };
    expect(studentReportSourceGrants(request.reportType)).toEqual(['Students.Records.Birthdays.View']);
    expect(formatReportBirthdayDates(request)).toBe('31-12-2026 – 07-01-2027');
    expect(reportRegenerationInput(request)).toEqual({
      reportType: 'BirthdayWishList',
      academicYearId: 'year',
      birthdayFrom: '2026-12-31',
      birthdayTo: '2027-01-07',
      skipCount: 0,
      maxResultCount: 100,
    });
  });
});

it('shows the five report history columns and a 12-hour created timestamp', () => {
  const history = {} as Parameters<typeof studentReportHistoryColumns>[0];
  const columns = studentReportHistoryColumns(history, () => {});
  expect(columns.map(({ label }) => label)).toEqual([
    'Report type', 'File name', 'Created', 'Rows', 'Actions',
  ]);
  const created = columns.find((item) => item.id === 'creationTime')!;
  expect(created.render?.('2026-10-13T06:07:00Z', {})).toBe('13-10-2026 11:37 AM');
  expect(created.render?.('-', {})).toBe('—');
});
