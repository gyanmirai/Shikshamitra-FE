import type { StudentOnboardingCase } from 'src/redux/student/onboarding/student-onboarding-types';

import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { FeeCollectionStatusType } from 'src/enums/fee-collection-type';

import { StudentEnrollmentPaymentStatus } from './student-enrollment-payment-status';

const mocks = vi.hoisted(() => ({
  canView: true,
  details: vi.fn(),
  admission: vi.fn(),
}));
vi.mock('react-redux', () => ({ useSelector: () => [] }));
vi.mock('../../admissions/fee-selection/admission-fee-collection-permissions', () => ({
  getAdmissionFeeCollectionAccess: () => ({ canView: mocks.canView }),
}));
vi.mock('src/redux/feeCollection/feeCollection', () => ({
  useGetStudentFeeDetailsQuery: mocks.details,
}));
vi.mock('src/redux/student/admissions/admission-fee-collection-api', () => ({
  useGetAdmissionFeeCollectionSummaryQuery: mocks.admission,
}));

const student = {
  studentId: 'student',
  academicYearId: 'year',
  applicationId: 'application',
  studentEnrollmentId: 'enrollment',
  status: 4,
} as StudentOnboardingCase;
beforeEach(() => {
  mocks.canView = true;
  mocks.details.mockReset().mockReturnValue({});
  mocks.admission.mockReset().mockReturnValue({});
});
afterEach(cleanup);

it('uses a scoped Finance read for an active assigned student', () => {
  mocks.details.mockReturnValue({
    currentData: {
      student: { id: 'student' },
      feeOverview: { pendingFee: 100, paidFee: 50 },
      feeHeads: [{ status: FeeCollectionStatusType.Partial }],
    },
  });
  render(<StudentEnrollmentPaymentStatus student={student} assigned />);
  expect(screen.getByText('Partially paid')).toBeVisible();
  expect(mocks.details).toHaveBeenCalledWith(
    { studentId: 'student', academicYearId: 'year' },
    { skip: false }
  );
  expect(mocks.admission).toHaveBeenCalledWith('application', { skip: true });
});

it('uses the admission Finance summary before activation', () => {
  mocks.admission.mockReturnValue({
    currentData: {
      accountId: 'account',
      applicationId: 'application',
      outstandingAmount: 200,
      confirmedPaidAmount: 0,
      pendingVerificationAmount: 0,
    },
  });
  render(
    <StudentEnrollmentPaymentStatus
      student={{ ...student, studentEnrollmentId: null, status: 1 }}
      assigned
    />
  );
  expect(screen.getByText('Unpaid')).toBeVisible();
  expect(mocks.admission).toHaveBeenCalledWith('application', { skip: false });
});

it('does not fetch or disclose payments without the Finance viewing permission', () => {
  mocks.canView = false;
  render(<StudentEnrollmentPaymentStatus student={student} assigned />);
  expect(screen.queryByText('Payment status')).not.toBeInTheDocument();
  expect(mocks.details).toHaveBeenCalledWith(expect.anything(), { skip: true });
  expect(mocks.admission).toHaveBeenCalledWith('application', { skip: true });
});

it('leaves unassigned status to the owning Fees section without reading a nonexistent fee account', () => {
  render(<StudentEnrollmentPaymentStatus student={student} assigned={false} />);
  expect(screen.queryByText('Not assigned')).not.toBeInTheDocument();
  expect(screen.queryByText('Payment status')).not.toBeInTheDocument();
  expect(mocks.details).toHaveBeenCalledWith(expect.anything(), { skip: true });
});

it('shows admission payment evidence even before fee confirmation', () => {
  mocks.admission.mockReturnValue({
    currentData: { accountId: 'account', applicationId: 'application', outstandingAmount: 100, confirmedPaidAmount: 40, pendingVerificationAmount: 0 },
  });
  render(<StudentEnrollmentPaymentStatus student={{ ...student, studentEnrollmentId: null, status: 1 }} assigned={false} hasFeeEvidence />);
  expect(screen.getByText('Partially paid')).toBeVisible();
});
