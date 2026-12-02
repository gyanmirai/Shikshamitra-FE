import { beforeEach, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useApplyAdjustment } from './useApplyAdjustment';
import { AdjustmentKind } from '../enums/adjustment.enum';
import type { AdjustmentRequest } from '../types/adjustment.types';

const state = vi.hoisted(() => ({ fetch: vi.fn(), apply: vi.fn() }));
vi.mock('src/redux/finance/adjustments/adjustmentApi', () => ({
  useLazyGetAdjustmentApplyContextQuery: () => [
    state.fetch,
    { isLoading: false, isFetching: false },
  ],
  useApplyFeeAdjustmentMutation: () => [state.apply, { isLoading: false }],
}));
beforeEach(() => {
  state.apply.mockReset();
  state.fetch.mockReset().mockReturnValue({
    unwrap: async () => ({
      kind: AdjustmentKind.PaidCredit,
      remainingAmount: 100,
      pendingFees: [
        {
          installmentId: 'due',
          dueFeeId: 'due',
          feeHeadId: 'head',
          feeHeadName: 'Tuition',
          installmentLabel: 'June 2026',
          monthOrder: 1,
          totalFees: 500,
          paidAmount: 0,
          pendingAmount: 500,
          maxApplicableAmount: 25,
        },
      ],
    }),
  });
});
const request = {
  id: 'request',
  adjustmentAmount: 100,
  remainingAdjustmentBalance: 100,
} as AdjustmentRequest;

it('respects the server-provided row limit for manual and automatic allocation', async () => {
  const { result } = renderHook(() =>
    useApplyAdjustment({ open: true, adjustment: request, approvedBy: 'Checker' })
  );
  await waitFor(() => expect(result.current.items).toHaveLength(1));
  act(() => result.current.setSelection('due', true));
  act(() => result.current.setAppliedAmount('due', 40));
  expect(result.current.items[0].appliedAmount).toBe(25);
  act(() => result.current.autoApply());
  expect(result.current.items[0].appliedAmount).toBe(25);
  expect(result.current.summary.remainingAdjustmentBalance).toBe(75);
});
it.each([AdjustmentKind.UnpaidTransfer, undefined])(
  'blocks an obsolete apply context (kind %s) even if it contains a receiving installment',
  async (kind) => {
    state.fetch.mockReturnValueOnce({
      unwrap: async () => ({
        kind,
        remainingAmount: 30,
        pendingFees: [{
          installmentId: 'due', dueFeeId: 'due', feeHeadId: 'head', feeHeadName: 'Tuition',
          installmentLabel: 'June 2026', monthOrder: 1, totalFees: 5, paidAmount: 0,
          pendingAmount: 5, maxApplicableAmount: 30,
        }],
      }),
    });
    const { result } = renderHook(() =>
      useApplyAdjustment({ open: true, adjustment: request, approvedBy: 'Checker' })
    );
    await waitFor(() => expect(result.current.errorText).toMatch(/outdated adjustment preview/i));
    expect(result.current.isContextError).toBe(true);
    expect(result.current.selectedLines).toEqual([]);
    await expect(result.current.submit()).rejects.toThrow(/load current pending fees/i);
    expect(state.apply).not.toHaveBeenCalled();
    act(() => result.current.retryLoad());
    await waitFor(() => expect(result.current.items).toHaveLength(1));
    expect(result.current.isContextError).toBe(false);
  }
);

it('applies each saved adjustment to its own installment in one batch', async () => {
  state.fetch.mockReturnValue({
    unwrap: async () => ({
      kind: 2,
      remainingAmount: 11996,
      pendingFees: [
        { dueFeeId: 'july', pendingAmount: 2092, maxApplicableAmount: 2000 },
        { dueFeeId: 'august', pendingAmount: 9996, maxApplicableAmount: 9996 },
      ].map((fee) => ({ ...fee, installmentId: fee.dueFeeId, feeHeadId: 'school' })),
    }),
  });
  state.apply.mockReset().mockReturnValue({
    unwrap: async () => ({ totalAppliedAmount: 11996, remainingAmount: 0, lines: [] }),
  });
  const { result } = renderHook(() =>
    useApplyAdjustment({ open: true, adjustment: request, approvedBy: 'Checker' })
  );
  await waitFor(() => expect(result.current.selectedLines).toHaveLength(2));

  act(() => result.current.setSelection('july', false));
  expect(result.current.selectedLines).toEqual([
    expect.objectContaining({ dueFeeId: 'july', appliedAmount: 2000, finalPendingAmount: 92 }),
    expect.objectContaining({ dueFeeId: 'august', appliedAmount: 9996, finalPendingAmount: 0 }),
  ]);
  await result.current.submit();
  expect(state.apply).toHaveBeenCalledWith(expect.objectContaining({
    body: expect.objectContaining({
      allowPartialApply: false,
      lines: [
        expect.objectContaining({ dueFeeId: 'july', appliedAmount: 2000 }),
        expect.objectContaining({ dueFeeId: 'august', appliedAmount: 9996 }),
      ],
    }),
  }));
});

it('allocates reserved paid credit in server due order across calendar years', async () => {
  state.fetch.mockReturnValue({
    unwrap: async () => ({
      kind: AdjustmentKind.PaidCredit,
      remainingAmount: 11996,
      pendingFees: [
        { installmentId: 'september', installmentLabel: 'September 2026', monthOrder: 9 },
        { installmentId: 'january', installmentLabel: 'January 2027', monthOrder: 1 },
      ].map((fee) => ({
        ...fee, dueFeeId: fee.installmentId, feeHeadId: 'head', feeHeadName: 'School Fees',
        totalFees: 9996, paidAmount: 0, pendingAmount: 9996, maxApplicableAmount: 9996,
      })),
    }),
  });
  state.apply.mockReset().mockReturnValue({
    unwrap: async () => ({ totalAppliedAmount: 11996, remainingAmount: 0, lines: [] }),
  });
  const { result } = renderHook(() =>
    useApplyAdjustment({ open: true, adjustment: request, approvedBy: 'Checker' })
  );
  const expectedAmounts = [9996, 2000];
  const expectDueOrder = () => {
    expect(result.current.selectedLines[0]).toMatchObject({
      dueFeeId: 'september',
      finalPendingAmount: 0,
    });
    expect(result.current.selectedLines.map((line) => line.appliedAmount)).toEqual(expectedAmounts);
  };
  await waitFor(expectDueOrder);
  act(() => result.current.clearAutoSelection());
  act(() => result.current.autoApply());
  expectDueOrder();

  await result.current.submit();
  expect(state.apply.mock.calls[0][0].body.lines).toEqual(expectedAmounts.map((amount, index) =>
    expect.objectContaining({ dueFeeId: index === 0 ? 'september' : 'january', appliedAmount: amount })
  ));
});
it('shows an actionable context error and permits retry after a failed read', async () => {
  state.fetch.mockReturnValueOnce({
    unwrap: async () => {
      throw new Error('Offline');
    },
  });
  const { result } = renderHook(() =>
    useApplyAdjustment({ open: true, adjustment: request, approvedBy: 'Checker' })
  );
  await waitFor(() => expect(result.current.errorText).toMatch(/could not load/i));
  act(() => result.current.retryLoad());
  await waitFor(() => expect(result.current.items).toHaveLength(1));
  expect(result.current.errorText).toBe('');
});

it('directs the reviewer to edit a request when its installment balance has changed', async () => {
  state.fetch.mockReturnValueOnce({
    unwrap: async () => {
      throw { data: { error: { code: 'Finance:FeeAdjustment:SelectedInstallmentsChanged' } } };
    },
  });
  const { result } = renderHook(() =>
    useApplyAdjustment({ open: true, adjustment: request, approvedBy: 'Checker' })
  );
  await waitFor(() => expect(result.current.errorText).toMatch(/edit the request/i));
  expect(result.current.selectedLines).toEqual([]);
  await expect(result.current.submit()).rejects.toThrow(/load current pending fees/i);
});

it('retains incomplete decimal drafts and only permits a complete positive amount to be reviewed', async () => {
  const { result } = renderHook(() =>
    useApplyAdjustment({ open: true, adjustment: request, approvedBy: 'Checker' })
  );
  await waitFor(() => expect(result.current.items).toHaveLength(1));
  act(() => result.current.setSelection('due', true));
  act(() => result.current.setAppliedAmount('due', '12.'));
  expect(result.current.items[0].amountDraft).toBe('12.');
  expect(result.current.hasInvalidAmounts).toBe(true);
  act(() => result.current.setAppliedAmount('due', '12.50'));
  expect(result.current.items[0].amountDraft).toBe('12.50');
  expect(result.current.hasInvalidAmounts).toBe(false);
  expect(result.current.selectedLines[0].appliedAmount).toBe(12.5);
});

it('reuses the same idempotency key after a lost response, and renews it only when the payload changes', async () => {
  const response = {
    totalAppliedAmount: 12.5,
    remainingAmount: 87.5,
    selectedInstallmentsCount: 1,
    lines: [],
  };
  state.apply
    .mockReset()
    .mockReturnValueOnce({
      unwrap: async () => {
        throw new Error('Response lost');
      },
    })
    .mockReturnValue({ unwrap: async () => response });
  const { result } = renderHook(() =>
    useApplyAdjustment({ open: true, adjustment: request, approvedBy: 'Checker' })
  );
  await waitFor(() => expect(result.current.items).toHaveLength(1));
  act(() => result.current.setSelection('due', true));
  act(() => result.current.setAppliedAmount('due', '12.50'));
  await expect(result.current.submit()).rejects.toThrow('Response lost');
  await result.current.submit();
  expect(state.apply.mock.calls[0][0].idempotencyKey).toBe(
    state.apply.mock.calls[1][0].idempotencyKey
  );
  act(() => result.current.setAppliedAmount('due', '10'));
  await result.current.submit();
  expect(state.apply.mock.calls[2][0].idempotencyKey).not.toBe(
    state.apply.mock.calls[0][0].idempotencyKey
  );
});
