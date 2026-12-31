import dayjs from 'dayjs';
import { act, renderHook } from '@testing-library/react';
import { vi, it, expect, describe, beforeEach } from 'vitest';

import { useScopedStudentReportForm } from './use-scoped-student-report-form';

const mocks = vi.hoisted(() => ({
  year: { id: 'year-1', name: '2026–27' },
  permissions: [
    'Students.Records.Reports.View',
    'Students.Records.StudentList.View',
    'Students.IdentityCompliance.View',
    'Students.Records.Reports.Add',
  ],
  query: vi.fn(),
  birthdayQuery: vi.fn(),
  response: {
    currentData: {
      academicYears: [{ id: 'year-1', name: '2026–27' }],
      boards: [
        { id: 'board-1', name: 'CBSE', boardType: 'CBSE' },
        { id: 'board-2', name: 'GSEB', boardType: 'GSEB' },
      ],
      mediums: [
        { id: 'medium-1', name: 'English', parentId: 'board-1' },
        { id: 'medium-2', name: 'Gujarati', parentId: 'board-2' },
      ],
      standards: [
        { id: 'class-1', name: 'Class 1', parentId: 'medium-1' },
        { id: 'class-2', name: 'Class 2', parentId: 'medium-2' },
      ],
      divisions: [{ id: 'division-1', name: 'A', parentId: 'class-1' }],
    },
    isFetching: false,
    isError: false,
  },
}));
vi.mock('src/redux/student/records/student-birthdays-api', () => ({
  useGetStudentBirthdayOptionsQuery: (...args: unknown[]) => {
    mocks.birthdayQuery(...args);
    return mocks.response;
  },
}));
vi.mock('react-redux', () => ({
  useSelector: (selector: (state: object) => unknown) =>
    selector({
      globalState: { currentYear: mocks.year },
      auth: { permissions: mocks.permissions.map((name) => ({ name, isGranted: true })) },
    }),
}));
vi.mock('src/redux/student/records/student-records-api', () => ({
  useGetStudentRecordsDirectoryOptionsQuery: (...args: unknown[]) => {
    mocks.query(...args);
    return mocks.response;
  },
}));

beforeEach(() => {
  mocks.year = { id: 'year-1', name: '2026–27' };
  mocks.permissions = [
    'Students.Records.Reports.View',
    'Students.Records.StudentList.View',
    'Students.IdentityCompliance.View',
    'Students.Records.Reports.Add',
  ];
  mocks.response.currentData.boards[1].name = 'GSEB';
  mocks.response.isError = false;
  mocks.query.mockClear();
  mocks.birthdayQuery.mockClear();
});

describe('Student Records export format', () => {
  it.each([
    ['AddressLabels', 'pdf'],
    ['StudentDetailForm', 'pdf'],
    ['DivisionStrength', 'excel'],
  ] as const)('defaults the export format for %s to %s', (type, format) => {
    const { result } = renderHook(() => useScopedStudentReportForm(type));

    expect(result.current.form.values.format).toBe(format);
  });

  it('includes the selected format when directly queueing an export', async () => {
    const onQueue = vi.fn(async () => {});
    const { result } = renderHook(() => useScopedStudentReportForm('DivisionStrength', { onQueue }));

    await act(async () => {
      await result.current.form.setFieldValue('format', 'pdf');
    });
    await act(async () => {
      await result.current.submit('queue');
    });

    expect(onQueue).toHaveBeenCalledExactlyOnceWith({
      reportType: 'DivisionStrength',
      academicYearId: 'year-1',
      format: 'pdf',
      listFilters: { enhanced: true, boardIds: [], mediumIds: [], standardIds: [], divisionIds: [] },
      skipCount: 0,
      maxResultCount: 100,
    });
  });

  it('includes the selected format in the preview request for queueing from Preview', async () => {
    const { result } = renderHook(() => useScopedStudentReportForm('AddressLabels'));

    await act(async () => {
      await result.current.form.setFieldValue('format', 'excel');
    });
    await act(async () => {
      await result.current.submit('preview');
    });

    expect(result.current.request).toMatchObject({ reportType: 'AddressLabels', format: 'excel' });
  });

  it('restores the saved format after resetting form changes', async () => {
    const { result } = renderHook(() =>
      useScopedStudentReportForm('DivisionStrength', {
        savedRequest: { reportType: 'DivisionStrength', academicYearId: 'year-1', format: 'pdf' },
      })
    );

    expect(result.current.form.values.format).toBe('pdf');
    await act(async () => {
      await result.current.form.setFieldValue('format', 'excel');
    });
    await act(async () => {
      result.current.resetFilters();
    });

    expect(result.current.form.values.format).toBe('pdf');
  });
});

describe('Compliance report scope', () => {
  it('previews all permitted divisions without a hidden required division or organization', async () => {
    const { result } = renderHook(() => useScopedStudentReportForm('UdiseBaseline'));
    await act(async () => {
      await result.current.form.submitForm();
    });
    expect(result.current.request).toEqual({
      reportType: 'UdiseBaseline',
      academicYearId: 'year-1',
      format: 'excel',
      listFilters: { enhanced: true, boardIds: [], mediumIds: [], standardIds: [], divisionIds: [], lastUdiseExportFrom: undefined, lastUdiseExportTo: undefined },
      skipCount: 0,
      maxResultCount: 25,
    });
  });
  it('sends the actual selected board/medium/class/division and clears descendants when parent changes', async () => {
    const { result } = renderHook(() => useScopedStudentReportForm('EligibilityTracking'));
    await act(async () => {
      await result.current.form.setFieldValue('listFilters', { enhanced: true, boardIds: ['board-1'], mediumIds: ['medium-1'], standardIds: ['class-1'], divisionIds: ['division-1'] });
    });
    await act(async () => {
      await result.current.form.submitForm();
    });
    expect(result.current.request).toMatchObject({
      listFilters: { mediumIds: ['medium-1'], standardIds: ['class-1'], divisionIds: ['division-1'] },
    });
    await act(async () => {
      result.current.changeListFilter('boardIds', ['board-2']);
    });
    expect(result.current.form.values).toMatchObject({
      academicYearId: 'year-1',
      ageAsOf: null,
      exitFrom: null,
      exitTo: null,
      birthdayDates: [null, null],
      listFilters: { boardIds: ['board-2'], mediumIds: [], standardIds: [], divisionIds: [] },
    });
    expect(result.current.request).toBeNull();
  });
  it.each(['Renamed state board', 'gseb'])(
    'uses the recorded GSEB board type even when the displayed name is %s',
    async (name) => {
      mocks.response.currentData.boards[1].name = name;
      const { result } = renderHook(() => useScopedStudentReportForm('GujaratCompliance'));
      expect(result.current.boards.map((item) => item.id)).toEqual(['board-2']);
      await act(async () => {
        result.current.changeListFilter('boardIds', ['board-2']);
      });
      expect(result.current.mediums.map((item) => item.id)).toEqual(['medium-2']);
      await act(async () => {
        result.current.changeListFilter('mediumIds', ['medium-2']);
      });
      await act(async () => {
        result.current.changeListFilter('standardIds', ['class-2']);
      });
      await act(async () => {
        await result.current.form.submitForm();
      });
      expect(result.current.request).toMatchObject({
        reportType: 'GujaratCompliance',
        academicYearId: 'year-1',
        listFilters: { boardIds: ['board-2'], mediumIds: ['medium-2'], standardIds: ['class-2'] },
      });
    }
  );
  it('preserves its visible captured year when global selection changes', () => {
    const { result, rerender } = renderHook(() => useScopedStudentReportForm('IdentityExceptions'));
    mocks.year = { id: 'year-2', name: '2027–28' };
    rerender();
    expect(result.current.year?.id).toBe('year-1');
    expect(result.current.form.values.academicYearId).toBe('year-1');
    expect(mocks.query).toHaveBeenLastCalledWith({ academicYearId: 'year-1' }, { skip: false });
  });
  it('restores an older saved academic year and its report-specific constraints for queueing', async () => {
    mocks.year = { id: 'year-2', name: '2027–28' };
    const onQueue = vi.fn(async () => {});
    const { result } = renderHook(() =>
      useScopedStudentReportForm('AgeSummary', {
        onQueue,
        savedRequest: {
          reportType: 'AgeSummary',
          academicYearId: 'year-1',
          boardId: 'board-1',
          mediumId: 'medium-1',
          standardId: 'class-1',
          divisionId: 'division-1',
          ageAsOf: '2027-01-15',
          clientKey: 'old-job',
          skipCount: 20,
        },
      })
    );

    expect(result.current.year).toMatchObject({ id: 'year-1', name: '2026–27' });
    expect(mocks.query).toHaveBeenLastCalledWith({ academicYearId: 'year-1' }, { skip: false });
    await act(async () => {
      await result.current.submit('queue');
    });
    expect(onQueue).toHaveBeenCalledExactlyOnceWith({
      reportType: 'AgeSummary',
      academicYearId: 'year-1',
      format: 'excel',
      listFilters: { enhanced: true, boardIds: ['board-1'], mediumIds: ['medium-1'], standardIds: ['class-1'], divisionIds: ['division-1'] },
      ageAsOf: '2027-01-15',
      skipCount: 0,
      maxResultCount: 100,
    });
    expect(result.current.request).toBeNull();
  });

  it('blocks queueing a saved scope that is now unavailable or lacks the Reports Add grant', async () => {
    const onQueue = vi.fn(async () => {});
    const { result, rerender } = renderHook(() =>
      useScopedStudentReportForm('DivisionStrength', {
        onQueue,
        savedRequest: {
          reportType: 'DivisionStrength',
          academicYearId: 'year-1',
          divisionId: 'unavailable',
        },
      })
    );
    expect(result.current.validScope).toBe(false);
    await act(async () => {
      await result.current.submit('queue');
    });
    expect(onQueue).not.toHaveBeenCalled();

    await act(async () => {
      result.current.changeListFilter('divisionIds', ['division-1']);
    });
    mocks.permissions = mocks.permissions.filter((name) => name !== 'Students.Records.Reports.Add');
    rerender();
    await act(async () => {
      await result.current.submit('queue');
    });
    expect(onQueue).not.toHaveBeenCalled();
    await act(async () => {
      await result.current.submit('preview');
    });
    expect(result.current.request).toMatchObject({ listFilters: { divisionIds: ['division-1'] } });
  });
  it('does not fetch or preview compliance data without Identity Compliance view access', async () => {
    mocks.permissions = mocks.permissions.filter(
      (name) => name !== 'Students.IdentityCompliance.View'
    );
    const { result } = renderHook(() => useScopedStudentReportForm('UdiseBaseline'));
    await act(async () => {
      await result.current.form.submitForm();
    });
    expect(result.current.request).toBeNull();
    expect(mocks.query).toHaveBeenLastCalledWith({ academicYearId: 'year-1' }, { skip: true });
  });
  it('previews division strength without Identity Compliance access and keeps generation read-only without Reports Add', async () => {
    mocks.permissions = ['Students.Records.Reports.View', 'Students.Records.StudentList.View'];
    const { result } = renderHook(() => useScopedStudentReportForm('DivisionStrength'));
    await act(async () => {
      result.current.changeListFilter('divisionIds', ['division-1']);
    });
    await act(async () => {
      await result.current.form.submitForm();
    });
    expect(result.current.request).toMatchObject({
      reportType: 'DivisionStrength',
      academicYearId: 'year-1',
      listFilters: { divisionIds: ['division-1'] },
    });
    expect(result.current.canGenerate).toBe(false);
    expect(result.current.request).not.toHaveProperty('ageAsOf');
    expect(mocks.query).toHaveBeenLastCalledWith({ academicYearId: 'year-1' }, { skip: false });
  });
  it.each(['AgeSummary', 'AgeStudentList'] as const)(
    'requires a valid age date for %s and serializes it without a time',
    async (reportType) => {
      const { result } = renderHook(() => useScopedStudentReportForm(reportType));
      expect(result.current.form.values.ageAsOf?.format('YYYY-MM-DD')).toBe(result.current.schoolDate.format('YYYY-MM-DD'));
      await act(async () => {
        await result.current.form.setFieldValue('ageAsOf', null);
      });
      await act(async () => {
        await result.current.form.submitForm();
      });
      expect(result.current.form.errors.ageAsOf).toBe('Select the date to calculate age.');
      expect(result.current.request).toBeNull();
      await act(async () => {
        await result.current.form.setFieldValue('ageAsOf', dayjs('invalid'));
      });
      await act(async () => {
        await result.current.form.submitForm();
      });
      expect(result.current.form.errors.ageAsOf).toBe('Enter a valid date.');
      expect(result.current.request).toBeNull();
      await act(async () => {
        await result.current.form.setFieldValue('ageAsOf', dayjs('2027-01-15T21:30:00'));
      });
      await act(async () => {
        await result.current.form.submitForm();
      });
      expect(result.current.request).toMatchObject({ reportType, ageAsOf: '2027-01-15' });
    }
  );
  it('requires Transitions View before fetching scope or previewing the left-student list', async () => {
    const { result } = renderHook(() => useScopedStudentReportForm('LeftStudentList'));
    await act(async () => {
      await result.current.form.submitForm();
    });
    expect(result.current.request).toBeNull();
    expect(mocks.query).toHaveBeenLastCalledWith({ academicYearId: 'year-1' }, { skip: true });
  });
  it('rejects inverted exit dates and preserves an explicitly selected calendar date', async () => {
    mocks.permissions.push('Students.Records.Transitions.View');
    const { result } = renderHook(() => useScopedStudentReportForm('LeftStudentList'));
    await act(async () => {
      await result.current.form.setFieldValue('exitFrom', dayjs('2026-11-05'));
      await result.current.form.setFieldValue('exitTo', dayjs('2026-11-04'));
    });
    await act(async () => {
      await result.current.form.submitForm();
    });
    expect(result.current.form.errors.exitTo).toBe('Exit to must be on or after Exit from.');
    expect(result.current.request).toBeNull();
    await act(async () => {
      await result.current.form.setFieldValue('exitTo', dayjs('2026-11-05T21:00:00'));
    });
    await act(async () => {
      await result.current.form.submitForm();
    });
    expect(result.current.request).toMatchObject({
      reportType: 'LeftStudentList',
      exitFrom: '2026-11-05',
      exitTo: '2026-11-05',
    });
    expect(result.current.request).not.toHaveProperty('ageAsOf');
  });
  it('allows the whole selected academic year for the left-student list', async () => {
    mocks.permissions.push('Students.Records.Transitions.View');
    const { result } = renderHook(() => useScopedStudentReportForm('LeftStudentList'));
    await act(async () => {
      await result.current.form.submitForm();
    });
    expect(result.current.request).toMatchObject({
      reportType: 'LeftStudentList',
      academicYearId: 'year-1',
    });
    expect(result.current.request).not.toHaveProperty('exitFrom');
    expect(result.current.request).not.toHaveProperty('exitTo');
  });
  it('keeps the filters after a scope read fails', async () => {
    const { result, rerender } = renderHook(() => useScopedStudentReportForm('UdiseBaseline'));
    await act(async () => {
      result.current.changeListFilter('boardIds', ['board-1']);
    });
    mocks.response.isError = true;
    rerender();
    await act(async () => {
      await result.current.form.submitForm();
    });
    expect(result.current.request).toBeNull();
    expect(result.current.form.values.listFilters.boardIds).toEqual(['board-1']);
  });
  it('uses inclusive calendar dates for the last UDISE export filter and rejects inverted bounds', async () => {
    const { result } = renderHook(() => useScopedStudentReportForm('UdiseBaseline'));
    await act(async () => {
      await result.current.form.setFieldValue('udiseExportFrom', dayjs('2026-12-02'));
      await result.current.form.setFieldValue('udiseExportTo', dayjs('2026-12-01'));
    });
    await act(async () => { await result.current.form.submitForm(); });
    expect(result.current.form.errors.udiseExportTo).toBe('Export to must be on or after Export from.');
    expect(result.current.request).toBeNull();
    await act(async () => { await result.current.form.setFieldValue('udiseExportTo', dayjs('2026-12-02')); });
    await act(async () => { await result.current.form.submitForm(); });
    expect(result.current.request).toMatchObject({ listFilters: { lastUdiseExportFrom: '2026-12-02', lastUdiseExportTo: '2026-12-02' } });
  });
});

describe('Birthday wish list scope', () => {
  it('needs Birthday view, independently of Student List view', async () => {
    const { result, rerender } = renderHook(() => useScopedStudentReportForm('BirthdayWishList'));
    expect(result.current.canRead).toBe(false);
    expect(mocks.birthdayQuery).toHaveBeenLastCalledWith({ academicYearId: 'year-1' }, { skip: true });

    mocks.permissions = ['Students.Records.Reports.View', 'Students.Records.Birthdays.View'];
    rerender();
    expect(result.current.canRead).toBe(true);
    expect(result.current.canGenerate).toBe(false);
    expect(mocks.query).toHaveBeenLastCalledWith({ academicYearId: 'year-1' }, { skip: true });
    expect(mocks.birthdayQuery).toHaveBeenLastCalledWith({ academicYearId: 'year-1' }, { skip: false });
  });

  it('requires an inclusive date range and keeps it when optional academic filters are cleared', async () => {
    mocks.permissions.push('Students.Records.Birthdays.View');
    const { result } = renderHook(() => useScopedStudentReportForm('BirthdayWishList'));
    await act(async () => {
      await result.current.form.submitForm();
    });
    expect(result.current.request).toMatchObject({
      ageAsOf: result.current.schoolDate.format('YYYY-MM-DD'),
      birthdayFrom: result.current.schoolDate.add(1, 'day').format('YYYY-MM-DD'),
      birthdayTo: result.current.schoolDate.add(7, 'day').format('YYYY-MM-DD'),
      listFilters: { enhanced: true, divisionIds: [] },
    });
    await act(async () => {
      await result.current.form.setFieldValue('birthdayDates', [dayjs('2026-07-01T16:30:00'), dayjs('2026-07-01T23:59:00')]);
    });
    await act(async () => {
      result.current.changeListFilter('divisionIds', ['division-1']);
    });
    await act(async () => {
      await result.current.form.submitForm();
    });
    expect(result.current.request).toMatchObject({
      reportType: 'BirthdayWishList',
      academicYearId: 'year-1',
      listFilters: { divisionIds: ['division-1'] },
      birthdayFrom: '2026-07-01',
      birthdayTo: '2026-07-01',
    });
    expect(result.current.canGenerate).toBe(true);

    await act(async () => {
      result.current.clearFilters();
    });
    await act(async () => {
      await result.current.form.submitForm();
    });
    expect(result.current.request).toMatchObject({
      listFilters: { divisionIds: [] },
      birthdayFrom: '2026-07-01',
      birthdayTo: '2026-07-01',
    });
  });

  it.each([
    ['2027-07-02', '2027-07-01', 'Choose an end date on or after the start date.'],
    ['2027-12-31', '2028-12-31', 'Choose a range of up to 366 days.'],
    ['invalid', '2026-07-01', 'Choose a valid start and end date.'],
  ])('rejects a range from %s to %s', async (from, to, error) => {
    mocks.permissions.push('Students.Records.Birthdays.View');
    const { result } = renderHook(() => useScopedStudentReportForm('BirthdayWishList'));
    await act(async () => {
      await result.current.form.setFieldValue('birthdayDates', [dayjs(from), dayjs(to)]);
    });
    await act(async () => {
      await result.current.form.submitForm();
    });
    expect(result.current.form.errors.birthdayDates).toBe(error);
    expect(result.current.request).toBeNull();
  });
});

describe('Records detail and admissions report scope', () => {
  it('restores a saved student under the captured academic year and placement', async () => {
    mocks.year = { id: 'year-2', name: '2027–28' };
    const savedRequest = {
      reportType: 'StudentDetailForm' as const,
      academicYearId: 'year-1',
      boardId: 'board-1',
      mediumId: 'medium-1',
      standardId: 'class-1',
      divisionId: 'division-1',
      studentId: 'saved-student',
    };
    const { result } = renderHook(() =>
      useScopedStudentReportForm('StudentDetailForm', { savedRequest })
    );

    expect(result.current.form.values.studentId).toBe('saved-student');
    await act(async () => {
      await result.current.submit('preview');
    });
    expect(result.current.request).toMatchObject({
      reportType: 'StudentDetailForm', academicYearId: 'year-1', studentId: 'saved-student',
      listFilters: { enhanced: true, boardIds: ['board-1'], mediumIds: ['medium-1'], standardIds: ['class-1'], divisionIds: ['division-1'] },
    });

    await act(async () => {
      result.current.changeListFilter('divisionIds', []);
    });
    expect(result.current.form.values.studentId).toBe('');
    await act(async () => {
      result.current.resetFilters();
    });
    expect(result.current.form.values.studentId).toBe('saved-student');
    expect(result.current.form.values.listFilters.divisionIds).toEqual(['division-1']);
  });

  it('requires one student for the details form and clears the selection when the placement changes', async () => {
    const { result } = renderHook(() => useScopedStudentReportForm('StudentDetailForm'));
    await act(async () => { await result.current.form.submitForm(); });
    expect(result.current.request).toBeNull();
    expect(result.current.form.errors.studentId).toBe('Select a student.');
    await act(async () => { await result.current.form.setFieldValue('studentId', 'student-1'); });
    await act(async () => { await result.current.form.submitForm(); });
    expect(result.current.request).toMatchObject({ studentId: 'student-1' });
    await act(async () => { result.current.changeListFilter('boardIds', ['board-1']); });
    expect(result.current.form.values.studentId).toBe('');
    expect(result.current.request).toBeNull();
  });

  it('blocks new admissions without Onboarding view and sends only valid inclusive calendar dates', async () => {
    mocks.permissions.push('Students.Admissions.Applications.View');
    const { result, rerender } = renderHook(() => useScopedStudentReportForm('NewStudentAdmissions'));
    expect(result.current.canRead).toBe(false);
    expect(mocks.query).toHaveBeenLastCalledWith({ academicYearId: 'year-1' }, { skip: true });
    mocks.permissions.push('Students.Onboarding.View');
    rerender();
    await act(async () => { await result.current.form.submitForm(); });
    expect(result.current.request).toBeNull();
    await act(async () => {
      await result.current.form.setFieldValue('admissionDates', [dayjs('2026-07-02'), dayjs('2026-07-01')]);
    });
    await act(async () => { await result.current.form.submitForm(); });
    expect(result.current.request).toBeNull();
    expect(result.current.form.errors.admissionDates).toBe('Choose an end date on or after the start date.');
    await act(async () => {
      await result.current.form.setFieldValue('admissionDates', [dayjs('2026-07-02T10:00:00'), dayjs('2026-07-02T18:00:00')]);
    });
    await act(async () => { await result.current.form.submitForm(); });
    expect(result.current.request).toMatchObject({
      reportType: 'NewStudentAdmissions',
      admissionFrom: '2026-07-02',
      admissionTo: '2026-07-02',
    });
  });

  it('keeps the selected category in the request and lets users clear that optional filter', async () => {
    const { result, rerender } = renderHook(() => useScopedStudentReportForm('AdmissionCategoryList'));
    expect(result.current.canRead).toBe(false);
    mocks.permissions.push('Students.Admissions.Applications.View');
    rerender();
    await act(async () => { result.current.changeListFilter('admissionTypes', ['Rte', 'NotRecorded']); });
    await act(async () => { await result.current.form.submitForm(); });
    expect(result.current.request).toMatchObject({ listFilters: { admissionTypes: ['Rte', 'NotRecorded'] } });
    await act(async () => { result.current.clearFilters(); });
    await act(async () => { await result.current.form.submitForm(); });
    expect(result.current.request).not.toHaveProperty('admissionTrack');
    expect(result.current.request?.listFilters?.admissionTypes ?? []).toEqual([]);
  });
});
