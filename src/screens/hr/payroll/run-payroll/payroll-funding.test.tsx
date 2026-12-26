import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { usePayrollFunding } from './payroll-funding';

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock('src/redux/runPayroll/runPayrollApi', () => ({
  useGetPayrollFundingOptionsQuery: mocks.query,
}));

describe('payroll funding selection', () => {
  beforeEach(() => {
    mocks.query.mockReturnValue({
      currentData: [
        { id: 'default', name: 'Default bank', isDefault: true, availableBalance: 100 },
        { id: 'funded', name: 'Another bank', isDefault: false, availableBalance: 500 },
        { id: 'unconfigured', name: 'Unconfigured bank', isDefault: false, availableBalance: null },
      ],
      isLoading: false, isFetching: false, isError: false, refetch: mocks.refetch,
    });
  });

  it('preselects default bank and blocks insufficient funds until another account is selected', async () => {
    const { result } = renderHook(() => usePayrollFunding('year', 300, true));
    await waitFor(() => expect(result.current.selectedId).toBe('default'));
    expect(result.current.insufficient).toBe(true);
    expect(result.current.canConfirm).toBe(false);
    act(() => result.current.setSelectedId('funded'));
    expect(result.current.insufficient).toBe(false);
    expect(result.current.canConfirm).toBe(true);
    expect(result.current.selected?.availableBalance).toBe(500);
  });

  it('blocks unconfigured opening balances and permits an exact match', async () => {
    const { result } = renderHook(() => usePayrollFunding('year', 500, true));
    act(() => result.current.setSelectedId('unconfigured'));
    expect(result.current.canConfirm).toBe(false);
    act(() => result.current.setSelectedId('funded'));
    expect(result.current.canConfirm).toBe(true);
  });
});
