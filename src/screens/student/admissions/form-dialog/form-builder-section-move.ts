import type { CreateUpdateAdmissionForm } from 'src/redux/student/admissions/admission-forms-api';

import { isLockedInquiryField } from './inquiry-default-fields';
import { getCoreFieldDestinationError } from './form-builder-field-move';
import { getSectionStepId, getAdmissionFormStepGroups } from './form-step-groups';

export function getSectionMoveDestinations(form: CreateUpdateAdmissionForm, sectionId: string) {
  const section = form.sections.find((item) => item.id === sectionId);
  if (form.layoutType !== 1 || !section || section.fields.some((field) => field.inheritedFrom))
    return [];

  const hasCoreFields = section.fields.some((field) =>
    isLockedInquiryField(form.purpose, field, form.coreFieldPolicyVersion)
  );
  return getAdmissionFormStepGroups(form.sections).flatMap((step, index) =>
    step.id === getSectionStepId(section)
      ? []
      : [
          {
            value: step.id,
            label: `Step ${index + 1} · ${step.name}`,
            group: '',
            reason: hasCoreFields
              ? (getCoreFieldDestinationError({ ...section, stepId: step.id }, form.sections) ?? '')
              : '',
          },
        ]
  );
}

export function moveBuilderSection(
  form: CreateUpdateAdmissionForm,
  sectionId: string,
  destinationId: string
) {
  const section = form.sections.find((item) => item.id === sectionId);
  const destination = getSectionMoveDestinations(form, sectionId).find(
    (option) => option.value === destinationId && !option.reason
  );
  if (!section || !destination) return undefined;

  const steps = getAdmissionFormStepGroups(form.sections);
  const sectionOrders = form.sections.map((item) => item.displayOrder).sort((a, b) => a - b);
  const hasLegacySlot = sectionOrders[0] < 0;
  return steps
    .filter((group) => group.id !== getSectionStepId(section) || group.sections.length > 1)
    .flatMap((group, stepIndex) => {
      const stepDisplayOrder = steps[stepIndex].displayOrder;
      const sections = group.sections
        .map((item) => item.section)
        .filter((item) => item.id !== sectionId)
        .map((item) =>
          stepDisplayOrder === group.displayOrder ? item : { ...item, stepDisplayOrder }
        );
      if (group.id !== destinationId) return sections;
      return [
        ...sections,
        {
          ...section,
          stepId: group.id,
          stepCode: group.code,
          stepName: group.name,
          stepDisplayOrder,
          stepVisibilityRuleJson: group.visibilityRuleJson,
        },
      ];
    })
    .map((item, index) => ({ ...item, displayOrder: hasLegacySlot ? index : sectionOrders[index] }));
}
