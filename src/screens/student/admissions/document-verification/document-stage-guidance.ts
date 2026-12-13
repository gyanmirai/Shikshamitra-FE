import type { ApplicationDocumentVerification } from 'src/redux/student/admissions/admission-document-types';

const stageNotices = new Set([
  'Documents can be prepared now. Continue admission from the current journey stage.',
  'This document verification stage is read-only.',
]);

export const documentOnboardingReminder =
  'Verify required document evidence in Student Onboarding before activation.';

export function getDocumentStageBlockers(summary: ApplicationDocumentVerification) {
  const rowBlockers = new Set(summary.requirements.flatMap((requirement) => requirement.blockers));
  return [...new Set(summary.blockers)].filter(
    (blocker) => !stageNotices.has(blocker) && !rowBlockers.has(blocker)
  );
}

export function hasDeferredRequiredDocuments(summary: ApplicationDocumentVerification) {
  return (
    summary.isActive &&
    summary.canComplete &&
    summary.requirements.some(
      ({ isRequired, status, blockers }) =>
        isRequired &&
        status !== 'notRequired' &&
        ((status !== 'accepted' && status !== 'waived') ||
          blockers.some((blocker) => summary.blockers.includes(blocker)))
    )
  );
}
