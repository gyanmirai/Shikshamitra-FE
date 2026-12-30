import { it, vi, expect, describe } from 'vitest';
import { renderHook } from '@testing-library/react';

import { useNavItem } from './hooks';

vi.mock('src/routes/components', () => ({ RouterLink: () => null }));
vi.mock('src/routes/hooks', () => ({ useSearchParams: () => new URLSearchParams() }));

describe('navigation groups without destinations', () => {
  it.each([undefined, ''])('keeps a group with path %s renderable', (path) => {
    const { result } = renderHook(() => useNavItem({ path, hasChild: true, depth: 1 }));

    expect(result.current.baseProps).toEqual({ component: 'div' });
  });
});

it.each(['/finance/refund-policy', '/finance/collection-policy', '/finance/concession-policy/', '/finance/proration-policy'])('allows route prefetch for %s', (path) => {
  const { result } = renderHook(() => useNavItem({ path, depth: 2 }));
  expect(result.current.baseProps.prefetch).toBeUndefined();
});

it.each(['/finance/fee-refund', '/finance/fee-refund/', '/finance/fee-collection', '/finance/invoice-receipt', '/finance/invoice-receipt/', '/finance/adjustments', '/finance/adjustments/', '/finance/concession', '/finance/concession/'])('allows partial prefetch for %s', (path) => {
  const { result } = renderHook(() => useNavItem({ path, depth: 2 }));
  expect(result.current.baseProps.prefetch).toBeUndefined();
});

it('keeps automatic prefetch disabled for unrelated finance routes', () => {
  const { result } = renderHook(() => useNavItem({ path: '/finance/charge-management', depth: 2 }));
  expect(result.current.baseProps.prefetch).toBe(false);
});
