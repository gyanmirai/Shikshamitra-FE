import { financeModuleType, financePolicyType } from 'src/redux/tagTypes';

import { financeModuleApi } from '../financeModuleApi';

import type {
  ApiDataResponse,
  ConcessionListResponse,
  ConcessionDraftCommand,
  ConcessionRequestDetail,
  ConcessionRefundPayment,
  ConcessionRefundReference,
  RejectConcessionCommand,
  ConcessionRequestContext,
  ConcessionRequestPreview,
  ApproveConcessionCommand,
  ReverseConcessionCommand,
  ConcessionApprovalContext,
  ConcessionApprovalPreview,
  ConcessionApprovalResponse,
  ConcessionReversalPreview,
  ConcessionApplicationsResponse,
  ConcessionTypeUsageRequest,
  PreviewConcessionApprovalCommand,
} from './types';

type PreviewCommand = Pick<
  ConcessionDraftCommand,
  | 'academicYearId'
  | 'studentId'
  | 'studentFeeStructureId'
  | 'concessionPolicyId'
  | 'concessionPolicyVersionId'
  | 'concessionTypeId'
  | 'feeHeadConcessions'
  | 'dueFeeConcessions'
> & { requestId?: string };

type UpdateDraftCommand = ConcessionDraftCommand & {
  concessionRequestId: string;
  concurrencyStamp: string;
};

const concessionReads = (id?: string) => [
  financeModuleType.studentFeeAssignment,
  financeModuleType.concessionApplications,
  financeModuleType.concessionContext,
  financeModuleType.studentConcessions,
  ...(id ? [{ type: financeModuleType.concessionRequest, id }] : []),
];

const concessionApprovalReads = (id?: string) => [
  ...concessionReads(id),
  financeModuleType.feeDetails,
  financeModuleType.feeCollection,
  financeModuleType.feeRefund,
];

const completedConcessionCashReads = (refunds?: readonly ConcessionRefundReference[]) =>
  refunds?.some(
    ({ status, method }) => (status === 'Processed' || status === 'Completed') && method === 'Cash'
  )
    ? [
        financeModuleType.cashManagement,
        financeModuleType.expenseDetails,
        financeModuleType.incomeTracking,
        financeModuleType.accountPosting,
        financeModuleType.draftPosting,
      ]
    : [];

export const concessionManagementApi = financeModuleApi.injectEndpoints({
  endpoints: (builder) => ({
    createConcessionRefundRequests: builder.mutation<
      ApiDataResponse<ConcessionRequestDetail>,
      {
        concessionRequestId: string;
        body: { requestConcurrencyStamp: string; idempotencyKey: string };
      }
    >({
      query: ({ concessionRequestId, body }) => ({
        url: `/concession-request/${concessionRequestId}/refund-requests`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, _error, arg) => [
        financeModuleType.studentFeeAssignment,
        ...concessionReads(arg.concessionRequestId),
        financeModuleType.feeRefund,
      ],
    }),
    getConcessionRequestContext: builder.query<
      ConcessionRequestContext,
      {
        academicYearId: string;
        studentId: string;
        studentFeeStructureId?: string;
        concessionTypeId?: string;
        concessionPolicyId?: string;
        concessionPolicyVersionId?: string;
        requestId?: string;
      }
    >({
      query: (params) => ({ url: '/concession-request/context', method: 'GET', params }),
      providesTags: (_result, _error, arg) => [
        financeModuleType.concessionContext,
        { type: financePolicyType.concessionPolicy, id: `year:${arg.academicYearId}` },
      ],
    }),

    createConcessionRequest: builder.mutation<
      ApiDataResponse<ConcessionRequestDetail>,
      ConcessionDraftCommand
    >({
      query: ({ academicYearId, ...body }) => ({
        url: '/concession-request',
        method: 'POST',
        params: { academicYearId },
        body,
      }),
      // Administrator creation can approve immediately and create linked refunds.
      invalidatesTags: (result, error) =>
        error
          ? []
          : [
              ...concessionApprovalReads(),
              ...completedConcessionCashReads(result?.data?.refundRequests),
            ],
    }),

    createConcessionDraft: builder.mutation<
      ApiDataResponse<ConcessionRequestDetail>,
      ConcessionDraftCommand
    >({
      query: ({ academicYearId, ...body }) => ({
        url: '/concession-request/drafts',
        method: 'POST',
        params: { academicYearId },
        body,
      }),
      invalidatesTags: () => concessionReads(),
    }),

    submitConcessionRequest: builder.mutation<
      ApiDataResponse<ConcessionRequestDetail>,
      {
        concessionRequestId: string;
        concurrencyStamp: string;
        previewFingerprint?: string;
        idempotencyKey?: string;
        refundPayment?: ConcessionRefundPayment;
      }
    >({
      query: ({ concessionRequestId, ...body }) => ({
        url: `/concession-request/${concessionRequestId}/submit`,
        method: 'POST',
        body,
      }),
      // Administrator submission follows the same automatic approval path.
      invalidatesTags: (result, error, arg) =>
        error
          ? []
          : [
              ...concessionApprovalReads(arg.concessionRequestId),
              ...completedConcessionCashReads(result?.data?.refundRequests),
            ],
    }),

    previewConcessionRequest: builder.mutation<ConcessionRequestPreview, PreviewCommand>({
      query: ({ academicYearId, ...body }) => ({
        url: '/concession-request/preview',
        method: 'POST',
        params: { academicYearId },
        body,
      }),
    }),

    updateConcessionRequest: builder.mutation<
      ApiDataResponse<ConcessionRequestDetail>,
      UpdateDraftCommand
    >({
      query: ({ concessionRequestId, academicYearId, ...body }) => ({
        url: `/concession-request/${concessionRequestId}`,
        method: 'PUT',
        params: { academicYearId },
        body,
      }),
      invalidatesTags: (_result, _error, arg) => concessionReads(arg.concessionRequestId),
    }),

    getConcessionRequestById: builder.query<
      ApiDataResponse<ConcessionRequestDetail>,
      { concessionRequestId: string }
    >({
      query: ({ concessionRequestId }) => ({
        url: `/concession-request/${concessionRequestId}`,
        method: 'GET',
      }),
      providesTags: (_result, _error, arg) => [
        { type: financeModuleType.concessionRequest, id: arg.concessionRequestId },
      ],
    }),

    uploadConcessionDocuments: builder.mutation<
      void,
      {
        concessionRequestId: string;
        documents: ConcessionDraftCommand['documents'];
        concurrencyStamp: string;
        idempotencyKey?: string;
      }
    >({
      query: ({ concessionRequestId, ...body }) => ({
        url: `/concession-request/${concessionRequestId}/documents`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: (_result, _error, arg) => [
        financeModuleType.studentFeeAssignment,
        financeModuleType.concessionApplications,
        { type: financeModuleType.concessionRequest, id: arg.concessionRequestId },
      ],
    }),

    uploadConcessionDocumentFile: builder.mutation<
      { url: string },
      { concessionTypeId: string; documentId: string; file: File }
    >({
      query: ({ concessionTypeId, documentId, file }) => {
        const body = new FormData();
        body.append('File', file);
        return {
          url: `/concession-request/types/${concessionTypeId}/documents/${documentId}/file`,
          method: 'POST',
          body,
        };
      },
    }),

    getStudentConcessionDetails: builder.query<
      ConcessionListResponse,
      { studentId: string; academicYearId: string; page?: number; pageSize?: number }
    >({
      query: ({ studentId, ...params }) => ({
        url: `/concession-requests/${studentId}`,
        method: 'GET',
        params,
      }),
      providesTags: [financeModuleType.studentConcessions],
    }),

    getConcessionApprovalContext: builder.query<ConcessionApprovalContext, string>({
      query: (concessionRequestId) => ({
        url: `/concession-request/${concessionRequestId}/approval-context`,
        method: 'GET',
      }),
      providesTags: (_result, _error, id) => [{ type: financeModuleType.concessionRequest, id }],
    }),

    approveConcessionRequest: builder.mutation<
      ConcessionApprovalResponse,
      { studentConcessionTypeRequestId: string; body: ApproveConcessionCommand }
    >({
      query: ({ studentConcessionTypeRequestId, body }) => ({
        url: `/concession-requests/${studentConcessionTypeRequestId}/approve`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (result, error, arg) =>
        error
          ? []
          : [
              ...concessionApprovalReads(arg.studentConcessionTypeRequestId),
              financeModuleType.accountPosting,
              financeModuleType.draftPosting,
              ...completedConcessionCashReads(result?.refundRequests),
            ],
    }),

    previewConcessionApproval: builder.mutation<
      ConcessionApprovalPreview,
      { concessionRequestId: string; body: PreviewConcessionApprovalCommand }
    >({
      query: ({ concessionRequestId, body }) => ({
        url: `/concession-requests/${concessionRequestId}/approval-preview`,
        method: 'POST',
        body,
      }),
    }),

    rejectConcessionRequest: builder.mutation<
      unknown,
      { studentConcessionTypeRequestId: string; body: RejectConcessionCommand }
    >({
      query: ({ studentConcessionTypeRequestId, body }) => ({
        url: `/concession-requests/${studentConcessionTypeRequestId}/reject`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, _error, arg) =>
        concessionReads(arg.studentConcessionTypeRequestId),
    }),

    getConcessionTypeRequests: builder.query<
      { totalCount: number; items: ConcessionTypeUsageRequest[] },
      { concessionTypeId: string; academicYearId: string; page: number; pageSize: number }
    >({
      query: ({ concessionTypeId, ...params }) => ({
        url: `/concession-request/types/${concessionTypeId}/requests`,
        method: 'GET',
        params,
      }),
      providesTags: [financeModuleType.concessionApplications],
    }),

    getConcessionApplications: builder.query<
      ConcessionApplicationsResponse,
      Record<string, unknown>
    >({
      query: (params) => ({
        url: '/concession-request/concession-applications',
        method: 'GET',
        params,
      }),
      providesTags: [financeModuleType.concessionApplications],
    }),

    deleteConcessionApplication: builder.mutation<
      void,
      { concessionRequestId: string; requestConcurrencyStamp: string; idempotencyKey: string }
    >({
      query: ({ concessionRequestId, ...body }) => ({
        url: `/concession-request/${concessionRequestId}`,
        method: 'DELETE',
        body,
      }),
      invalidatesTags: (_result, _error, arg) => concessionReads(arg.concessionRequestId),
    }),

    cancelConcessionRequest: builder.mutation<
      unknown,
      {
        studentConcessionTypeRequestId: string;
        reason: string;
        requestConcurrencyStamp: string;
        idempotencyKey?: string;
      }
    >({
      query: ({ studentConcessionTypeRequestId, ...body }) => ({
        url: `/concession-requests/${studentConcessionTypeRequestId}/cancel`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, _error, arg) =>
        concessionReads(arg.studentConcessionTypeRequestId),
    }),

    reverseConcessionRequest: builder.mutation<
      unknown,
      { concessionRequestId: string; body: ReverseConcessionCommand }
    >({
      query: ({ concessionRequestId, body }) => ({
        url: `/concession-requests/${concessionRequestId}/reverse`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, _error, arg) => [
        financeModuleType.studentFeeAssignment,
        ...concessionReads(arg.concessionRequestId),
        financeModuleType.accountPosting,
        financeModuleType.draftPosting,
      ],
    }),

    previewConcessionReversal: builder.mutation<
      ConcessionReversalPreview,
      {
        concessionRequestId: string;
        body: Pick<ReverseConcessionCommand, 'requestConcurrencyStamp' | 'lines'>;
      }
    >({
      query: ({ concessionRequestId, body }) => ({
        url: `/concession-requests/${concessionRequestId}/reversal-preview`,
        method: 'POST',
        body,
      }),
    }),
  }),
  overrideExisting: false,
});

export const {
  useCreateConcessionRefundRequestsMutation,
  useGetConcessionRequestContextQuery,
  useCreateConcessionRequestMutation,
  useCreateConcessionDraftMutation,
  useSubmitConcessionRequestMutation,
  usePreviewConcessionRequestMutation,
  useUpdateConcessionRequestMutation,
  useUploadConcessionDocumentsMutation,
  useUploadConcessionDocumentFileMutation,
  useGetStudentConcessionDetailsQuery,
  useGetConcessionApprovalContextQuery,
  useLazyGetConcessionApprovalContextQuery,
  useApproveConcessionRequestMutation,
  usePreviewConcessionApprovalMutation,
  useRejectConcessionRequestMutation,
  useGetConcessionApplicationsQuery,
  useGetConcessionTypeRequestsQuery,
  useDeleteConcessionApplicationMutation,
  useGetConcessionRequestByIdQuery,
  useCancelConcessionRequestMutation,
  useReverseConcessionRequestMutation,
  usePreviewConcessionReversalMutation,
} = concessionManagementApi;
