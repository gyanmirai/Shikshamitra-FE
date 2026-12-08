import type {
  AdmissionFormField,
  AdmissionFormSection,
  CreateUpdateAdmissionForm,
} from 'src/redux/student/admissions/admission-forms-api';

import { isLockedInquiryField } from './inquiry-default-fields';
import { getSectionStepId, getAdmissionFormStepGroups } from './form-step-groups';

export function getCoreFieldDestinationError(
  section: AdmissionFormSection,
  sections: AdmissionFormSection[]
) {
  if (section.isRepeatable) return 'System fields need a non-repeatable section.';
  const stepId = getSectionStepId(section);
  const hasConditionalStep = sections.some(
    (item) => getSectionStepId(item) === stepId && item.stepVisibilityRuleJson?.trim()
  );
  return section.visibilityRuleJson?.trim() || hasConditionalStep
    ? 'System fields need an always-visible section and step.'
    : undefined;
}

export function getFieldMoveDestinations(
  form: CreateUpdateAdmissionForm,
  effectiveForm: CreateUpdateAdmissionForm,
  fields: AdmissionFormField[]
) {
  const editable = new Map(form.sections.map((section) => [section.id, section]));
  const protectedField = fields.some((field) =>
    isLockedInquiryField(form.purpose, field, form.coreFieldPolicyVersion)
  );
  const systemField = fields.some((field) => field.bindingType === 0);
  const optionFor = (section: AdmissionFormSection, group = '') => {
    const draft = editable.get(section.id);
    if (!draft || fields.every((field) => draft.fields.some((item) => item.id === field.id)))
      return [];
    const reason = protectedField
      ? (getCoreFieldDestinationError(draft, form.sections) ?? '')
      : draft.isRepeatable && systemField
        ? 'Student fields need a non-repeatable section.'
        : '';
    return [{ value: draft.id, label: section.name, group, reason }];
  };
  if (effectiveForm.layoutType !== 1) {
    return [...effectiveForm.sections]
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .flatMap((section) => optionFor(section));
  }
  return getAdmissionFormStepGroups(effectiveForm.sections).flatMap((step, index) =>
    step.sections.flatMap(({ section }) => optionFor(section, `Step ${index + 1} · ${step.name}`))
  );
}

export function changeBuilderFieldLocations(
  sections: AdmissionFormSection[],
  fields: AdmissionFormField[],
  targetId?: string
) {
  const ids = new Set(fields.map((field) => field.id));
  return sections.map((section) => {
    const isTarget = section.id === targetId;
    if (!isTarget && !section.fields.some((field) => ids.has(field.id))) return section;
    const remaining = section.fields
      .filter((field) => !ids.has(field.id))
      .sort((a, b) => a.displayOrder - b.displayOrder);
    if (!isTarget) return { ...section, fields: remaining };
    const firstNewOrder = (remaining.at(-1)?.displayOrder ?? -1) + 1;
    return {
      ...section,
      fields: [
        ...remaining,
        ...fields.map((field, index) => ({
          ...field,
          displayOrder: firstNewOrder + index,
          sectionId: section.id,
        })),
      ],
    };
  });
}
