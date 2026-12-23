import { api } from 'src/redux/service';

import { policyHistoryEndpoints } from './hr-policy-history-endpoints';
import {
  impactHeaders,
  buildPolicyListParams,
  buildPolicyAssignmentPreviewParams,
  policyInvalidationTags as policyTags,
  buildPolicyHolidayImpactPreviewParams,
} from './hr-policy-requests';

import type {
  PagedResult,
  PayrollPolicy,
  PolicyListArgs,
  AttendancePolicy,
  WorkCalendarPolicy,
  HrPolicyAssignment,
  WorkCalendarHoliday,
  HrPolicyImpactPreview,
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
export {
  buildPolicyListParams,
  buildPolicyAssignmentPreviewParams,
  policyTags as policyInvalidationTags,
  buildPolicyHolidayImpactPreviewParams,
};

export const hrPolicyApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getWorkCalendarPolicy: builder.query<WorkCalendarPolicy, string>({
      query: (id) => ({ url: `/hr/work-calendar-policies/${id}`, method: 'GET' }),
      providesTags: policyTags,
    }),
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
    deleteWorkCalendarPolicyWithToken: builder.mutation<void, { id: string; token?: string }>({
      query: ({ id, token }) => ({
        url: `/hr/work-calendar-policies/${id}`,
        method: 'DELETE',
        headers: impactHeaders(token),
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
    updateWorkCalendarPolicyWithToken: builder.mutation<
      WorkCalendarPolicy,
      { id: string; body: CreateUpdateWorkCalendarPolicy; token?: string }
    >({
      query: ({ id, body, token }) => ({
        url: `/hr/work-calendar-policies/${id}`,
        method: 'PUT',
        body,
        headers: impactHeaders(token),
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
        headers: impactHeaders(token),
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
    deletePayrollPolicyWithToken: builder.mutation<void, { id: string; token?: string }>({
      query: ({ id, token }) => ({
        url: `/hr/payroll/policies/${id}`,
        method: 'DELETE',
        headers: impactHeaders(token),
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
    updatePayrollPolicyWithToken: builder.mutation<
      PayrollPolicy,
      { id: string; body: CreateUpdatePayrollPolicy; token?: string }
    >({
      query: ({ id, body, token }) => ({
        url: `/hr/payroll/policies/${id}`,
        method: 'PUT',
        body,
        headers: impactHeaders(token),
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
        headers: impactHeaders(token),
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
        headers: impactHeaders(token),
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
    deleteAttendancePolicyWithToken: builder.mutation<void, { id: string; token?: string }>({
      query: ({ id, token }) => ({
        url: `/hr/attendance/policies/${id}`,
        method: 'DELETE',
        headers: impactHeaders(token),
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
    updateAttendancePolicyWithToken: builder.mutation<
      AttendancePolicy,
      { id: string; body: CreateUpdateAttendancePolicy; token?: string }
    >({
      query: ({ id, body, token }) => ({
        url: `/hr/attendance/policies/${id}`,
        method: 'PUT',
        body,
        headers: impactHeaders(token),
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
        headers: impactHeaders(token),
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
    createHrPolicyAssignmentWithToken: builder.mutation<
      HrPolicyAssignment,
      { body: CreateUpdateHrPolicyAssignment; token?: string }
    >({
      query: ({ body, token }) => ({
        url: '/hr/policy-assignments',
        method: 'POST',
        body,
        headers: impactHeaders(token),
      }),
      invalidatesTags: policyTags,
    }),
    deleteHrPolicyAssignmentWithToken: builder.mutation<void, { id: string; token?: string }>({
      query: ({ id, token }) => ({
        url: `/hr/policy-assignments/${id}`,
        method: 'DELETE',
        headers: impactHeaders(token),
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
    updateHrPolicyAssignmentWithToken: builder.mutation<
      HrPolicyAssignment,
      { id: string; body: CreateUpdateHrPolicyAssignment; token?: string }
    >({
      query: ({ id, body, token }) => ({
        url: `/hr/policy-assignments/${id}`,
        method: 'PUT',
        body,
        headers: impactHeaders(token),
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
    ...policyHistoryEndpoints(builder),
    getPolicyAssignmentPreview: builder.query<
      EffectiveEmployeePolicies,
      PolicyAssignmentPreviewArgs
    >({
      query: (params) => ({
        url: params.selfService
          ? '/leave-management/my/effective-policy'
          : '/hr/policy-assignment-preview',
        method: 'GET',
        params: params.selfService
          ? { academicYearId: params.academicYearId, date: params.date }
          : buildPolicyAssignmentPreviewParams(params),
      }),
      transformResponse: (
        response: EffectiveEmployeePolicies | EffectiveEmployeePolicies['leavePolicy'],
        _meta,
        params
      ) =>
        params.selfService
          ? ({ leavePolicy: response } as EffectiveEmployeePolicies)
          : (response as EffectiveEmployeePolicies),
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
  useGetWorkCalendarPolicyQuery,
  useGetWorkCalendarPoliciesQuery,
  useLazyGetWorkCalendarPoliciesQuery,
  useCreateWorkCalendarPolicyMutation,
  useGetWorkCalendarHolidayImportPreviewQuery,
  useLazyGetWorkCalendarHolidayImportPreviewQuery,
  useGetWorkCalendarPolicyHolidaysQuery,
  useLazyGetWorkCalendarPolicyHolidaysQuery,
  useCloneWorkCalendarPolicyMutation,
  useUpdateWorkCalendarPolicyWithTokenMutation,
  useDeleteWorkCalendarPolicyWithTokenMutation,
  useUnarchiveWorkCalendarPolicyMutation,
  useGetPayrollPoliciesQuery,
  useLazyGetPayrollPoliciesQuery,
  useCreatePayrollPolicyMutation,
  useCreatePayrollPolicyWithTokenMutation,
  useClonePayrollPolicyMutation,
  useUpdatePayrollPolicyWithTokenMutation,
  useDeletePayrollPolicyWithTokenMutation,
  useUnarchivePayrollPolicyMutation,
  useSetDefaultPayrollPolicyWithTokenMutation,
  useGetAttendancePoliciesQuery,
  useLazyGetAttendancePoliciesQuery,
  useCreateAttendancePolicyMutation,
  useCreateAttendancePolicyWithTokenMutation,
  useCloneAttendancePolicyMutation,
  useUpdateAttendancePolicyWithTokenMutation,
  useDeleteAttendancePolicyWithTokenMutation,
  useUnarchiveAttendancePolicyMutation,
  useSetDefaultAttendancePolicyWithTokenMutation,
  useGetHrPolicyAssignmentsQuery,
  useCreateHrPolicyAssignmentWithTokenMutation,
  useUpsertEmployeePolicyOverrideMutation,
  useDisableEmployeePolicyOverrideMutation,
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
  useDeleteHrPolicyAssignmentWithTokenMutation,
  useGetPolicyAssignmentPreviewQuery,
  useGetPolicyAssignmentResolutionPreviewQuery,
  useGetPolicyHolidayImpactPreviewQuery,
} = hrPolicyApi;
