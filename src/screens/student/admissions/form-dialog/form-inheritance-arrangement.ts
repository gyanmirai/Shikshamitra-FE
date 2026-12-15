import type {
  AdmissionFormField,
  AdmissionFormSection,
  CreateUpdateAdmissionForm,
  AdmissionFormInheritanceSource,
} from 'src/redux/student/admissions/admission-forms-api';

import { getSectionStepId } from './form-step-groups';
import { getInquirySectionSourceId, getCoreFieldDestinationError } from './form-builder-field-move';

const sectionKey = (section: AdmissionFormSection) =>
  (section.sourceSectionCode
    ? `inquiry:${section.sourceSectionCode}`
    : `registration:${section.code}`).toUpperCase();

const fieldKey = (field: AdmissionFormField) =>
  (field.inheritedFrom
    ? `inquiry:${field.inheritedFrom.sourceFieldCode}`
    : `registration:${field.code}`).toUpperCase();

export function getActiveInquiryLayoutSource(form: CreateUpdateAdmissionForm, sections: AdmissionFormSection[]) {
  if (!form.inheritance?.enabled) return undefined;
  const id = sections.map(getInquirySectionSourceId).find(Boolean);
  return form.inheritance.sources.find((source) => source.inquiryFormDefinitionId === id);
}

export function hasInquiryQuestionOrder(form: CreateUpdateAdmissionForm, section: AdmissionFormSection) {
  const order = getActiveInquiryLayoutSource(form, form.sections)?.fieldOrder;
  return Object.keys(order ?? {}).some((key) => key.toUpperCase() === sectionKey(section));
}

export function hasInquirySectionOrder(form: CreateUpdateAdmissionForm) {
  return Boolean(getActiveInquiryLayoutSource(form, form.sections)?.sectionOrder?.length);
}

function updateLayout(
  form: CreateUpdateAdmissionForm,
  source: AdmissionFormInheritanceSource,
  update: Partial<AdmissionFormInheritanceSource>
) {
  return {
    ...form,
    inheritance: {
      ...form.inheritance!,
      sources: form.inheritance!.sources.map((item) =>
        item === source ? { ...item, ...update } : item
      ),
    },
  };
}

export function removeEmptyInquirySectionFromRegistration(
  form: CreateUpdateAdmissionForm,
  section: AdmissionFormSection
) {
  const source = getActiveInquiryLayoutSource(form, [section]);
  if (!source || !section.sourceSectionCode || section.fields.length > 0) return undefined;
  const code = section.sourceSectionCode.toUpperCase();
  const removed = source.removedEmptySectionCodes ?? [];
  if (removed.some((item) => item.toUpperCase() === code)) return undefined;
  return updateLayout(form, source, { removedEmptySectionCodes: [...removed, code] });
}

export function removeEmptyRegistrationSectionFromInquiryLayout(
  form: CreateUpdateAdmissionForm,
  source: AdmissionFormInheritanceSource,
  sectionCode: string
) {
  const code = sectionCode.toUpperCase();
  const removed = source.removedEmptyRegistrationSectionCodes ?? [];
  if (removed.some((item) => item.toUpperCase() === code)) return form;
  return updateLayout(form, source, { removedEmptyRegistrationSectionCodes: [...removed, code] });
}

export function moveCombinedSection(
  form: CreateUpdateAdmissionForm,
  effective: CreateUpdateAdmissionForm,
  from: AdmissionFormSection,
  to: AdmissionFormSection
) {
  const source = getActiveInquiryLayoutSource(form, effective.sections);
  const step = getSectionStepId(from);
  if (!source || (effective.layoutType === 1 && step !== getSectionStepId(to))) return undefined;
  const sections = [...effective.sections].sort((a, b) => a.displayOrder - b.displayOrder);
  const target = sections.findIndex((section) => section.id === to.id);
  sections.splice(sections.findIndex((section) => section.id === from.id), 1);
  sections.splice(target, 0, from);
  return updateLayout(form, source, { sectionOrder: sections.map(sectionKey) });
}

export function getInheritedQuestionMoveError(
  origin: AdmissionFormSection,
  target: AdmissionFormSection,
  sections: AdmissionFormSection[]
) {
  if (origin.id === target.id) return undefined;
  const check = (section: AdmissionFormSection) => getCoreFieldDestinationError(section, sections);
  return check(origin) || check(target)
    ? 'Move inquiry questions between always-visible, non-repeatable sections.'
    : undefined;
}

export function moveCombinedFields(
  form: CreateUpdateAdmissionForm,
  effective: CreateUpdateAdmissionForm,
  fields: AdmissionFormField[],
  target: AdmissionFormSection,
  beforeOrAfterId?: string
) {
  const source = getActiveInquiryLayoutSource(form, effective.sections);
  if (!source) return undefined;
  const moved = new Set(fields.map(fieldKey));
  const sorted = [...target.fields].sort((a, b) => a.displayOrder - b.displayOrder);
  const remaining = sorted.filter((field) => !moved.has(fieldKey(field)));
  const index = beforeOrAfterId ? sorted.findIndex((field) => field.id === beforeOrAfterId) : -1;
  remaining.splice(index < 0 ? remaining.length : index, 0, ...fields);
  const targetOrder = remaining.map(fieldKey);
  const targetKeys = new Set(targetOrder);
  const order = Object.fromEntries(
    Object.entries(source.fieldOrder ?? {})
      .filter(([key]) => key.toUpperCase() !== sectionKey(target))
      .map(([key, items]) => [key, items.filter((item) => !targetKeys.has(item.toUpperCase()))])
  );
  order[sectionKey(target)] = targetOrder;
  return updateLayout(form, source, { fieldOrder: order });
}

const ranks = (keys: string[]) => new Map(keys.map((key, index) => [key.toUpperCase(), index]));

export function applyInquiryArrangement(
  form: CreateUpdateAdmissionForm,
  sections: AdmissionFormSection[]
) {
  const source = getActiveInquiryLayoutSource(form, sections);
  if (!source || (!source.sectionOrder?.length && !source.fieldOrder &&
    !source.removedEmptySectionCodes?.length && !source.removedEmptyRegistrationSectionCodes?.length)) return sections;
  const result = sections.map((section) => ({ ...section, fields: [...section.fields] }));
  const bySection = new Map(result.map((section) => [sectionKey(section), section]));
  const byField = new Map(result.flatMap((section) => section.fields.map((field) =>
    [fieldKey(field), { section, field }] as const
  )));
  Object.entries(source.fieldOrder ?? {}).forEach(([key, order]) => {
    const target = bySection.get(key.toUpperCase());
    if (!target) return;
    const rank = ranks(order);
    order.forEach((fieldCode) => {
      const origin = byField.get(fieldCode.toUpperCase());
      if (!origin?.field.inheritedFrom || origin.section.id === target.id ||
          getInheritedQuestionMoveError(origin.section, target, result)) return;
      origin.section.fields = origin.section.fields.filter((field) => field.id !== origin.field.id);
      target.fields.push({ ...origin.field, sectionId: target.id });
    });
    target.fields = target.fields
      .sort((left, right) =>
        (rank.get(fieldKey(left)) ?? Infinity) - (rank.get(fieldKey(right)) ?? Infinity) ||
        left.displayOrder - right.displayOrder
      )
      .map((field, index) => ({ ...field, displayOrder: index }));
  });
  const removed = new Set(source.removedEmptySectionCodes?.map((code) => code.toUpperCase()));
  const removedRegistration = new Set(source.removedEmptyRegistrationSectionCodes?.map((code) => code.toUpperCase()));
  const visible = result.filter((section) => section.fields.length || (section.sourceSectionCode
    ? !removed.has(section.sourceSectionCode.toUpperCase())
    : !removedRegistration.has(section.code.toUpperCase())));
  if (!source.sectionOrder?.length) return visible;
  const rank = ranks(source.sectionOrder);
  return visible.sort((left, right) =>
    (left.stepDisplayOrder ?? 0) - (right.stepDisplayOrder ?? 0) ||
    (rank.get(sectionKey(left)) ?? Infinity) - (rank.get(sectionKey(right)) ?? Infinity) ||
    left.displayOrder - right.displayOrder
  ).map((section, index) => ({ ...section, displayOrder: index }));
}
