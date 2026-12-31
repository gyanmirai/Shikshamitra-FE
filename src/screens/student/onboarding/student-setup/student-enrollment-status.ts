import type { StudentFeeDetailsDto } from 'src/redux/feeCollection/feeCollection';
import type { AdmissionDocumentRequirement } from 'src/redux/student/admissions/admission-document-types';
import type { AdmissionFeeCollectionSummary } from 'src/redux/student/admissions/admission-fee-collection-types';

import {
  FeeCollectionStatusType,
  feeInstallmentStatusLabel,
  FeeCollectionStatusTypeColors,
} from 'src/enums/fee-collection-type';

export function getEnrollmentDocumentStatus(
  requirements: AdmissionDocumentRequirement[],
  hasBlockers: boolean
) {
  const required = requirements.filter((item) => item.isRequired && item.status !== 'notRequired');
  if (required.some((item) => item.status === 'rejected'))
    return { label: 'Needs resubmission', color: 'error' } as const;
  if (required.some((item) => item.status === 'missing'))
    return { label: 'Pending', color: 'warning' } as const;
  if (
    required.some((item) => item.status === 'pendingReview') ||
    hasBlockers ||
    requirements.some((item) => item.physicalOriginalRequired && !item.physicalOriginalCheckedAt)
  )
    return { label: 'Pending review', color: 'warning' } as const;
  return required.length
    ? ({ label: 'Approved', color: 'success' } as const)
    : ({ label: 'Not applicable', color: 'default' } as const);
}

export function getEnrollmentPaymentStatus(status: FeeCollectionStatusType) {
  const label =
    status === FeeCollectionStatusType.NoFeeAssigned
      ? 'Not assigned'
      : status === FeeCollectionStatusType.Pending
        ? 'Unpaid'
        : status === FeeCollectionStatusType.Partial
          ? 'Partially paid'
          : feeInstallmentStatusLabel(status);
  return { label, color: FeeCollectionStatusTypeColors[status] };
}

// Finance supplies the retained paid, pending, overdue and reconciliation amounts.
// These are display states only, and never participate in enrollment eligibility.
export function resolveEnrollmentPaymentStatus(details: StudentFeeDetailsDto, assigned?: boolean) {
  const { feeOverview: overview, feeHeads } = details;
  if (!feeHeads.length) return assigned === false ? FeeCollectionStatusType.NoFeeAssigned : undefined;
  if (feeHeads.length && feeHeads.every((head) => head.status === FeeCollectionStatusType.Waived))
    return FeeCollectionStatusType.Waived;
  if ((overview.overdueFee ?? 0) > 0 || feeHeads.some((head) => head.status === FeeCollectionStatusType.Overdue))
    return FeeCollectionStatusType.Overdue;
  if ((overview.reconciliationAmount ?? 0) > 0 || feeHeads.some((head) => head.status === FeeCollectionStatusType.InReconciliation))
    return FeeCollectionStatusType.InReconciliation;
  if (overview.pendingFee > 0)
    return overview.paidFee > 0 ? FeeCollectionStatusType.Partial : FeeCollectionStatusType.Pending;
  return FeeCollectionStatusType.Paid;
}

export function resolveAdmissionPaymentStatus(summary: AdmissionFeeCollectionSummary) {
  if (!summary.accountId || summary.outstandingAmount == null) return undefined;
  if (summary.pendingVerificationAmount > 0) return FeeCollectionStatusType.InReconciliation;
  if (summary.outstandingAmount > 0)
    return summary.confirmedPaidAmount > 0
      ? FeeCollectionStatusType.Partial
      : FeeCollectionStatusType.Pending;
  return FeeCollectionStatusType.Paid;
}
