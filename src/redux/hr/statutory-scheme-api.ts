import { api } from 'src/redux/service';
import { payrollStructureType } from 'src/redux/tagTypes';

import type { EsiConfigurationDraft } from './esi-configuration-api';

export type EsiRule = {
  id: string;
  schemeCode: 'ESI';
  jurisdictionCode: 'IN';
  version: number;
  effectiveFrom: string;
  effectiveTo?: string | null;
  establishmentThreshold: number;
  standardWageCeiling: number;
  disabilityWageCeiling: number;
  employeePercentage: number;
  employeeShareDailyWageExemption: number;
  employerPercentage: number;
  exclusionCapPercentage: number;
  inKindCapPercentage: number;
  roundingPolicy: string;
  sourceUrl: string;
  sourceVerifiedOn: string;
};

export type EsiEstablishment = {
  id?: string | null;
  schemeCode: 'ESI';
  jurisdictionCode: 'IN';
  registrationNumber?: string | null;
  employeeCount: number;
  coveredSince?: string | null;
  benefitsActiveFrom?: string | null;
  status: 'Draft' | 'Ready' | 'Active' | 'Suspended';
  evidenceReference?: string | null;
  confirmedByUserId?: string | null;
  confirmedAt?: string | null;
  canActivate: boolean;
};

export type EsiComponentTreatment = {
  componentId: string;
  componentName: string;
  treatment: 'Unclassified' | 'Included' | 'SpecifiedExclusion' | 'OtherExclusion' | 'InKind';
  effectiveFrom: string;
  effectiveTo?: string | null;
};

export type EsiEnrollment = {
  id?: string | null;
  employeeId: string;
  schemeCode: 'ESI';
  status: 'PendingReview' | 'Covered' | 'NotCovered' | 'Exited' | 'RegistrationPending';
  wageCeilingCategory: 'Standard' | 'PersonWithDisability';
  insuranceNumber?: string | null;
  coveredFrom?: string | null;
  coveredTo?: string | null;
  contributionPeriodEnd?: string | null;
  statusReason?: string | null;
  employerShareReliefEligible: boolean;
  employerShareReliefFrom?: string | null;
  employerShareReliefTo?: string | null;
  disabilityEvidenceReference?: string | null;
};

export type EsiEmployeeImpact = {
  employeeId: string;
  employeeIdentifier: string;
  employeeName: string;
  isCovered: boolean;
  canCalculate: boolean;
  coverageDecisionCode: string;
  coverageDecisionLabel: string;
  statutoryWages: number;
  wageCeiling: number;
  employeeContribution: number;
  employerContribution: number;
  governmentContribution: number;
  enrollmentStatus: EsiEnrollment['status'];
  wageCeilingCategory: EsiEnrollment['wageCeilingCategory'];
  insuranceNumber?: string | null;
  contributionPeriodEnd?: string | null;
  issues: EsiStatutoryIssue[];
};

export type EsiStatutoryIssue = {
  code: string;
  severity: 'blocking' | 'warning' | string;
  title: string;
  message: string;
  resolutionTarget:
    | 'establishment'
    | 'earningClassifications'
    | 'employeeEnrollment'
    | 'compensationRevision'
    | 'general'
    | string;
  affectedEmployeeCount: number;
};

export type EsiStatutoryOverride = {
  id: string;
  employeeId: string;
  schemeCode: 'ESI';
  overrideType: 'ForceCovered' | 'ForceNotCovered' | 'EmployeeAmount' | 'EmployerAmount';
  amount?: number | null;
  reason: string;
  evidenceReference?: string | null;
  effectiveFrom: string;
  effectiveTo: string;
  approvedByUserId?: string | null;
  approvedAt: string;
};

export type EsiAttention = {
  employeesNeedingAttention: number;
  hasEarningClassificationIssue: boolean;
};

export type EsiImpactPreview = {
  schemeCode: 'ESI';
  monthYear: string;
  summary: {
    employeesNeedingAttention: number;
    employeeCount: number;
    coveredEmployeeCount: number;
    employeeContributionTotal: number;
    employerContributionTotal: number;
    governmentContributionTotal: number;
    canActivate: boolean;
    blockingIssues: EsiStatutoryIssue[];
  };
  totalCount: number;
  page: number;
  pageSize: number;
  items: EsiEmployeeImpact[];
  generatedAtUtc: string;
  previewFingerprint: string;
};

export type EsiImpactPreviewRequest = {
  configurationDraft?: EsiConfigurationDraft;
  monthYear: string;
  search?: string;
  coverage?: 'all' | 'covered' | 'notCovered';
  readiness?: 'all' | 'ready' | 'needsAttention';
  enrollmentStatuses?: EsiEnrollment['status'][];
  page?: number;
  pageSize?: 10 | 25 | 50 | 100;
  sortBy?:
    | 'employeeName'
    | 'employeeIdentifier'
    | 'statutoryWages'
    | 'employeeContribution'
    | 'employerContribution'
    | 'readiness';
  sortDirection?: 'asc' | 'desc';
};

export const esiStatutoryEndpoint = '/payroll/statutory-schemes/esi';

export const buildEsiAttentionRequest = (monthYear: string) => ({
  url: `${esiStatutoryEndpoint}/attention`,
  params: { monthYear },
});

export const buildEsiImpactPreviewRequest = (body: EsiImpactPreviewRequest) => ({
  url: `${esiStatutoryEndpoint}/impact-preview`,
  method: 'POST' as const,
  body: {
    ...body,
    search: body.search?.trim() || undefined,
    page: Math.max(0, body.page ?? 0),
    pageSize: Math.min(100, Math.max(1, body.pageSize ?? 25)),
  },
});

export const statutorySchemeApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getEsiRule: builder.query<EsiRule, string | void>({
      query: (effectiveOn) => ({
        url: `${esiStatutoryEndpoint}/rule`,
        params: effectiveOn ? { effectiveOn } : undefined,
      }),
      providesTags: [payrollStructureType.statutoryScheme],
    }),
    getEsiComponentTreatments: builder.query<EsiComponentTreatment[], string | void>({
      query: (effectiveOn) => ({
        url: `${esiStatutoryEndpoint}/component-treatments`,
        params: effectiveOn ? { effectiveOn } : undefined,
      }),
      providesTags: [payrollStructureType.statutoryScheme],
    }),
    getEsiEnrollment: builder.query<EsiEnrollment, string>({
      query: (employeeId) => `${esiStatutoryEndpoint}/employees/${employeeId}/enrollment`,
      providesTags: (_result, _error, employeeId) => [
        { type: payrollStructureType.statutoryScheme, id: employeeId },
      ],
    }),
    updateEsiEnrollment: builder.mutation<
      EsiEnrollment,
      {
        employeeId: string;
        body: Omit<EsiEnrollment, 'id' | 'employeeId' | 'schemeCode' | 'insuranceNumber'>;
      }
    >({
      query: ({ employeeId, body }) => ({
        url: `${esiStatutoryEndpoint}/employees/${employeeId}/enrollment`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: (_result, _error, { employeeId }) => [
        payrollStructureType.statutoryScheme,
        { type: payrollStructureType.statutoryScheme, id: employeeId },
      ],
    }),
    getEsiOverrides: builder.query<EsiStatutoryOverride[], string>({
      query: (employeeId) => `${esiStatutoryEndpoint}/employees/${employeeId}/overrides`,
      providesTags: (_result, _error, employeeId) => [
        { type: payrollStructureType.statutoryScheme, id: `override-${employeeId}` },
      ],
    }),
    createEsiOverride: builder.mutation<
      void,
      {
        employeeId: string;
        body: Omit<
          EsiStatutoryOverride,
          'id' | 'employeeId' | 'schemeCode' | 'approvedByUserId' | 'approvedAt'
        >;
      }
    >({
      query: ({ employeeId, body }) => ({
        url: `${esiStatutoryEndpoint}/employees/${employeeId}/overrides`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, _error, { employeeId }) => [
        payrollStructureType.statutoryScheme,
        { type: payrollStructureType.statutoryScheme, id: `override-${employeeId}` },
      ],
    }),
    getEsiAttention: builder.query<EsiAttention, string>({
      query: buildEsiAttentionRequest,
      providesTags: [payrollStructureType.statutoryScheme],
      keepUnusedDataFor: 0,
    }),
    previewEsiImpact: builder.query<EsiImpactPreview, EsiImpactPreviewRequest>({
      query: (body) => buildEsiImpactPreviewRequest(body),
      providesTags: [payrollStructureType.statutoryScheme],
      keepUnusedDataFor: 0,
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetEsiRuleQuery,
  useGetEsiComponentTreatmentsQuery,
  useGetEsiEnrollmentQuery,
  useUpdateEsiEnrollmentMutation,
  useGetEsiOverridesQuery,
  useCreateEsiOverrideMutation,
  useGetEsiAttentionQuery,
  usePreviewEsiImpactQuery,
} = statutorySchemeApi;
