import type {
  AdmissionFormField,
  AdmissionFormSection,
  CreateUpdateAdmissionForm,
} from 'src/redux/student/admissions/admission-forms-api';

import { isLockedInquiryField } from './inquiry-default-fields';
import { getSectionStepId, getAdmissionFormStepGroups } from './form-step-groups';

export function getInquirySectionSourceId(section: AdmissionFormSection) {
  return section.sourceInquiryFormDefinitionId ?? section.fields.find((field) => field.inheritedFrom)?.inheritedFrom
    ?.inquiryFormDefinitionId;
}

export function getInquiryFieldPlacementTarget(
  form: CreateUpdateAdmissionForm,
  section: AdmissionFormSection
) {
  const sourceId = getInquirySectionSourceId(section);
  return form.inheritance?.enabled &&
    sourceId &&
    section.sourceSectionCode &&
    form.inheritance.sources.some((source) => source.inquiryFormDefinitionId === sourceId)
    ? { sourceId, sectionCode: section.sourceSectionCode }
    : undefined;
}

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
    if (
      (!editable.has(section.id) && !getInquiryFieldPlacementTarget(form, section)) ||
      fields.every((field) => section.fields.some((item) => item.id === field.id))
    )
      return [];
    const reason = protectedField
      ? (getCoreFieldDestinationError(section, effectiveForm.sections) ?? '')
      : section.isRepeatable && systemField
        ? 'Student fields need a non-repeatable section.'
        : '';
    return [{ value: section.id, label: section.name, group, reason }];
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

export function placeBuilderFieldsInInquirySection(
  sections: AdmissionFormSection[],
  fieldIds: ReadonlySet<string>,
  target: { sourceId: string; sectionCode: string }
) {
  return sections.map((section) =>
    section.fields.some((field) => fieldIds.has(field.id))
      ? {
          ...section,
          fields: section.fields.map((field) =>
            fieldIds.has(field.id)
              ? {
                  ...field,
                  inquirySectionPlacements: {
                    ...field.inquirySectionPlacements,
                    [target.sourceId]: target.sectionCode,
                  },
                }
              : field
          ),
        }
      : section
  );
}

export function moveBuilderFields(
  form: CreateUpdateAdmissionForm,
  effectiveForm: CreateUpdateAdmissionForm,
  fields: AdmissionFormField[],
  destination: AdmissionFormSection
) {
  const target = getInquiryFieldPlacementTarget(form, destination);
  if (target)
    return placeBuilderFieldsInInquirySection(
      form.sections,
      new Set(fields.map(({ id }) => id)),
      target
    );

  const sourceId = effectiveForm.sections.map(getInquirySectionSourceId).find(Boolean);
  const moved = fields.map((field) => {
    if (!sourceId || !field.inquirySectionPlacements?.[sourceId]) return field;
    const placements = { ...field.inquirySectionPlacements };
    delete placements[sourceId];
    return {
      ...field,
      inquirySectionPlacements: Object.keys(placements).length ? placements : undefined,
    };
  });
  return changeBuilderFieldLocations(form.sections, moved, destination.id);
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
