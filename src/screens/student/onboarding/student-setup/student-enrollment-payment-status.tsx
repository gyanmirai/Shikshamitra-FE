'use client';

import type { RootState } from 'src/redux/store';
import type { StudentOnboardingCase } from 'src/redux/student/onboarding/student-onboarding-types';

import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { Stack, Skeleton, Typography } from '@mui/material';
import { FeeCollectionStatusType } from 'src/enums/fee-collection-type';
import { useGetStudentFeeDetailsQuery } from 'src/redux/feeCollection/feeCollection';
import { useGetAdmissionFeeCollectionSummaryQuery } from 'src/redux/student/admissions/admission-fee-collection-api';

import { getAdmissionFeeCollectionAccess } from '../../admissions/fee-selection/admission-fee-collection-permissions';
import {
  getEnrollmentPaymentStatus,
  resolveAdmissionPaymentStatus,
  resolveEnrollmentPaymentStatus,
} from './student-enrollment-status';

export function StudentEnrollmentPaymentStatus({
  student,
  assigned,
  hasFeeEvidence = false,
}: {
  student: StudentOnboardingCase;
  assigned?: boolean;
  hasFeeEvidence?: boolean;
}) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const { canView } = getAdmissionFeeCollectionAccess(permissions);
  const active = Boolean(student.studentEnrollmentId);
  const readPayment = canView && (assigned === true || hasFeeEvidence) && student.status !== 5;
  const details = useGetStudentFeeDetailsQuery(
    { studentId: student.studentId, academicYearId: student.academicYearId },
    {
      skip: !readPayment || !active || !student.studentId || !student.academicYearId,
    }
  );
  const admission = useGetAdmissionFeeCollectionSummaryQuery(student.applicationId, {
    skip: !readPayment || active || !student.applicationId,
  });
  if (!canView || (assigned !== true && !hasFeeEvidence)) return null;

  const query = active ? details : admission;
  const loading = readPayment && query.isFetching;
  const paymentStatus =
    query.isError || !readPayment || loading
      ? undefined
      : active && details.currentData?.student.id === student.studentId
        ? resolveEnrollmentPaymentStatus(details.currentData, assigned)
        : !active && admission.currentData?.applicationId === student.applicationId
          ? resolveAdmissionPaymentStatus(admission.currentData)
          : undefined;
  // The owning Fees section already communicates assignment status.
  if (paymentStatus === FeeCollectionStatusType.NoFeeAssigned) return null;
  const status =
    paymentStatus === undefined ? undefined : getEnrollmentPaymentStatus(paymentStatus);
  return (
    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
      <Typography variant="body2" color="text.secondary">
        Payment status
      </Typography>
      {loading ? (
        <Skeleton width={100} aria-label="Loading payment status" />
      ) : status ? (
        <Label color={status.color}>{status.label}</Label>
      ) : (
        <Typography variant="body2" color="text.secondary">
          {query.isError ? 'Unavailable' : '—'}
        </Typography>
      )}
    </Stack>
  );
}
