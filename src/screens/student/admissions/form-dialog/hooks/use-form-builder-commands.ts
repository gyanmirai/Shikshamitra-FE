import type { FormikProps } from 'formik';
import type {
  AdmissionFormField,
  AdmissionFormSection,
  CreateUpdateAdmissionForm,
  AdmissionFormSystemFieldMetadata,
} from 'src/redux/student/admissions/admission-forms-api';

import { useRef } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { useGetAdmissionFormSystemFieldsQuery } from 'src/redux/student/admissions/admission-forms-api';

import { getFormBuilderMoveOrderError } from '../reorder-form-builder';
import { conflictsWithInquiryDefaultName } from '../inquiry-default-fields';
import { addAddressFieldGroup, getAddressGroupChoice } from '../address-field-group';
import { newField, nextFieldOrder, nextFieldDisplayOrder } from '../form-dialog-model';
import { addressOrderMessage, getAddressLocationField } from '../form-address-dependencies';
import { classInterestOptions, isClassInterestQuestion } from '../../admission-class-question';
import { nextStepNumber, nextSectionNumber, getAdmissionFormStepGroups } from '../form-step-groups';
import {
  studentFieldLabel,
  configureStudentField,
  connectStudentAddressFields,
} from '../student-field-configuration';
import {
  getInquiryFieldPlacementTarget,
  placeBuilderFieldsInInquirySection,
} from '../form-builder-field-move';
import {
  getAcademicGroupChoice,
  addAcademicClassSelector,
  findAcademicClassSelectorField,
} from '../academic-class-selector';
import {
  type AdmissionFormSectionTemplateId,
  materializeAdmissionFormSectionTemplate,
} from '../admission-form-section-template-catalog';

import type { AdmissionFieldPreset } from '../form-field-presets';

const addressFieldRank = { country: 0, state: 1, city: 2 };
const addressGroups = ['Address', 'PermanentAddress'] as const;

function orderNewAddressFields(fields: AdmissionFormField[]) {
  const ordered = [...fields];
  // Preserve the positions of other fields and order each address independently.
  addressGroups.forEach((group) => {
    const locations = fields.flatMap((field, index) => {
      const location = getAddressLocationField(field);
      return location?.group === group ? [{ field, index, kind: location.kind }] : [];
    });
    const sorted = [...locations].sort(
      (left, right) => addressFieldRank[left.kind] - addressFieldRank[right.kind]
    );
    locations.forEach(({ index }, position) => {
      ordered[index] = { ...sorted[position].field, displayOrder: fields[index].displayOrder };
    });
  });
  return ordered;
}

export function useFormBuilderCommands(
  formik: FormikProps<CreateUpdateAdmissionForm>,
  selectedSectionId: string | null,
  onSelect: (sectionId: string, fieldId: string | null) => void,
  inheritedFields: AdmissionFormField[] = [],
  onSelectInherited?: (field: AdmissionFormField) => void,
  selectedInquirySection?: AdmissionFormSection,
  reservedFieldCodes?: { current: Set<string> }
) {
  const localReservedCodes = useRef(new Set<string>());
  const reserveCodes = (sections: AdmissionFormSection[] = formik.values.sections) => {
    const codes = reservedFieldCodes?.current ?? localReservedCodes.current;
    [...formik.initialValues.sections, ...formik.values.sections, ...sections].forEach(
      ({ fields }) =>
        fields.forEach(({ code, bindingType }) => {
          if (bindingType === 1) codes.add(code.toUpperCase());
        })
    );
    return new Set([
      ...codes,
      ...formik.values.sections.flatMap(({ fields }) =>
        fields.map(({ code }) => code.toUpperCase())
      ),
      ...inheritedFields.map(({ code }) => code.toUpperCase()),
    ]);
  };
  const isStepper = formik.values.layoutType === 1;
  const steps = getAdmissionFormStepGroups(formik.values.sections);
  const systemFieldsQuery = useGetAdmissionFormSystemFieldsQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const systemFields = systemFieldsQuery.data ?? [];
  const commitAddedFields = (
    sections: AdmissionFormSection[],
    sectionId: string,
    fieldId: string,
    placementIds = [fieldId]
  ) => {
    reserveCodes(sections);
    const target = selectedInquirySection
      ? getInquiryFieldPlacementTarget(formik.values, selectedInquirySection)
      : undefined;
    if (target && selectedInquirySection && sections !== formik.values.sections) {
      const ids = new Set(placementIds);
      if (
        selectedInquirySection.isRepeatable &&
        sections.some(({ fields }) =>
          fields.some((field) => ids.has(field.id) && field.bindingType === 0)
        )
      ) {
        shikshaMitraToast.warning({ message: 'Student fields need a non-repeatable section.' });
        return;
      }
      formik.setFieldValue('sections', placeBuilderFieldsInInquirySection(sections, ids, target));
      onSelect(selectedInquirySection.id, fieldId);
      return;
    }
    if (sections !== formik.values.sections) formik.setFieldValue('sections', sections);
    onSelect(sectionId, fieldId);
  };
  const addCanvasUnit = (afterStepId?: string, forceStep = false) => {
    const convertingToSteps = forceStep && !isStepper;
    if (convertingToSteps && formik.values.purpose === 0) return undefined;
    const existingStepId = convertingToSteps ? crypto.randomUUID() : undefined;
    const currentSections = convertingToSteps
      ? formik.values.sections.map((section) => ({
          ...section,
          stepId: existingStepId,
          stepCode: 'STEP_1',
          stepName: 'Step 1',
          stepDisplayOrder: 0,
          stepVisibilityRuleJson: undefined,
        }))
      : formik.values.sections;
    const currentSteps = getAdmissionFormStepGroups(currentSections);
    const addingStep = isStepper || forceStep;
    const id = crypto.randomUUID();
    const sectionNumber = nextSectionNumber(currentSections);
    const stepId = addingStep ? crypto.randomUUID() : undefined;
    const afterStepIndex = addingStep
      ? currentSteps.findIndex((step) => step.id === afterStepId)
      : -1;
    const stepOrder =
      afterStepIndex >= 0
        ? afterStepIndex + 1
        : Math.max(-1, ...currentSteps.map((step) => step.displayOrder)) + 1;
    const sections = currentSections.map((section) => {
      if (afterStepIndex < 0) return section;
      const currentStepIndex = currentSteps.findIndex(
        (step) => step.id === (section.stepId ?? section.id)
      );
      const nextStepIndex = currentStepIndex >= stepOrder ? currentStepIndex + 1 : currentStepIndex;
      return {
        ...section,
        stepDisplayOrder: nextStepIndex,
        stepName:
          section.stepName === `Step ${currentStepIndex + 1}`
            ? `Step ${nextStepIndex + 1}`
            : section.stepName,
      };
    });
    const newSection = {
      id,
      code: `SECTION_${sectionNumber}`,
      name: `Section ${addingStep ? 1 : sectionNumber}`,
      displayOrder: sections.length,
      stepId,
      stepCode: stepId ? `STEP_${nextStepNumber(currentSections)}` : undefined,
      stepName: stepId
        ? `Step ${afterStepIndex >= 0 ? stepOrder + 1 : currentSteps.length + 1}`
        : undefined,
      stepDisplayOrder: stepId ? stepOrder : undefined,
      isRepeatable: false,
      minEntries: 1,
      maxEntries: 1,
      fields: [],
    };
    if (afterStepIndex >= 0) {
      const lastSectionIndex = sections.findLastIndex(
        (section) => (section.stepId ?? section.id) === afterStepId
      );
      sections.splice(lastSectionIndex + 1, 0, newSection);
    }
    const nextSections =
      afterStepIndex >= 0
        ? sections.map((section, index) => ({ ...section, displayOrder: index }))
        : [...sections, newSection];
    const next = { ...formik.values, sections: nextSections };
    // Preserve field dependencies when inserting a step into a saved form.
    if (formik.values.concurrencyStamp) {
      const blocked = getFormBuilderMoveOrderError(formik.values, next);
      if (blocked) {
        shikshaMitraToast.warning({ message: blocked });
        return undefined;
      }
    }
    if (convertingToSteps) formik.setValues({ ...next, layoutType: 1 });
    else formik.setFieldValue('sections', nextSections);
    onSelect(id, null);
    return stepId;
  };
  const addSection = () => {
    const selected = formik.values.sections.find((section) => section.id === selectedSectionId);
    if (!isStepper || !selected) {
      addCanvasUnit();
      return;
    }
    const number = nextSectionNumber(formik.values.sections);
    const step = steps.find((item) =>
      item.sections.some(({ section }) => section.id === selected.id)
    );
    const id = crypto.randomUUID();
    formik.setFieldValue('sections', [
      ...formik.values.sections,
      {
        id,
        code: `SECTION_${number}`,
        name: `Section ${(step?.sections.length ?? 0) + 1}`,
        displayOrder: formik.values.sections.length,
        stepId: step?.id,
        stepCode: step?.code,
        stepName: step?.name,
        stepDisplayOrder: step?.displayOrder,
        stepVisibilityRuleJson: step?.visibilityRuleJson,
        isRepeatable: false,
        minEntries: 1,
        maxEntries: 1,
        fields: [],
      },
    ]);
    onSelect(id, null);
  };
  const addField = (
    fieldType: CreateUpdateAdmissionForm['sections'][number]['fields'][number]['fieldType'],
    systemBinding?: string,
    preset?: AdmissionFieldPreset
  ) => {
    const usedCodes = reserveCodes();
    const academicChoice = getAcademicGroupChoice(systemBinding);
    if (preset?.key === 'class-selector' || academicChoice) {
      const result = addAcademicClassSelector(
        formik.values,
        selectedSectionId,
        inheritedFields,
        academicChoice,
        usedCodes
      );
      if (result.incompatibleSource) {
        shikshaMitraToast.warning({
          message: 'Complete Board, Medium and Class in the source Inquiry form first.',
        });
        return;
      }
      if (result.inheritedField) onSelectInherited?.(result.inheritedField);
      else if (result.sectionId && result.fieldId)
        commitAddedFields(
          result.form.sections,
          result.sectionId,
          result.fieldId,
          result.groupFieldIds
        );
      return;
    }
    const addressChoice = getAddressGroupChoice(systemBinding, preset?.key);
    if (addressChoice) {
      const result = addAddressFieldGroup(
        formik.values,
        selectedSectionId,
        addressChoice,
        systemFields,
        inheritedFields,
        usedCodes
      );
      if (result.incompatibleSource) {
        shikshaMitraToast.warning({
          message: 'Complete Country, State and City in the source Inquiry form first.',
        });
        return;
      }
      if (result.inheritedField) onSelectInherited?.(result.inheritedField);
      else if (result.selected) {
        const section = result.sections.find((item) =>
          item.fields.some((field) => field.id === result.selected?.id)
        );
        if (section)
          commitAddedFields(result.sections, section.id, result.selected.id, result.groupFieldIds);
      }
      return;
    }
    const isClassInterest =
      !systemBinding &&
      preset &&
      isClassInterestQuestion({ code: '', label: preset.label, bindingType: 1 });
    if (isClassInterest) {
      const inheritedAcademic = findAcademicClassSelectorField(inheritedFields, false);
      const inherited =
        inheritedFields.find((field) => field.id === inheritedAcademic?.id) ??
        inheritedFields.find(isClassInterestQuestion);
      if (inherited) {
        shikshaMitraToast.info({
          message: 'Class interested in is already included from Inquiry.',
        });
        onSelectInherited?.(inherited);
        return;
      }
      const existingAcademic = findAcademicClassSelectorField(
        formik.values.sections.flatMap((section) => section.fields),
        false
      );
      const existingSection = formik.values.sections.find((section) =>
        section.fields.some(
          (field) => field.id === existingAcademic?.id || isClassInterestQuestion(field)
        )
      );
      const existing = existingSection?.fields.find(
        (field) => field.id === existingAcademic?.id || isClassInterestQuestion(field)
      );
      if (existing && existingSection) {
        shikshaMitraToast.info({ message: 'Class interested in is already included in the form.' });
        onSelect(existingSection.id, existing.id);
        return;
      }
    }
    if (conflictsWithInquiryDefaultName(formik.values, systemBinding)) {
      shikshaMitraToast.info({
        message: 'The required Student name field already captures the student name.',
      });
      return;
    }
    const inherited =
      systemBinding &&
      inheritedFields.find(
        (field) =>
          field.bindingType === 0 && field.bindingKey?.toLowerCase() === systemBinding.toLowerCase()
      );
    if (inherited) {
      shikshaMitraToast.info({ message: 'This Student field is already included from Inquiry.' });
      onSelectInherited?.(inherited);
      return;
    }
    const existingSection =
      systemBinding &&
      formik.values.sections.find((section) =>
        section.fields.some(
          (field) =>
            field.bindingType === 0 &&
            field.bindingKey?.toLowerCase() === systemBinding.toLowerCase()
        )
      );
    const existingField =
      existingSection &&
      existingSection.fields.find(
        (field) =>
          field.bindingType === 0 &&
          field.bindingKey?.toLowerCase() === systemBinding!.toLowerCase()
      );
    if (existingSection && existingField) {
      shikshaMitraToast.info({ message: 'This Student field is already included in the form.' });
      onSelect(existingSection.id, existingField.id);
      return;
    }
    const selectedIndex = formik.values.sections.findIndex(
      (section) => section.id === selectedSectionId
    );
    const sectionIndex = selectedIndex >= 0 ? selectedIndex : 0;
    const section = formik.values.sections[sectionIndex] ?? {
      id: crypto.randomUUID(),
      code: 'SECTION_1',
      name: 'Student Details',
      displayOrder: 0,
      isRepeatable: false,
      minEntries: 1,
      maxEntries: 1,
      fields: [],
    };
    const metadata = systemFields.find((item) => item.key === systemBinding);
    const field = newField(
      section.id,
      nextFieldOrder(formik.values.sections, usedCodes),
      metadata?.fieldType ?? fieldType,
      preset
    );
    field.displayOrder = nextFieldDisplayOrder(formik.values.sections);
    if (isClassInterest) {
      field.code = 'CLASS_INTERESTED';
      for (let suffix = 2; usedCodes.has(field.code); suffix += 1)
        field.code = `CLASS_INTERESTED_${suffix}`;
      field.bindingKey = field.code;
      field.fieldType = 6;
      field.optionsJson = classInterestOptions;
    }
    if (metadata) {
      field.code = metadata.key.replace(/[^A-Za-z0-9]+/g, '_').toUpperCase();
      field.label = studentFieldLabel(metadata);
      field.bindingType = 0;
      field.bindingKey = metadata.key;
      field.readOnly = metadata.readOnly;
      field.optionsJson = metadata.optionsJson;
      Object.assign(field, configureStudentField(field, metadata));
    }
    const sections = formik.values.sections.length
      ? formik.values.sections.map((item, index) =>
          index === sectionIndex ? { ...item, fields: [...item.fields, field] } : item
        )
      : [{ ...section, fields: [field] }];
    const connected = connectStudentAddressFields(sections.flatMap((item) => item.fields));
    commitAddedFields(
      sections.map((item) => ({
        ...item,
        fields: item.fields.map(
          (itemField) => connected.find((next) => next.id === itemField.id) ?? itemField
        ),
      })),
      section.id,
      field.id
    );
    if (getAddressLocationField(field)) {
      shikshaMitraToast.info({ message: addressOrderMessage });
    }
  };

  const addGroupSection = (name: string, groupFields: AdmissionFormSystemFieldMetadata[]) => {
    const usedBindings = new Set([
      ...inheritedFields
        .filter((field) => field.bindingType === 0 && field.bindingKey)
        .map((field) => field.bindingKey!.toLowerCase()),
      ...formik.values.sections.flatMap((section) =>
        section.fields
          .filter((field) => field.bindingType === 0 && field.bindingKey)
          .map((field) => field.bindingKey!.toLowerCase())
      ),
    ]);
    const availableFields = groupFields.filter(
      (field) =>
        !usedBindings.has(field.key.toLowerCase()) &&
        !conflictsWithInquiryDefaultName(formik.values, field.key)
    );
    if (!availableFields.length) {
      shikshaMitraToast.info({
        message: `All ${name.toLowerCase()} fields are already in the form.`,
      });
      return null;
    }

    const selected = formik.values.sections.find((section) => section.id === selectedSectionId);
    const reuseSelected = selected && selected.fields.length === 0;
    const id = reuseSelected ? selected.id : crypto.randomUUID();
    const selectedStep = steps.find((step) =>
      step.sections.some(({ section }) => section.id === selected?.id)
    );
    const stepId = isStepper ? (selectedStep?.id ?? crypto.randomUUID()) : undefined;
    const fieldOrder = nextFieldDisplayOrder(formik.values.sections);
    const usedCodes = new Set(
      formik.values.sections.flatMap((section) =>
        section.fields.map((field) => field.code.toUpperCase())
      )
    );
    const newFields = availableFields.map((metadata, index) => {
      const field = newField(id, fieldOrder + index, metadata.fieldType);
      const baseCode = metadata.key.replace(/[^A-Za-z0-9]+/g, '_').toUpperCase();
      let code = baseCode;
      let suffix = 2;
      while (usedCodes.has(code)) {
        code = `${baseCode}_${suffix}`;
        suffix += 1;
      }
      usedCodes.add(code);
      field.code = code;
      field.label = studentFieldLabel(metadata);
      field.bindingType = 0;
      field.bindingKey = metadata.key;
      field.readOnly = metadata.readOnly;
      field.optionsJson = metadata.optionsJson;
      return configureStudentField(field, metadata);
    });
    const fields = orderNewAddressFields(newFields);

    const connectedFields = connectStudentAddressFields([
      ...formik.values.sections.flatMap((item) => item.fields),
      ...fields,
    ]);
    const groupFieldsWithDependencies = fields.map(
      (field) => connectedFields.find((item) => item.id === field.id) ?? field
    );
    // Replace generated placeholders; keep meaningful authored titles unchanged.
    const automaticStepName = !selectedStep || /^(?:Step \d+)?$/.test(selectedStep.name.trim());
    const stepName = automaticStepName ? name : selectedStep!.name;
    const groupSection = {
      ...(reuseSelected ? selected : {}),
      id,
      code: reuseSelected ? selected.code : `SECTION_${nextSectionNumber(formik.values.sections)}`,
      name,
      displayOrder: reuseSelected ? selected.displayOrder : formik.values.sections.length,
      stepId,
      stepCode: stepId
        ? (selectedStep?.code ?? `STEP_${nextStepNumber(formik.values.sections)}`)
        : undefined,
      stepName: stepId ? stepName : undefined,
      stepDisplayOrder: stepId ? (selectedStep?.displayOrder ?? steps.length) : undefined,
      stepVisibilityRuleJson: selectedStep?.visibilityRuleJson,
      isRepeatable: reuseSelected ? selected.isRepeatable : false,
      minEntries: reuseSelected ? selected.minEntries : 1,
      maxEntries: reuseSelected ? selected.maxEntries : 1,
      fields: groupFieldsWithDependencies,
    };
    formik.setFieldValue(
      'sections',
      (reuseSelected
        ? formik.values.sections.map((section) => (section.id === id ? groupSection : section))
        : [...formik.values.sections, groupSection]
      ).map((section) =>
        stepId && (section.stepId ?? section.id) === stepId ? { ...section, stepName } : section
      )
    );
    onSelect(id, null);
    const skipped = groupFields.length - availableFields.length;
    const messages: string[] = [];
    if (skipped) {
      messages.push(
        `${skipped} ${skipped === 1 ? 'field was' : 'fields were'} already in the form and skipped.`
      );
    }
    if (fields.some(getAddressLocationField)) messages.push(addressOrderMessage);
    if (messages.length) shikshaMitraToast.info({ message: messages.join(' ') });
    return id;
  };

  const addSectionTemplate = (templateId: AdmissionFormSectionTemplateId) => {
    const result = materializeAdmissionFormSectionTemplate(
      templateId,
      formik.values,
      selectedSectionId,
      reserveCodes()
    );
    result.section.fields = result.section.fields.filter(
      (field) => !conflictsWithInquiryDefaultName(formik.values, field.bindingKey)
    );
    if (!result.section.fields.length) {
      shikshaMitraToast.error({
        message: 'Every linked student field in this section is already present in the form.',
      });
      return;
    }
    formik.setFieldValue('sections', [...formik.values.sections, result.section]);
    reserveCodes([result.section]);
    onSelect(result.section.id, null);
    if (result.skippedSystemBindings.length) {
      shikshaMitraToast.info({
        message: `${result.skippedSystemBindings.length} linked student ${result.skippedSystemBindings.length === 1 ? 'field was' : 'fields were'} skipped because ${result.skippedSystemBindings.length === 1 ? 'it is' : 'they are'} already in the form.`,
      });
    }
  };

  return {
    addCanvasUnit,
    addStep: (afterStepId?: string) => addCanvasUnit(afterStepId, true),
    addSection,
    addField,
    addGroupSection,
    addSectionTemplate,
    systemFieldsQuery,
    selectableSystemFields: systemFields.filter(
      (field) => !conflictsWithInquiryDefaultName(formik.values, field.key)
    ),
  };
}
