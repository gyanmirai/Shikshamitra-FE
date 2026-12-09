import { financeModuleType } from 'src/redux/tagTypes';

import { financeModuleApi } from './financeModuleApi';

export type TransactionCategoryKind = 'income' | 'expense';

export interface UpdateExistingTransactionCategoryUses {
  updateExistingUses: true;
  expectedExistingUseCount: number;
  existingUsesToken: string;
  changeReason: string;
}

interface TransactionCategoryVersionImpact {
  usageAreas: string[];
  updatableTransactionCount: number;
  existingUsesToken?: string | null;
}

const transactionCategoryVersions = financeModuleApi.injectEndpoints({
  endpoints: (builder) => ({
    getTransactionCategoryVersionImpact: builder.query<
      TransactionCategoryVersionImpact,
      { id: string; kind: TransactionCategoryKind }
    >({
      query: ({ id, kind }) => ({ url: `/${kind}-categories/${id}/version-impact` }),
      providesTags: (_result, _error, { kind }) => [
        kind === 'income' ? financeModuleType.incomeCategoryData : financeModuleType.expenseCategory,
      ],
    }),
  }),
});

export const { useGetTransactionCategoryVersionImpactQuery } = transactionCategoryVersions;
