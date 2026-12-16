import type { FeeMonth, FeeCollectionStatusType } from 'src/enums/fee-collection-type';

import {
  receiptType,
  financeModuleType,
  studentOnboardingType,
  studentAdmissionsCrmType,
} from 'src/redux/tagTypes';

import { financeModuleApi } from '../finance/financeModuleApi';

export const FEE_COLLECTION_V2_BASE_URL = '/fee-collections';
export const FEE_RECEIPT_BASE_URL = '/v1/fee-receipts';
// Charge and fee scopes share the backend FeeReceiptController and receipt store.
export const CHARGE_RECEIPT_BASE_URL = FEE_RECEIPT_BASE_URL;

// ─── Generic Receipt PDF download helper ──────────────────────────────────
export const downloadReceiptPdfConfig = {
  fee: { baseUrl: FEE_RECEIPT_BASE_URL, label: 'Fee Receipt' },
  charge: { baseUrl: CHARGE_RECEIPT_BASE_URL, label: 'Charge Receipt' },
} as const;

type StudentIdArg = string | { studentId: string };

function resolveStudentId(arg: StudentIdArg | undefined): string {
  const studentId = typeof arg === 'string' ? arg : arg?.studentId;
  if (!studentId) throw new Error('Student id is required');
  return studentId;
}

export function buildFeeCollectionCollectFormUrl(arg: StudentIdArg | undefined): string {
  return `${FEE_COLLECTION_V2_BASE_URL}/${resolveStudentId(arg)}/collect-form`;
}

export function buildFeeCollectionStudentFeeDetailsUrl(arg: StudentIdArg | undefined): string {
  return `${FEE_COLLECTION_V2_BASE_URL}/${resolveStudentId(arg)}/fee-details`;
}

// ─── V2 DTO Types (mirroring backend contracts) ──────────────────────────────

export interface RefundedChargeSummary {
  name: string;
  amount: number;
}

export interface FeeCollectionSummaryItem {
  studentId: string | null;
  financeFeeAccountId?: string | null;
  studentName: string;
  grNumber: string;
  rollNumber: string;
  standardDivision: string;
  totalFees: number;
  paidFees: number;
  /** Recorded principal refunds, net of returns; paidFees remains gross collected history. */
  refundAmount?: number;
  pendingFees: number;
  overdueFees: number;
  totalCharges: number;
  /** Missing only for older/cached API responses; unavailable must not be displayed as zero. */
  paidCharges?: number | null;
  /** Completed charge and late-fee refunds, net of reversals. */
  refundChargeAmount?: number | null;
  refundedCharges?: RefundedChargeSummary[];
  pendingCharges: number;
  totalConcessionAmount: number;
  isFeeStructureAssigned: boolean;
  status: FeeCollectionStatusType;
}

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
}

export interface FeeCollectionSummaryParams {
  studentRecordsOnly?: boolean;
  filters?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  academicYearId: string;
  boardId: string;
  educationMediumId: string;
  standardId?: string;
  divisionId?: string;
  search?: string;
  status?: number;
  skipCount?: number;
  maxResultCount?: number;
  sorting?: string;
}

// ─── Collect-form types ───────────────────────────────────────────────────────

export interface StudentInfo {
  studentId: string | null;
  financeFeeAccountId?: string | null;
  studentName: string;
  grNo: string;
  rollNo: string;
  boardId: string;
  boardName: string;
  educationMediumId: string;
  educationMediumName: string;
  standardId: string;
  standardName: string;
  divisionId: string;
  divisionName: string;
  contactNo: string;
  email: string;
  feeStructureName: string;
  isFeeStructureAssigned: boolean;
}

export interface FeeSummary {
  refundedAmount?: number;
  totalFee: number;
  paidFee: number;
  pendingFee: number;
  optionalServiceCredit?: number;
}

export interface FeeLedgerLine {
  daysOverdue?: number | null;
  installmentId?: string | null;
  dueFeeId: string;
  feeHeadId: string;
  feeHeadName: string;
  installmentLabel?: string;
  paymentTermName?: string | null;
  dueDate?: string;
  coverageStartDate?: string;
  coverageEndDate?: string;
  scheduleSource?: 'PaymentTerm' | 'Legacy' | string;
  total: number;
  scheduledTotal?: number;
  prorationPolicyId?: string | null;
  prorationPolicyVersionId?: string | null;
  prorationPolicyName?: string | null;
  prorationPolicyVersionNumber?: number | null;
  prorationFactor?: number | null;
  prorationRuleType?: string | null;
  prorationRoundingMode?: string | null;
  prorationEligibleStartDate?: string | null;
  prorationEligibleEndDate?: string | null;
  prorationCoverageDays?: number | null;
  prorationEligibleDays?: number | null;
  prorationChargedDays?: number | null;
  prorationExplanation?: string | null;
  withdrawalProrationCredit?: number;
  withdrawalProrationExplanation?: string | null;
  paid: number;
  adjustmentCreditAmount?: number;
  due: number;
  status: number | string;
  reconciliationAmount?: number;
  concessionAmount?: number;
  refundAmount?: number;
  refundDescription?: string;
  /** Approved or processing refund amount awaiting payout; separate from completed refunds and paid fee. */
  pendingRefundAmount?: number;
  pendingRefundDescription?: string;
  /** Computed via LateFeeCalculationService, net of any applied waiver. Zero when no policy resolves, the student is exempt, or the line isn't overdue. */
  lateFeeAmount?: number;
  /** One-line breakdown, e.g. "₹20/day × 15 days late = ₹300". Empty when lateFeeAmount is 0. */
  lateFeeExplanation?: string;
  /** Sum of Applied waivers already granted against this line's late fee. */
  lateFeeWaivedAmount?: number;
  canWaive?: boolean;
}

export interface FeeLedgerMonth {
  month: FeeMonth;
  year: number;
  totalDue: number;
  items: FeeLedgerLine[];
}

export interface AppliedChargeWaiver {
  id: string;
  appliedAt: string;
  amount: number;
  reason: string;
}

export interface ChargeDetail {
  chargeId: string;
  sourceType: 'Charge' | 'LateFee';
  sourceId: string;
  isSystemGenerated: boolean;
  name: string;
  amount: number;
  paidAmount: number;
  pendingAmount: number;
  waivedAmount: number;
  waiverHistory?: AppliedChargeWaiver[] | null;
  canWaive: boolean;
  explanation?: string;
  /** Authoritative obligation due date for system-generated late fees. */
  dueDate?: string;
  lateFeeAppliedFromDate?: string;
  lateFeeAppliedThroughDate?: string;
  /** Inclusive, possibly disjoint calendar-date intervals counted by the late-fee engine. */
  lateFeeAppliedIntervals?: { fromDate: string; throughDate: string }[];
  lateFeeAppliedDays?: number;
  reconciliationAmount?: number;
  status: number | string;
}

export interface FeeCollectFormDto {
  student: StudentInfo;
  summary: FeeSummary;
  ledger: FeeLedgerMonth[];
  charges: ChargeDetail[];
  /** Resolved from the student's Collection Policy — true (default) when no policy resolves. */
  allowOnlineCollection: boolean;
  allocationBasis?: CollectionAllocationBasis;
  receiptGrouping?: 'Separate' | 'Combined';
  collectionPolicyId?: string | null;
  collectionPolicyName?: string | null;
  collectionPolicyVersion?: number | null;
  allocationDueFeeOrder?: string[];
  allocationRevision?: string | null;
}

export type CollectionAllocationBasis = 'Legacy' | 'Installment' | 'FeeHead';

// ─── Fee-details types ────────────────────────────────────────────────────────

export interface StudentSummary {
  id: string;
  name: string;
  grNo: string;
  standardName: string;
  divisionName: string;
  rollNo: string;
  mobileNo?: string;
}

export interface FeeOverview {
  netFee: number;
  grossPaidAmount: number;
  refundedAmount: number;
  overpaymentAmount: number;
  adjustmentCreditAmount: number;
  totalFee: number;
  paidFee: number;
  pendingFee: number;
  concessionAmount?: number;
  overdueFee?: number;
  reconciliationAmount?: number;
}

export interface FeeHeadSummary {
  netFee: number;
  concessionAmount: number;
  grossPaidAmount: number;
  refundedAmount: number;
  overpaymentAmount: number;
  adjustmentCreditAmount: number;
  feeHeadId: string;
  feeHeadName: string;
  amount: number;
  paidAmount: number;
  pendingAmount?: number;
  description: string;
  status: FeeCollectionStatusType;
}

export interface FeeChargeDetail {
  chargeId: string;
  sourceType?: 'Charge' | 'LateFee';
  sourceId?: string;
  isSystemGenerated?: boolean;
  name: string;
  amount: number;
  paidAmount: number;
  pendingAmount: number;
  waivedAmount: number;
  canWaive: boolean;
  status: FeeCollectionStatusType;
}

export interface PaymentHistoryItem {
  paymentId: string;
  collectionReference?: string | null;
  receiptNumber: string;
  date: string;
  amount: number;
  paymentMethods: number[];
  status: FeeCollectionStatusType;
  receipts?: PaymentHistoryReceipt[];
  receiptUrl?: string;
}

export interface PaymentHistoryReceipt {
  receiptId: string;
  receiptNumber: string;
  scope: 'Fee' | 'Charge' | 'Combined';
  isProvisional?: boolean;
  linkedProvisionalReceiptId?: string | null;
  linkedProvisionalReceiptNumber?: string | null;
  hasPdf: boolean;
}

export interface ConcessionDetail {
  concessionRequestConcessionTypeId: string;
  concessionTypeName: string;
  amount?: number;
}

export interface StudentFeeDetailsDto {
  student: StudentSummary;
  feeOverview: FeeOverview;
  feeHeads: FeeHeadSummary[];
  charges?: FeeChargeDetail[];
  payments?: PaymentHistoryItem[];
  concessions?: ConcessionDetail[];
}

// ─── Collect fee input types ──────────────────────────────────────────────────

export interface DueFeePayment {
  dueFeeId: string;
  feeHeadId: string;
  amount: number;
}

export interface ChargePayment {
  chargeId: string;
  amount: number;
}

export interface LateFeePayment {
  dueFeeId: string;
  amount: number;
}

export interface FeePayment {
  bankAccountId?: string;
  paymentMethod: string | number;
  amount: number;
  details?: Record<string, unknown>;
}

export interface CollectFeeInput {
  automaticAllocation?: { revision: string; dueFeeIds: string[]; chargeIds: string[] };
  idempotencyKey: string;
  studentId: string;
  academicYearId: string;
  notes?: string;
  paymentConfirmed?: boolean;
  dueFeePayments: DueFeePayment[];
  chargePayments: ChargePayment[];
  /** Late fee amount being collected per due line. Optional — omit or send an empty array for a fee-only collection. */
  lateFeePayments?: LateFeePayment[];
  payments: FeePayment[];
}

export type FeeReceiptPreviewInput = Omit<CollectFeeInput, 'idempotencyKey'>;

export interface FeeReceiptPreview {
  scope: 'Fee' | 'Charge' | 'Combined';
  pdf: string;
}

export interface FinanceAuditAllocationLine {
  dueFeeId: string;
  feeHeadId: string;
  feeHeadName: string;
  installmentLabel: string;
  amountPaid: number;
  pendingBefore: number;
  pendingAfter: number;
}

export interface FinanceAuditChangedField {
  field: string;
  oldValue?: string | null;
  newValue?: string | null;
}

export interface FinanceAuditSummary {
  headline: string;
  totalAmount: number;
  changedFields: FinanceAuditChangedField[];
  allocationLines: FinanceAuditAllocationLine[];
}

export interface CollectFeeOutput {
  receiptGrouping?: 'Separate' | 'Combined';
  /** Canonical totals of the issued documents, including idempotent replay of older receipts. */
  feeReceiptAmount?: number | null;
  chargeReceiptAmount?: number | null;
  id: string;
  receiptNumber: string;
  collectionReference?: string | null;
  feeReceiptNumber?: string;
  feeReceiptPdfFileName?: string;
  chargeReceiptPdfFileName?: string;
  feeReceiptId?: string;
  chargeReceiptNumber?: string;
  chargeReceiptId?: string;
  studentId: string | null;
  financeFeeAccountId?: string | null;
  studentName: string;
  academicYearId: string;
  totalAmount: number;
  status: number;
  collectedBy: string;
  collectedAt: string;
  createdAt: string;
  receiptUrl?: string;
  paidFeeHeads: { feeHeadId: string; feeHeadName: string; amountPaid: number }[];
  paidCharges?: { chargeId: string; chargeName: string; amountPaid: number }[];
  receivedAmount: number;
  paidDueFees: { dueFeeId: string; feeHeadId: string; amountPaid: number }[];
  /** Late fee amounts collected per due line in this transaction (empty when none). */
  paidLateFees?: { dueFeeId: string; feeHeadId: string; amountPaid: number }[];
  correlationId?: string;
  auditEventIds?: string[];
  auditSummary?: FinanceAuditSummary;
}

export type FeeWaiverSourceType = 'LateFee' | 'Charge';

export interface ApplyFeeWaiverInput {
  amount?: number;
  sourceType: FeeWaiverSourceType;
  sourceId: string;
  reason: string;
  idempotencyKey: string;
}

export interface FeeWaiverResult {
  id: string;
  sourceType: FeeWaiverSourceType;
  sourceId: string;
  studentId: string;
  academicYearId: string;
  waivedAmount: number;
  remainingAmount: number;
  reason: string;
  creationTime: string;
}

// ─── Receipt Detail Types ────────────────────────────────────────────────────

export interface FeeReceiptPaymentInstrument {
  paymentMethod: number;
  amount: number;
  paymentDate: string;
  bankAccountId: string | null;
  bankLabel: string | null;
  instrumentDetails: Record<string, string | null>;
}

export interface FeeReceiptDetail {
  paymentInstruments?: FeeReceiptPaymentInstrument[];
  combined?: boolean;
  lateFeeAmount?: number;
  paidCharges?: { chargeId: string; chargeName: string; amountPaid: number }[];
  id: string;
  receiptNumber: string;
  studentId: string;
  studentName: string;
  academicYearId: string;
  totalAmount: number;
  collectedAt: string;
  collectedBy: string;
  paidFeeHeads: Array<{
    feeHeadId: string;
    feeHeadName: string;
    amountPaid: number;
  }>;
  allocationDetails?: Array<{
    feeHeadId: string;
    feeHeadName: string;
    installmentLabel: string;
    pendingBefore: number;
    amountPaid: number;
    pendingAfter: number;
  }>;
  auditSummary?: FinanceAuditSummary;
}

export interface ChargeReceiptDetail {
  id: string;
  receiptNumber: string;
  studentId: string;
  studentName: string;
  academicYearId: string;
  totalAmount: number;
  collectedAt: string;
  collectedBy: string;
  paidCharges: Array<{
    chargeId: string;
    chargeName: string;
    amountPaid: number;
  }>;
  auditSummary?: FinanceAuditSummary;
}

// ─── RTK Query slice ──────────────────────────────────────────────────────────

export const feeCollectionApi = financeModuleApi.injectEndpoints({
  endpoints: (builder) => ({
    /**
     * GET /v2/fee-collections
     * Server-side paginated summary of students with fee status.
     */
    getFeeCollectionList: builder.query<
      PagedResult<FeeCollectionSummaryItem>,
      FeeCollectionSummaryParams
    >({
      query: (params) => ({
        url: FEE_COLLECTION_V2_BASE_URL,
        method: 'GET',
        params,
      }),
      providesTags: [financeModuleType.feeCollection],
    }),

    /**
     * GET /v2/fee-collections/{studentId}/collect-form?academicYearId=
     * Returns the student context, month-wise DueFee ledger, and approved charges
     * needed to populate the collect-fee dialog.
     */
    getCollectForm: builder.query<FeeCollectFormDto, { studentId: string; academicYearId: string }>(
      {
        query: ({ studentId, academicYearId }) => ({
          url: buildFeeCollectionCollectFormUrl(studentId),
          method: 'GET',
          params: { academicYearId },
        }),
        providesTags: [financeModuleType.feeCollection],
      }
    ),

    /**
     * GET /v2/fee-collections/{studentId}/fee-details?academicYearId=
     * Returns complete fee info: breakdown, payment history, concessions.
     */
    getStudentFeeDetails: builder.query<
      StudentFeeDetailsDto,
      { studentId: string; academicYearId: string }
    >({
      query: ({ studentId, academicYearId }) => ({
        url: buildFeeCollectionStudentFeeDetailsUrl(studentId),
        method: 'GET',
        params: { academicYearId },
      }),
      providesTags: [financeModuleType.feeDetails],
    }),

    previewFeeReceipt: builder.mutation<FeeReceiptPreview[], FeeReceiptPreviewInput>({
      query: (body) => ({
        url: `${FEE_COLLECTION_V2_BASE_URL}/receipt-preview`,
        method: 'POST',
        body,
      }),
    }),
    /** Records a payment against the reviewed fee and charge allocations. */
    collectFee: builder.mutation<CollectFeeOutput, CollectFeeInput>({
      query: (body) => ({
        url: FEE_COLLECTION_V2_BASE_URL,
        method: 'POST',
        body,
      }),
      invalidatesTags: (result, error) => {
        const collection = result as (CollectFeeOutput & { data?: CollectFeeOutput }) | undefined;
        const admissionAccountId =
          collection?.financeFeeAccountId ?? collection?.data?.financeFeeAccountId;
        return [
          ...(!error ? [financeModuleType.studentFeeAssignment] : []),
          receiptType.receipt,
          financeModuleType.feeCollection,
          financeModuleType.feeDetails,
          financeModuleType.charges,
          financeModuleType.financeAudit,
          financeModuleType.incomeTracking,
          financeModuleType.cashManagement,
          financeModuleType.accountPosting,
          financeModuleType.draftPosting,
          ...(!error && admissionAccountId
            ? [
                studentAdmissionsCrmType.admissionApplication,
                studentOnboardingType.onboardingCaseDetail,
                studentOnboardingType.onboardingCaseList,
                studentOnboardingType.onboardingAnalytics,
              ]
            : []),
        ];
      },
    }),

    applyFeeWaiver: builder.mutation<FeeWaiverResult, ApplyFeeWaiverInput>({
      query: (body) => ({
        url: `${FEE_COLLECTION_V2_BASE_URL}/waivers${body.amount === undefined ? '' : '/with-amount'}`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [
        financeModuleType.studentFeeAssignment,
        financeModuleType.feeCollection,
        financeModuleType.feeDetails,
        financeModuleType.charges,
        financeModuleType.financeAudit,
      ],
    }),

    /**
     * Generic receipt PDF download for both fee and charge receipts
     * GET /v1/fee-receipts/{id}/pdf for every receipt scope
     * Returns receipt PDF as Blob for authenticated preview/download.
     */
    downloadReceiptPdf: builder.mutation<
      Blob,
      { receiptId: string; receiptType?: 'fee' | 'charge' }
    >({
      query: ({ receiptId, receiptType: receiptScope = 'fee' }) => ({
        url: `${downloadReceiptPdfConfig[receiptScope].baseUrl}/${receiptId}/pdf`,
        method: 'GET',
        responseHandler: (response) => response.blob(),
      }),
    }),
  }),
  overrideExisting: true,
});

export const {
  useGetFeeCollectionListQuery,
  useGetCollectFormQuery,
  useGetStudentFeeDetailsQuery,
  useCollectFeeMutation,
  usePreviewFeeReceiptMutation,
  useApplyFeeWaiverMutation,
  useDownloadReceiptPdfMutation,
} = feeCollectionApi;
