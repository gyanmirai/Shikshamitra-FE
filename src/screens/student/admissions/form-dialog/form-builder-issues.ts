import type {
  CreateUpdateAdmissionForm,
  AdmissionFormSystemFieldMetadata,
} from 'src/redux/student/admissions/admission-forms-api';

import { FIELD_TYPES } from './form-dialog-model';
import { parseFieldConfiguration } from './form-field-presets';
import {
  matchRuleChoice,
  getRuleChoiceValues,
  getManualChoiceRuleOptions,
} from './field-choice-options';
import { getAdmissionFormStepGroups } from './form-step-groups';
import { getInquiryFormConfigurationIssues } from '../admission-inquiry-field-bindings';
import {
  isJsonObject,
  parseOptions,
  readRuleReferences,
  findRuleDependencyCycle,
} from './form-builder-issue-utils';
import {
  getBuilderIssueTarget,
  type BuilderIssueTarget,
  getFormikBuilderIssueTarget,
} from './form-builder-issue-navigation';
import {
  addressOrderMessage,
  addressMissingMessage,
  getAddressLocationField,
  getAddressDependencyChecks,
} from './form-address-dependencies';
import {
  isClassInterestQuestion,
  duplicateClassInterestMessage,
  classInterestConfigurationValid,
  classInterestConfigurationMessage,
} from '../admission-class-question';

export type BuilderIssue = { message: string; fieldId?: string; target?: BuilderIssueTarget };
type StudentFieldCatalogue = {
  fields?: AdmissionFormSystemFieldMetadata[];
  isLoading?: boolean;
  isError?: boolean;
};

export function getAddressBuilderIssues(form: CreateUpdateAdmissionForm): BuilderIssue[] {
  const { missing, order } = getAddressDependencyChecks(form);
  const missingIds = new Set(missing.map(({ field }) => field.id));
  const fields = form.sections.flatMap((section) => section.fields);
  const issues = missing.map(({ field, kind }) => ({
    message: addressMissingMessage(
      kind,
      field.label.trim() || (kind === 'city' ? 'City' : 'State')
    ),
    fieldId: field.id,
    target: getBuilderIssueTarget(form, { fieldId: field.id, settingPath: '.validationJson' }),
  }));
  new Set(order.map((issue) => issue.fieldId)).forEach((fieldId) => {
    if (missingIds.has(fieldId)) return;
    const label = fields.find((field) => field.id === fieldId)?.label.trim();
    issues.push({
      message: label
        ? `${addressOrderMessage} Check the position of ${label}.`
        : addressOrderMessage,
      fieldId,
      target: getBuilderIssueTarget(form, { fieldId }),
    });
  });
  return issues;
}

export function getBuilderIssues(
  form: CreateUpdateAdmissionForm,
  catalogue: StudentFieldCatalogue = {}
): BuilderIssue[] {
  const issues: BuilderIssue[] = getInquiryFormConfigurationIssues(form).map((message) => ({
    message,
  }));
  const steps = getAdmissionFormStepGroups(form.sections);
  const inheritedOnly = Boolean(
    form.purpose === 1 && form.inheritance?.enabled && form.inheritance.sources.length
  );
  if (!form.sections.length && !inheritedOnly)
    issues.push({ message: 'Add at least one section.' });
  if (form.layoutType === 1 && steps.length < 2 && !inheritedOnly)
    issues.push({ message: 'Step-by-step forms should have at least two steps.' });
  if (form.layoutType === 1) {
    const stepCodes = new Set<string>();
    steps.forEach((step) => {
      const stepPath = `sections[${step.sections[0].sectionIndex}]`;
      const target = getFormikBuilderIssueTarget(form, `${stepPath}.stepCode`);
      const code = step.code.trim().toUpperCase();
      if (!step.name.trim())
        issues.push({
          message: `Step ${step.displayOrder + 1} needs a name.`,
          target: getFormikBuilderIssueTarget(form, `${stepPath}.stepName`),
        });
      if (!code)
        issues.push({ message: `${step.name || 'Step'} needs its settings reviewed.`, target });
      else if (!/^[A-Z][A-Z0-9_-]*$/.test(code))
        issues.push({ message: `${step.name || 'Step'} has invalid settings.`, target });
      else if (stepCodes.has(code))
        issues.push({ message: `${step.name || 'Step'} has duplicate settings.`, target });
      stepCodes.add(code);
    });
  }
  const sectionCodes = new Set<string>();
  const fieldCodes = new Set<string>();
  const fields = form.sections.flatMap((section) => section.fields);
  fields.filter(isClassInterestQuestion).forEach((field, index) => {
    const message =
      index > 0
        ? duplicateClassInterestMessage
        : !classInterestConfigurationValid(field)
          ? classInterestConfigurationMessage
          : undefined;
    if (message)
      issues.push({
        message,
        fieldId: field.id,
        target: getBuilderIssueTarget(form, {
          fieldId: field.id,
          settingPath: index > 0 ? 'label' : 'optionsJson',
        }),
      });
  });
  const targetForField = (fieldId: string, property: string) => {
    const sectionIndex = form.sections.findIndex((section) =>
      section.fields.some((field) => field.id === fieldId)
    );
    const fieldIndex = form.sections[sectionIndex]?.fields.findIndex(
      (field) => field.id === fieldId
    );
    return getFormikBuilderIssueTarget(
      form,
      `sections[${sectionIndex}].fields[${fieldIndex}].${property}`
    );
  };
  const linkedFields = fields.filter((field) => field.bindingType === 0 && field.fieldType !== 12);
  const writableFullName = linkedFields.find(
    (field) => !field.readOnly && field.bindingKey?.trim().toLowerCase() === 'applicant.name'
  );
  if (
    form.purpose === 1 &&
    writableFullName &&
    linkedFields.some((field) =>
      ['applicant.firstname', 'applicant.middlename', 'applicant.lastname'].includes(
        field.bindingKey?.trim().toLowerCase() ?? ''
      )
    )
  )
    issues.push({
      message:
        'Use either a writable full student name or separate student name fields before publishing.',
      fieldId: writableFullName.id,
      target: targetForField(writableFullName.id, 'bindingKey'),
    });
  const catalogueReady =
    catalogue.fields !== undefined && !catalogue.isLoading && !catalogue.isError;
  if (linkedFields.length && !catalogueReady)
    issues.push({
      message: catalogue.isError
        ? 'Student field connections could not be checked. Reload the form and try again.'
        : 'Student field connections are still being checked.',
    });
  const boundKeys = new Set<string>();
  linkedFields.forEach((field) => {
    const key = field.bindingKey?.toLowerCase();
    if (key && boundKeys.has(key))
      issues.push({
        message: `${field.label || 'Question'} duplicates a linked student field.`,
        fieldId: field.id,
        target: targetForField(field.id, 'bindingKey'),
      });
    if (key) boundKeys.add(key);
    if (!catalogueReady) return;
    const metadata = catalogue.fields!.find((item) => item.key.toLowerCase() === key);
    if (!metadata)
      issues.push({
        message: `${field.label || 'Question'} needs a valid student field connection.`,
        fieldId: field.id,
        target: targetForField(field.id, 'bindingKey'),
      });
    else if (metadata.fieldType !== field.fieldType) {
      const expectedType =
        FIELD_TYPES.find(([, type]) => type === metadata.fieldType)?.[0] ?? 'original answer type';
      issues.push({
        message: `${field.label || 'Question'} is linked to ${metadata.displayName} and must use ${expectedType}. Restore its field type in Basic settings.`,
        fieldId: field.id,
        target: targetForField(field.id, 'fieldType'),
      });
    }
  });
  form.sections.forEach((section, sectionIndex) => {
    const target = getFormikBuilderIssueTarget(form, `sections[${sectionIndex}].code`);
    if (
      !section.fields.length &&
      !(form.purpose === 1 && form.inheritance?.enabled && form.inheritance.sources.length)
    )
      issues.push({
        message: `${section.name || 'Section'} has no fields. Add at least one field before publishing.`,
        target: getBuilderIssueTarget(form, { sectionId: section.id }),
      });
    if (!section.code.trim())
      issues.push({ message: `${section.name || 'Section'} needs its settings reviewed.`, target });
    const sectionCode = section.code.trim().toUpperCase();
    if (section.code.trim() && !/^[A-Z][A-Z0-9_-]*$/.test(sectionCode))
      issues.push({ message: `${section.name || 'Section'} has invalid settings.`, target });
    if (sectionCodes.has(sectionCode))
      issues.push({ message: `${section.name || 'Section'} has duplicate settings.`, target });
    sectionCodes.add(sectionCode);
    section.fields.forEach((field, fieldIndex) => {
      const fieldPath = `sections[${sectionIndex}].fields[${fieldIndex}]`;
      const fieldTarget = (property: string) =>
        getFormikBuilderIssueTarget(form, `${fieldPath}.${property}`);
      const code = field.code.trim().toUpperCase();
      if (!field.code.trim())
        issues.push({
          message: `${field.label || 'Question'} needs its settings reviewed.`,
          fieldId: field.id,
          target: fieldTarget('code'),
        });
      if (field.code.trim() && !/^[A-Z][A-Z0-9_-]*$/.test(code))
        issues.push({
          message: `${field.label || 'Question'} has invalid settings.`,
          fieldId: field.id,
          target: fieldTarget('code'),
        });
      if (fieldCodes.has(code))
        issues.push({
          message: `${field.label || 'Question'} has duplicate settings.`,
          fieldId: field.id,
          target: fieldTarget('code'),
        });
      fieldCodes.add(code);
      if (!field.label.trim())
        issues.push({
          message: 'Add a question label.',
          fieldId: field.id,
          target: fieldTarget('label'),
        });
      if (field.fieldType !== 12 && field.bindingType === 1 && !field.bindingKey?.trim())
        issues.push({
          message: `${field.label || 'Question'} needs a data connection.`,
          fieldId: field.id,
          target: fieldTarget('bindingKey'),
        });
      if (
        (field.fieldType === 6 || field.fieldType === 7 || field.fieldType === 8) &&
        !parseOptions(field.optionsJson)
      )
        issues.push({
          message: `${field.label || 'Question'} requires valid options.`,
          fieldId: field.id,
          target: fieldTarget('optionsJson'),
        });
      if (field.validationJson && !isJsonObject(field.validationJson))
        issues.push({
          message: `${field.label || 'Question'} has invalid validation settings.`,
          fieldId: field.id,
          target: fieldTarget('validationJson'),
        });
    });
  });
  const knownFields = new Map(fields.map((field) => [field.code.toUpperCase(), field]));
  const graph = new Map<string, Set<string>>();
  const checkRule = (
    rule: string | null | undefined,
    label: string,
    kind: string,
    target: BuilderIssueTarget | undefined,
    fieldId?: string
  ): string[] => {
    const parsed = readRuleReferences(rule);
    if (!parsed.valid) {
      issues.push({ message: `${label} has invalid ${kind} settings.`, fieldId, target });
      return [];
    }
    const references = [...new Set(parsed.fields.map((reference) => reference.toUpperCase()))];
    references.forEach((reference) => {
      const source = knownFields.get(reference);
      if (!source)
        issues.push({
          message: `${label} has a rule linked to a missing question.`,
          fieldId,
          target,
        });
      else if ([10, 12].includes(source.fieldType))
        issues.push({
          message: `${label} has a rule linked to ${source.label || 'static text'}, which cannot collect an answer. Choose an answer field.`,
          fieldId,
          target,
        });
    });
    if (
      parsed.conditions.some((condition) => {
        const source = knownFields.get(condition.field.toUpperCase());
        const choices = getManualChoiceRuleOptions(source, condition.operator);
        return (
          choices.length > 0 &&
          [6, 8].includes(source!.fieldType) &&
          getRuleChoiceValues(condition.value, condition.operator).some(
            (value) => !matchRuleChoice(value, choices)
          )
        );
      })
    )
      issues.push({
        message: `${label} has a rule with an answer that is not in the current choices. Choose a current answer.`,
        fieldId,
        target,
      });
    return references.filter((reference) => knownFields.has(reference));
  };
  form.sections.forEach((section, sectionIndex) =>
    checkRule(
      section.visibilityRuleJson,
      section.name || 'Section',
      'visibility rule',
      getFormikBuilderIssueTarget(form, `sections[${sectionIndex}].visibilityRuleJson`)
    )
  );
  if (form.layoutType === 1)
    steps.forEach((step) =>
      checkRule(
        step.visibilityRuleJson,
        step.name || 'Step',
        'visibility rule',
        getFormikBuilderIssueTarget(
          form,
          `sections[${step.sections[0].sectionIndex}].stepVisibilityRuleJson`
        )
      )
    );
  fields.forEach((field) => {
    const dependencies = [
      ...checkRule(
        field.visibilityRuleJson,
        field.label || 'Question',
        'visibility rule',
        targetForField(field.id, 'visibilityRuleJson'),
        field.id
      ),
      ...checkRule(
        field.requiredRuleJson,
        field.label || 'Question',
        'required rule',
        targetForField(field.id, 'requiredRuleJson'),
        field.id
      ),
    ];
    graph.set(field.code.toUpperCase(), new Set(dependencies));
  });
  const cycle = findRuleDependencyCycle(graph);
  const cycleField = cycle && knownFields.get(cycle.code);
  if (cycle && cycleField) {
    issues.push({
      message: `${cycleField.label || 'Question'} is part of a circular rule dependency. Change the dependent conditions before publishing.`,
      fieldId: cycleField.id,
      target: targetForField(
        cycleField.id,
        readRuleReferences(cycleField.visibilityRuleJson).fields.some(
          (reference) => reference.toUpperCase() === cycle.dependency
        )
          ? 'visibilityRuleJson'
          : 'requiredRuleJson'
      ),
    });
  }
  fields.forEach((field) => {
    if (field.fieldType === 12 || getAddressLocationField(field)) return;
    const configuration = parseFieldConfiguration(field.validationJson);
    [configuration.countryField, configuration.stateField]
      .filter(
        (reference): reference is string => typeof reference === 'string' && Boolean(reference)
      )
      .filter((reference) => !knownFields.has(reference.toUpperCase()))
      .forEach((reference) =>
        issues.push({
          message: `${field.label || 'Question'} has a rule linked to a missing question.`,
          fieldId: field.id,
          target: targetForField(field.id, 'validationJson'),
        })
      );
  });
  issues.push(...getAddressBuilderIssues(form));
  return issues.map((issue) => ({
    ...issue,
    target: issue.target ?? getBuilderIssueTarget(form, { fieldId: issue.fieldId }),
  }));
}
