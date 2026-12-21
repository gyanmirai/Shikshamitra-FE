import dayjs from 'dayjs';
import { it, vi, expect } from 'vitest';
import { act, renderHook } from '@testing-library/react';

import { useAttendanceDaySave } from './use-attendance-day-save';

const mocks = vi.hoisted(() => ({ write: vi.fn(), error: vi.fn(), success: vi.fn() }));

vi.mock('src/redux/customQueryAndMutation', () => ({ default: () => [mocks.write] }));
vi.mock('src/redux/hr/attendanceApi', () => ({ useSaveDayAttendanceMutation: vi.fn() }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { error: mocks.error, success: mocks.success },
}));

it('shows a paused save and preserves the draft for a successful retry', async () => {
  const failure = { status: 409, data: { errorCode: 'HR:Attendance:WritesPaused' } };
  mocks.write.mockReturnValueOnce({ unwrap: () => Promise.reject(failure) });
  mocks.write.mockReturnValueOnce({ unwrap: () => Promise.resolve({ upsertedCount: 1 }) });
  const { result } = renderHook(useAttendanceDaySave);
  const options = {
    date: dayjs('2026-12-21'),
    rows: [{ id: 'staff-1', status: 'Present' as const, captureMode: 'manual_status' as const }],
    reload: vi.fn().mockResolvedValue({ items: [] }),
    apply: vi.fn(),
    refreshDraft: vi.fn(),
  };

  await act(async () => { expect(await result.current.saveDay(options)).toBe(false); });
  expect(mocks.error).toHaveBeenCalledWith({
    message: 'Attendance and leave writes are paused for this school.',
  });
  expect(options.reload).not.toHaveBeenCalled();
  expect(options.refreshDraft).not.toHaveBeenCalled();

  await act(async () => { expect(await result.current.saveDay(options)).toBe(true); });
  expect(mocks.write.mock.calls[0][0]).toEqual(mocks.write.mock.calls[1][0]);
  expect(options.apply).toHaveBeenCalledWith({ items: [] });
});
