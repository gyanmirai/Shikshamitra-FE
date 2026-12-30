import type { FormikProps } from 'formik';
import type { UseBooleanReturn } from 'src/hooks/use-boolean';
import type { AppliedChargeWaiver } from 'src/redux/feeCollection/feeCollection';
import type { FeeMonth, FeeCollectionStatusType } from 'src/enums/fee-collection-type';

export interface IFeeData {
  id: string | number;
  name: string;
  board: string;
  medium: string;
  className: string;
  division: string;
  paybleFees?: number;
  charges?: number;
  totalFees: number;
  paidFees: number;
  pendingFees: number;
  status: 'Paid' | 'Pending' | 'Overdue';
}

export interface IFeeTableProps {
  balance?: 'overdue' | 'outstanding';
  onAddFee: UseBooleanReturn;
  onDelete: (row: IFeeData) => void;
  onCollectFee: (row: IFeeData) => void;
  onView: (row: IFeeData) => void;
  onGiveAdjustment: (row: IFeeData) => void;
  academicFilters: import('src/screens/finance/hooks/useFinanceAcademicFilters').UseFinanceAcademicFiltersResult;
}
// Fee term details (monthly/quarterly/etc.)
export interface IFeeTerm {
  id: string | number;
  termName: string; // e.g. "January 2025"
  name?: string; // alias for termName used in some components
  dueDate: string | null; // ISO string when a deadline is configured
  paidAmount: number;
  paid?: number; // alias for paidAmount
  totalAmount: number;
  total?: number; // alias for totalAmount
  feeHeads: IFeeHead[];
  charges?: IFeeCharge[];
}

// Payment details entered during collection
export interface IPaymentDetails {
  totalPayableAmount: number;
  receivedAmount: number;
  paymentMethod: 'Cash' | 'Cheque' | 'UPI' | 'Card' | string;
  notes?: string;
  paidTerms: IFeeTerm[]; // terms that were paid in this payment
}

// Overall student fee data
export interface IStudentFee {
  studentId: string | number; // alias for id, used in some components
  id: string | number;
  name: string;
  profileImage?: string; // image URL
  rollNumber: string;
  board: string;
  medium: string;
  className: string;
  division: string;
  totalFees: number;
  paidFees: number;
  pendingFees: number;
  overdueFees: number;
  chargesPaid?: number;
  chargesTotal?: number;
  status: FeeCollectionStatusType;
  terms: IFeeTerm[];
  paymentDetails?: IPaymentDetails;
  contactNumber?: string;
  admissionDate?: string;
  grNumber?: string;
  parentName?: string;
  email?: string;
  concessionAmount?: number;
}

export interface IFeeHead {
  feeHeadId: string;
  feeHeadName: string;
  name?: string; // alias for feeHeadName
  totalAmount: number;
  total?: number; // alias for totalAmount
  paidAmount: number;
  paid?: number; // alias for paidAmount
  pendingAmount: number;
  status: FeeCollectionStatusType;
}

export interface IFeeCharge {
  chargeId: string;
  sourceType: 'Charge' | 'LateFee';
  sourceId: string;
  isSystemGenerated?: boolean;
  id?: string | number; // alias for chargeId or index
  chargeName: string;
  amount: number;
  total?: number;
  dueDate?: string | null;
  lateFeeAppliedFromDate?: string;
  lateFeeAppliedThroughDate?: string;
  lateFeeAppliedIntervals?: { fromDate: string; throughDate: string }[];
  lateFeeAppliedDays?: number;
  paid?: number;
  reconciliationAmount?: number;
  waivedAmount?: number;
  waiverHistory?: AppliedChargeWaiver[] | null;
  canWaive?: boolean;
  explanation?: string;
  status?: number | string;
}

export interface IPaymentEntry {
  paymentMethod: string;
  amount: string | number;
  details: Record<string, any>;
}

export interface IPaymentFormValues {
  payments: IPaymentEntry[];
  selectedFeeHeads: { feeHeadId: string; amount: number }[];
  selectedCharges: { chargeId: string; amount: number }[];
  totalAmount: string | number; // This is the total from payment methods
  totalPayableAmount: number; // This is the sum of selected fees/charges
  receivedAmount: string | number;
  notes: string;
  includeCharges?: boolean;
  [key: string]: any; // For dynamic payment method fields
}

export interface ITermsToCollectProps {
  formik: FormikProps<IPaymentFormValues>;
  feeHeads: IFeeHead[];
  charges: IFeeCharge[];
  showError?: boolean;
  errorMessage?: string;
}

export interface ITermsToCollectDetailedProps {
  terms: IFeeTerm[];
  selectedTerms: (string | number)[];
  onTermSelect: (selected: (string | number)[]) => void;
  showError?: boolean;
  errorMessage?: string;
}
export interface IPaymentDetailsFormProps {
  formik: FormikProps<IPaymentFormValues>;
  feeHeads?: IFeeHead[];
  charges?: IFeeCharge[];
}

export interface IPaymentFieldConfig {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  min?: number;
  max?: number;
  maxLength?: number;
  pattern?: string;
  patternMessage?: string;
  options?: { id: string; name: string }[];
  isDefaultToday?: boolean;
}

export type IPaymentMethodsConfig = Record<string, IPaymentFieldConfig[]>;

export interface IPaymentData {
  [method: string]: Record<string, string | number | null>;
}

// ─── Fee Ledger Data Types ─────────────────────────────────────────────────────

export type FeeEntryStatus = 'Pending' | 'Partial' | 'Paid' | 'Overdue';

export type PaymentModeType = 'Cash' | 'Cheque' | 'UPI' | 'Card' | 'Demand Draft (DD)';

export interface MonthWiseFeeItem {
  daysOverdue?: number | null;
  installmentId?: string | null;
  dueFeeId?: string;
  feeHeadId: string;
  feeHeadName: string;
  installmentLabel?: string;
  paymentTermName?: string | null;
  dueDate?: string | null;
  coverageStartDate?: string;
  coverageEndDate?: string;
  total: number;
  scheduledTotal?: number;
  prorationPolicyVersionId?: string | null;
  prorationPolicyName?: string | null;
  prorationPolicyVersionNumber?: number | null;
  prorationExplanation?: string | null;
  withdrawalProrationCredit?: number;
  withdrawalProrationExplanation?: string | null;
  paid: number;
  adjustmentCreditAmount?: number;
  due: number;
  collectionAmount?: number;
  roundingAmount?: number;
  reconciliationAmount?: number;
  concessionAmount?: number;
  refundAmount?: number;
  refundDescription?: string;
  pendingRefundAmount?: number;
  pendingRefundDescription?: string;
  lateFeeAmount?: number;
  lateFeeExplanation?: string;
  lateFeeWaivedAmount?: number;
  canWaive?: boolean;
  status: FeeCollectionStatusType;
}

export interface MonthWiseGroup {
  month: FeeMonth; // e.g. "April"
  year?: number;
  totalDue: number;
  items: MonthWiseFeeItem[];
}

export interface FeeHeadWiseFeeItem {
  dueFeeId?: string;
  month: FeeMonth;
  year: number;
  installmentLabel?: string;
  dueDate?: string | null;
  total: number;
  scheduledTotal?: number;
  prorationPolicyVersionId?: string | null;
  prorationPolicyName?: string | null;
  prorationPolicyVersionNumber?: number | null;
  prorationExplanation?: string | null;
  withdrawalProrationCredit?: number;
  withdrawalProrationExplanation?: string | null;
  paid: number;
  adjustmentCreditAmount?: number;
  due: number;
  collectionAmount?: number;
  roundingAmount?: number;
  reconciliationAmount?: number;
  concessionAmount?: number;
  refundAmount?: number;
  refundDescription?: string;
  pendingRefundAmount?: number;
  pendingRefundDescription?: string;
  lateFeeAmount?: number;
  lateFeeExplanation?: string;
  lateFeeWaivedAmount?: number;
  canWaive?: boolean;
  status: FeeCollectionStatusType;
}

export interface FeeHeadWiseGroup {
  feeHeadId: string;
  feeHeadName: string;
  months: number;
  totalDue: number;
  items: FeeHeadWiseFeeItem[];
}

export interface FeeLedgerData {
  monthWise: MonthWiseGroup[];
  feeHeadWise: FeeHeadWiseGroup[];
}

// ─── Fee Collection Form Value Types ──────────────────────────────────────────

export interface SelectedItem {
  dueFeeId?: string; // DueFee id for allocation payload; resolved via dueFeeIdMap when absent
  feeHeadId: string;
  period: string; // e.g. "2026-04"
  /** Payable/collection amount rounded UP to the next whole rupee. */
  dueAmount: number;
  /** Financially accurate original outstanding decimal amount. */
  originalDueAmount?: number;
  adjustmentCreditAmount?: number;
  /** Identifiable Rounding Adjustment / Round Off difference (dueAmount - originalDueAmount). */
  roundingAdjustment?: number;
  /** Net late fee currently collectible after approved waivers. */
  lateFeeAmount?: number;
  installmentLabel?: string;
}

export interface PaymentMode {
  mode: PaymentModeType;
  amount: number;
  reference?: string;
}

export interface FeeCollectionPayment {
  paymentMethod: string;
  amount: string | number;
  details: Record<string, any>;
}

export interface FeeCollectionFormValues {
  studentId: string;
  studentName: string;
  selectedItems: SelectedItem[];
  charges: string[]; // array of charge IDs
  subtotal: number;
  finalAmount: number;
  payment: FeeCollectionPayment;
  remarks?: string;
}
