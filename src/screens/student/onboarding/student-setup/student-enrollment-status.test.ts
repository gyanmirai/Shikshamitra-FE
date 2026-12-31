import type { StudentFeeDetailsDto } from 'src/redux/feeCollection/feeCollection';
import type { AdmissionDocumentRequirement } from 'src/redux/student/admissions/admission-document-types';
import type { AdmissionFeeCollectionSummary } from 'src/redux/student/admissions/admission-fee-collection-types';

import { it, expect, describe } from 'vitest';
import { FeeCollectionStatusType as PaymentStatus } from 'src/enums/fee-collection-type';

import {
  getEnrollmentPaymentStatus,
  getEnrollmentDocumentStatus,
  resolveAdmissionPaymentStatus,
  resolveEnrollmentPaymentStatus,
} from './student-enrollment-status';

const requirement = (status: AdmissionDocumentRequirement['status'], isRequired = true) =>
  ({ status, isRequired }) as AdmissionDocumentRequirement;

describe('Enrollment display statuses', () => {
  it.each([
    ['missing', 'Pending'],
    ['pendingReview', 'Pending review'],
    ['accepted', 'Approved'],
    ['rejected', 'Needs resubmission'],
    ['notRequired', 'Not applicable'],
    ['waived', 'Approved'],
  ] as const)('maps document %s to %s', (status, label) => {
    expect(getEnrollmentDocumentStatus([requirement(status)], false).label).toBe(label);
  });

  it('does not let an optional missing document override an approved requirement', () => {
    expect(
      getEnrollmentDocumentStatus([requirement('accepted'), requirement('missing', false)], false)
        .label
    ).toBe('Approved');
    expect(getEnrollmentDocumentStatus([requirement('accepted')], true).label).toBe(
      'Pending review'
    );
  });

  it.each([
    [PaymentStatus.NoFeeAssigned, 'Not assigned'],
    [PaymentStatus.Pending, 'Unpaid'],
    [PaymentStatus.Partial, 'Partially paid'],
    [PaymentStatus.Paid, 'Paid'],
    [PaymentStatus.Overdue, 'Overdue'],
    [PaymentStatus.Waived, 'Waived'],
    [PaymentStatus.InReconciliation, 'In Reconciliation'],
  ])('maps Finance status %s to %s', (status, label) => {
    expect(getEnrollmentPaymentStatus(status).label).toBe(label);
  });

  const details = (
    paidFee: number,
    pendingFee: number,
    overdueFee = 0,
    reconciliationAmount = 0,
    status = PaymentStatus.Pending
  ) =>
    ({
      feeOverview: { paidFee, pendingFee, overdueFee, reconciliationAmount },
      feeHeads: [{ status }],
    }) as StudentFeeDetailsDto;

  it.each([
    [details(0, 100), PaymentStatus.Pending],
    [details(30, 70), PaymentStatus.Partial],
    [details(50, 50, 20), PaymentStatus.Overdue],
    [details(100, 0), PaymentStatus.Paid],
    [details(0, 0, 0, 0, PaymentStatus.Waived), PaymentStatus.Waived],
    [details(0, 0, 0, 100), PaymentStatus.InReconciliation],
    [details(50, 50, 0, 0, PaymentStatus.Overdue), PaymentStatus.Overdue],
    [details(0, 0, 0, 0, PaymentStatus.InReconciliation), PaymentStatus.InReconciliation],
  ])('uses authoritative Finance amounts and evidence for the payment display', (value, status) => {
    expect(resolveEnrollmentPaymentStatus(value, true)).toBe(status);
  });

  it('does not infer paid from absent fee details or a missing admission account', () => {
    expect(
      resolveEnrollmentPaymentStatus({ ...details(0, 0), feeHeads: [] }, true)
    ).toBeUndefined();
    expect(resolveEnrollmentPaymentStatus({ ...details(0, 0), feeHeads: [] }, false)).toBe(
      PaymentStatus.NoFeeAssigned
    );
    expect(
      resolveAdmissionPaymentStatus({
        accountId: null,
        outstandingAmount: 0,
      } as AdmissionFeeCollectionSummary)
    ).toBeUndefined();
  });
});
