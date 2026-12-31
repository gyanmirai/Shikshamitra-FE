import type { DocumentStatus } from 'src/redux/student/admissions/admission-document-types';

import { Label } from 'src/components/label';

export const documentStatusLabels: Record<DocumentStatus, string> = {
  notRequired: 'Not Applicable',
  missing: 'Missing',
  pendingReview: 'Pending Review',
  accepted: 'Accepted',
  rejected: 'Needs Resubmission',
  waived: 'Waived',
};
export const enrollmentDocumentStatusLabels: Record<DocumentStatus, string> = {
  notRequired: 'Not applicable',
  missing: 'Pending',
  pendingReview: 'Pending review',
  accepted: 'Approved',
  rejected: 'Needs resubmission',
  waived: 'Approved',
};

export function DocumentStatusLabel({
  status,
  enrollment = false,
}: {
  status: DocumentStatus;
  enrollment?: boolean;
}) {
  const color =
    status === 'accepted' || (enrollment && status === 'waived')
      ? 'success'
      : status === 'rejected'
        ? 'error'
        : status === 'pendingReview' || status === 'missing'
          ? 'warning'
          : 'default';
  return (
    <Label
      color={color}
      title={enrollment && status === 'waived' ? 'Requirement waived' : undefined}
    >
      {(enrollment ? enrollmentDocumentStatusLabels : documentStatusLabels)[status]}
    </Label>
  );
}
