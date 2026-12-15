import { describe, expect, it } from 'vitest';

import { financeModuleType, financePolicyType } from 'src/redux/tagTypes';

import { policyCacheTags } from './policyCacheTags';

const tags = policyCacheTags(financePolicyType.collectionPolicy);
const policy = { academicYearId: 'year', id: 'policy' };

describe('finance policy version cache tags', () => {
  it('refreshes fee structures and assignment and admission candidates after adoption', () => {
    expect(tags.updated(policy, undefined, { body: { updateExistingUses: true } })).toEqual(
      expect.arrayContaining([
        { type: financePolicyType.collectionPolicy, id: 'year:year' },
        financeModuleType.classWiseFeeStructure,
        financeModuleType.feeStructure,
      ])
    );
  });

  it('refreshes only policy data after a future-use save', () => {
    expect(tags.updated(policy, undefined, { body: { updateExistingUses: false } })).toEqual([
      { type: financePolicyType.collectionPolicy, id: 'year:year' },
      { type: financePolicyType.collectionPolicy, id: policy.id },
    ]);
  });
});
