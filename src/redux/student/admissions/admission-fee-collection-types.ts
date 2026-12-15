import type { CollectFeeInput } from 'src/redux/feeCollection/feeCollection';
import type { FeeProrationResult } from 'src/redux/finance/fee-proration-result';
import type {
  AssignmentHead,
  AssignmentPolicy,
  AssignmentCandidate,
  AssignmentServicePeriod,
  AssignmentPolicySelection,
} from 'src/redux/finance/studentFeeAssignment';

export type AdmissionCollectionAcademicYear = {
  id: string;
  name: string;
  year: number;
  startDate: string;
  endDate: string;
};

export type AdmissionCollectionReceipt = {
  id: string;
  receiptNumber: string;
  amount: number;
  status: 'confirmed' | 'pendingVerification' | 'reversed';
  collectedAt: string;
  paymentMethods: string[];
  scope?: 'fee' | 'charge';
};

export type AdmissionProrationPolicy = {
  policyId?: string;
  policyVersionId?: string;
  policyName: string;
  policyVersion: number;
  source: string;
};

export type AdmissionProrationPolicyOption = {
  policyId: string;
  policyVersionId: string;
  policyName: string;
  policyVersion: number;
  isDefault: boolean;
};

export type AdmissionFeeCollectionSummary = {
  proration?: FeeProrationResult | null;
  prorationPolicy?: AdmissionProrationPolicy | null;
  applicationId: string;
  accountId: string | null;
  studentId: string | null;
  applicantName: string;
  applicationNumber: string;
  academicYear: AdmissionCollectionAcademicYear;
  currency: string;
  structureName: string;
  structureRevision: number;
  totalAmount: number | null;
  fullYearTotal?: number | null;
  scheduledFeeAmount?: number | null;
  concessionAmount?: number;
  adjustmentCreditAmount?: number;
  confirmedReceivedAmount?: number;
  refundedAmount?: number;
  confirmedPaidAmount: number;
  pendingVerificationAmount: number;
  outstandingAmount: number | null;
  canCollect: boolean;
  isSettled?: boolean;
  blocker: string | null;
  hasPaymentEvidence: boolean;
  feeHeads: {
    feeHeadId: string;
    feeHeadName: string;
    totalAmount: number;
    paidAmount: number;
    refundedAmount?: number;
    outstandingAmount: number;
    status: 'paid' | 'partial' | 'pending' | 'pendingVerification';
  }[];
  receipts: AdmissionCollectionReceipt[];
  hasMoreReceipts?: boolean;
  variableFeeHeads?: AssignmentHead[];
  assignmentEditor?: {
    structure: AssignmentCandidate;
    policyOptions: AssignmentPolicy[];
    canOverrideDates: boolean;
    canOverridePolicies: boolean;
    isPrepared: boolean;
  } | null;
};

export type AdmissionAssignmentConfiguration = {
  expectedStructureId: string;
  expectedOptionalHeadIds?: string[];
  servicePeriods?: AssignmentServicePeriod[];
  policies?: AssignmentPolicySelection[];
  assignmentPolicyOverrideReason?: string;
};

export type AdmissionVariableFeeHead = {
  feeHeadId: string;
  amount: number;
  isMonthlyRate?: boolean;
  zeroAmountReason?: string;
};

export type CollectAdmissionFeeInput = Omit<CollectFeeInput, 'studentId'>;

export const admissionFeeCollectionUrl = (applicationId: string) =>
  `/fee-collections/admission-applications/${applicationId}`;
