import { api } from '../service';

export type FinancePolicyFamily = 'collection' | 'concession' | 'refund' | 'proration';

export interface PolicyVersionChoice {
  expectedPolicyVersion: number;
  updateExistingUses: boolean;
  expectedDraftUseCount?: number;
  expectedPublishedUseCount?: number;
  existingUsesChangeReason?: string;
}

interface PolicyVersionImpact {
  currentVersion: number;
  draftFeeStructureCount: number;
  publishedFeeStructureCount: number;
  eligiblePublishedFeeStructureCount: number;
  protectedDraftCount: number;
  canUpdateExistingUses: boolean;
}

const policyVersionImpactApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getPolicyVersionImpact: builder.query<
      PolicyVersionImpact,
      { family: FinancePolicyFamily; id: string }
    >({
      query: ({ family, id }) => `/finance/${family}-policies/${id}/version-impact`,
      keepUnusedDataFor: 0,
    }),
  }),
});

export const { useGetPolicyVersionImpactQuery } = policyVersionImpactApi;
