import { api } from 'src/redux/service';
import { employeeType } from 'src/redux/tagTypes';

import type {
  PagedResult,
  HrAuditEvent,
  HrPolicyType,
  PayrollPolicy,
  PolicyListArgs,
  HrPolicyVersion,
  AttendancePolicy,
  WorkCalendarPolicy,
  HrPolicyAssignment,
  WorkCalendarHoliday,
  HrPolicyVersionType,
  HrPolicyAuditSummary,
  HrAuditEventListArgs,
  HrPolicyImpactPreview,
  HrPolicyVersionCompare,
  CreateUpdatePayrollPolicy,
  EffectiveEmployeePolicies,
  PolicyHolidayImpactPreview,
  PolicyAssignmentPreviewArgs,
  CreateUpdateAttendancePolicy,
  EmployeePolicyOverrideRequest,
  CreateUpdateWorkCalendarPolicy,
  CreateUpdateHrPolicyAssignment,
  PolicyHolidayImpactPreviewArgs,
  PolicyAssignmentResolutionPreview,
  DisableEmployeePolicyOverrideRequest,
  PolicyAssignmentResolutionPreviewArgs,
} from './hr-policy-contracts';

export type * from './hr-policy-contracts';

export const buildPolicyListParams = ({
  academicYearId,
  maxResultCount = 50,
  skipCount = 0,
  search,
  isArchived,
}: PolicyListArgs) => ({
  academicYearId,
  maxResultCount,
  skipCount,
  search,
  isArchived,
});

export const policyInvalidationTags = [
  employeeType.attendanceRule,
  employeeType.runPayroll,
  employeeType.salarySlip,
];
const policyTags = policyInvalidationTags;

const policyVersionPath = (policyType: HrPolicyVersionType, policyId: string) =>
  `/hr/${policyType}/policies/${policyId}/versions`;

export const buildPolicyHolidayImpactPreviewParams = ({
  academicYearId,
  workCalendarPolicyId,
  payrollPolicyId,
  attendancePolicyId,
  fromDate,
  toDate,
  month,
}: PolicyHolidayImpactPreviewArgs) => ({
  academicYearId,
  workCalendarPolicyId,
  payrollPolicyId,
  attendancePolicyId,
  fromDate: month ? undefined : fromDate,
  toDate: month ? undefined : toDate,
  month,
});

export const buildPolicyAssignmentPreviewParams = ({
  academicYearId,
  date,
  employeeId,
  groupId,
}: PolicyAssignmentPreviewArgs) => ({
  academicYearId,
  date,
  employeeId: employeeId || undefined,
  groupId: groupId || undefined,
});

export const hrPolicyApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getWorkCalendarPolicies: builder.query<PagedResult<WorkCalendarPolicy>, PolicyListArgs>({
      query: (args) => ({
        url: '/hr/work-calendar-policies',
        method: 'GET',
        params: buildPolicyListParams(args),
      }),
      providesTags: policyTags,
    }),
    createWorkCalendarPolicy: builder.mutation<WorkCalendarPolicy, CreateUpdateWorkCalendarPolicy>({
      query: (body) => ({
        url: '/hr/work-calendar-policies',
        method: 'POST',
        body,
      }),
      invalidatesTags: policyTags,
    }),
    getWorkCalendarHolidayImportPreview: builder.query<
      WorkCalendarHoliday[],
      { academicYearId: string }
    >({
      query: ({ academicYearId }) => ({
        url: '/hr/work-calendar-policies/holiday-import-preview',
        method: 'GET',
        params: { academicYearId },
      }),
      providesTags: policyTags,
    }),
    getWorkCalendarPolicyHolidays: builder.query<WorkCalendarHoliday[], { id: string }>({
      query: ({ id }) => ({
        url: `/hr/work-calendar-policies/${id}/holidays`,
        method: 'GET',
      }),
      providesTags: policyTags,
    }),
    cloneWorkCalendarPolicy: builder.mutation<
      WorkCalendarPolicy,
      { id: string; name?: string; effectiveFrom?: string }
    >({
      query: ({ id, ...body }) => ({
        url: `/hr/work-calendar-policies/${id}/clone`,
        method: 'POST',
        body,
      }),
      invalidatesTags: policyTags,
    }),
    deleteWorkCalendarPolicy: builder.mutation<void, string>({
      query: (id) => ({
        url: `/hr/work-calendar-policies/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: policyTags,
    }),
    deleteWorkCalendarPolicyWithToken: builder.mutation<void, { id: string; token?: string }>({
      query: ({ id, token }) => ({
        url: `/hr/work-calendar-policies/${id}`,
        method: 'DELETE',
        headers: token ? { 'X-HR-Policy-Impact-Token': token } : undefined,
      }),
      invalidatesTags: policyTags,
    }),
    unarchiveWorkCalendarPolicy: builder.mutation<WorkCalendarPolicy, string>({
      query: (id) => ({
        url: `/hr/work-calendar-policies/${id}/unarchive`,
        method: 'POST',
      }),
      invalidatesTags: policyTags,
    }),
    updateWorkCalendarPolicy: builder.mutation<
      WorkCalendarPolicy,
      { id: string; body: CreateUpdateWorkCalendarPolicy }
    >({
      query: ({ id, body }) => ({
        url: `/hr/work-calendar-policies/${id}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: policyTags,
    }),
    updateWorkCalendarPolicyWithToken: builder.mutation<
      WorkCalendarPolicy,
      { id: string; body: CreateUpdateWorkCalendarPolicy; token?: string }
    >({
      query: ({ id, body, token }) => ({
        url: `/hr/work-calendar-policies/${id}`,
        method: 'PUT',
        body,
        headers: token ? { 'X-HR-Policy-Impact-Token': token } : undefined,
      }),
      invalidatesTags: policyTags,
    }),
    getPayrollPolicies: builder.query<PagedResult<PayrollPolicy>, PolicyListArgs>({
      query: (args) => ({
        url: '/hr/payroll/policies',
        method: 'GET',
        params: buildPolicyListParams(args),
      }),
      providesTags: policyTags,
    }),
    createPayrollPolicy: builder.mutation<PayrollPolicy, CreateUpdatePayrollPolicy>({
      query: (body) => ({
        url: '/hr/payroll/policies',
        method: 'POST',
        body,
      }),
      invalidatesTags: policyTags,
    }),
    createPayrollPolicyWithToken: builder.mutation<
      PayrollPolicy,
      { body: CreateUpdatePayrollPolicy; token?: string }
    >({
      query: ({ body, token }) => ({
        url: '/hr/payroll/policies',
        method: 'POST',
        body,
        headers: token ? { 'X-HR-Policy-Impact-Token': token } : undefined,
      }),
      invalidatesTags: policyTags,
    }),
    clonePayrollPolicy: builder.mutation<
      PayrollPolicy,
      { id: string; name?: string; effectiveFrom?: string }
    >({
      query: ({ id, ...body }) => ({
        url: `/hr/payroll/policies/${id}/clone`,
        method: 'POST',
        body,
      }),
      invalidatesTags: policyTags,
    }),
    deletePayrollPolicy: builder.mutation<void, string>({
      query: (id) => ({
        url: `/hr/payroll/policies/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: policyTags,
    }),
    deletePayrollPolicyWithToken: builder.mutation<void, { id: string; token?: string }>({
      query: ({ id, token }) => ({
        url: `/hr/payroll/policies/${id}`,
        method: 'DELETE',
        headers: token ? { 'X-HR-Policy-Impact-Token': token } : undefined,
      }),
      invalidatesTags: policyTags,
    }),
    unarchivePayrollPolicy: builder.mutation<PayrollPolicy, string>({
      query: (id) => ({
        url: `/hr/payroll/policies/${id}/unarchive`,
        method: 'POST',
      }),
      invalidatesTags: policyTags,
    }),
    updatePayrollPolicy: builder.mutation<
      PayrollPolicy,
      { id: string; body: CreateUpdatePayrollPolicy }
    >({
      query: ({ id, body }) => ({
        url: `/hr/payroll/policies/${id}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: policyTags,
    }),
    updatePayrollPolicyWithToken: builder.mutation<
      PayrollPolicy,
      { id: string; body: CreateUpdatePayrollPolicy; token?: string }
    >({
      query: ({ id, body, token }) => ({
        url: `/hr/payroll/policies/${id}`,
        method: 'PUT',
        body,
        headers: token ? { 'X-HR-Policy-Impact-Token': token } : undefined,
      }),
      invalidatesTags: policyTags,
    }),
    setDefaultPayrollPolicy: builder.mutation<PayrollPolicy, string>({
      query: (id) => ({
        url: `/hr/payroll/policies/${id}/set-default`,
        method: 'POST',
      }),
      invalidatesTags: policyTags,
    }),
    setDefaultPayrollPolicyWithToken: builder.mutation<
      PayrollPolicy,
      { id: string; token?: string }
    >({
      query: ({ id, token }) => ({
        url: `/hr/payroll/policies/${id}/set-default`,
        method: 'POST',
        headers: token ? { 'X-HR-Policy-Impact-Token': token } : undefined,
      }),
      invalidatesTags: policyTags,
    }),
    getAttendancePolicies: builder.query<
      PagedResult<AttendancePolicy> & { activeDefaultCount?: number },
      PolicyListArgs
    >({
      query: (args) => ({
        url: '/hr/attendance/policies',
        method: 'GET',
        params: buildPolicyListParams(args),
      }),
      providesTags: policyTags,
    }),
    createAttendancePolicy: builder.mutation<AttendancePolicy, CreateUpdateAttendancePolicy>({
      query: (body) => ({
        url: '/hr/attendance/policies',
        method: 'POST',
        body,
      }),
      invalidatesTags: policyTags,
    }),
    createAttendancePolicyWithToken: builder.mutation<
      AttendancePolicy,
      { body: CreateUpdateAttendancePolicy; token?: string }
    >({
      query: ({ body, token }) => ({
        url: '/hr/attendance/policies',
        method: 'POST',
        body,
        headers: token ? { 'X-HR-Policy-Impact-Token': token } : undefined,
      }),
      invalidatesTags: policyTags,
    }),
    cloneAttendancePolicy: builder.mutation<
      AttendancePolicy,
      { id: string; name?: string; effectiveFrom?: string }
    >({
      query: ({ id, ...body }) => ({
        url: `/hr/attendance/policies/${id}/clone`,
        method: 'POST',
        body,
      }),
      invalidatesTags: policyTags,
    }),
    deleteAttendancePolicy: builder.mutation<void, string>({
      query: (id) => ({
        url: `/hr/attendance/policies/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: policyTags,
    }),
    deleteAttendancePolicyWithToken: builder.mutation<void, { id: string; token?: string }>({
      query: ({ id, token }) => ({
        url: `/hr/attendance/policies/${id}`,
        method: 'DELETE',
        headers: token ? { 'X-HR-Policy-Impact-Token': token } : undefined,
      }),
      invalidatesTags: policyTags,
    }),
    unarchiveAttendancePolicy: builder.mutation<AttendancePolicy, string>({
      query: (id) => ({
        url: `/hr/attendance/policies/${id}/unarchive`,
        method: 'POST',
      }),
      invalidatesTags: policyTags,
    }),
    updateAttendancePolicy: builder.mutation<
      AttendancePolicy,
      { id: string; body: CreateUpdateAttendancePolicy }
    >({
      query: ({ id, body }) => ({
        url: `/hr/attendance/policies/${id}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: policyTags,
    }),
    updateAttendancePolicyWithToken: builder.mutation<
      AttendancePolicy,
      { id: string; body: CreateUpdateAttendancePolicy; token?: string }
    >({
      query: ({ id, body, token }) => ({
        url: `/hr/attendance/policies/${id}`,
        method: 'PUT',
        body,
        headers: token ? { 'X-HR-Policy-Impact-Token': token } : undefined,
      }),
      invalidatesTags: policyTags,
    }),
    setDefaultAttendancePolicy: builder.mutation<AttendancePolicy, string>({
      query: (id) => ({
        url: `/hr/attendance/policies/${id}/set-default`,
        method: 'POST',
      }),
      invalidatesTags: policyTags,
    }),
    setDefaultAttendancePolicyWithToken: builder.mutation<
      AttendancePolicy,
      { id: string; token?: string }
    >({
      query: ({ id, token }) => ({
        url: `/hr/attendance/policies/${id}/set-default`,
        method: 'POST',
        headers: token ? { 'X-HR-Policy-Impact-Token': token } : undefined,
      }),
      invalidatesTags: policyTags,
    }),
    getHrPolicyAssignments: builder.query<PagedResult<HrPolicyAssignment>, PolicyListArgs>({
      query: ({
        academicYearId,
        maxResultCount = 50,
        skipCount = 0,
        search,
        targetType,
        ...filters
      }) => ({
        url: '/hr/policy-assignments',
        method: 'GET',
        params: { academicYearId, maxResultCount, skipCount, search, targetType, ...filters },
      }),
      providesTags: policyTags,
    }),
    createHrPolicyAssignment: builder.mutation<HrPolicyAssignment, CreateUpdateHrPolicyAssignment>({
      query: (body) => ({
        url: '/hr/policy-assignments',
        method: 'POST',
        body,
      }),
      invalidatesTags: policyTags,
    }),
    createHrPolicyAssignmentWithToken: builder.mutation<
      HrPolicyAssignment,
      { body: CreateUpdateHrPolicyAssignment; token?: string }
    >({
      query: ({ body, token }) => ({
        url: '/hr/policy-assignments',
        method: 'POST',
        body,
        headers: token ? { 'X-HR-Policy-Impact-Token': token } : undefined,
      }),
      invalidatesTags: policyTags,
    }),
    deleteHrPolicyAssignment: builder.mutation<void, string>({
      query: (id) => ({
        url: `/hr/policy-assignments/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: policyTags,
    }),
    deleteHrPolicyAssignmentWithToken: builder.mutation<void, { id: string; token?: string }>({
      query: ({ id, token }) => ({
        url: `/hr/policy-assignments/${id}`,
        method: 'DELETE',
        headers: token ? { 'X-HR-Policy-Impact-Token': token } : undefined,
      }),
      invalidatesTags: policyTags,
    }),
    upsertEmployeePolicyOverride: builder.mutation<
      HrPolicyAssignment,
      EmployeePolicyOverrideRequest
    >({
      query: (body) => ({
        url: '/hr/policy-assignments/direct-employee-override',
        method: 'POST',
        body,
      }),
      invalidatesTags: policyTags,
    }),
    disableEmployeePolicyOverride: builder.mutation<void, DisableEmployeePolicyOverrideRequest>({
      query: (body) => ({
        url: '/hr/policy-assignments/direct-employee-override/disable',
        method: 'POST',
        body,
      }),
      invalidatesTags: policyTags,
    }),
    updateHrPolicyAssignment: builder.mutation<
      HrPolicyAssignment,
      { id: string; body: CreateUpdateHrPolicyAssignment }
    >({
      query: ({ id, body }) => ({
        url: `/hr/policy-assignments/${id}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: policyTags,
    }),
    updateHrPolicyAssignmentWithToken: builder.mutation<
      HrPolicyAssignment,
      { id: string; body: CreateUpdateHrPolicyAssignment; token?: string }
    >({
      query: ({ id, body, token }) => ({
        url: `/hr/policy-assignments/${id}`,
        method: 'PUT',
        body,
        headers: token ? { 'X-HR-Policy-Impact-Token': token } : undefined,
      }),
      invalidatesTags: policyTags,
    }),
    previewPolicyAssignmentImpact: builder.mutation<
      HrPolicyImpactPreview,
      { action: string; assignmentId?: string; assignment: CreateUpdateHrPolicyAssignment }
    >({
      query: (body) => ({
        url: '/hr/policy-assignments/impact-preview',
        method: 'POST',
        body,
      }),
    }),
    previewPolicyImpact: builder.mutation<
      HrPolicyImpactPreview,
      {
        policyType: 'work_calendar' | 'payroll' | 'attendance';
        policyId?: string;
        academicYearId?: string;
        action: string;
        proposedPolicyId?: string;
        workCalendarPolicy?: CreateUpdateWorkCalendarPolicy;
        payrollPolicy?: CreateUpdatePayrollPolicy;
        attendancePolicy?: CreateUpdateAttendancePolicy;
      }
    >({
      query: (body) => ({
        url: '/hr/policies/impact-preview',
        method: 'POST',
        body,
      }),
    }),
    getPolicyAuditSummary: builder.query<
      HrPolicyAuditSummary,
      { policyType: HrPolicyType; id: string }
    >({
      query: ({ policyType, id }) => ({
        url: `/hr/policies/${policyType}/${id}/audit-summary`,
        method: 'GET',
      }),
      providesTags: policyTags,
    }),
    getHrAuditEvents: builder.query<PagedResult<HrAuditEvent>, HrAuditEventListArgs>({
      query: (params) => ({
        url: '/hr/audit-events',
        method: 'GET',
        params,
      }),
      providesTags: (_result, _error, args) =>
        args.payrollMonth ? [employeeType.runPayroll] : policyTags,
    }),
    getHrEntityAuditEvents: builder.query<
      PagedResult<HrAuditEvent>,
      { entityType: string; entityId: string; maxResultCount?: number; skipCount?: number }
    >({
      query: ({ entityType, entityId, maxResultCount = 50, skipCount = 0 }) => ({
        url: `/hr/${entityType}/${entityId}/audit-events`,
        method: 'GET',
        params: { maxResultCount, skipCount },
      }),
      providesTags: policyTags,
    }),
    getPolicyVersions: builder.query<
      PagedResult<HrPolicyVersion>,
      {
        policyType: HrPolicyVersionType;
        policyId: string;
        maxResultCount?: number;
        skipCount?: number;
        search?: string;
        action?: string;
      }
    >({
      query: ({ policyType, policyId, maxResultCount = 20, skipCount = 0, search, action }) => ({
        url: policyVersionPath(policyType, policyId),
        method: 'GET',
        params: { maxResultCount, skipCount, search, action },
      }),
      providesTags: policyTags,
    }),
    comparePolicyVersions: builder.query<
      HrPolicyVersionCompare,
      {
        policyType: HrPolicyVersionType;
        policyId: string;
        fromVersionId: string;
        toVersionId: string;
      }
    >({
      query: ({ policyType, policyId, fromVersionId, toVersionId }) => ({
        url: `${policyVersionPath(policyType, policyId)}/compare`,
        method: 'GET',
        params: { fromVersionId, toVersionId },
      }),
      providesTags: policyTags,
    }),
    getPolicyRestorePreview: builder.query<
      HrPolicyImpactPreview,
      { policyType: HrPolicyVersionType; policyId: string; versionId: string }
    >({
      query: ({ policyType, policyId, versionId }) => ({
        url: `${policyVersionPath(policyType, policyId)}/${versionId}/restore-preview`,
        method: 'GET',
      }),
      providesTags: policyTags,
    }),
    restorePolicyVersionDraft: builder.mutation<
      WorkCalendarPolicy | PayrollPolicy | AttendancePolicy,
      {
        policyType: HrPolicyVersionType;
        policyId: string;
        versionId: string;
        name?: string;
        effectiveFrom?: string;
        changeReason?: string;
      }
    >({
      query: ({ policyType, policyId, versionId, ...body }) => ({
        url: `${policyVersionPath(policyType, policyId)}/${versionId}/restore-draft`,
        method: 'POST',
        body,
      }),
      invalidatesTags: policyTags,
    }),
    getPolicyAssignmentPreview: builder.query<
      EffectiveEmployeePolicies,
      PolicyAssignmentPreviewArgs
    >({
      query: (params) => ({
        url: params.selfService ? '/leave-management/my/effective-policy' : '/hr/policy-assignment-preview',
        method: 'GET',
        params: params.selfService ? { academicYearId: params.academicYearId, date: params.date } : buildPolicyAssignmentPreviewParams(params),
      }),
      transformResponse: (response: EffectiveEmployeePolicies | EffectiveEmployeePolicies['leavePolicy'], _meta, params) =>
        params.selfService ? ({ leavePolicy: response } as EffectiveEmployeePolicies) : response as EffectiveEmployeePolicies,
      providesTags: policyTags,
    }),
    getPolicyAssignmentResolutionPreview: builder.query<
      PolicyAssignmentResolutionPreview,
      PolicyAssignmentResolutionPreviewArgs
    >({
      query: (body) => ({ url: '/hr/policy-assignments/resolution-preview', method: 'POST', body }),
      providesTags: policyTags,
    }),
    getPolicyHolidayImpactPreview: builder.query<
      PolicyHolidayImpactPreview,
      PolicyHolidayImpactPreviewArgs
    >({
      query: (params) => ({
        url: '/hr/policy-holiday-impact-preview',
        method: 'GET',
        params: buildPolicyHolidayImpactPreviewParams(params),
      }),
      providesTags: policyTags,
    }),
  }),
});

export const {
  useGetWorkCalendarPoliciesQuery,
  useCreateWorkCalendarPolicyMutation,
  useGetWorkCalendarHolidayImportPreviewQuery,
  useLazyGetWorkCalendarHolidayImportPreviewQuery,
  useGetWorkCalendarPolicyHolidaysQuery,
  useLazyGetWorkCalendarPolicyHolidaysQuery,
  useCloneWorkCalendarPolicyMutation,
  useUpdateWorkCalendarPolicyMutation,
  useUpdateWorkCalendarPolicyWithTokenMutation,
  useDeleteWorkCalendarPolicyMutation,
  useDeleteWorkCalendarPolicyWithTokenMutation,
  useUnarchiveWorkCalendarPolicyMutation,
  useGetPayrollPoliciesQuery,
  useCreatePayrollPolicyMutation,
  useCreatePayrollPolicyWithTokenMutation,
  useClonePayrollPolicyMutation,
  useUpdatePayrollPolicyMutation,
  useUpdatePayrollPolicyWithTokenMutation,
  useDeletePayrollPolicyMutation,
  useDeletePayrollPolicyWithTokenMutation,
  useUnarchivePayrollPolicyMutation,
  useSetDefaultPayrollPolicyMutation,
  useSetDefaultPayrollPolicyWithTokenMutation,
  useGetAttendancePoliciesQuery,
  useCreateAttendancePolicyMutation,
  useCreateAttendancePolicyWithTokenMutation,
  useCloneAttendancePolicyMutation,
  useUpdateAttendancePolicyMutation,
  useUpdateAttendancePolicyWithTokenMutation,
  useDeleteAttendancePolicyMutation,
  useDeleteAttendancePolicyWithTokenMutation,
  useUnarchiveAttendancePolicyMutation,
  useSetDefaultAttendancePolicyMutation,
  useSetDefaultAttendancePolicyWithTokenMutation,
  useGetHrPolicyAssignmentsQuery,
  useCreateHrPolicyAssignmentMutation,
  useCreateHrPolicyAssignmentWithTokenMutation,
  useUpsertEmployeePolicyOverrideMutation,
  useDisableEmployeePolicyOverrideMutation,
  useUpdateHrPolicyAssignmentMutation,
  useUpdateHrPolicyAssignmentWithTokenMutation,
  usePreviewPolicyAssignmentImpactMutation,
  usePreviewPolicyImpactMutation,
  useGetPolicyAuditSummaryQuery,
  useGetHrAuditEventsQuery,
  useGetHrEntityAuditEventsQuery,
  useGetPolicyVersionsQuery,
  useComparePolicyVersionsQuery,
  useGetPolicyRestorePreviewQuery,
  useRestorePolicyVersionDraftMutation,
  useDeleteHrPolicyAssignmentMutation,
  useDeleteHrPolicyAssignmentWithTokenMutation,
  useGetPolicyAssignmentPreviewQuery,
  useGetPolicyAssignmentResolutionPreviewQuery,
  useGetPolicyHolidayImpactPreviewQuery,
} = hrPolicyApi;
