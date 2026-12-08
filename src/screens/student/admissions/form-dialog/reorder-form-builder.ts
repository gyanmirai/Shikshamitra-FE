import type { FormikProps } from 'formik';
import type { Over, Active } from '@dnd-kit/core';
import type { CreateUpdateAdmissionForm } from 'src/redux/student/admissions/admission-forms-api';

import { shikshaMitraToast } from 'src/components/toast';

import { getSectionStepId } from './form-step-groups';
import { isLockedInquiryField } from './inquiry-default-fields';
import { addressOrderMessage, getAddressOrderViolations } from './form-address-dependencies';
import {
  academicGroupOrderMessage,
  getAcademicGroupOrderViolations,
} from './academic-class-selector';

export function getFormBuilderMoveOrderError(
  current: CreateUpdateAdmissionForm,
  next: CreateUpdateAdmissionForm
) {
  const movesCoreField = current.sections.some((section) => {
    const locked = section.fields.filter((field) =>
      isLockedInquiryField(current.purpose, field, current.coreFieldPolicyVersion)
    );
    if (!locked.length) return false;
    const target = next.sections.find((item) => item.id === section.id);
    return (
      !target ||
      target.displayOrder !== section.displayOrder ||
      target.stepId !== section.stepId ||
      target.stepCode !== section.stepCode ||
      target.stepDisplayOrder !== section.stepDisplayOrder ||
      locked.some(
        (field) =>
          target.fields.find((item) => item.id === field.id)?.displayOrder !== field.displayOrder
      )
    );
  });
  if (movesCoreField)
    return 'System fields and their sections must stay in their original positions.';
  const checks = [
    [getAddressOrderViolations, addressOrderMessage],
    [getAcademicGroupOrderViolations, academicGroupOrderMessage],
  ] as const;
  return checks.find(([check]) => {
    const existing = check(current);
    return check(next).some(
      ({ fieldId, dependencyId }) =>
        !existing.some((issue) => issue.fieldId === fieldId && issue.dependencyId === dependencyId)
    );
  })?.[1];
}

export function reorderFormBuilder(
  { active, over }: { active: Pick<Active, 'id'>; over: Pick<Over, 'id'> | null },
  formik: Pick<FormikProps<CreateUpdateAdmissionForm>, 'values' | 'setFieldValue'>,
  selectField: (sectionId: string, fieldId: string) => void,
  getEffectiveForm: (form: CreateUpdateAdmissionForm) => CreateUpdateAdmissionForm = (form) => form
) {
  if (!over || active.id === over.id) return;
  const activeId = String(active.id);
  const overId = String(over.id);
  const saveMove = (sections: CreateUpdateAdmissionForm['sections']) => {
    const current = getEffectiveForm(formik.values);
    const next = getEffectiveForm({ ...formik.values, sections });
    const violation = getFormBuilderMoveOrderError(current, next);
    if (violation) {
      shikshaMitraToast.warning({ message: `Move canceled. ${violation}` });
      return false;
    }
    formik.setFieldValue('sections', sections);
    return true;
  };
  if (activeId.startsWith('section:') && overId.startsWith('section:')) {
    const sections = [...formik.values.sections].sort((a, b) => a.displayOrder - b.displayOrder);
    const from = sections.findIndex((section) => `section:${section.id}` === activeId);
    const to = sections.findIndex((section) => `section:${section.id}` === overId);
    if (from < 0 || to < 0) return;
    if (
      formik.values.layoutType === 1 &&
      getSectionStepId(sections[from]) !== getSectionStepId(sections[to])
    )
      return;
    const orderSlots = sections.map((section) => section.displayOrder);
    const [moved] = sections.splice(from, 1);
    sections.splice(to, 0, moved);
    saveMove(sections.map((section, index) => ({ ...section, displayOrder: orderSlots[index] })));
    return;
  }
  if (
    !activeId.startsWith('field:') ||
    (!overId.startsWith('field:') && !overId.startsWith('section:'))
  )
    return;
  const [, activeSectionId, activeFieldId] = activeId.split(':');
  const [, overSectionId, overFieldId] = overId.split(':');
  const sourceIndex = formik.values.sections.findIndex((section) => section.id === activeSectionId);
  const targetIndex = formik.values.sections.findIndex((section) => section.id === overSectionId);
  if (sourceIndex < 0 || targetIndex < 0) return;
  const sourceFields = [...formik.values.sections[sourceIndex].fields];
  const fieldIndex = sourceFields.findIndex((field) => field.id === activeFieldId);
  if (fieldIndex < 0) return;
  if (sourceFields[fieldIndex].inheritedFrom) return;
  const target = formik.values.sections[targetIndex];
  if (
    isLockedInquiryField(
      formik.values.purpose,
      sourceFields[fieldIndex],
      formik.values.coreFieldPolicyVersion
    )
  )
    return;
  // Use the original target position so a downward move lands after the target field.
  const targetFieldIndex = formik.values.sections[targetIndex].fields.findIndex(
    (field) => field.id === overFieldId
  );
  const [moved] = sourceFields.splice(fieldIndex, 1);
  const targetFields =
    sourceIndex === targetIndex ? sourceFields : [...formik.values.sections[targetIndex].fields];
  targetFields.splice(targetFieldIndex < 0 ? targetFields.length : targetFieldIndex, 0, {
    ...moved,
    sectionId: formik.values.sections[targetIndex].id,
  });
  const sections = formik.values.sections.map((section, index) => {
    if (index !== sourceIndex && index !== targetIndex) return section;
    const fields = index === targetIndex ? targetFields : sourceFields;
    if (
      index !== targetIndex &&
      fields.some((field) =>
        isLockedInquiryField(formik.values.purpose, field, formik.values.coreFieldPolicyVersion)
      )
    ) {
      return { ...section, fields };
    }

    const orderSlots = section.fields.map((field) => field.displayOrder).sort((a, b) => a - b);
    const nextOrder = (orderSlots.at(-1) ?? -1) + 1;
    return {
      ...section,
      fields: fields.map((field, position) => ({
        ...field,
        displayOrder: orderSlots[position] ?? nextOrder,
      })),
    };
  });
  if (saveMove(sections)) selectField(target.id, moved.id);
}
