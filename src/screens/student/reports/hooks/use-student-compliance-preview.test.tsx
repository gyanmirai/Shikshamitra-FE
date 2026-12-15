import type { RecordsReportInput } from 'src/redux/student/records/student-record-reports-api';

import { act, renderHook } from '@testing-library/react';
import { vi, it, expect, describe, beforeEach } from 'vitest';

import { useScopedStudentReportPreview } from './use-scoped-student-report-preview';

const mocks = vi.hoisted(() => ({ query: vi.fn(), tenantId: 'tenant', userId: 'user' }));
vi.mock('react-redux', () => ({
  useSelector: (selector: (state: object) => unknown) =>
    selector({
      auth: { sessionContext: { tenantId: mocks.tenantId }, user: { sub: mocks.userId } },
    }),
}));
vi.mock('src/redux/student/records/student-record-reports-api', () => ({
  useGetRecordsReportPreviewQuery: mocks.query,
}));

const input: RecordsReportInput = {
  reportType: 'UdiseBaseline',
  academicYearId: 'year',
  boardId: 'board',
  mediumId: 'medium',
  standardId: 'class',
  divisionId: 'division',
};

describe('Scoped student report preview query', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.tenantId = 'tenant';
    mocks.userId = 'user';
  });

  it.each<RecordsReportInput>([
    input,
    { ...input, reportType: 'AgeSummary', ageAsOf: '2027-01-15' },
    { ...input, reportType: 'AgeStudentList', ageAsOf: '2027-01-15' },
    { ...input, reportType: 'LeftStudentList', exitFrom: '2026-11-01', exitTo: '2026-11-05' },
    {
      ...input,
      reportType: 'BirthdayWishList',
      birthdayFrom: '2026-12-31',
      birthdayTo: '2027-01-07',
    },
    { ...input, reportType: 'StudentDetailForm', studentId: 'selected-student' },
  ])('paginates the full saved scope for $reportType', (request) => {
    const { result } = renderHook(() =>
      useScopedStudentReportPreview({ ...request, skipCount: 55, clientKey: 'prior-job' })
    );
    expect(mocks.query).toHaveBeenLastCalledWith(
      { ...request, expectedSessionOwner: 'tenant:user', skipCount: 0, maxResultCount: 10 },
      { refetchOnMountOrArgChange: true, skip: false }
    );

    act(() => {
      result.current.setPage(2);
      result.current.setSize(25);
    });
    expect(mocks.query).toHaveBeenLastCalledWith(
      { ...request, expectedSessionOwner: 'tenant:user', skipCount: 50, maxResultCount: 25 },
      { refetchOnMountOrArgChange: true, skip: false }
    );
  });

  it('changes cache ownership with session changes and skips without a signed-in tenant', () => {
    const { rerender } = renderHook(() => useScopedStudentReportPreview(input));
    mocks.tenantId = 'new-tenant';
    mocks.userId = 'new-user';
    rerender();

    expect(mocks.query).toHaveBeenLastCalledWith(
      expect.objectContaining({ expectedSessionOwner: 'new-tenant:new-user' }),
      { refetchOnMountOrArgChange: true, skip: false }
    );

    mocks.userId = '';
    rerender();
    expect(mocks.query).toHaveBeenLastCalledWith(
      expect.objectContaining({ expectedSessionOwner: undefined }),
      { refetchOnMountOrArgChange: true, skip: true }
    );
  });

  it('reuses the report data query when only the selected file format changes', () => {
    const { rerender } = renderHook(
      ({ format }: { format: 'pdf' | 'excel' }) =>
        useScopedStudentReportPreview({ ...input, format }),
      { initialProps: { format: 'pdf' } }
    );
    rerender({ format: 'excel' });
    expect(mocks.query.mock.calls.at(-1)?.[0]).toEqual({
      ...input,
      expectedSessionOwner: 'tenant:user',
      skipCount: 0,
      maxResultCount: 10,
    });
  });
});
