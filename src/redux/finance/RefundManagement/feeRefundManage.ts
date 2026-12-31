import type { IFeeRefundApiPayload } from 'src/screens/finance/feeRefund/NewRefundForm/initialValuesAndValidation';

import { financeModuleType } from 'src/redux/tagTypes';
import { FeeRefundStatusType } from 'src/enums/feeRefund-status-type';
import { getDownloadFileName } from 'src/utils/get-download-file-name';

import { financeModuleApi } from '../financeModuleApi';

// ─── API response types ───────────────────────────────────────────────────────

export interface FeeRefundLineDto {
  id: string;
  dueFeeId: string | null;
  chargeId?: string | null;
  lateFeeDueFeeId?: string | null;
  amount: number;
  calculatedAmount: number;
  sourceAllocationId?: string;
  sourceReceiptId?: string;
  feeHeadId: string | null;
  feeHeadName: string;
  installmentLabel: string;
  settledPaidAmount: number;
  approvedAmount: number;
  processedAmount: number;
  reversedAmount: number;
}

export interface FeeRefundRequestDto {
  id: string;
  requestOrigin?: 'Parent' | 'Staff';
  concurrencyStamp?: string;
  studentId: string | null;
  employeeId?: string | null;
  financeFeeAccountId?: string | null;
  financeExternalSourceLinkId?: string | null;
  payerName?: string | null;
  academicYearId: string;
  academicYearName?: string | null;
  boardId: string;
  educationMediumId: string;
  standardId: string;
  divisionId: string;
  status: number;
  workflowVersion: number;
  replacesRefundRequestId?: string | null;
  replacedByRefundRequestId?: string | null;
  voucherNumber: string;
  totalAmount: number;
  calculatedAmount: number;
  approvedAmount: number;
  processedAmount: number;
  reversedAmount: number;
  refundSubledgerNetAmount?: number | null;
  isRefundSubledgerBalanced?: boolean | null;
  studentFeeStructureId?: string;
  refundPolicyId?: string;
  refundPolicyVersionId?: string;
  concessionRequestId?: string | null;
  refundPolicyName?: string;
  allowedPayoutMethods: string[];
  originalReceiptId?: string;
  originalReceiptNumber?: string;
  sourceReceipts?: { receiptId: string; receiptNumber: string }[];
  currency: string;
  expenseCategoryId?: string | null;
  payingBankAccountId?: string | null;
  defaultExpenseCategoryId?: string | null;
  defaultPayingBankAccountId?: string | null;
  expenseCategoryName?: string | null;
  payingBankLabel?: string | null;
  refundMethod: string | null;
  reason: string | null;
  approverNotes: string | null;

  processedByUserId: string | null;
  processedAt: string | null;
  creationTime: string;
  submittedAt?: string;
  reviewStartedAt?: string;
  reversedAt?: string;
  failureReason?: string;
  reversalReason?: string;
  availableActions: string[];
  settlements: FeeRefundSettlementDto[];
  lines: FeeRefundLineDto[];
  paymentDetails?: Record<string, unknown> | null;

  // Student snapshot populated by the backend
  studentName: string;
  studentGrNo: number | null;
  studentGrNumber?: string | null;
  studentRollNo: number | null;
  className: string | null;
  boardName: string | null;
  educationMediumName: string | null;
  standardName: string | null;
  divisionName: string | null;
  studentContactNo: string | null;

  // Extended view fields
  refundRequestId: string | null;
  totalFeeHeads: number | null;
  totalPaidAmount: number | null;
  totalRefundedAmount: number | null;
  feeHeads: FeeRefundFeeHeadDto[] | null;
}

export interface FeeRefundFeeHeadMonthDto {
  installmentId: string;
  month: string;
  total: number;
  paid: number;
  refundAmount: number;
  status: number;
}

export interface FeeRefundFeeHeadDto {
  feeHeadId: string | null;
  feeHeadName: string;
  totalPaid: number;
  totalRefunded: number;
  items: FeeRefundFeeHeadMonthDto[];
}

export interface PagedRefundResult {
  totalCount: number;
  items: FeeRefundRequestDto[];
  statusCounts?: Record<number, number>;
}

export interface RefundEligibilityMonthDto {
  /** Collection status of the source installment; unrelated to refund workflow status. */
  status?: number | string | null;
  chargeName?: string | null;
  dueFeeId: string | null;
  chargeId?: string | null;
  lateFeeDueFeeId?: string | null;
  sourceAllocationId: string;
  sourceReceiptId: string;
  receiptNumber: string;
  month: number;
  year: number;
  total: number;
  paid: number;
  refunded: number;
  refundable: number;
}

export interface RefundEligibilityFeeHeadDto {
  feeHeadId: string | null;
  feeHeadName: string;
  totalPaid: number;
  totalRefunded: number;
  totalRefundable: number;
  months: RefundEligibilityMonthDto[];
}

export interface RefundEligibilityDto {
  studentId: string;
  academicYearId: string;
  totalPaid: number;
  totalRefunded: number;
  totalRefundable: number;
  studentFeeStructureId?: string;
  refundPolicyId?: string;
  refundPolicyVersionId?: string;
  refundPolicyName?: string;
  defaultExpenseCategoryId?: string | null;
  defaultPayingBankAccountId?: string | null;
  allowedPayoutMethods: string[];
  processingTargetDays?: number;
  allowPartialRefund: boolean;
  receipts: RefundEligibleReceiptDto[];
  feeHeads: RefundEligibilityFeeHeadDto[];
}

export interface FeeRefundPreviewDto {
  studentFeeStructureId: string;
  refundPolicyId: string;
  refundPolicyVersionId: string;
  refundPolicyName: string;
  settledPaidAmount: number;
  priorProcessedRefund: number;
  activeReservation: number;
  requestedAmount: number;
  deductionAmount: number;
  capAdjustment: number;
  maximumAllowedAmount: number;
  isAllowed: boolean;
}

export interface RefundEligibleReceiptDto {
  receiptId: string;
  /** Null identifies a legacy student payment; otherwise receipts share this payment account. */
  financeFeeAccountId?: string | null;
  receiptNumber: string;
  receiptDate: string;
  paidAmount: number;
  refundableAmount: number;
}

export interface FeeRefundSettlementDto {
  id: string;
  attemptNumber: number;
  status: number;
  method: string;
  amount: number;
  settlementDate: string;
  externalReference?: string;
  failureReason?: string;
  bankAccountId?: string;
  evidenceReference?: string;
  verifiedByUserId?: string;
  verifiedAt?: string;
}

export interface RecordRefundPayoutInput {
  idempotencyKey: string;
  method: string;
  amount: number;
  paymentDate: string;
  bankAccountId?: string;
  expenseCategoryId: string;
  externalReference?: string;
  evidenceReference?: string;
}

export interface ResolveRefundPayoutInput {
  idempotencyKey: string;
  evidenceReference: string;
  reason?: string;
}

export interface GetFeeRefundsInput {
  awaitingMyReview?: boolean;
  summaryOnly?: boolean;
  academicYearId?: string;
  studentId?: string;
  financeExternalSourceLinkId?: string;
  boardId?: string;
  /** Filter to students enrolled in a specific academic medium. */
  academicMediumId?: string;
  standardId?: string;
  divisionId?: string;
  status?: number;
  legacyHistory?: boolean;
  workflowVersion?: number;
  search?: string;
  /** JSON column filters, applied by the API before counting and pagination. */
  filters?: string;
  skipCount?: number;
  maxResultCount?: number;
  sorting?: string;
}

export interface UpdateFeeRefundStatusInput {
  status: number;
  notes?: string;
}

export interface UpdateFeeRefundInput {
  id: string;
  body: Omit<IFeeRefundApiPayload, 'refundMethod' | 'reason'> &
    Partial<Pick<IFeeRefundApiPayload, 'refundMethod' | 'reason'>> & { concurrencyStamp?: string };
}

type FeeRefundCreationPayload = IFeeRefundApiPayload & { idempotencyKey: string };

const refundRequestChangedTags = [
  financeModuleType.studentFeeAssignment,
  financeModuleType.feeRefund,
  financeModuleType.feeDetails,
  financeModuleType.feeCollection,
  financeModuleType.expenseDetails,
  financeModuleType.incomeTracking,
];
const refundPayoutChangedTags = [
  financeModuleType.studentFeeAssignment,
  ...refundRequestChangedTags,
  financeModuleType.charges,
  financeModuleType.accountPosting,
];
const refundRequestInvalidations = (result: FeeRefundRequestDto | undefined, error: unknown) =>
  error
    ? []
    : result?.status === FeeRefundStatusType.Processed && result.refundMethod === 'Cash'
      ? [
          financeModuleType.studentFeeAssignment,
          ...refundPayoutChangedTags,
          financeModuleType.cashManagement,
        ]
      : refundRequestChangedTags;

// ─── API slice ────────────────────────────────────────────────────────────────

export const feeRefundApi = financeModuleApi.injectEndpoints({
  endpoints: (builder) => ({
    downloadRefundReceiptPdf: builder.mutation<{ blob: Blob; fileName: string }, string>({
      query: (id) => ({
        url: `/fee-refunds/${id}/receipt/pdf`,
        method: 'GET',
        responseHandler: (response) => response.blob(),
      }),
      transformResponse: (blob: Blob, meta) => ({
        blob,
        fileName:
          getDownloadFileName(meta?.response?.headers.get('content-disposition') ?? null) ??
          'Refund-Receipt.pdf',
      }),
    }),
    getFeeRefunds: builder.query<PagedRefundResult, GetFeeRefundsInput>({
      query: (params) => ({
        url: '/fee-refunds',
        method: 'GET',
        params,
      }),
      providesTags: [financeModuleType.feeRefund],
    }),

    getFeeRefundById: builder.query<FeeRefundRequestDto, string>({
      query: (id) => ({
        url: `/fee-refunds/${id}`,
        method: 'GET',
      }),
      providesTags: [financeModuleType.feeRefund],
    }),

    getRefundEligibility: builder.query<
      RefundEligibilityDto,
      { studentId: string; academicYearId: string }
    >({
      query: ({ studentId, academicYearId }) => ({
        url: '/fee-refunds/eligibility',
        method: 'GET',
        params: { studentId, academicYearId },
      }),
      providesTags: [
        financeModuleType.feeRefund,
        financeModuleType.feeDetails,
        financeModuleType.feeCollection,
        financeModuleType.charges,
      ],
    }),

    createFeeRefund: builder.mutation<FeeRefundRequestDto, FeeRefundCreationPayload>({
      query: (body) => ({
        url: '/fee-refunds',
        method: 'POST',
        body,
      }),
      invalidatesTags: refundRequestInvalidations,
    }),

    previewFeeRefund: builder.mutation<FeeRefundPreviewDto, FeeRefundCreationPayload>({
      query: (body) => ({ url: '/fee-refunds/preview', method: 'POST', body }),
    }),

    submitFeeRefund: builder.mutation<FeeRefundRequestDto, string>({
      query: (id) => ({ url: `/fee-refunds/${id}/submit`, method: 'POST' }),
      invalidatesTags: [financeModuleType.studentFeeAssignment, financeModuleType.feeRefund],
    }),

    startReviewFeeRefund: builder.mutation<FeeRefundRequestDto, string>({
      query: (id) => ({ url: `/fee-refunds/${id}/start-review`, method: 'POST' }),
      invalidatesTags: [financeModuleType.studentFeeAssignment, financeModuleType.feeRefund],
    }),

    approveFeeRefund: builder.mutation<
      FeeRefundRequestDto,
      {
        id: string;
        notes?: string;
        expenseCategoryId?: string;
        bankAccountId?: string;
        method?: string;
        reason?: string;
        paymentDetails?: Record<string, unknown>;
      }
    >({
      query: ({ id, ...body }) => ({
        url: `/fee-refunds/${id}/approve`,
        method: 'POST',
        body,
      }),
      invalidatesTags: refundRequestInvalidations,
    }),

    rejectFeeRefund: builder.mutation<FeeRefundRequestDto, { id: string; notes: string }>({
      query: ({ id, notes }) => ({
        url: `/fee-refunds/${id}/reject`,
        method: 'POST',
        body: { notes },
      }),
      invalidatesTags: [
        financeModuleType.studentFeeAssignment,
        financeModuleType.feeRefund,
        financeModuleType.feeDetails,
        financeModuleType.feeCollection,
      ],
    }),

    cancelFeeRefund: builder.mutation<FeeRefundRequestDto, { id: string; notes?: string }>({
      query: ({ id, notes }) => ({
        url: `/fee-refunds/${id}/cancel`,
        method: 'POST',
        body: { notes },
      }),
      invalidatesTags: [
        financeModuleType.studentFeeAssignment,
        financeModuleType.feeRefund,
        financeModuleType.feeDetails,
        financeModuleType.feeCollection,
      ],
    }),

    processFeeRefund: builder.mutation<
      FeeRefundRequestDto,
      { id: string; body: Record<string, unknown> }
    >({
      query: ({ id, body }) => ({ url: `/fee-refunds/${id}/process`, method: 'POST', body }),
      invalidatesTags: [
        financeModuleType.studentFeeAssignment,
        financeModuleType.charges,
        financeModuleType.feeRefund,
        financeModuleType.feeDetails,
        financeModuleType.feeCollection,
        financeModuleType.accountPosting,
      ],
    }),

    reverseFeeRefund: builder.mutation<
      FeeRefundRequestDto,
      { id: string; settlementId: string; reason: string }
    >({
      query: ({ id, settlementId, reason }) => ({
        url: `/fee-refunds/${id}/reverse`,
        method: 'POST',
        body: { settlementId, reason },
      }),
      invalidatesTags: [
        financeModuleType.studentFeeAssignment,
        financeModuleType.charges,
        financeModuleType.feeRefund,
        financeModuleType.feeDetails,
        financeModuleType.feeCollection,
        financeModuleType.accountPosting,
      ],
    }),

    updateFeeRefund: builder.mutation<FeeRefundRequestDto, UpdateFeeRefundInput>({
      query: ({ id, body }) => ({
        url: `/fee-refunds/${id}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: [financeModuleType.studentFeeAssignment, financeModuleType.feeRefund],
    }),

    deleteFeeRefund: builder.mutation<void, string>({
      query: (id) => ({
        url: `/fee-refunds/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: [financeModuleType.studentFeeAssignment, financeModuleType.feeRefund],
    }),

    updateFeeRefundStatus: builder.mutation<
      FeeRefundRequestDto,
      { id: string; body: UpdateFeeRefundStatusInput }
    >({
      query: ({ id, body }) => ({
        url: `/fee-refunds/${id}/status`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: [
        financeModuleType.studentFeeAssignment,
        financeModuleType.feeRefund,
        financeModuleType.accountPosting,
        financeModuleType.draftPosting,
      ],
    }),
    recordRefundPayout: builder.mutation<
      FeeRefundRequestDto,
      { id: string; body: RecordRefundPayoutInput }
    >({
      query: ({ id, body }) => ({ url: `/fee-refunds/${id}/payout`, method: 'POST', body }),
      invalidatesTags: (_, error, { body }) =>
        error
          ? []
          : body.method === 'Cash'
            ? [
                financeModuleType.studentFeeAssignment,
                ...refundPayoutChangedTags,
                financeModuleType.cashManagement,
              ]
            : refundPayoutChangedTags,
    }),
    confirmRefundPayout: builder.mutation<
      FeeRefundRequestDto,
      { id: string; payoutId: string; body: ResolveRefundPayoutInput }
    >({
      query: ({ id, payoutId, body }) => ({
        url: `/fee-refunds/${id}/payout/${payoutId}/confirm`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (result, error) =>
        error
          ? []
          : result?.refundMethod === 'Cash'
            ? [...refundPayoutChangedTags, financeModuleType.cashManagement]
            : refundPayoutChangedTags,
    }),
    failRefundPayout: builder.mutation<
      FeeRefundRequestDto,
      { id: string; payoutId: string; body: ResolveRefundPayoutInput }
    >({
      query: ({ id, payoutId, body }) => ({
        url: `/fee-refunds/${id}/payout/${payoutId}/fail`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [
        financeModuleType.studentFeeAssignment,
        financeModuleType.charges,
        financeModuleType.feeRefund,
        financeModuleType.feeDetails,
        financeModuleType.feeCollection,
        financeModuleType.expenseDetails,
        financeModuleType.incomeTracking,
      ],
    }),
    returnRefundPayout: builder.mutation<
      FeeRefundRequestDto,
      { id: string; settlementId: string; reason: string; evidenceReference: string }
    >({
      query: ({ id, ...body }) => ({
        url: `/fee-refunds/${id}/payout/return`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [
        financeModuleType.studentFeeAssignment,
        financeModuleType.charges,
        financeModuleType.feeRefund,
        financeModuleType.feeDetails,
        financeModuleType.feeCollection,
        financeModuleType.accountPosting,
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useDownloadRefundReceiptPdfMutation,
  useRecordRefundPayoutMutation,
  useConfirmRefundPayoutMutation,
  useFailRefundPayoutMutation,
  useReturnRefundPayoutMutation,
  useGetFeeRefundsQuery,
  useLazyGetFeeRefundsQuery,
  useGetFeeRefundByIdQuery,
  useLazyGetFeeRefundByIdQuery,
  useGetRefundEligibilityQuery,
  useLazyGetRefundEligibilityQuery,
  useCreateFeeRefundMutation,
  usePreviewFeeRefundMutation,
  useSubmitFeeRefundMutation,
  useStartReviewFeeRefundMutation,
  useApproveFeeRefundMutation,
  useRejectFeeRefundMutation,
  useCancelFeeRefundMutation,
  useProcessFeeRefundMutation,
  useReverseFeeRefundMutation,
  useUpdateFeeRefundMutation,
  useDeleteFeeRefundMutation,
  useUpdateFeeRefundStatusMutation,
} = feeRefundApi;
