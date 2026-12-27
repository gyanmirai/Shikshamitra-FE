import { employeeType } from 'src/redux/tagTypes';

import { employeeApi } from '../hr/employeeApi';

export type PayrollPreviewStatus = {
  lastCompletedRunId?: string | null;
  id: string;
  month: string;
  academicYearId: string | null;
  status: 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'SUPERSEDED' | 'FAILED';
  employeeCount: number;
  completedEmployees: number;
  isCurrent: boolean;
  createdAtUtc: string;
  startedAtUtc: string | null;
  completedAtUtc: string | null;
  errorCode: string | null;
  errorMessage: string | null;
};

export type PayrollReadiness = {
  netPayTotal: number;
  month: string;
  canPreview: boolean;
  canLock: boolean;
  payslipSchoolDetailsReady?: boolean;
  employeeCount: number;
  snapshotCount: number;
  reviewedCount: number;
  reviewResetCount?: number | null;
  blockedCount?: number | null;
  readyForReviewCount?: number | null;
  submittedCount?: number | null;
  lockedCount: number;
  attendanceFoundCount: number;
  missingAttendanceCount: number;
  missingSalaryStructureCount: number;
  policyConfigurationIssueCount: number;
  blockingIssues: string[];
  recommendedActions: string[];
};

export type PayrollPreviewPage = {
  preview?: { currentRun: PayrollPreviewStatus | null };
  previewRunId: string | null;
  isCurrent: boolean;
  isGenerated: boolean;
  totalCount: number;
  currentPage: number;
  pageSize: number;
  items: Record<string, unknown>[];
  registerItems?: PayrollRegisterItem[];
  readiness: PayrollReadiness;
};

export type PayrollRegisterCriteria = {
  sort?: string;
  descending?: boolean;
  reviewState?: string;
  issueClass?: string;
  issueCode?: string;
};

export type PayrollRegisterRow = {
  employeeId: string;
  employeeName: string;
  employeeIdentifier: string;
  payableDays: number | null;
  netPay: number | null;
  isLocked: boolean;
};

export type PayrollRegisterItem = PayrollRegisterRow & {
  isTeaching: boolean;
  totalWorkingDays: number;
  fullGrossSalary: number;
  grossSalary: number;
  additionalEarnings: number;
  totalEarnings: number;
  totalDeduction: number;
  previousMonthNetPay: number | null;
  netPayDelta: number | null;
  netPayDeltaPercent: number | null;
  issueCodes: string[];
  reviewStatus: string;
  isSubmitted: boolean;
  hasPendingSectionReview: boolean;
  isIssuedWithoutRegisterDetails: boolean;
  hasPayrollAdjustments: boolean;
};

type PayrollRegisterDetailArgs = {
  month: string;
  academicYearId: string;
  employeeId: string;
  // Keep a new drawer session and a recalculated run separate in the client cache.
  drawerId: string;
  previewRunId: string | null;
};

type PayrollRegisterArgs = PayrollRegisterCriteria & {
  month: string;
  academicYearId: string;
  page: number;
  pageSize: number;
  search: string;
};

export const payrollPreviewRunApi = employeeApi.injectEndpoints({
  endpoints: (builder) => ({
    payrollPreviewLookup: builder.query<
      { currentRun: PayrollPreviewStatus | null },
      { month: string; academicYearId: string }
    >({
      query: (params) => ({ url: '/payroll/run/previews/current', params }),
      providesTags: [employeeType.runPayroll],
    }),
    startPayrollPreview: builder.mutation<PayrollPreviewStatus, { month: string; academicYearId: string; refresh: boolean; commandKey?: string }>({
      query: (body) => ({ url: '/payroll/run/previews', method: 'POST', body }),
      invalidatesTags: (_result, error) => (error ? [] : [employeeType.runPayroll]),
    }),
    payrollPreviewStatus: builder.query<PayrollPreviewStatus, string>({
      query: (id) => `/payroll/run/previews/${id}`,
      providesTags: [employeeType.runPayroll],
    }),
    payrollPreviewEmployees: builder.query<PayrollPreviewPage, { id: string; page: number; pageSize: number; search: string }>({
      query: ({ id, ...params }) => ({ url: `/payroll/run/previews/${id}/employees`, params }),
      providesTags: (_result, _error, { id }) => [{ type: employeeType.runPayroll, id }],
    }),
    payrollRegister: builder.query<PayrollPreviewPage, PayrollRegisterArgs>({
      query: (params) => ({ url: '/payroll/run/register', params: { ...params, compact: true } }),
      providesTags: (_result, _error, { month, academicYearId }) => [
        { type: employeeType.runPayroll, id: `${academicYearId}/${month}` },
      ],
    }),
    payrollRegisterDetail: builder.query<PayrollPreviewPage, PayrollRegisterDetailArgs>({
      query: ({ month, academicYearId, employeeId }) => ({
        url: '/payroll/run/register',
        params: { month, academicYearId, employeeId, page: 0, pageSize: 1 },
        cache: 'no-store',
      }),
      keepUnusedDataFor: 0,
      providesTags: (_result, _error, { month, academicYearId }) => [
        { type: employeeType.runPayroll, id: `${academicYearId}/${month}` },
      ],
    }),
    payrollRegisterRows: builder.query<{ registerRows?: PayrollRegisterRow[] }, PayrollRegisterArgs>({
      query: (params) => ({
        url: '/payroll/run/register',
        params: { ...params, rowsOnly: true },
      }),
      keepUnusedDataFor: 0,
    }),
  }),
});

export const {
  usePayrollPreviewLookupQuery,
  useStartPayrollPreviewMutation,
  usePayrollPreviewStatusQuery,
  usePayrollPreviewEmployeesQuery,
  usePayrollRegisterQuery,
  usePayrollRegisterDetailQuery,
  usePayrollRegisterRowsQuery,
} = payrollPreviewRunApi;

export const usePayrollRegisterQueryState = payrollPreviewRunApi.endpoints.payrollRegister.useQueryState;
