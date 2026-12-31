import type { BankAccountDocumentInfo } from 'src/screens/finance/settings/BankAccManagement/Components/type';

import { incomeType, expenseType, financeModuleType } from 'src/redux/tagTypes';

import { financeModuleApi } from '../financeModuleApi';
import {
  accountSettingHistoryRequest,
  type AccountSettingHistoryQuery,
} from '../accountSettingHistoryQuery';

export interface BankAccountVersionImpact {
  updatableIncomeCount: number;
  updatableExpenseCount: number;
  updatableUseCount: number;
  existingUsesToken?: string | null;
}

export interface BankAccountExistingUsesUpdate {
  updateExistingUses: true;
  expectedExistingUseCount: number;
  existingUsesToken: string;
  existingUsesChangeReason: string;
}

export const bankAccountApi = financeModuleApi.injectEndpoints({
  endpoints: (builder) => ({
    getBankAccount: builder.query({
      query: ({
        academicYearId,
        page,
        pageSize,
        search,
        filters,
        includeInactive = true,
      }: {
        academicYearId: string;
        page?: number;
        pageSize?: number;
        search?: string;
        filters?: string;
        includeInactive?: boolean;
      }) => ({
        url: '/bank-accounts',
        method: 'GET',
        timeout: 30000,
        params: {
          academicYearId,
          page,
          pageSize,
          search: search || undefined,
          filters,
          includeInactive,
        },
      }),
      providesTags: [financeModuleType.bankAccount],
    }),
    getBankAccountById: builder.query({
      query: (id: string) => ({ url: `/bank-accounts/${id}`, method: 'GET' }),
      providesTags: [financeModuleType.bankAccount],
    }),
    getBankAccountDocument: builder.query<{ document: BankAccountDocumentInfo | null }, string>({
      query: (id) => ({ url: `/bank-accounts/${id}/document`, method: 'GET' }),
      providesTags: [financeModuleType.bankAccount],
      keepUnusedDataFor: 0,
    }),
    downloadBankAccountDocument: builder.mutation<Blob, string>({
      query: (id) => ({
        url: `/bank-accounts/${id}/document/file`,
        method: 'GET',
        responseHandler: (response) => (response.ok ? response.blob() : response.json()),
      }),
    }),
    getBankAccountVersionImpact: builder.query<
      BankAccountVersionImpact,
      { id: string; bankName: string }
    >({
      query: ({ id, bankName }) => ({
        url: `/bank-accounts/${id}/version-impact`,
        method: 'GET',
        params: { bankName },
      }),
      providesTags: [financeModuleType.bankAccount],
    }),
    postBankAccount: builder.mutation({
      query: ({ academicYearId, body }) => ({
        url: '/bank-accounts',
        method: 'POST',
        body,
        params: {
          academicYearId,
        },
      }),
      invalidatesTags: [financeModuleType.bankAccount],
    }),
    putBankAccount: builder.mutation({
      query: ({ bankAccountId, body }: { bankAccountId: string; body: any }) => ({
        url: `/bank-accounts/${bankAccountId}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: (_, error, { body }) => {
        if (error) return [];
        return body.updateExistingUses
          ? [
              financeModuleType.bankAccount,
              financeModuleType.incomeTracking,
              financeModuleType.expenseDetails,
              incomeType.income,
              expenseType.expense,
            ]
          : [financeModuleType.bankAccount];
      },
    }),
    deleteBankAccount: builder.mutation({
      query: (bankAccountId: string) => ({
        url: `/bank-accounts/${bankAccountId}`,
        method: 'DELETE',
      }),
      invalidatesTags: [financeModuleType.bankAccount],
    }),
    patchBankAccountStatus: builder.mutation({
      query: ({ id, body }) => ({
        url: `/bank-accounts/${id}/status`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: [financeModuleType.bankAccount],
    }),
    setDefaultBankAccount: builder.mutation<unknown, { id: string; concurrencyStamp: string }>({
      query: ({ id, concurrencyStamp }) => ({
        url: `/bank-accounts/${id}/default`,
        method: 'PUT',
        body: { concurrencyStamp },
      }),
      invalidatesTags: [financeModuleType.bankAccount],
    }),
    getBankAccountVersions: builder.query({
      query: (input: AccountSettingHistoryQuery) =>
        accountSettingHistoryRequest('bank-accounts', input),
      providesTags: [financeModuleType.bankAccount],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetBankAccountQuery,
  useGetBankAccountByIdQuery,
  useLazyGetBankAccountByIdQuery,
  useGetBankAccountVersionImpactQuery,
  useGetBankAccountDocumentQuery,
  useDownloadBankAccountDocumentMutation,
  usePostBankAccountMutation,
  usePutBankAccountMutation,
  useDeleteBankAccountMutation,
  usePatchBankAccountStatusMutation,
  useSetDefaultBankAccountMutation,
  useGetBankAccountVersionsQuery,
} = bankAccountApi;
