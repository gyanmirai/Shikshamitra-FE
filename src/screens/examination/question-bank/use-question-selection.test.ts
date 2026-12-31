import { it, vi, expect } from 'vitest';
import { act, renderHook } from '@testing-library/react';

import { useQuestionSelection } from './use-question-selection';

vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn() },
}));

const rows = Array.from({ length: 7 }, (_, i) => ({ id: String(i), status: i === 6 ? 3 : 1 }));

it('keeps selection within eligible rows after a filter or status change', () => {
  const { result, rerender } = renderHook((items) => useQuestionSelection(items, vi.fn()), {
    initialProps: rows,
  });
  act(() => result.current.handleToggleAllEligibleQuestions());
  expect(result.current.selectedQuestionIds.size).toBe(6);
  rerender([{ ...rows[0], status: 3 }, rows[1]]);
  expect([...result.current.selectedQuestionIds]).toEqual(['1']);
});

it('submits five at a time and leaves only failed questions selected for retry', async () => {
  let active = 0;
  let peak = 0;
  const submit = vi.fn(({ id }: { id: string }) => ({
    unwrap: async () => {
      active += 1;
      peak = Math.max(peak, active);
      await Promise.resolve();
      active -= 1;
      if (id === '2') throw new Error('Failed');
    },
  }));
  const { result } = renderHook(() => useQuestionSelection(rows, submit));
  act(() => result.current.handleToggleAllEligibleQuestions());
  await act(async () => result.current.handleBulkSubmitQuestions());
  expect(peak).toBe(5);
  expect(submit).toHaveBeenCalledTimes(6);
  expect([...result.current.selectedQuestionIds]).toEqual(['2']);
  expect(result.current.isBulkSubmitting).toBe(false);
});
