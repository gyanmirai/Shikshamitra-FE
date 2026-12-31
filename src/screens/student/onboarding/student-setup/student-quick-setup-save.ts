import type { StudentOnboardingCase } from 'src/redux/student/onboarding/student-onboarding-types';
import type { AdmissionDocumentRequirement } from 'src/redux/student/admissions/admission-document-types';

import { onboardingDivisionFullCode } from './student-onboarding-messages';

export type StudentQuickSetupSaveServices = {
  saveAcademic: () => Promise<StudentOnboardingCase>;
  /** False explicitly acknowledges that no fee command changed the case. */
  saveFees: (options: { allowIncomplete: boolean }) => Promise<boolean | void>;
  getCase: () => Promise<StudentOnboardingCase>;
  previewActivation: () => Promise<StudentOnboardingCase>;
  getDocuments?: () => Promise<
    {
      requirements: (Pick<
        AdmissionDocumentRequirement,
        'name' | 'isRequired' | 'status' | 'blockers'
      > &
        Partial<
          Pick<
            AdmissionDocumentRequirement,
            'collectionMode' | 'canReview' | 'canAccept' | 'conditionStatus'
          >
        >)[];
    }[]
  >;
  activateStudent: (
    preview: StudentOnboardingCase,
    idempotencyKey: string
  ) => Promise<StudentOnboardingCase>;
};

async function activationMessage(
  preview: StudentOnboardingCase,
  services: StudentQuickSetupSaveServices
) {
  const reason = preview.lastError?.trim() || preview.primaryBlocker?.trim();
  if (!reason) return 'Complete the remaining setup requirements before activating the student.';
  if (!reason.includes('Documents and compliance')) return reason;

  const sections = await Promise.resolve()
    .then(() => services.getDocuments?.())
    .catch(() => undefined);
  const pending =
    sections
      ?.flatMap(({ requirements }) => requirements)
      .filter(
        (document) =>
          document.isRequired &&
          (document.blockers.length > 0 ||
            !['accepted', 'waived', 'notRequired'].includes(document.status))
      ) ?? [];
  let message = 'Review the required documents before activating the student.';
  if (pending.length === 1) {
    const { name, status, collectionMode, canAccept, canReview, conditionStatus } = pending[0];
    if (conditionStatus === 'undetermined')
      message = `Complete the application details required for ${name} before activating the student.`;
    else if (status === 'missing' && collectionMode === 'original')
      message = `Record the required original ${name} before activating the student.`;
    else if (status === 'missing' && collectionMode === 'either')
      message = `Upload or record the required original ${name} before activating the student.`;
    else if (status === 'missing')
      message = `Upload the required ${name} before activating the student.`;
    else if (status === 'pendingReview' && (canAccept ?? canReview) === false)
      message = `Ask an authorized reviewer to approve the ${name} before activating the student.`;
    else if (status === 'pendingReview')
      message = `Approve the ${name} before activating the student.`;
    else if (status === 'rejected')
      message = `Upload a replacement ${name} and complete its review before activating the student.`;
    else message = `Review ${name} before activating the student.`;
  } else if (pending.length > 1) {
    message = `Complete the review of ${pending.length} required documents before activating the student.`;
  }
  return reason.replace('Documents and compliance', message);
}

type StudentQuickSetupSaveOptions = {
  activate: boolean;
  idempotencyKey: string;
  services: StudentQuickSetupSaveServices;
};

/** Existing commands commit independently; a later failure never rolls back an earlier save. */
export async function runStudentQuickSetupSave({
  activate,
  idempotencyKey,
  services,
}: StudentQuickSetupSaveOptions): Promise<StudentOnboardingCase> {
  const current = await services.saveAcademic();
  // Fees may remain pending; an explicitly edited fee draft still validates and saves.
  const feesWritten = await services.saveFees({ allowIncomplete: true });

  if (!activate) return feesWritten === false ? current : services.getCase();

  const preview = await services.previewActivation();
  if (preview.status === 5) {
    throw new Error('This onboarding case is cancelled and cannot be activated.');
  }
  // A committed enrollment may still have pending app access. Never activate it again.
  if (preview.studentEnrollmentId) return preview;
  if (preview.activationBlockerCode === onboardingDivisionFullCode) {
    throw Object.assign(new Error('The selected division is full.'), {
      errorCode: onboardingDivisionFullCode,
      data: { DivisionName: preview.divisionName },
    });
  }
  if (preview.status !== 2 || preview.lastError?.trim()) {
    throw new Error(await activationMessage(preview, services));
  }

  // The preview, rather than the earlier academic result, owns the current case stamp.
  return services.activateStudent(preview, idempotencyKey);
}
