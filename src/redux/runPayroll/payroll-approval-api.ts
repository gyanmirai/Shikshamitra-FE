import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';

import { employeeType, financeModuleType } from 'src/redux/tagTypes';

import { employeeApi } from '../hr/employeeApi';

export type PayrollWorkflowMode = 'Legacy' | 'SectionReview' | 'Active' | 'Combined';

export type PayrollApprovalSettings = {
  mode: PayrollWorkflowMode | 'Paused';
  paused?: boolean;
  canManage?: boolean;
  version: number;
  approverId: string | null;
  approverName?: string | null;
  alternateApproverId?: string | null;
  alternateApproverName?: string | null;
  allowSelfFinalization: boolean;
  sectionRoutes?: PayrollSectionRoute[];
};

type PayrollSectionOption = { id: string; name: string };

export type PayrollSectionRoute = { stageId: string; roleId: string };

export type PayrollSectionOptions = {
  stages: (PayrollSectionOption & { academicYearId?: string | null })[];
  roles: PayrollSectionOption[];
};

export type PayrollMonth = { month: string; academicYearId: string };
export type PayrollBatchAction = 'finalize' | 'withdraw' | 'return' | 'return-stale' | 'review';
export type PayrollSubmissionSummary = {
  totalCount: number;
  pendingSections: number;
  pendingApprovals: number;
  hasCorrections: boolean;
};

export type PayrollBatch = {
  id: string;
  state: 'Pending' | 'Finalized' | 'Returned' | 'Withdrawn' | 'Reviewed' | 'Waiting';
  cycleId?: string | null;
  returnedEmployeeIds?: string[] | null;
  version: number;
  staffCount: number;
  netPay: number;
  salaryVisible?: boolean;
  submitterId: string;
  approverId: string;
  isStale: boolean;
  selfFinalization: boolean;
  reasonCode: string | null;
  stageId?: string;
  stageName?: string;
  reviewerRoleId?: string;
  reviewerRoleName?: string;
  resolvedByName?: string | null;
  resolvedAt?: string | null;
  resolutionReason?: string | null;
  allowedActions: PayrollBatchAction[];
};

export type PayrollBatchRow = {
  employeeId: string;
  employeeName: string;
  employeeIdentifier: string;
  reviewSectionId?: string | null;
  reviewSectionName?: string | null;
  presentDays?: number;
  totalWorkingDays?: number;
  halfWorkingDays?: number;
  leaveUnitsByTypeJson?: string | null;
  payableDays: number;
  totalEarnings: number;
  totalDeduction: number;
  netPay: number;
};

export type ApprovalPageRequest = PayrollMonth & {
  size: number;
  offset: number;
  focusId?: string;
  cycleId?: string;
  sectionsOnly?: boolean;
  latestOnly?: boolean;
};

export type ApprovalPage = {
  items: PayrollBatch[];
  offset: number;
  summary: PayrollSubmissionSummary;
  recommendedId?: string | null;
};

export type ApprovalStaffRequest = {
  id: string;
  offset: number;
  size: number;
  search: string;
  sort?: 'staff' | 'payableDays' | 'netPay';
  descending?: boolean;
};

type ApprovalStaffPage = {
  submission: PayrollBatch;
  items: PayrollBatchRow[];
  totalCount: number;
};

type ReturnStaff = Pick<
  PayrollBatchRow,
  'employeeId' | 'employeeName' | 'employeeIdentifier' | 'reviewSectionId' | 'reviewSectionName'
>;

type ReturnRosterRequest = Pick<PayrollBatch, 'id' | 'version' | 'staffCount'>;
type ReturnRoster = {
  submission: ReturnRosterRequest & Pick<PayrollBatch, 'state' | 'isStale' | 'allowedActions'>;
  items: ReturnStaff[];
  totalCount: number;
};

export type PayrollUndecidedLeave = {
  employeeId: string;
  employeeName: string;
  startDate: string;
  endDate: string;
};

type SettingCommand = { expectedVersion: number; reason: string };

export type PayrollWorkflow = {
  mode: PayrollWorkflowMode;
  approverId: string | null;
  alternateApproverId: string | null;
  allowSelfFinalization: boolean;
  sectionRoutes: PayrollSectionRoute[];
};

type SubmitPayrollRequest = PayrollMonth & {
  previewRunId: string;
  expectedSettingsVersion: number;
  commandKey: string;
  employeeIds: string[];
};

const approvalTags = [employeeType.runPayroll];
const pageUrl = '/payroll/run/submissions/page';
const staffUrl = (id: string) => `/payroll/run/submissions/${id}/staff`;
const changedPage = () => ({
  error: { status: 'CUSTOM_ERROR' as const, error: 'Payroll batch changed. Refresh to continue.' },
});

type PageResult<T> = { data: T } | { error: FetchBaseQueryError };

function returnOptions(items: ReturnStaff[]): PageResult<ReturnStaff[]> {
  const ids = new Set<string>();
  const options: ReturnStaff[] = [];
  for (let index = 0; index < items.length; index += 1) {
    const row = items[index];
    if (typeof row?.employeeId !== 'string') return changedPage();
    const { employeeId, employeeName, employeeIdentifier, reviewSectionId, reviewSectionName } = row;
    const key = employeeId.toLowerCase();
    if (
      !key ||
      key !== key.trim() ||
      key === '00000000-0000-0000-0000-000000000000' ||
      ids.has(key) ||
      typeof employeeName !== 'string' ||
      typeof employeeIdentifier !== 'string' ||
      (reviewSectionId != null && typeof reviewSectionId !== 'string') ||
      (reviewSectionName != null && typeof reviewSectionName !== 'string')
    )
      return changedPage();
    ids.add(key);
    options.push({ employeeId, employeeName, employeeIdentifier, reviewSectionId, reviewSectionName });
  }
  return { data: options };
}

// Read in order so a changed count, missing row or duplicate stops the next request.
function collectApprovalPages<T>(
  key: (row: T) => string,
  read: (offset: number) => Promise<PageResult<{ items: T[]; totalCount: number }>>
) {
  const rows: T[] = [];
  const ids = new Set<string>();
  let expected: number | undefined;
  async function next(): Promise<PageResult<T[]>> {
    const result = await read(rows.length);
    if ('error' in result) return result;
    const { items, totalCount } = result.data;
    expected ??= totalCount;
    if (
      !Number.isSafeInteger(totalCount) ||
      totalCount !== expected ||
      items.length !== Math.min(100, totalCount - rows.length)
    )
      return changedPage();
    items.forEach((row) => ids.add(key(row)));
    rows.push(...items);
    if (ids.size !== rows.length || ids.has('')) return changedPage();
    return rows.length === expected ? { data: rows } : next();
  }
  return next();
}

// Keep link prefetch and the subsequent editor mount on the same short freshness window.
export const approvalSettingsFreshSeconds = 10;

export const payrollApprovalApi = employeeApi.injectEndpoints({
  endpoints: (builder) => ({
    payrollApprovalSettings: builder.query<PayrollApprovalSettings, void>({
      query: () => '/payroll/run/approval-settings',
      providesTags: approvalTags,
    }),
    payrollApprovers: builder.query<{ id: string; name: string }[], string>({
      query: (search) => ({ url: '/payroll/run/approval-settings/approvers', params: { search } }),
    }),
    payrollSectionOptions: builder.query<PayrollSectionOptions, void>({
      query: () => '/payroll/run/approval-settings/section-options',
      providesTags: approvalTags,
    }),
    payrollSectionReviewers: builder.query<PayrollSectionOption[], PayrollSectionRoute>({
      query: (params) => ({ url: '/payroll/run/approval-settings/section-reviewers', params }),
      providesTags: approvalTags,
    }),
    configurePayrollWorkflow: builder.mutation<
      PayrollApprovalSettings,
      SettingCommand & PayrollWorkflow
    >({
      query: (body) => ({ url: '/payroll/run/approval-settings/workflow', method: 'PUT', body }),
      invalidatesTags: (_result, error) => (error ? [] : approvalTags),
    }),
    changePayrollApprovalMode: builder.mutation<
      PayrollApprovalSettings,
      SettingCommand & { action: 'activate' | 'pause' | 'resume' }
    >({
      query: ({ action, ...body }) => ({
        url: `/payroll/run/approval-settings/${action}`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, error) => (error ? [] : approvalTags),
    }),
    payrollSubmissionSummary: builder.query<PayrollSubmissionSummary, PayrollMonth>({
      query: (params) => ({ url: '/payroll/run/submissions/summary', params }),
      keepUnusedDataFor: 0,
      providesTags: approvalTags,
    }),
    payrollSubmissionPage: builder.query<ApprovalPage, ApprovalPageRequest>({
      query: (params) => ({ url: pageUrl, params }),
      keepUnusedDataFor: 0,
      providesTags: approvalTags,
    }),
    payrollSubmissionStaff: builder.query<ApprovalStaffPage, ApprovalStaffRequest>({
      query: ({ id, ...params }) => ({ url: staffUrl(id), params }),
      keepUnusedDataFor: 0,
      providesTags: approvalTags,
    }),
    // Keep progress filters and totals across all current steps, excluding superseded decisions.
    payrollApprovalSteps: builder.query<PayrollBatch[], PayrollMonth & { cycleId?: string }>({
      async queryFn(params, api, _options, read) {
        return collectApprovalPages<PayrollBatch>(
          (step) => step.id,
          async (offset) => {
            const response = await read({
              url: pageUrl,
              params: {
                ...params,
                offset,
                size: 100,
                latestOnly: true,
                sectionsOnly: !params.cycleId,
              },
            });
            if (response.error) return { error: response.error };
            const page = response.data as ApprovalPage;
            if (
              api.signal.aborted ||
              page.offset !== offset ||
              page.items.some((step) =>
                params.cycleId ? step.cycleId !== params.cycleId : !step.stageId
              )
            )
              return changedPage();
            return { data: { items: page.items, totalCount: page.summary.totalCount } };
          }
        );
      },
      keepUnusedDataFor: 0,
      providesTags: approvalTags,
    }),
    // Targeted returns need the complete, current picker even when the operator searched one page.
    payrollReturnRoster: builder.query<ReturnStaff[], ReturnRosterRequest>({
      async queryFn({ id, version, staffCount }, api, _options, read) {
        if (
          api.signal.aborted ||
          !id ||
          !Number.isSafeInteger(version) ||
          !Number.isSafeInteger(staffCount) ||
          staffCount < 1
        )
          return changedPage();
        const response = await read({
          url: `/payroll/run/submissions/${encodeURIComponent(id)}/return-roster`,
          params: { version },
          cache: 'no-store',
        });
        if (response.error) return { error: response.error };
        if (api.signal.aborted || !response.data) return changedPage();
        const { items, totalCount, submission } = response.data as ReturnRoster;
        if (
          !submission ||
          submission.id !== id ||
          submission.version !== version ||
          submission.staffCount !== staffCount ||
          submission.state !== 'Pending' ||
          submission.isStale !== false ||
          !Array.isArray(submission.allowedActions) ||
          !submission.allowedActions.includes('return') ||
          totalCount !== staffCount ||
          !Array.isArray(items) ||
          items.length !== staffCount
        )
          return changedPage();

        return returnOptions(items);
      },
      keepUnusedDataFor: 0,
      providesTags: approvalTags,
    }),
    payrollSubmissions: builder.query<PayrollBatch[], PayrollMonth>({
      query: (params) => ({ url: '/payroll/run/submissions', params }),
      // A cached list can select a returned batch before a new principal submission arrives.
      keepUnusedDataFor: 0,
      providesTags: approvalTags,
    }),
    payrollSubmission: builder.query<
      { submission: PayrollBatch; items: PayrollBatchRow[] },
      string
    >({
      query: (id) => `/payroll/run/submissions/${id}`,
      keepUnusedDataFor: 0,
      providesTags: approvalTags,
    }),
    payrollUndecidedLeave: builder.query<
      PayrollUndecidedLeave[],
      { source: 'previews' | 'submissions'; id: string }
    >({
      query: ({ source, id }) => `/payroll/run/${source}/${id}/undecided-leave`,
    }),
    submitPayroll: builder.mutation<
      PayrollBatch,
      SubmitPayrollRequest & { selfFinalize: boolean; previousSubmissionId?: string }
    >({
      query: (body) => ({ url: '/payroll/run/submissions', method: 'POST', body }),
      invalidatesTags: (_result, error) => (error ? [] : approvalTags),
    }),
    payrollReviewRoutes: builder.query<
      { employeeId: string; stages: PayrollSectionOption[] }[],
      PayrollMonth & { employeeIds: string[] }
    >({
      query: (body) => ({ url: '/payroll/run/section-options', method: 'POST', body }),
      providesTags: approvalTags,
    }),
    submitPayrollSectionReviews: builder.mutation<
      PayrollBatch[],
      SubmitPayrollRequest & { sectionAssignments?: Record<string, string> }
    >({
      query: (body) => ({ url: '/payroll/run/section-reviews', method: 'POST', body }),
      invalidatesTags: (_result, error) => (error ? [] : approvalTags),
    }),
    resolvePayrollSubmission: builder.mutation<
      PayrollBatch,
      {
        id: string;
        action: PayrollBatchAction;
        expectedVersion: number;
        commandKey: string;
        reason?: string;
        bankAccountId?: string;
        employeeIds?: string[];
      }
    >({
      query: ({ id, action, ...body }) => ({
        url: `/payroll/run/submissions/${id}/${action}`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, error) => (error ? [] : [...approvalTags, financeModuleType.bankAccount, financeModuleType.expenseDetails, employeeType.salarySlip]),
    }),
  }),
});

export const {
  usePayrollApprovalSettingsQuery,
  usePayrollApproversQuery,
  usePayrollSectionOptionsQuery,
  usePayrollSectionReviewersQuery,
  useConfigurePayrollWorkflowMutation,
  useChangePayrollApprovalModeMutation,
  usePayrollSubmissionSummaryQuery,
  usePayrollSubmissionPageQuery,
  usePayrollSubmissionStaffQuery,
  usePayrollApprovalStepsQuery,
  usePayrollReturnRosterQuery,
  usePayrollSubmissionsQuery,
  usePayrollSubmissionQuery,
  usePayrollUndecidedLeaveQuery,
  useSubmitPayrollMutation,
  usePayrollReviewRoutesQuery,
  useSubmitPayrollSectionReviewsMutation,
  useResolvePayrollSubmissionMutation,
} = payrollApprovalApi;
