import { describe, expect, it } from 'vitest';

import { sumCollectionPageAmount } from './collection-insight-totals';

describe('Collection insights page totals', () => {
  it('sums the requested field from the current page without rounding each row', () => {
    const page = [
      { paidFees: 10.25, pendingFees: 100 },
      { paidFees: 2.5, pendingFees: 50 },
    ];
    expect(sumCollectionPageAmount(page, 'paidFees')).toBe(12.75);
    expect(sumCollectionPageAmount(page.slice(1), 'paidFees')).toBe(2.5);
  });

  it('preserves missing amounts and distinguishes them from a true zero', () => {
    expect(sumCollectionPageAmount([{ paidFees: 0 }, {}], 'paidFees')).toBeUndefined();
    expect(sumCollectionPageAmount([{ paidFees: 0 }], 'paidFees')).toBe(0);
  });
});
