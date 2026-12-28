import type { FeeProrationResult } from 'src/redux/finance/fee-proration-result';

import { api } from 'src/redux/service';
import { studentType, financeModuleType } from 'src/redux/tagTypes';

import { unwrapRecordsResult } from './student-records-api';

import type { RecordsPage, RecordsOutcome } from './student-records-types';

export type TransitionRow = {
  rollAssignmentMode?: 'manual' | 'automatic';
  studentId: string;
  outcome: RecordsOutcome;
  targetAcademicYearId?: string;
  targetStandardId?: string;
  targetDivisionId?: string;
  rollNumber?: number | null;
  effectiveDate: string;
  reason: string;
  studentConcurrencyStamp?: string;
  enrollmentConcurrencyStamp?: string;
};
export type TransitionIssue = { code: string; message: string };
export type TransitionPreviewRow = {
  approvalRequired?: boolean;
  outstandingItems?: TransitionIssue[];
  proration?: FeeProrationResult | null;
  rollAssignmentMode?: 'manual' | 'automatic';
  transitionId?: string | null;
  studentId: string;
  studentName?: string;
  outcome: RecordsOutcome;
  ready: boolean;
  issues: TransitionIssue[];
  studentConcurrencyStamp: string;
  enrollmentConcurrencyStamp: string;
};
export type TransitionPreview = {
  items: TransitionPreviewRow[];
  readyCount: number;
  exceptionCount: number;
  canSubmit: boolean;
  batchExceptionMode: 'ReadyOnly' | 'HoldAll';
  policyVersionId?: string | null;
};
export type StudentTransition = {
  outstandingOverrideRequired?: boolean;
  outstandingItems?: TransitionIssue[];
  readinessIssues?: TransitionIssue[];
  id: string;
  batchId: string;
  studentId: string;
  studentName?: string;
  academicYearId: string;
  outcome: RecordsOutcome;
  status: string;
  reason: string;
  effectiveDate: string;
  targetAcademicYearId?: string | null;
  targetStandardId?: string | null;
  targetDivisionId?: string | null;
  rollNumber?: number | null;
  currentApprovalStage: number;
  approvalStageCount: number;
  canApprove: boolean;
  canCancel: boolean;
  canApply: boolean;
  canCorrect: boolean;
  concurrencyStamp: string;
  renewalCaseId?: string | null;
  admissionApplicationId?: string | null;
  admissionInquiryId?: string | null;
  correctionOfId?: string | null;
  lastError?: string | null;
  history: {
    action: string;
    actorId: string;
    stage: number;
    remarks: string;
    occurredAt: string;
  }[];
};
export type TransitionQuery = {
  academicYearId?: string;
  studentId?: string;
  status?: string;
  skipCount?: number;
  maxResultCount?: number;
};
export type SchoolExitSummary = {
  studentId: string;
  studentName: string | null;
  academicYearId: string;
  studentConcurrencyStamp: string;
  enrollmentConcurrencyStamp: string;
  canSubmit: boolean;
  canExitDirectly: boolean;
  fees: {
    status: 'Clear' | 'Pending' | 'Unavailable' | 'Restricted';
    detail: string;
    outstandingAmount: number | null;
  };
  library: { status: 'Clear' | 'Pending'; detail: string; pendingCount: number };
  documents: {
    status: 'Available' | 'NotApplicable' | 'Restricted';
    detail: string;
    items: { name: string; status: string }[];
  };
  pendingTransitions: StudentTransition[];
};
const transitionsTag = [{ type: studentType.student, id: 'RECORDS-TRANSITIONS' }];
const withdrawalFinanceTags = [
  financeModuleType.feeCollection,
  financeModuleType.feeDetails,
  financeModuleType.feeAdjustment,
  financeModuleType.feeRefund,
  financeModuleType.financeAudit,
];
export const studentRecordTransitionsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getSchoolExitSummary: builder.query<
      SchoolExitSummary,
      {
        studentId: string;
        academicYearId: string;
        outcome?: RecordsOutcome;
        effectiveDate?: string;
      }
    >({
      query: (params) => ({ url: '/students/records/transitions/school-exit-summary', params }),
      transformResponse: (response: SchoolExitSummary | { data?: SchoolExitSummary }) =>
        unwrapRecordsResult(response),
      providesTags: transitionsTag,
    }),
    getStudentRecordTransitions: builder.query<RecordsPage<StudentTransition>, TransitionQuery>({
      query: (params) => ({ url: '/students/records/transitions', params }),
      transformResponse: (
        response: RecordsPage<StudentTransition> | { data?: RecordsPage<StudentTransition> }
      ) => unwrapRecordsResult(response),
      providesTags: transitionsTag,
    }),
    getStudentRecordTransition: builder.query<StudentTransition, string>({
      query: (id) => `/students/records/transitions/${id}`,
      transformResponse: (response: StudentTransition | { data?: StudentTransition }) =>
        unwrapRecordsResult(response),
      providesTags: transitionsTag,
    }),
    previewStudentRecordTransitions: builder.mutation<
      TransitionPreview,
      { academicYearId: string; items: TransitionRow[] }
    >({
      query: (body) => ({ url: '/students/records/transitions/preview', method: 'POST', body }),
      transformResponse: (response: TransitionPreview | { data?: TransitionPreview }) =>
        unwrapRecordsResult(response),
    }),
    submitStudentRecordTransitions: builder.mutation<
      { batchId: string; items: StudentTransition[]; exceptions: TransitionPreviewRow[] },
      { academicYearId: string; idempotencyKey: string; items: TransitionRow[] }
    >({
      query: (body) => ({ url: '/students/records/transitions/batches', method: 'POST', body }),
      transformResponse: (
        response:
          | { batchId: string; items: StudentTransition[]; exceptions: TransitionPreviewRow[] }
          | {
              data?: {
                batchId: string;
                items: StudentTransition[];
                exceptions: TransitionPreviewRow[];
              };
            }
      ) => unwrapRecordsResult(response),
      invalidatesTags: (result, error) =>
        error
          ? []
          : [
              financeModuleType.studentFeeAssignment,
              studentType.student,
              ...(result?.items.some(
                (item) => item.outcome === 'Withdraw' && item.status === 'Applied'
              )
                ? withdrawalFinanceTags
                : []),
            ],
    }),
    decideStudentRecordTransition: builder.mutation<
      StudentTransition,
      {
        id: string;
        command: 'approve' | 'reject' | 'cancel' | 'apply';
        outstandingReason?: string;
        concurrencyStamp: string;
        remarks: string;
      }
    >({
      query: ({ id, command, ...body }) => ({
        url: `/students/records/transitions/${id}/${command}`,
        method: 'POST',
        body,
      }),
      transformResponse: (response: StudentTransition | { data?: StudentTransition }) =>
        unwrapRecordsResult(response),
      invalidatesTags: (result, error) =>
        error
          ? []
          : [
              financeModuleType.studentFeeAssignment,
              studentType.student,
              ...(result?.outcome === 'Withdraw' && result.status === 'Applied'
                ? withdrawalFinanceTags
                : []),
            ],
    }),
    correctStudentRecordTransition: builder.mutation<
      TransitionPreviewRow,
      {
        id: string;
        concurrencyStamp: string;
        idempotencyKey: string;
        reason: string;
        previewOnly: boolean;
      }
    >({
      query: ({ id, ...body }) => ({
        url: `/students/records/transitions/${id}/correct`,
        method: 'POST',
        body,
      }),
      transformResponse: (response: TransitionPreviewRow | { data?: TransitionPreviewRow }) =>
        unwrapRecordsResult(response),
      invalidatesTags: (_result, error, body) =>
        error || body.previewOnly
          ? []
          : [financeModuleType.studentFeeAssignment, studentType.student, ...withdrawalFinanceTags],
    }),
  }),
});
export const {
  useGetSchoolExitSummaryQuery,
  useGetStudentRecordTransitionsQuery,
  useGetStudentRecordTransitionQuery,
  usePreviewStudentRecordTransitionsMutation,
  useSubmitStudentRecordTransitionsMutation,
  useDecideStudentRecordTransitionMutation,
  useCorrectStudentRecordTransitionMutation,
} = studentRecordTransitionsApi;
