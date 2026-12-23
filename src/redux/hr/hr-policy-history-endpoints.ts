import type { api } from 'src/redux/service';

import { employeeType } from 'src/redux/tagTypes';

import { policyInvalidationTags as policyTags } from './hr-policy-requests';

import type {
  PagedResult,
  HrAuditEvent,
  HrPolicyType,
  PayrollPolicy,
  HrPolicyVersion,
  AttendancePolicy,
  WorkCalendarPolicy,
  HrPolicyVersionType,
  HrPolicyAuditSummary,
  HrAuditEventListArgs,
  HrPolicyImpactPreview,
  HrPolicyVersionCompare,
} from './hr-policy-contracts';

const policyVersionPath = (policyType: HrPolicyVersionType, policyId: string) =>
  `/hr/${policyType}/policies/${policyId}/versions`;

type PolicyBuilder = Parameters<Parameters<typeof api.injectEndpoints>[0]['endpoints']>[0];

export const policyHistoryEndpoints = (builder: PolicyBuilder) => ({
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
});
