import { it, vi, expect, describe } from 'vitest';

import { getBuilderIssues } from './form-builder-issues';
import { getAdmissionDraftSchema, getAdmissionWizardSchema } from './form-wizard-model';
import { reorderFormBuilder } from './reorder-form-builder';
import { newField, nextFieldOrder, getBlankAdmissionFormInitialValues } from './form-dialog-model';

vi.mock('src/components/toast', () => ({ shikshaMitraToast: { warning: vi.fn() } }));

function draftWithQuestions() {
  const form = getBlankAdmissionFormInitialValues(0);
  const section = form.sections[0];
  const first = { ...newField(section.id, 0), label: 'Question A' };
  const second = { ...newField(section.id, 1), label: 'Question B' };
  section.fields.push(first, second);
  return { form, section, first, second };
}

describe('admission builder regression cases', () => {
  it('avoids recycling deleted persisted custom field codes', () => {
    const { form, section, first, second } = draftWithQuestions();
    section.fields = section.fields.filter((field) => field.id !== first.id);
    expect(nextFieldOrder(form.sections, [first.code])).toBe(2);
    const replacement = newField(section.id, nextFieldOrder(form.sections, [first.code]));
    expect(replacement.code).not.toBe(first.code);
    expect(replacement.code).not.toBe(second.code);
    expect(replacement.fieldIdentity).not.toBe(first.fieldIdentity);
  });

  it('reports a mutual visibility/required-rule dependency before publishing', () => {
    const { form, first, second } = draftWithQuestions();
    first.visibilityRuleJson = JSON.stringify({ field: second.code, operator: 'IsNotEmpty' });
    second.requiredRuleJson = JSON.stringify({ field: first.code, operator: 'IsNotEmpty' });
    expect(getBuilderIssues(form)).toContainEqual(
      expect.objectContaining({
        message: expect.stringMatching(/circular/i),
        fieldId: expect.any(String),
      })
    );
  });

  it('reports static text as an invalid condition source', () => {
    const { form, first, second } = draftWithQuestions();
    second.fieldType = 12;
    first.visibilityRuleJson = JSON.stringify({
      field: second.code,
      operator: 'Equals',
      value: 'Yes',
    });
    expect(getBuilderIssues(form)).toContainEqual(
      expect.objectContaining({
        message: expect.stringMatching(/cannot collect an answer/i),
        fieldId: first.id,
      })
    );
  });

  it('reports a saved manual-choice label instead of its stored code, without rewriting the rule', () => {
    const { form, first, second } = draftWithQuestions();
    second.fieldType = 6;
    second.optionsJson = JSON.stringify([{ value: 'BUS_SERVICE', label: 'Bus service' }]);
    first.visibilityRuleJson = JSON.stringify({
      field: second.code,
      operator: 'Equals',
      value: 'Bus service',
    });
    const savedRule = first.visibilityRuleJson;
    expect(getBuilderIssues(form)).toContainEqual(
      expect.objectContaining({
        message: expect.stringMatching(/not in the current choices/i),
        fieldId: first.id,
      })
    );
    expect(first.visibilityRuleJson).toBe(savedRule);
    first.visibilityRuleJson = JSON.stringify({
      field: second.code,
      operator: 'Equals',
      value: 'bus_service',
    });
    expect(
      getBuilderIssues(form).some((issue) => issue.message.includes('not in the current choices'))
    ).toBe(false);
  });

  it.each([
    '{"field":123,"operator":"Equals","value":"Yes"}',
    '[]',
    '{"conditions":[null],"operator":"ALL"}',
  ])('reports a malformed legacy rule without throwing: %s', (visibilityRuleJson) => {
    const { form, first } = draftWithQuestions();
    first.visibilityRuleJson = visibilityRuleJson;
    expect(getBuilderIssues(form)).toContainEqual(
      expect.objectContaining({
        message: expect.stringMatching(/invalid visibility rule/i),
        fieldId: first.id,
      })
    );
  });

  it('does not drag a Student field into a legacy repeatable section', () => {
    const { form, section, first } = draftWithQuestions();
    first.bindingType = 0;
    first.bindingKey = 'Applicant.BirthPlace';
    form.sections.push({
      ...section,
      id: 'repeat',
      code: 'REPEAT',
      isRepeatable: true,
      fields: [],
    });
    const setFieldValue = vi.fn();
    reorderFormBuilder(
      { active: { id: `field:${section.id}:${first.id}` }, over: { id: 'section:repeat' } },
      { values: form, setFieldValue },
      vi.fn()
    );
    expect(setFieldValue).not.toHaveBeenCalled();
  });

  it('saves an unfinished section while keeping Continue and Publish validation intact', async () => {
    const { form, section } = draftWithQuestions();
    form.name = 'Incomplete inquiry';
    form.sections.push({ ...section, id: 'empty', code: 'EMPTY', fields: [] });
    await expect(getAdmissionDraftSchema().isValid(form)).resolves.toBe(true);
    await expect(getAdmissionWizardSchema(1).isValid(form)).resolves.toBe(false);
    await expect(getAdmissionWizardSchema(2).isValid(form)).resolves.toBe(false);
    await expect(getAdmissionDraftSchema().isValid({ ...form, name: '' })).resolves.toBe(false);
  });
});
