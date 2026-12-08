import type { RecordChange } from 'src/redux/student/records/student-record-changes-api';
import type {
  AdmissionFormField,
  AdmissionFormSection,
} from 'src/redux/student/admissions/admission-forms-api';

export type FamilyRelationship = 'father' | 'mother' | 'guardian';

const familySections: Partial<Record<string, FamilyRelationship>> = {
  FATHER_DETAILS: 'father',
  MOTHER_DETAILS: 'mother',
  GUARDIAN_DETAILS: 'guardian',
};

export function familyFieldRelationship(field: AdmissionFormField) {
  const prefix = field.bindingKey?.trim().split('.')[0].toLowerCase();
  if (prefix === 'father' || prefix === 'mother' || prefix === 'guardian') return prefix;
  if (/^FATHER_/i.test(field.code)) return 'father';
  if (/^MOTHER_/i.test(field.code)) return 'mother';
  if (/^(PRIMARY_GUARDIAN|GUARDIAN)_/i.test(field.code)) return 'guardian';
  return undefined;
}

export function familySectionRelationship(section: AdmissionFormSection) {
  return familySections[section.code.toUpperCase()];
}

export function isFamilyRegistrationStep(section: AdmissionFormSection) {
  return (
    /^(STEP_FAMILY|FAMILY_STEP|FAMILY)$/i.test(section.stepCode ?? section.code) ||
    /^(Family|Family details|Parents|Parents and guardians)$/i.test(
      section.stepName ?? section.name
    )
  );
}

export function isFamilyRegistrationSection(section: AdmissionFormSection) {
  return (
    isFamilyRegistrationStep(section) ||
    Boolean(familySections[section.code.toUpperCase()]) ||
    section.fields.some((field) => familyFieldRelationship(field) !== undefined)
  );
}

export function findFamilyEmailCorrection(
  changes: RecordChange[] | undefined,
  studentId: string,
  relationship: FamilyRelationship
) {
  return changes?.find(
    (change) =>
      change.studentId === studentId &&
      change.section === 'family' &&
      !change.payloadMasked &&
      ['Pending', 'Approved', 'Scheduled'].includes(change.status) &&
      change.familyEmailRelationships?.includes(relationship)
  );
}
