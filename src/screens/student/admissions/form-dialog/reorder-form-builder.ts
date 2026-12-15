import type { FormikProps } from 'formik';
import type { Over, Active } from '@dnd-kit/core';
import type { CreateUpdateAdmissionForm } from 'src/redux/student/admissions/admission-forms-api';

import { shikshaMitraToast } from 'src/components/toast';

import { getSectionStepId } from './form-step-groups';
import { isLockedInquiryField } from './inquiry-default-fields';
import { getCoreFieldDestinationError } from './form-builder-field-move';
import { addressOrderMessage, getAddressOrderViolations } from './form-address-dependencies';
import {
  academicGroupOrderMessage,
  getAcademicGroupOrderViolations,
} from './academic-class-selector';

export function getFormBuilderMoveOrderError(
  current: CreateUpdateAdmissionForm,
  next: CreateUpdateAdmissionForm,
  projectForm: (form: CreateUpdateAdmissionForm) => CreateUpdateAdmissionForm = (form) => form
) {
  const nextFieldIds = new Set(next.sections.flatMap(({ fields }) => fields.map(({ id }) => id)));
  const removedCoreField = current.sections.some(({ fields }) =>
    fields.some(
      (field) =>
        isLockedInquiryField(current.purpose, field, current.coreFieldPolicyVersion) &&
        !nextFieldIds.has(field.id)
    )
  );
  if (removedCoreField) return 'System fields cannot be removed.';

  const destinationError = next.sections
    .map((section) => {
      const coreFields = section.fields.filter((field) =>
        isLockedInquiryField(next.purpose, field, next.coreFieldPolicyVersion)
      );
      if (!coreFields.length) return undefined;
      const nextError = getCoreFieldDestinationError(section, next.sections);
      if (!nextError) return undefined;
      const previous = current.sections.find((item) => item.id === section.id);
      if (
        !previous ||
        getSectionStepId(previous) !== getSectionStepId(section) ||
        nextError !== getCoreFieldDestinationError(previous, current.sections) ||
        coreFields.some((field) => !previous.fields.some((item) => item.id === field.id))
      )
        return nextError;
      return undefined;
    })
    .find(Boolean);
  if (destinationError) return destinationError;
  // Composing reused sections can renumber the preview without changing any authored fields.
  return getFormDependencyMoveError(projectForm(current), projectForm(next));
}

export function getFormDependencyMoveError(
  current: CreateUpdateAdmissionForm,
  next: CreateUpdateAdmissionForm
) {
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
    const violation = getFormBuilderMoveOrderError(
      formik.values,
      { ...formik.values, sections },
      getEffectiveForm
    );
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
    const hasLegacySlot = sections.some((section) => section.displayOrder < 0);
    const orderSlots = sections.map((section, index) =>
      hasLegacySlot ? index : section.displayOrder
    );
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
