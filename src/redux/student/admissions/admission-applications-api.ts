import type { RootState } from 'src/redux/store';

import { api } from 'src/redux/service';
import { studentAcademicFilterParams } from 'src/utils/student-academic-filter-query';
import {
  studentType,
  financeModuleType,
  studentOnboardingType,
  studentRegistrationType,
  studentAdmissionsCrmType,
} from 'src/redux/tagTypes';

import type { DuplicateMatch } from './admission-inquiries-api';
import type { ReviewDecisionCapabilities } from './admission-review-types';
import type { AdmissionPrintAcademicDetails } from './admission-form-print-settings';
import type {
  AdmissionFormInheritance,
  AdmissionFormPrintSettings,
  AdmissionFormInheritedOrigin,
} from './admission-forms-api';
import type {
  AdmissionFamilyParent,
  AdmissionFamilyContacts,
  AdmissionParentRelationship,
} from './admission-parent-family-types';

const dashboardTag = { type: studentType.student, id: 'MODULE-DASHBOARD-admissions' } as const;
const applicationTag = (id: string) => ({
  type: studentAdmissionsCrmType.admissionApplication,
  id,
});
export type ResumeAdmissionJourneyInput = {
  reason: string;
  concurrencyStamp: string;
  closureHistoryId: string;
  idempotencyKey: string;
};
export type AdmissionJourneyResumePreview = {
  canResume: boolean;
  closureHistoryId: string | null;
  concurrencyStamp: string;
  targetStageId: string | null;
  targetStageName: string;
  targetWorkspace: 'Pipeline' | 'Applications';
  blockers: string[];
  warnings: string[];
};
const applicationMutationTags = (_result: unknown, error: unknown) =>
  error
    ? []
    : [
        financeModuleType.studentFeeAssignment,
        studentAdmissionsCrmType.admissionApplication,
        dashboardTag,
      ];

export type AdmissionApplicationStatus = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;
export type AdmissionDirectFamilyMatch = {
  familyId: string;
  familyNumber: string;
  primaryGuardianName: string;
  applicants: string[];
  parents?: AdmissionFamilyParent[];
  matchByEmail?: boolean;
  matchByMobile?: boolean;
};
export type AdmissionDirectRegistrationReviewInput = {
  admissionOfferingId: string;
  applicantName: string;
  applicantDateOfBirth: string;
  guardianMobile: string;
  guardianEmail: string;
};
export type AdmissionDirectRegistrationReview = {
  possibleDuplicate: boolean;
  matches: DuplicateMatch[];
};
export type AdmissionApplicationCounsellor = { id: string; userName: string; name: string };
export type AssignAdmissionApplicationCounsellorInput = {
  counsellorId: string;
  concurrencyStamp: string;
  reason?: string;
};
export type StartAdmissionDirectRegistrationInput = {
  guardianResponsibilityConfirmed?: boolean;
  familyContacts?: AdmissionFamilyContacts;
  requestId: string;
  admissionOfferingId: string;
  counsellorId?: string | null;
  existingFamilyId?: string | null;
  existingParentApplicantId?: string | null;
  familyLinkOnly?: boolean;
  parentRelationship?: AdmissionParentRelationship;
  createSeparateFamily: boolean;
  separateFamilyReason?: string | null;
  applicantFirstName: string;
  applicantMiddleName?: string | null;
  applicantLastName?: string | null;
  applicantDateOfBirth?: string | null;
  applicantGender?: string | null;
  guardianFirstName: string;
  guardianLastName?: string | null;
  guardianMobile: string;
  guardianEmail?: string | null;
  guardianRelationship: 0 | 1 | 2 | 3;
};
export type AdmissionApplication = {
  reviewDecision?: ReviewDecisionCapabilities | null;
  id: string;
  concurrencyStamp?: string | null;
  applicationNumber: string;
  applicantId: string;
  applicantName: string;
  hasReachedDecision?: boolean | null;
  decisionEnteredAt?: string | null;
  standardName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  inquiryId?: string | null;
  admissionCycleId: string;
  admissionOfferingId: string;
  assignedCounsellorId?: string | null;
  assignedCounsellorName?: string | null;
  status: AdmissionApplicationStatus;
  canEndJourney?: boolean;
  offeringCode?: string | null;
  currentStageName?: string | null;
  decisionReason?: string | null;
  decisionBy?: string | null;
  decisionAt?: string | null;
  offerExpiresAt?: string | null;
  offerAcceptedAt?: string | null;
  studentId?: string | null;
  finalizedAt?: string | null;
  enrolledStudentId?: string | null;
  studentEnrollmentId?: string | null;
  onboardingCaseId?: string | null;
  currentStageInstanceId?: string | null;
  lastSavedAt?: string | null;
  submittedAt?: string | null;
};
export type AdmissionApplicationListInput = {
  activeOnly?: boolean;
  pendingDecisionOnly?: boolean;
  divisionId?: string;
  decisionWorkspaceOnly?: boolean;
  dashboardActivity?: string;
  activityFrom?: string;
  activityTo?: string;
  academicYearId?: string;
  boardId?: string;
  mediumId?: string;
  standardId?: string;
  standardIds?: string[];
  status?: AdmissionApplicationStatus;
  search?: string;
  columnFilters?: string;
  skipCount?: number;
  maxResultCount?: number;
  sorting?: string;
  admissionCycleId?: string;
  admissionOfferingId?: string;
  assignedCounsellorId?: string;
  currentStageInstanceId?: string;
  currentStageSearch?: string;
};
export type AdmissionApplicationStage = {
  isTerminalStage?: boolean;
  isAdmissionsReview?: boolean;
  reviewRecommendation?: {
    note?: string | null;
    recordedBy: string;
    recordedByName?: string | null;
    recordedAt: string;
  } | null;
  formStageEnabled?: boolean;
  documentCollectionAvailable?: boolean;
  paymentStageEnabled?: boolean;
  offerStageEnabled?: boolean;
  seatStageEnabled?: boolean;
  reviewEnabled?: boolean;
  assessmentEnabled?: boolean;
  documentVerificationEnabled?: boolean;
  eligibilityEnabled?: boolean;
  id: string;
  definitionStageId: string;
  code: string;
  name: string;
  stageType: number;
  displayOrder: number;
  status: number;
  allowManualSkip: boolean;
  enteredAt?: string | null;
  completedAt?: string | null;
  completedBy?: string | null;
  completedByName?: string | null;
  completionReason?: string | null;
};
export type AdmissionWorkflowTransitionHistory = {
  actorName?: string | null;
  id: string;
  fromStageInstanceId: string;
  toStageInstanceId?: string | null;
  transitionDefinitionId?: string | null;
  action: 0 | 1 | 2;
  reason?: string | null;
  conditionEvaluationSnapshotJson?: string | null;
  occurredAt: string;
};
export type AdmissionWorkflowRuntimeTransition = {
  id: string;
  toStageDefinitionId: string;
  toStageInstanceId: string;
  toStageName: string;
  priority: number;
  isDefault: boolean;
  conditionRuleJson?: string | null;
};
export type AdmissionApplicationWorkflow = {
  workflowDefinitionId: string;
  principalFinalizationRequired?: boolean;
  canFinalizeAsPrincipal?: boolean;
  status: 0 | 1 | 2 | 3 | 4;
  startedAt: string;
  completedAt?: string | null;
  currentStageInstanceId?: string | null;
  nextRequiredAction?: string | null;
  stages: AdmissionApplicationStage[];
  availableTransitions: AdmissionWorkflowRuntimeTransition[];
  history: AdmissionWorkflowTransitionHistory[];
};
export type AdmissionFormField = {
  id: string;
  sectionId: string;
  code: string;
  label: string;
  fieldType: number;
  bindingType: number;
  bindingKey?: string | null;
  fieldIdentity?: string | null;
  inheritedFrom?: AdmissionFormInheritedOrigin | null;
  required: boolean;
  readOnly: boolean;
  displayOrder: number;
  placeholder?: string | null;
  helpText?: string | null;
  optionsJson?: string | null;
  /** Safe public source hint; choices remain resolved in optionsJson. */
  optionsSourceJson?: string | null;
  validationJson?: string | null;
  visibilityRuleJson?: string | null;
  requiredRuleJson?: string | null;
  translations?: Record<
    string,
    {
      label?: string | null;
      placeholder?: string | null;
      helpText?: string | null;
      validationMessage?: string | null;
      choices?: Record<string, string>;
    }
  >;
};
export type AdmissionFormSection = {
  fieldsPerRow?: 1 | 2 | 3 | 4 | null;
  id: string;
  code: string;
  name: string;
  displayOrder: number;
  stepId?: string | null;
  stepCode?: string | null;
  stepName?: string | null;
  stepDisplayOrder?: number | null;
  stepVisibilityRuleJson?: string | null;
  visibilityRuleJson?: string | null;
  isRepeatable?: boolean;
  minEntries?: number;
  maxEntries?: number;
  entryLabel?: string | null;
  translations?: Record<string, { label?: string | null; helpText?: string | null }>;
  fields: AdmissionFormField[];
};
export type CorrectAdmissionApplicationFormInput = {
  id: string;
  concurrencyStamp: string;
  reason: string;
  idempotencyKey: string;
  values: { fieldCode: string; valueJson?: string | null }[];
};
export type AdmissionApplicationForm = {
  applicationNumber?: string;
  printAcademicDetails?: AdmissionPrintAcademicDetails;
  /** Stored answers only; excludes suggestions projected for the editor. */
  persistedValues?: { fieldCode: string; valueJson?: string | null }[];
  /** Stamp captured by the same server read as these answers. */
  concurrencyStamp?: string | null;
  autoFilledFieldCodes?: string[];
  familyPrefill?: {
    sourceApplicantId: string;
    sourceApplicantName: string;
    sourceApplicationId?: string | null;
    relationship: 'father' | 'mother';
  } | null;
  canCorrectForm?: boolean;
  correctionBlockedReason?: string | null;
  inquiryFormDefinitionId?: string | null;
  inquiryContextSections?: AdmissionFormSection[];
  inquiryContextValues?: { fieldCode: string; valueJson?: string | null }[];
  formInstanceId: string;
  formDefinitionId: string;
  formVersion: number;
  status: 0 | 1 | 2;
  submittedAt?: string | null;
  academicYearId: string;
  academicYearStartDate?: string | null;
  minimumAgeYears?: number | null;
  definition: {
    printSettings?: AdmissionFormPrintSettings | null;
    inheritance?: AdmissionFormInheritance | null;
    name: string;
    layoutType: number;
    fieldsPerRow: 1 | 2 | 3 | 4;
    defaultLanguage?: string;
    supportedLanguages?: string[];
    sections: AdmissionFormSection[];
  };
  values: { fieldCode: string; valueJson?: string | null }[];
};
export type AdmissionFormChangeHistory = {
  id: string;
  changeType: string;
  changedFieldsJson?: string | null;
  changedBy?: string | null;
  occurredAt: string;
};
export type AdmissionApplicationDecisionInput = {
  reason?: string | null;
  offerExpiresAt?: string | null;
  counsellorId?: string | null;
  concurrencyStamp?: string | null;
};
export type AdmissionApplicationDecisionHistory = {
  action?: string | null;
  id: string;
  status: AdmissionApplicationStatus;
  reason?: string | null;
  actorId?: string | null;
  actorName?: string | null;
  occurredAt: string;
};
export type AdmissionEnrollmentResult = {
  application: AdmissionApplication;
  studentId: string;
  studentEnrollmentId: string;
  academicYearId: string;
  standardId: string;
  divisionId?: string | null;
};
export type AdmissionEnrollmentDivisionOption = {
  id: string;
  name: string;
  strength: number;
  occupiedSeats: number;
  availableSeats: number;
  isAvailable: boolean;
};
export type AdmissionEnrollmentOptions = {
  standardId: string;
  divisions: AdmissionEnrollmentDivisionOption[];
};
export type AdmissionFinalizationReadinessItem = {
  key: string;
  label: string;
  passed: boolean;
  detail: string;
};
export type AdmissionStudentMatch = {
  studentId: string;
  studentName: string;
  dateOfBirth?: string | null;
  status: number;
  grNumber?: string | null;
  academicYearId?: string | null;
  canApplyProfileFieldsDirectly?: boolean;
  canReviewProfileFields?: boolean;
};
export type AdmissionFinalizationPreview = {
  applicationId: string;
  isReady: boolean;
  linkedStudentId?: string | null;
  items: AdmissionFinalizationReadinessItem[];
  possibleMatches: AdmissionStudentMatch[];
  canApplyProfileFieldsDirectly?: boolean;
  canReviewProfileFields?: boolean;
  capturedStudentFields?: { key: string; label: string; value: string }[];
  profileReviewDescription?: string;
  primaryContact?: {
    name: string;
    mobile?: string | null;
    email?: string | null;
    relationship?: string | null;
  };
  joiningDate?: string | null;
};
export type FinalizeAdmissionInput = {
  concurrencyStamp: string;
  idempotencyKey: string;
  existingStudentId?: string | null;
  confirmCreateNew: boolean;
  confirmGuardianContactVerified: boolean;
  applyStudentProfileFields?: boolean;
};
export type AdmissionFinalizationResult = {
  application: AdmissionApplication;
  studentId: string;
  onboardingCaseId: string;
  reusedExistingStudent: boolean;
};
export type ApproveAndFinalizeAdmissionInput = Omit<
  FinalizeAdmissionInput,
  'confirmGuardianContactVerified'
>;
type Result<T> = { data?: T };
const unwrap = <T>(response: Result<T> | T): T =>
  response && typeof response === 'object' && 'data' in response && response.data !== undefined
    ? response.data
    : (response as T);
export const admissionApplicationsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getAdmissionApplications: builder.query<
      { totalCount: number; items: AdmissionApplication[] },
      AdmissionApplicationListInput
    >({
      query: (params) => ({
        url: '/student/enrollment/admissions/applications',
        params: studentAcademicFilterParams(params),
      }),
      transformResponse: (
        response:
          | Result<{ totalCount: number; items: AdmissionApplication[] }>
          | { totalCount: number; items: AdmissionApplication[] }
      ) => unwrap(response),
      providesTags: [applicationTag('LIST')],
    }),
    getAdmissionApplication: builder.query<AdmissionApplication, string>({
      query: (id) => `/student/enrollment/admissions/applications/${id}`,
      transformResponse: (response: Result<AdmissionApplication> | AdmissionApplication) =>
        unwrap(response),
      providesTags: (_result, _error, id) => [applicationTag(id)],
      async onQueryStarted(id, { dispatch, getCacheEntry, queryFulfilled }) {
        const previous = getCacheEntry().data;
        try {
          const { data } = await queryFulfilled;
          if (
            previous &&
            (previous.concurrencyStamp !== data.concurrencyStamp || previous.status !== data.status)
          ) {
            dispatch(
              api.util.invalidateTags([
                applicationTag(`DECISION-HISTORY-${id}`),
                applicationTag(`WORKFLOW-${id}`),
                applicationTag(`FINALIZATION-PREVIEW-${id}`),
              ])
            );
          }
        } catch {
          // Retain the last successful record and its related data on a failed read.
        }
      },
    }),
    getAdmissionApplicationCounsellors: builder.query<
      AdmissionApplicationCounsellor[],
      { offeringId?: string; filter?: string }
    >({
      query: ({ offeringId, filter }) => ({
        url: '/student/enrollment/admissions/applications/counsellors',
        params: { offeringId, filter },
      }),
      transformResponse: (
        response: Result<AdmissionApplicationCounsellor[]> | AdmissionApplicationCounsellor[]
      ) => unwrap(response),
      providesTags: [studentAdmissionsCrmType.admissionApplication],
    }),
    assignAdmissionApplicationCounsellor: builder.mutation<
      AdmissionApplication,
      { id: string; input: AssignAdmissionApplicationCounsellorInput }
    >({
      query: ({ id, input }) => ({
        url: `/student/enrollment/admissions/applications/${id}/assign-counsellor`,
        method: 'POST',
        body: input,
      }),
      transformResponse: (response: Result<AdmissionApplication> | AdmissionApplication) =>
        unwrap(response),
      invalidatesTags: applicationMutationTags,
    }),
    startAdmissionApplication: builder.mutation<
      AdmissionApplication,
      { applicantId: string; offeringId: string; inquiryId?: string }
    >({
      query: ({ applicantId, offeringId, inquiryId }) => ({
        url: `/student/enrollment/admissions/applicants/${applicantId}/applications/start`,
        method: 'POST',
        params: { offeringId, inquiryId },
      }),
      transformResponse: (response: Result<AdmissionApplication> | AdmissionApplication) =>
        unwrap(response),
      invalidatesTags: (_result, error) =>
        error
          ? []
          : [
              financeModuleType.studentFeeAssignment,
              dashboardTag,
              studentAdmissionsCrmType.admissionApplication,
              studentAdmissionsCrmType.admissionApplicant,
              studentAdmissionsCrmType.admissionInquiry,
            ],
    }),
    findAdmissionDirectFamilies: builder.query<
      AdmissionDirectFamilyMatch[],
      { offeringId: string; guardianMobile: string; guardianEmail?: string }
    >({
      query: (params) => ({
        url: '/student/enrollment/admissions/applications/direct-registration/family-matches',
        params,
      }),
      transformResponse: (
        response: Result<AdmissionDirectFamilyMatch[]> | AdmissionDirectFamilyMatch[]
      ) => unwrap(response),
    }),
    reviewAdmissionDirectRegistration: builder.mutation<
      AdmissionDirectRegistrationReview,
      AdmissionDirectRegistrationReviewInput
    >({
      query: (body) => ({
        url: '/student/enrollment/admissions/applications/direct-registration/review',
        method: 'POST',
        body,
      }),
      transformResponse: (
        response: Result<AdmissionDirectRegistrationReview> | AdmissionDirectRegistrationReview
      ) => unwrap(response),
    }),
    startAdmissionDirectRegistration: builder.mutation<
      AdmissionApplication,
      StartAdmissionDirectRegistrationInput
    >({
      query: (body) => ({
        url: '/student/enrollment/admissions/applications/direct-registration',
        method: 'POST',
        body,
      }),
      transformResponse: (response: Result<AdmissionApplication> | AdmissionApplication) =>
        unwrap(response),
      invalidatesTags: (_result, error) =>
        error
          ? []
          : [
              financeModuleType.studentFeeAssignment,
              dashboardTag,
              studentAdmissionsCrmType.admissionApplication,
              studentAdmissionsCrmType.admissionApplicant,
            ],
    }),
    getAdmissionApplicationWorkflow: builder.query<AdmissionApplicationWorkflow, string>({
      query: (id) => `/student/enrollment/admissions/applications/${id}/workflow`,
      transformResponse: (
        response: Result<AdmissionApplicationWorkflow> | AdmissionApplicationWorkflow
      ) => unwrap(response),
      providesTags: (_result, _error, id) => [applicationTag(`WORKFLOW-${id}`)],
    }),
    getAdmissionApplicationForm: builder.query<AdmissionApplicationForm, string>({
      query: (id) => `/student/enrollment/admissions/applications/${id}/form`,
      transformResponse: (response: Result<AdmissionApplicationForm> | AdmissionApplicationForm) =>
        unwrap(response),
      providesTags: (_result, _error, id) => [applicationTag(`FORM-${id}`)],
    }),
    correctAdmissionApplicationForm: builder.mutation<
      AdmissionApplicationForm,
      CorrectAdmissionApplicationFormInput
    >({
      query: ({ id, ...body }) => ({
        url: `/student/enrollment/admissions/applications/${id}/form/corrections`,
        method: 'POST',
        body,
      }),
      transformResponse: (response: Result<AdmissionApplicationForm> | AdmissionApplicationForm) =>
        unwrap(response),
      invalidatesTags: (result, error) =>
        error
          ? []
          : [
              financeModuleType.studentFeeAssignment,
              ...applicationMutationTags(result, error),
              studentAdmissionsCrmType.admissionInquiry,
            ],
    }),
    updateAdmissionApplicationFormValues: builder.mutation<
      AdmissionApplicationForm,
      {
        id: string;
        concurrencyStamp?: string | null;
        values: { fieldCode: string; valueJson?: string | null }[];
        autoFilledFieldCodes?: string[];
      }
    >({
      query: ({ id, concurrencyStamp, values, autoFilledFieldCodes }) => ({
        url: `/student/enrollment/admissions/applications/${id}/form-values`,
        method: 'PATCH',
        body: {
          concurrencyStamp,
          values,
          ...(autoFilledFieldCodes?.length ? { autoFilledFieldCodes } : {}),
        },
      }),
      transformResponse: (response: Result<AdmissionApplicationForm> | AdmissionApplicationForm) =>
        unwrap(response),
      async onQueryStarted({ id, concurrencyStamp }, { dispatch, getState, queryFulfilled }) {
        const saved = await queryFulfilled.then(
          ({ data }) => data,
          () => undefined
        );
        if (!saved) return;

        const state = getState() as RootState;
        const formEndpoint = admissionApplicationsApi.endpoints.getAdmissionApplicationForm;
        const form = formEndpoint.select(id)(state);
        // Saved parent answers can change the prefill for a different cached draft.
        const otherDraftTags = admissionApplicationsApi.util
          .selectCachedArgsForQuery(state, 'getAdmissionApplicationForm')
          .filter((key) => key !== id && (formEndpoint.select(key)(state).data?.status ?? 0) === 0)
          .map((key) => applicationTag(`FORM-${key}`));
        if (otherDraftTags.length) dispatch(api.util.invalidateTags(otherDraftTags));
        if (
          !saved.concurrencyStamp ||
          form.isLoading ||
          form.isError ||
          (form.data?.concurrencyStamp && form.data.concurrencyStamp !== concurrencyStamp)
        ) {
          dispatch(api.util.invalidateTags([applicationTag(`FORM-${id}`)]));
          return;
        }

        dispatch(
          admissionApplicationsApi.util.updateQueryData(
            'getAdmissionApplicationForm',
            id,
            () => saved
          )
        );
        dispatch(
          admissionApplicationsApi.util.updateQueryData('getAdmissionApplication', id, (draft) => {
            if (draft.concurrencyStamp === concurrencyStamp) {
              draft.concurrencyStamp = saved.concurrencyStamp;
            }
          })
        );
      },
      invalidatesTags: (_result, error, { id }) =>
        error
          ? []
          : [
              applicationTag(id),
              applicationTag('LIST'),
              applicationTag(`PARENT-${id}`),
              studentAdmissionsCrmType.admissionApplicant,
            ],
    }),
    submitAdmissionApplication: builder.mutation<
      {
        application: AdmissionApplication;
        validationErrors: string[];
        fieldErrors?: Record<string, string>;
      },
      string
    >({
      query: (id) => ({
        url: `/student/enrollment/admissions/applications/${id}/submit`,
        method: 'POST',
      }),
      transformResponse: (
        response:
          | Result<{ application: AdmissionApplication; validationErrors: string[] }>
          | { application: AdmissionApplication; validationErrors: string[] }
      ) => unwrap(response),
      invalidatesTags: applicationMutationTags,
    }),
    reopenAdmissionApplicationForm: builder.mutation<AdmissionApplicationForm, string>({
      query: (id) => ({
        url: `/student/enrollment/admissions/applications/${id}/form/reopen`,
        method: 'POST',
      }),
      transformResponse: (response: Result<AdmissionApplicationForm> | AdmissionApplicationForm) =>
        unwrap(response),
      invalidatesTags: applicationMutationTags,
    }),
    getAdmissionApplicationFormHistory: builder.query<AdmissionFormChangeHistory[], string>({
      query: (id) => `/student/enrollment/admissions/applications/${id}/form/history`,
      transformResponse: (
        response: Result<AdmissionFormChangeHistory[]> | AdmissionFormChangeHistory[]
      ) => unwrap(response),
      providesTags: (_result, _error, id) => [applicationTag(id)],
    }),
    getAdmissionApplicationDecisionHistory: builder.query<
      AdmissionApplicationDecisionHistory[],
      string
    >({
      query: (id) => `/student/enrollment/admissions/applications/${id}/decision-history`,
      transformResponse: (
        response:
          Result<AdmissionApplicationDecisionHistory[]> | AdmissionApplicationDecisionHistory[]
      ) => unwrap(response),
      providesTags: (_result, _error, id) => [applicationTag(`DECISION-HISTORY-${id}`)],
    }),
    approveAdmissionApplication: builder.mutation<
      AdmissionApplication,
      { id: string; input: AdmissionApplicationDecisionInput }
    >({
      query: ({ id, input }) => ({
        url: `/student/enrollment/admissions/applications/${id}/decision/approve`,
        method: 'POST',
        body: input,
      }),
      transformResponse: (response: Result<AdmissionApplication> | AdmissionApplication) =>
        unwrap(response),
      invalidatesTags: applicationMutationTags,
    }),
    rejectAdmissionApplication: builder.mutation<
      AdmissionApplication,
      { id: string; input: AdmissionApplicationDecisionInput }
    >({
      query: ({ id, input }) => ({
        url: `/student/enrollment/admissions/applications/${id}/decision/reject`,
        method: 'POST',
        body: input,
      }),
      transformResponse: (response: Result<AdmissionApplication> | AdmissionApplication) =>
        unwrap(response),
      invalidatesTags: applicationMutationTags,
    }),
    waitlistAdmissionApplication: builder.mutation<
      AdmissionApplication,
      { id: string; input: AdmissionApplicationDecisionInput }
    >({
      query: ({ id, input }) => ({
        url: `/student/enrollment/admissions/applications/${id}/decision/waitlist`,
        method: 'POST',
        body: input,
      }),
      transformResponse: (response: Result<AdmissionApplication> | AdmissionApplication) =>
        unwrap(response),
      invalidatesTags: applicationMutationTags,
    }),
    reconsiderAdmissionApplication: builder.mutation<
      AdmissionApplication,
      { id: string; input: AdmissionApplicationDecisionInput }
    >({
      query: ({ id, input }) => ({
        url: `/student/enrollment/admissions/applications/${id}/reconsider`,
        method: 'POST',
        body: input,
      }),
      transformResponse: (response: Result<AdmissionApplication> | AdmissionApplication) =>
        unwrap(response),
      invalidatesTags: applicationMutationTags,
    }),
    getAdmissionJourneyResumePreview: builder.query<AdmissionJourneyResumePreview, string>({
      query: (id) => `/student/enrollment/admissions/applications/${id}/resume-preview`,
      transformResponse: (
        response: Result<AdmissionJourneyResumePreview> | AdmissionJourneyResumePreview
      ) => unwrap(response),
      providesTags: [studentAdmissionsCrmType.admissionApplication],
    }),
    resumeAdmissionApplicationJourney: builder.mutation<
      AdmissionApplication,
      { id: string; input: ResumeAdmissionJourneyInput }
    >({
      query: ({ id, input }) => ({
        url: `/student/enrollment/admissions/applications/${id}/resume-journey`,
        method: 'POST',
        body: input,
      }),
      transformResponse: (response: Result<AdmissionApplication> | AdmissionApplication) =>
        unwrap(response),
      invalidatesTags: (result) =>
        result
          ? [
              financeModuleType.studentFeeAssignment,
              dashboardTag,
              studentAdmissionsCrmType.admissionApplication,
              studentAdmissionsCrmType.admissionApplicant,
              studentAdmissionsCrmType.admissionInquiry,
              studentAdmissionsCrmType.admissionOffering,
              studentAdmissionsCrmType.task,
              studentAdmissionsCrmType.exam,
            ]
          : [],
    }),
    endAdmissionApplicationJourney: builder.mutation<
      AdmissionApplication,
      { id: string; input: { reason: string; concurrencyStamp: string } }
    >({
      query: ({ id, input }) => ({
        url: `/student/enrollment/admissions/applications/${id}/end-journey`,
        method: 'POST',
        body: input,
      }),
      transformResponse: (response: Result<AdmissionApplication> | AdmissionApplication) =>
        unwrap(response),
      invalidatesTags: (result) =>
        result
          ? [
              financeModuleType.studentFeeAssignment,
              dashboardTag,
              studentAdmissionsCrmType.admissionApplication,
              studentAdmissionsCrmType.admissionApplicant,
              studentAdmissionsCrmType.admissionInquiry,
              studentAdmissionsCrmType.admissionOffering,
              studentAdmissionsCrmType.task,
              studentAdmissionsCrmType.exam,
            ]
          : [],
    }),
    getAdmissionFinalizationPreview: builder.query<AdmissionFinalizationPreview, string>({
      query: (id) => `/student/enrollment/admissions/applications/${id}/finalization-preview`,
      transformResponse: (
        response: Result<AdmissionFinalizationPreview> | AdmissionFinalizationPreview
      ) => unwrap(response),
      providesTags: (_result, _error, id) => [applicationTag(`FINALIZATION-PREVIEW-${id}`)],
    }),
    getAdmissionApprovalPreview: builder.query<AdmissionFinalizationPreview, string>({
      query: (id) => ({
        url: `/student/enrollment/admissions/applications/${id}/finalization-preview`,
        params: { forApproval: true },
      }),
      transformResponse: (
        response: Result<AdmissionFinalizationPreview> | AdmissionFinalizationPreview
      ) => unwrap(response),
      providesTags: (_result, _error, id) => [applicationTag(`FINALIZATION-PREVIEW-${id}`)],
    }),
    approveAndFinalizeAdmissionApplication: builder.mutation<
      AdmissionFinalizationResult,
      { id: string; input: ApproveAndFinalizeAdmissionInput }
    >({
      query: ({ id, input }) => ({
        url: `/student/enrollment/admissions/applications/${id}/approve-and-finalize`,
        method: 'POST',
        body: input,
      }),
      transformResponse: (
        response: Result<AdmissionFinalizationResult> | AdmissionFinalizationResult
      ) => unwrap(response),
      async onQueryStarted({ id }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(
            admissionApplicationsApi.util.updateQueryData(
              'getAdmissionApplication',
              id,
              () => data.application
            )
          );
        } catch {
          // Preserve the review and retry key when the server rejects the command.
        }
      },
      invalidatesTags: (result, error, { input }) =>
        error || !result
          ? []
          : [
              dashboardTag,
              studentAdmissionsCrmType.admissionApplication,
              studentAdmissionsCrmType.admissionApplicant,
              studentAdmissionsCrmType.admissionOffering,
              { type: studentOnboardingType.onboardingCaseList, id: 'LIST' },
              { type: studentOnboardingType.onboardingAnalytics, id: 'SUMMARY' },
              studentRegistrationType.studentRegistration,
              { type: studentType.student, id: 'RECORDS-DIRECTORY' },
              { type: studentType.student, id: 'LIST' },
              ...(input.applyStudentProfileFields
                ? [{ type: studentType.student, id: 'RECORDS-CHANGES' }]
                : []),
            ],
    }),
    finalizeAdmissionApplication: builder.mutation<
      AdmissionFinalizationResult,
      { id: string; input: FinalizeAdmissionInput }
    >({
      query: ({ id, input }) => ({
        url: `/student/enrollment/admissions/applications/${id}/finalize`,
        method: 'POST',
        body: input,
      }),
      transformResponse: (
        response: Result<AdmissionFinalizationResult> | AdmissionFinalizationResult
      ) => unwrap(response),
      async onQueryStarted({ id }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          // Render the committed outcome immediately, even when tag refetches are delayed.
          dispatch(
            admissionApplicationsApi.util.updateQueryData(
              'getAdmissionApplication',
              id,
              () => data.application
            )
          );
        } catch {
          // Keep the saved application and editable finalization form on failure.
        }
      },
      invalidatesTags: (result, error, { input }) =>
        error
          ? []
          : [
              financeModuleType.studentFeeAssignment,
              dashboardTag,
              studentAdmissionsCrmType.admissionApplication,
              studentAdmissionsCrmType.admissionApplicant,
              studentAdmissionsCrmType.admissionOffering,
              { type: studentOnboardingType.onboardingCaseList, id: 'LIST' },
              { type: studentOnboardingType.onboardingAnalytics, id: 'SUMMARY' },
              ...(result
                ? [
                    studentRegistrationType.studentRegistration,
                    { type: studentType.student, id: 'RECORDS-DIRECTORY' },
                    { type: studentType.student, id: 'LIST' },
                    ...(input.applyStudentProfileFields
                      ? [{ type: studentType.student, id: 'RECORDS-CHANGES' }]
                      : []),
                  ]
                : []),
            ],
    }),
    advanceAdmissionApplicationWorkflow: builder.mutation<
      AdmissionApplicationWorkflow,
      {
        id: string;
        expectedCurrentStageInstanceId: string;
        transitionDefinitionId?: string;
        idempotencyKey: string;
        concurrencyStamp?: string | null;
        reason?: string;
        skipCurrentStage?: boolean;
        adminOverride?: boolean;
        deferFeeCollection?: boolean;
      }
    >({
      query: ({ id, ...body }) => ({
        url: `/student/enrollment/admissions/applications/${id}/workflow/advance`,
        method: 'POST',
        body,
      }),
      transformResponse: (
        response: Result<AdmissionApplicationWorkflow> | AdmissionApplicationWorkflow
      ) => unwrap(response),
      async onQueryStarted({ id }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          // Apply the committed stage before the background reads finish.
          dispatch(
            admissionApplicationsApi.util.updateQueryData(
              'getAdmissionApplicationWorkflow',
              id,
              () => data
            )
          );
        } catch {
          // Keep the current stage and its draft available when Advance fails.
        }
      },
      invalidatesTags: applicationMutationTags,
    }),
  }),
});
export const {
  useLazyGetAdmissionApplicationWorkflowQuery,
  useGetAdmissionApprovalPreviewQuery,
  useApproveAndFinalizeAdmissionApplicationMutation,
  useGetAdmissionApplicationsQuery,
  useGetAdmissionApplicationQuery,
  useLazyGetAdmissionApplicationQuery,
  useGetAdmissionApplicationCounsellorsQuery,
  useAssignAdmissionApplicationCounsellorMutation,
  useStartAdmissionApplicationMutation,
  useLazyFindAdmissionDirectFamiliesQuery,
  useReviewAdmissionDirectRegistrationMutation,
  useStartAdmissionDirectRegistrationMutation,
  useGetAdmissionApplicationWorkflowQuery,
  useGetAdmissionApplicationFormQuery,
  useUpdateAdmissionApplicationFormValuesMutation,
  useCorrectAdmissionApplicationFormMutation,
  useSubmitAdmissionApplicationMutation,
  useReopenAdmissionApplicationFormMutation,
  useGetAdmissionApplicationFormHistoryQuery,
  useGetAdmissionApplicationDecisionHistoryQuery,
  useApproveAdmissionApplicationMutation,
  useRejectAdmissionApplicationMutation,
  useReconsiderAdmissionApplicationMutation,
  useWaitlistAdmissionApplicationMutation,
  useEndAdmissionApplicationJourneyMutation,
  useGetAdmissionJourneyResumePreviewQuery,
  useResumeAdmissionApplicationJourneyMutation,
  useGetAdmissionFinalizationPreviewQuery,
  useFinalizeAdmissionApplicationMutation,
  useAdvanceAdmissionApplicationWorkflowMutation,
} = admissionApplicationsApi;
