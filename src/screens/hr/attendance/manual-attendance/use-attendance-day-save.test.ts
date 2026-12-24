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

it('requires and submits a trimmed reason for an administrator editing their own mark', async () => {
  const { result } = renderHook(useAttendanceDaySave);
  const options = {
    date: dayjs('2026-12-21'),
    rows: [{ id: 'admin', isOwnAttendance: true, canEditOwnAttendance: true,
      status: 'Present' as const, captureMode: 'manual_status' as const }],
    reload: vi.fn().mockResolvedValue({ items: [] }),
    apply: vi.fn(),
    refreshDraft: vi.fn(),
  };
  mocks.write.mockClear();
  mocks.write.mockReturnValue({ unwrap: () => Promise.resolve({ upsertedCount: 1 }) });
  await act(async () => {
    expect(await result.current.saveDay({ ...options, selfEditReason: '  ' })).toBe(false);
    expect(await result.current.saveDay({ ...options, selfEditReason: 'a'.repeat(257) })).toBe(false);
  });
  expect(mocks.write).not.toHaveBeenCalled();
  await act(async () => {
    expect(await result.current.saveDay({ ...options, selfEditReason: '  Clock offline  ' })).toBe(true);
  });
  expect(mocks.write).toHaveBeenCalledWith(expect.objectContaining({ selfEditReason: 'Clock offline' }));
  mocks.write.mockReset();
});

it('shows a paused save and preserves the draft for a successful retry', async () => {
  mocks.write.mockClear();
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
