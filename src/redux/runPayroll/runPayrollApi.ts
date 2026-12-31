import { employeeType, financeModuleType } from 'src/redux/tagTypes';

import { employeeApi } from '../hr/employeeApi';

type PayrollReviewRequest = {
  month: string;
  academicYearId: string;
  employeeIds: string[];
  previewRunId: string;
  operationId: string;
};

// A review changes the month register and saved employee pages, including pages
// outside the current filter. It does not change setup, funding or approval rules.
const reviewTags = (_result: unknown, _error: unknown, request: PayrollReviewRequest) => [
  { type: employeeType.runPayroll, id: `${request.academicYearId}/${request.month}` },
  { type: employeeType.runPayroll, id: request.previewRunId },
];

export type PayrollLockRequest = PayrollReviewRequest & {
  sectionReviewOverrideReason?: string;
  bankAccountId?: string;
};

export type PayrollLockResponse = {
  message: string;
  employeesProcessed: number;
  employeesSkipped?: number;
  employeesFailed: number;
};

export type PayrollFundingOption = {
  id: string;
  name: string;
  isDefault: boolean;
  openingBalance: number | null;
  credits: number;
  debits: number;
  availableBalance: number | null;
};

type PayrollReviewResponse = { message: string; employeesProcessed: number };

export type SalaryTdsPreview = {
  status: 'CALCULATED' | 'RULES_UNAVAILABLE' | 'MANUAL_REVIEW' | 'EXCESS_WITHHELD';
  ruleId?: string;
  annualTax?: number;
  monthlyTax?: number;
  remainingMonths?: number;
};

export type SalaryTdsEvidence = {
  isManualSalaryTds?: boolean;
  salaryTds?: { annualSalary: number; priorWithholding: number; confirmedResidentSalaryOnly: boolean; ruleId: string };
};

export type PayrollAdjustmentRequest = SalaryTdsEvidence & {
  month: string;
  academicYearId: string;
  employeeId: string;
  name: string;
  amount: number;
  isEarning: boolean;
  earningComponentId?: string;
  reason: string;
};

export const runPayrollApi = employeeApi.injectEndpoints({
  endpoints: (builder) => ({
    getPayrollFundingOptions: builder.query<PayrollFundingOption[], string>({
      query: (academicYearId) => ({ url: '/payroll/run/funding-options', params: { academicYearId } }),
      keepUnusedDataFor: 0,
      providesTags: [financeModuleType.bankAccount, financeModuleType.expenseDetails],
    }),
    generateAndLockPayroll: builder.mutation<PayrollLockResponse, PayrollLockRequest>({
      query: (body) => ({
        url: `/payroll/run`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, error) => error ? [] : [employeeType.runPayroll, employeeType.salarySlip, financeModuleType.bankAccount, financeModuleType.expenseDetails],
    }),
    getPayrollLockResult: builder.query<PayrollLockResponse, string>({
      query: (operationId) => `/payroll/run/locks/${operationId}`,
      keepUnusedDataFor: 0,
    }),

    markPayrollReviewed: builder.mutation<PayrollReviewResponse, PayrollReviewRequest>({
      query: ({ month, academicYearId, employeeIds, previewRunId, operationId }) => ({
        url: `/payroll/run/reviews`,
        method: 'POST',
        body: { month, academicYearId, employeeIds, previewRunId, operationId },
      }),
      invalidatesTags: reviewTags,
    }),

    unmarkPayrollReviewed: builder.mutation<PayrollReviewResponse, PayrollReviewRequest>({
      query: ({ month, academicYearId, employeeIds, previewRunId, operationId }) => ({
        url: `/payroll/run/reviews`,
        method: 'DELETE',
        body: { month, academicYearId, employeeIds, previewRunId, operationId },
      }),
      invalidatesTags: reviewTags,
    }),

    getPayrollAdjustments: builder.query({
      query: ({ month, academicYearId, employeeId }) => ({
        url: '/payroll/run/adjustments',
        method: 'GET',
        params: {
          month,
          ...(academicYearId ? { academicYearId } : {}),
          ...(employeeId ? { employeeId } : {}),
        },
      }),
      providesTags: [employeeType.runPayroll],
    }),

    getPayrollAdjustmentEarningOptions: builder.query<{ id: string; name: string }[], void>({
      query: () => '/payroll/run/adjustments/earning-options',
      providesTags: [employeeType.runPayroll],
    }),
    createPayrollAdjustment: builder.mutation<unknown, PayrollAdjustmentRequest>({
      query: (body) => ({
        url: '/payroll/run/adjustments',
        method: 'POST',
        body,
      }),
      invalidatesTags: [employeeType.runPayroll],
    }),

    updatePayrollAdjustment: builder.mutation<unknown, PayrollAdjustmentRequest & { id: string }>({
      query: ({ id, ...body }) => ({
        url: `/payroll/run/adjustments/${id}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: [employeeType.runPayroll],
    }),

    deletePayrollAdjustment: builder.mutation({
      query: (id) => ({
        url: `/payroll/run/adjustments/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: [employeeType.runPayroll],
    }),

    hasSalaryTdsRules: builder.query<boolean, string>({
      query: (month) => ({ url: '/payroll/run/tds-availability', params: { month } }),
      keepUnusedDataFor: 0,
    }),

    previewSalaryTds: builder.mutation<
      SalaryTdsPreview,
      { month: string; annualSalary: number; priorWithholding: number }
    >({
      query: (body) => ({ url: '/payroll/run/tds-preview', method: 'POST', body }),
    }),

    recordNoTdsDue: builder.mutation<
      void,
      { month: string; academicYearId: string; employeeId: string; reason: string }
    >({
      query: (body) => ({
        url: '/payroll/run/tds-decisions',
        method: 'POST',
        body,
      }),
      invalidatesTags: [employeeType.runPayroll],
    }),

    getEmployeeSalarySlip: builder.query({
      query: (params) => ({
        url: '/payroll/salary-slips',
        method: 'GET',
        params,
      }),
      providesTags: [employeeType.salarySlip],
    }),

    getEmployeeSalarySlipPdf: builder.query({
      query: (params) => ({
        url: '/payroll/salary-slips/pdf',
        method: 'GET',
        params,
        responseHandler: (response) => response.blob(),
      }),
      providesTags: [employeeType.salarySlip],
    }),

    getEmployeeSalarySlipPreviewPdf: builder.query({
      query: (params) => ({
        url: '/payroll/salary-slips/pdf-preview',
        method: 'GET',
        params,
        responseHandler: (response) => response.blob(),
      }),
      providesTags: [employeeType.salarySlip],
    }),
  }),
});

export const {
  useGetPayrollFundingOptionsQuery,
  useGenerateAndLockPayrollMutation,
  useLazyGetPayrollLockResultQuery,
  useMarkPayrollReviewedMutation,
  useUnmarkPayrollReviewedMutation,
  useCreatePayrollAdjustmentMutation,
  useGetPayrollAdjustmentEarningOptionsQuery,
  useUpdatePayrollAdjustmentMutation,
  useDeletePayrollAdjustmentMutation,
  useHasSalaryTdsRulesQuery,
  usePreviewSalaryTdsMutation,
  useRecordNoTdsDueMutation,
  useGetEmployeeSalarySlipQuery,
  useLazyGetEmployeeSalarySlipQuery,
  useLazyGetEmployeeSalarySlipPdfQuery,
  useLazyGetEmployeeSalarySlipPreviewPdfQuery,
} = runPayrollApi;
