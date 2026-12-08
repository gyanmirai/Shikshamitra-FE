import type { RootState } from 'src/redux/store';
import type { RecordsReportInput } from 'src/redux/student/records/student-record-reports-api';

import { it, vi, expect } from 'vitest';
import { act, renderHook } from '@testing-library/react';

import { useStudentReportQueue } from './use-student-report-queue';

const mocks = vi.hoisted(() => ({ create: vi.fn() }));

vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('src/redux/session-cache', () => ({
  getAuthSessionCacheRevision: () => 1,
  isAuthSessionOwnerCurrent: () => true,
}));
vi.mock('src/redux/student/records/student-record-reports-api', () => ({
  useCreateRecordsReportMutation: () => [mocks.create],
  useLazyGetRecordsReportPreviewQuery: () => [vi.fn()],
}));

it('keeps the saved report year separate from the active year when switching reports', async () => {
  const savedRequest: RecordsReportInput = {
    reportType: 'GenderSummary',
    academicYearId: 'previous-year',
    format: 'pdf',
  };
  const nextRequest: RecordsReportInput = {
    reportType: 'GenderStrength',
    academicYearId: 'active-year',
    format: 'excel',
  };
  const permissions = [
    'Students.Records.Reports.View',
    'Students.Records.Reports.Add',
    'Students.Records.StudentList.View',
  ].map((name) => ({ name, isGranted: true })) as RootState['auth']['permissions'];
  mocks.create.mockReturnValue({ unwrap: async () => ({ id: 'job-id' }) });
  const { result } = renderHook(() =>
    useStudentReportQueue({
      owner: 'tenant:staff',
      yearId: 'active-year',
      savedRequest,
      permissions,
      onQueued: vi.fn(),
    })
  );

  await act(async () => result.current.queueReport(savedRequest, true));
  await act(async () => result.current.queueReport(nextRequest, true));
  await act(async () =>
    result.current.queueReport({ ...nextRequest, academicYearId: 'previous-year' }, true)
  );

  expect(mocks.create).toHaveBeenCalledTimes(2);
  expect(mocks.create).toHaveBeenNthCalledWith(1, expect.objectContaining(savedRequest));
  expect(mocks.create).toHaveBeenNthCalledWith(2, expect.objectContaining(nextRequest));
});
