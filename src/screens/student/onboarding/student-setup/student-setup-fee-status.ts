import type { AssignmentContext } from 'src/redux/finance/studentFeeAssignment';
import type { StudentOnboardingCase } from 'src/redux/student/onboarding/student-onboarding-types';

const statuses = {
  Assigned: { label: 'Assigned', color: 'success' },
  Unassigned: { label: 'Not assigned', color: 'default' },
  Selected: { label: 'Not assigned', color: 'default' },
  Prepared: { label: 'Not assigned', color: 'default' },
  NeedsAttention: { label: 'Needs attention', color: 'warning' },
} as const;

export function getFinanceFeeStatus(status: AssignmentContext['status'] | undefined) {
  return status ? statuses[status] : ({ label: 'Unavailable', color: 'default' } as const);
}

export function getEnrollmentFeeScope(student: StudentOnboardingCase) {
  return [
    student.intendedBoardName,
    student.intendedMediumName,
    student.intendedStandardName,
    student.academicYearName,
  ].filter(Boolean);
}

export function unavailableEnrollmentFeeMessage(student: StudentOnboardingCase, enrolled: boolean) {
  const scope = getEnrollmentFeeScope(student).join(', ');
  const nextAction = enrolled
    ? 'Publish a matching structure, then return to assign fees.'
    : 'Ask Finance to publish a matching structure. You can activate the student when the required checks are complete and assign fees later.';
  return `No published fee structure is available for ${scope || 'this student’s academic scope'}. ${nextAction}`;
}
