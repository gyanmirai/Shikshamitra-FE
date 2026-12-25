import { employeeType } from 'src/redux/tagTypes';

import { employeeApi } from '../hr/employeeApi';

type PayrollReviewRequest = {
  month: string;
  academicYearId: string;
  employeeIds: string[];
  previewRunId: string;
  operationId: string;
};

export type PayrollLockRequest = PayrollReviewRequest & {
  sectionReviewOverrideReason?: string;
};

export type PayrollLockResponse = {
  message: string;
  employeesProcessed: number;
  employeesSkipped?: number;
  employeesFailed: number;
};

type PayrollReviewResponse = { message: string; employeesProcessed: number };

export const runPayrollApi = employeeApi.injectEndpoints({
  endpoints: (builder) => ({
    generateAndLockPayroll: builder.mutation<PayrollLockResponse, PayrollLockRequest>({
      query: (body) => ({
        url: `/payroll/run`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [employeeType.runPayroll, employeeType.salarySlip],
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
      invalidatesTags: [employeeType.runPayroll],
    }),

    unmarkPayrollReviewed: builder.mutation<PayrollReviewResponse, PayrollReviewRequest>({
      query: ({ month, academicYearId, employeeIds, previewRunId, operationId }) => ({
        url: `/payroll/run/reviews`,
        method: 'DELETE',
        body: { month, academicYearId, employeeIds, previewRunId, operationId },
      }),
      invalidatesTags: [employeeType.runPayroll],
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
    createPayrollAdjustment: builder.mutation({
      query: (body) => ({
        url: '/payroll/run/adjustments',
        method: 'POST',
        body,
      }),
      invalidatesTags: [employeeType.runPayroll],
    }),

    updatePayrollAdjustment: builder.mutation({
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
  useGenerateAndLockPayrollMutation,
  useLazyGetPayrollLockResultQuery,
  useMarkPayrollReviewedMutation,
  useUnmarkPayrollReviewedMutation,
  useCreatePayrollAdjustmentMutation,
  useGetPayrollAdjustmentEarningOptionsQuery,
  useUpdatePayrollAdjustmentMutation,
  useDeletePayrollAdjustmentMutation,
  useRecordNoTdsDueMutation,
  useGetEmployeeSalarySlipQuery,
  useLazyGetEmployeeSalarySlipQuery,
  useLazyGetEmployeeSalarySlipPdfQuery,
  useLazyGetEmployeeSalarySlipPreviewPdfQuery,
} = runPayrollApi;
