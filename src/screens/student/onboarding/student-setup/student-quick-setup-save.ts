import type { StudentOnboardingCase } from 'src/redux/student/onboarding/student-onboarding-types';

import { onboardingDivisionFullCode } from './student-onboarding-messages';

export type StudentQuickSetupSaveServices = {
  saveAcademic: () => Promise<StudentOnboardingCase>;
  /** False explicitly acknowledges that no fee command changed the case. */
  saveFees: (options: { allowIncomplete: boolean }) => Promise<boolean | void>;
  getCase: () => Promise<StudentOnboardingCase>;
  previewActivation: () => Promise<StudentOnboardingCase>;
  activateStudent: (
    preview: StudentOnboardingCase,
    idempotencyKey: string
  ) => Promise<StudentOnboardingCase>;
};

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
    throw new Error(
      preview.lastError?.trim() ||
        preview.primaryBlocker?.trim() ||
        'Complete the remaining setup requirements before activating the student.'
    );
  }

  // The preview, rather than the earlier academic result, owns the current case stamp.
  return services.activateStudent(preview, idempotencyKey);
}
