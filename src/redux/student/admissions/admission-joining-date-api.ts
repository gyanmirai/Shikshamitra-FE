import type { FeeProrationResult } from 'src/redux/finance/fee-proration-result';
import type { AssignmentHead, AssignmentLine } from 'src/redux/finance/studentFeeAssignment';

import { api } from 'src/redux/service';
import {
  financeModuleType,
  studentOnboardingType,
  studentAdmissionsCrmType,
} from 'src/redux/tagTypes';

import { unwrapAdmissionFeeSelection } from './admission-fee-selection-types';

import type {
  AdmissionProrationPolicy,
  AdmissionVariableFeeHead,
  AdmissionFeeCollectionSummary,
  AdmissionProrationPolicyOption,
  AdmissionAssignmentConfiguration,
} from './admission-fee-collection-types';

export type AdmissionJoiningDate = {
  joiningDate: string | null;
  concurrencyStamp: string;
  canEdit: boolean;
  canPreview: boolean;
  isLocked: boolean;
  lockReason: string | null;
  academicYearStartDate: string;
  academicYearEndDate: string;
  canSelectProrationPolicy?: boolean;
  defaultProrationPolicyVersionId?: string | null;
  prorationPolicies?: AdmissionProrationPolicyOption[];
  assignmentEditor?: AdmissionFeeCollectionSummary['assignmentEditor'];
};

export type AdmissionJoiningDatePreview = {
  isPartial?: boolean;
  joiningDate: string;
  totalAmount: number;
  scheduledAmount: number;
  reductionAmount: number;
  fullYearTotal?: number | null;
  currency?: string;
  heads?: AssignmentHead[];
  lines?: AssignmentLine[];
  proration: FeeProrationResult | null;
  prorationPolicy?: AdmissionProrationPolicy | null;
  warnings: string[];
};

const joiningDateUrl = (applicationId: string) =>
  `/student/enrollment/admissions/applications/${applicationId}/joining-date`;
const dateTag = (applicationId: string) => ({
  type: studentAdmissionsCrmType.admissionApplication,
  id: applicationId,
});

export const admissionJoiningDateApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getAdmissionJoiningDate: builder.query<
      AdmissionJoiningDate,
      string | { applicationId: string; draftStructureId: string }
    >({
      query: (input) =>
        typeof input === 'string'
          ? joiningDateUrl(input)
          : {
              url: joiningDateUrl(input.applicationId),
              params: { draftStructureId: input.draftStructureId },
            },
      transformResponse: unwrapAdmissionFeeSelection<AdmissionJoiningDate>,
      providesTags: (_, __, input) => {
        const id = typeof input === 'string' ? input : input.applicationId;
        return [dateTag(id), { type: financeModuleType.feeCollection, id }];
      },
    }),
    previewAdmissionJoiningDate: builder.query<
      AdmissionJoiningDatePreview,
      {
        applicationId: string;
        joiningDate: string;
        draftStructureId?: string;
        variableFeeHeads: AdmissionVariableFeeHead[];
        prorationPolicyVersionId?: string | null;
      } & Partial<AdmissionAssignmentConfiguration>
    >({
      query: ({ applicationId, ...body }) => ({
        url: `${joiningDateUrl(applicationId)}/preview`,
        method: 'POST',
        body,
        timeout: 30_000,
      }),
      transformResponse: unwrapAdmissionFeeSelection<AdmissionJoiningDatePreview>,
      // A preview has no side effects. Scope tags retire cached prices after a selection/date change.
      providesTags: (_, __, { applicationId }) => [
        dateTag(applicationId),
        { type: financeModuleType.feeCollection, id: applicationId },
      ],
    }),
    saveAdmissionJoiningDate: builder.mutation<
      AdmissionJoiningDate,
      {
        applicationId: string;
        joiningDate: string;
        concurrencyStamp: string;
      }
    >({
      query: ({ applicationId, ...body }) => ({
        url: joiningDateUrl(applicationId),
        method: 'PUT',
        body,
      }),
      transformResponse: unwrapAdmissionFeeSelection<AdmissionJoiningDate>,
      invalidatesTags: (_, error, { applicationId }) =>
        error
          ? []
          : [
              financeModuleType.studentFeeAssignment,
              dateTag(applicationId),
              studentAdmissionsCrmType.admissionApplicant,
              { type: financeModuleType.feeCollection, id: applicationId },
              studentOnboardingType.onboardingCaseDetail,
            ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetAdmissionJoiningDateQuery,
  usePreviewAdmissionJoiningDateQuery,
  useSaveAdmissionJoiningDateMutation,
} = admissionJoiningDateApi;
