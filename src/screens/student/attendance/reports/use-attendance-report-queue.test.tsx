import type {
  AttendanceReportJob,
  AttendanceReportRequest,
} from 'src/redux/student/attendance-management/report-api';

import { it, vi, expect } from 'vitest';
import { act, renderHook } from '@testing-library/react';

import { useAttendanceReportQueue } from './use-attendance-report-queue';

const { create, notifyError } = vi.hoisted(() => ({ create: vi.fn(), notifyError: vi.fn() }));
vi.mock('src/redux/student/attendance-management/report-api', () => ({
  useCreateAttendanceReportExportMutation: () => [create],
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: notifyError },
}));

it('keeps one request in flight and retries the same export with the same key', async () => {
  const request: AttendanceReportRequest = {
    academicYearId: 'year',
    startDate: '2026-11-23',
    endDate: '2026-11-29',
    assignedClassesOnly: true,
    belowTargetOnly: true,
    format: 'excel',
  };
  const job: AttendanceReportJob = {
    id: 'queued-job',
    reportType: 'EligibleRegister',
    request,
    format: 'excel',
    status: 'Queued',
    canDownload: false,
    creationTime: '2026-12-08T10:00:00Z',
  };
  let rejectRequest!: (error: unknown) => void;
  create
    .mockReturnValueOnce({
      abort: vi.fn(),
      unwrap: () =>
        new Promise<AttendanceReportJob>((_, reject) => {
          rejectRequest = reject;
        }),
    })
    .mockReturnValueOnce({ abort: vi.fn(), unwrap: () => Promise.resolve(job) });
  const onQueued = vi.fn();
  const { result } = renderHook(() => useAttendanceReportQueue('tenant:teacher', onQueued));
  let first!: Promise<void>;
  act(() => {
    first = result.current.queue(request);
  });
  expect(result.current.busy).toBe(true);
  await act(() => result.current.queue(request));
  expect(create).toHaveBeenCalledTimes(1);

  await act(async () => {
    rejectRequest({ data: { detail: 'Service unavailable' } });
    await first;
  });
  expect(onQueued).not.toHaveBeenCalled();
  expect(result.current.busy).toBe(false);
  expect(notifyError).toHaveBeenCalledWith({ message: 'Service unavailable' });

  await act(() => result.current.queue(request));
  expect(create).toHaveBeenCalledTimes(2);
  const firstSubmission = create.mock.calls[0][0];
  expect(firstSubmission).toEqual({
    owner: 'tenant:teacher',
    request: { ...request, clientKey: expect.any(String) },
  });
  expect(create.mock.calls[1][0]).toEqual(firstSubmission);
  expect(onQueued).toHaveBeenCalledWith(job);
});
