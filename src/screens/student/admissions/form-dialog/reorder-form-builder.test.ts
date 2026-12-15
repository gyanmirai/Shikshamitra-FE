import type {
  AdmissionFormField,
  CreateUpdateAdmissionForm,
} from 'src/redux/student/admissions/admission-forms-api';

import { vi, it, expect, describe } from 'vitest';
import { shikshaMitraToast } from 'src/components/toast';

import { getFieldMoveDestinations } from './form-builder-field-move';
import { addAcademicClassSelector } from './academic-class-selector';
import { getInheritanceBuilderValues } from './form-inheritance-model';
import { newField, getBlankAdmissionFormInitialValues } from './form-dialog-model';
import { reorderFormBuilder, getFormBuilderMoveOrderError } from './reorder-form-builder';
import { moveBuilderSection, getSectionMoveDestinations } from './form-builder-section-move';

vi.mock('src/components/toast', () => ({ shikshaMitraToast: { warning: vi.fn() } }));

function makeForm(): CreateUpdateAdmissionForm {
  return {
    name: 'Admission',
    code: 'ADMISSION',
    layoutType: 0,
    fieldsPerRow: 1,
    defaultLanguage: 'en',
    supportedLanguages: ['en'],
    sections: [
      ['first', 'a', 'b', 'c'],
      ['second', 'd'],
    ].map(([sectionId, ...ids], index) => ({
      id: sectionId,
      code: sectionId.toUpperCase(),
      name: sectionId,
      displayOrder: index,
      fields: ids.map((id, order) => ({
        id,
        code: id.toUpperCase(),
        label: id,
        sectionId,
        fieldType: 0,
        bindingType: 1,
        bindingKey: id.toUpperCase(),
        required: false,
        readOnly: false,
        displayOrder: order,
      })),
    })),
  };
}

function move(active: string, over: string | null) {
  const values = makeForm();
  const original = structuredClone(values);
  const setFieldValue = vi.fn().mockResolvedValue(undefined);
  const selectField = vi.fn();
  reorderFormBuilder(
    { active: { id: active }, over: over ? { id: over } : null },
    { values, setFieldValue },
    selectField
  );
  expect(values).toEqual(original);
  const sections = setFieldValue.mock.calls[0]?.[1] as
    CreateUpdateAdmissionForm['sections'] | undefined;
  return { sections, setFieldValue, selectField };
}

function inquiryWithSeparateCoreSections() {
  const values = getBlankAdmissionFormInitialValues(0);
  const student = values.sections[0];
  const parent = {
    id: 'parent',
    code: 'PARENT_DETAILS',
    name: 'Parent details',
    displayOrder: 1,
    fields: student.fields.splice(2).map((field) => ({ ...field, sectionId: 'parent' })),
  };
  values.sections.push(parent);
  return values;
}

describe('form builder reordering', () => {
  it('persists mixed section order and drags questions across ownership boundaries', () => {
    let form = makeForm();
    form.purpose = 1;
    form.inheritance = {
      enabled: true,
      useRegistrationSteps: true,
      sources: [{ inquiryFormDefinitionId: 'inquiry', layouts: [], fieldMappings: [], requiredFieldIdentities: [] }],
    };
    const inquiry = {
      id: 'inquiry-details',
      sourceSectionCode: 'DETAILS',
      code: 'INQ_DETAILS',
      name: 'Inquiry details',
      displayOrder: 0,
      fields: ['left', 'right'].map((id, index) => ({
        ...form.sections[0].fields[0], id, code: id, sectionId: 'inquiry-details', displayOrder: index,
        inheritedFrom: { inquiryFormDefinitionId: 'inquiry', sourceFieldCode: id, fieldIdentity: id },
      })),
    };
    const snapshot = { ...form, sections: [inquiry, ...form.sections] };
    let currentSnapshot = snapshot;
    let emptyInquirySections: CreateUpdateAdmissionForm['sections'] = [];
    const project = (draft: CreateUpdateAdmissionForm) => getInheritanceBuilderValues(
      draft, currentSnapshot, snapshot.sections.slice(1).map((section) => section.id), [],
      { inquiryFormDefinitionId: 'inquiry', emptyInquirySections }
    );
    const drag = (active: string, over: string) => reorderFormBuilder(
      { active: { id: active }, over: { id: over } },
      {
        values: form,
        setFieldValue: vi.fn(async (key, value) => { form = { ...form, [key]: value }; }),
        setValues: vi.fn(async (value) => { form = value as CreateUpdateAdmissionForm; }),
      },
      vi.fn(),
      project
    );

    drag('section:first', 'section:inquiry-details');
    expect(project(form).sections[0].id).toBe('first');
    drag('field:inquiry-details:left', 'field:inquiry-details:right');
    expect(project(form).sections.find(({ id }) => id === 'inquiry-details')?.fields.map(({ id }) => id))
      .toEqual(['right', 'left']);
    drag('field:inquiry-details:left', 'field:first:a');
    expect(project(form).sections[0].fields[0].inheritedFrom?.sourceFieldCode).toBe('left');
    drag('field:first:b', 'section:inquiry-details');
    expect(form.sections[0].fields.find(({ id }) => id === 'b')?.inquirySectionPlacements)
      .toEqual({ inquiry: 'DETAILS' });
    expect(project(form).sections.find(({ id }) => id === 'inquiry-details')?.fields.map(({ id }) => id))
      .toEqual(['right', 'b']);

    drag('field:first:left', 'field:inquiry-details:right');
    drag('field:inquiry-details:b', 'section:first');
    drag('field:first:a', 'field:first:b');
    expect(project(form).sections[0].fields.map(({ id }) => id)).toEqual(['c', 'b', 'a']);

    drag('field:inquiry-details:left', 'section:first');
    drag('field:inquiry-details:right', 'section:first');
    const registrationWithQuestions = project(form).sections[0];
    currentSnapshot = { ...snapshot, sections: [registrationWithQuestions, snapshot.sections[2]] };
    emptyInquirySections = [{ ...inquiry, fields: [] }];
    expect(project(form).sections.find(({ id }) => id === inquiry.id)?.fields).toEqual([]);
    drag('field:first:left', 'section:inquiry-details');
    expect(project(form).sections.find(({ id }) => id === inquiry.id)?.fields.map(({ id }) => id))
      .toEqual(['left']);
    expect(inquiry.fields.map(({ id }) => id)).toEqual(['left', 'right']);
  });

  it.each([
    ['field:first:a', 'field:first:b'],
    ['field:first:b', 'field:first:a'],
    ['section:second', 'section:first'],
  ])('allows Registration core layout changes for %s dropped on %s', (active, over) => {
    const values = makeForm();
    values.purpose = 1;
    values.coreFieldPolicyVersion = 1;
    Object.assign(values.sections[0].fields[0], {
      bindingType: 0,
      bindingKey: 'Applicant.FirstName',
    });
    const setFieldValue = vi.fn();
    reorderFormBuilder(
      { active: { id: active }, over: { id: over } },
      { values, setFieldValue },
      vi.fn()
    );
    expect(setFieldValue).toHaveBeenCalledOnce();
  });

  it('offers Registration move destinations and prevents moving core sections into conditional steps', () => {
    const values = makeForm();
    values.purpose = 1;
    values.layoutType = 1;
    values.coreFieldPolicyVersion = 1;
    const [source, destination] = values.sections;
    const field = source.fields[0];
    Object.assign(field, { bindingType: 0, bindingKey: 'Applicant.FirstName' });
    source.displayOrder = -1;
    source.stepId = 'student';
    destination.stepId = 'family';

    expect(getFieldMoveDestinations(values, values, [field])).toEqual([
      expect.objectContaining({ value: destination.id, reason: '' }),
    ]);
    const sections = moveBuilderSection(values, source.id, 'family');
    const moved = sections?.find(({ id }) => id === source.id);
    expect(moved).toMatchObject({ stepId: 'family', fields: source.fields });
    expect(sections?.map(({ displayOrder }) => displayOrder)).toEqual([0, 1]);
    expect(getFormBuilderMoveOrderError(values, { ...values, sections: sections! })).toBeUndefined();

    destination.stepVisibilityRuleJson = '{}';
    expect(getSectionMoveDestinations(values, source.id)).toEqual([
      expect.objectContaining({ value: 'family', reason: expect.stringContaining('always-visible') }),
    ]);
    expect(moveBuilderSection(values, source.id, 'family')).toBeUndefined();
  });
  it('reorders ordinary fields without resetting sparse system-field positions', () => {
    const values = makeForm();
    values.purpose = 1;
    values.coreFieldPolicyVersion = 1;
    const first = values.sections[0];
    first.fields.forEach((field, index) => {
      field.displayOrder = 10 + index * 2;
    });
    Object.assign(first.fields[0], { bindingType: 0, bindingKey: 'Applicant.FirstName' });
    const setFieldValue = vi.fn();
    reorderFormBuilder(
      { active: { id: 'field:first:c' }, over: { id: 'field:first:b' } },
      { values, setFieldValue },
      vi.fn()
    );
    const sections = setFieldValue.mock.calls[0]?.[1] as CreateUpdateAdmissionForm['sections'];
    expect(sections?.[0].fields.map((field) => [field.id, field.displayOrder])).toEqual([
      ['a', 10],
      ['c', 12],
      ['b', 14],
    ]);
    expect(sections?.[1]).toEqual(values.sections[1]);
  });

  it('keeps Board ahead of Medium when a drag would reverse their order', () => {
    const initial = makeForm();
    const values = addAcademicClassSelector(initial, 'first').form;
    const [board, medium] = values.sections[0].fields.slice(-3);
    const setFieldValue = vi.fn();
    reorderFormBuilder(
      { active: { id: `field:first:${board.id}` }, over: { id: `field:first:${medium.id}` } },
      { values, setFieldValue },
      vi.fn()
    );
    expect(setFieldValue).not.toHaveBeenCalled();
    expect(shikshaMitraToast.warning).toHaveBeenLastCalledWith({
      message: 'Move canceled. Board must come before Medium, and Medium before Class.',
    });
  });
  it('does not move an inherited Inquiry question through a direct reorder request', () => {
    const values = makeForm();
    values.purpose = 1;
    values.sections[0].fields[0].inheritedFrom = {
      inquiryFormDefinitionId: 'inquiry',
      sourceFieldCode: 'SOURCE_A',
      fieldIdentity: 'custom:source-a',
    };
    const setFieldValue = vi.fn();
    reorderFormBuilder(
      { active: { id: 'field:first:a' }, over: { id: 'field:second:d' } },
      { values, setFieldValue },
      vi.fn()
    );
    expect(setFieldValue).not.toHaveBeenCalled();
  });

  it('reorders a core Inquiry identity field within its section', () => {
    const values = getBlankAdmissionFormInitialValues(0);
    const section = values.sections[0];
    const target = newField(section.id, 3);
    section.fields.push(target);
    const setFieldValue = vi.fn();
    const selectField = vi.fn();
    reorderFormBuilder(
      {
        active: { id: `field:${section.id}:${section.fields[0].id}` },
        over: { id: `field:${section.id}:${target.id}` },
      },
      { values, setFieldValue },
      selectField
    );
    expect(setFieldValue).toHaveBeenCalledOnce();
    const sections = setFieldValue.mock.calls[0][1] as CreateUpdateAdmissionForm['sections'];
    expect(sections[0].fields.at(-1)?.id).toBe(section.fields[0].id);
    expect(selectField).toHaveBeenCalledWith(section.id, section.fields[0].id);
  });
  it.each([
    { isRepeatable: true },
    { visibilityRuleJson: '{"field":"X","operator":"isNotEmpty"}' },
    { stepVisibilityRuleJson: '{"field":"X","operator":"isNotEmpty"}' },
  ])('keeps core fields out of inaccessible sections: %o', (settings) => {
    const values = getBlankAdmissionFormInitialValues(0);
    const source = values.sections[0];
    const target = {
      id: 'target',
      code: 'TARGET',
      name: 'Target',
      displayOrder: 1,
      fields: [],
      ...settings,
    };
    values.sections.push(target);
    const setFieldValue = vi.fn();
    reorderFormBuilder(
      {
        active: { id: `field:${source.id}:${source.fields[0].id}` },
        over: { id: 'section:target' },
      },
      { values, setFieldValue },
      vi.fn()
    );
    expect(setFieldValue).not.toHaveBeenCalled();
  });
  it('moves a core field to an empty, always-visible section without changing its settings', () => {
    const values = getBlankAdmissionFormInitialValues(0);
    const source = values.sections[0];
    values.sections.push({
      id: 'target',
      code: 'TARGET',
      name: 'Target',
      displayOrder: 1,
      fields: [],
    });
    const setFieldValue = vi.fn();
    reorderFormBuilder(
      {
        active: { id: `field:${source.id}:${source.fields[0].id}` },
        over: { id: 'section:target' },
      },
      { values, setFieldValue },
      vi.fn()
    );
    expect(setFieldValue).toHaveBeenCalledOnce();
    const sections = setFieldValue.mock.calls[0][1] as CreateUpdateAdmissionForm['sections'];
    expect(sections.find((section) => section.id === 'target')?.fields).toEqual([
      { ...source.fields[0], sectionId: 'target', displayOrder: 0 },
    ]);
    expect(sections.find((section) => section.id === source.id)?.fields).not.toContainEqual(
      source.fields[0]
    );
  });

  it('reorders default Inquiry sections without changing their field membership', () => {
    const values = inquiryWithSeparateCoreSections();
    const [student, parent] = values.sections;
    const setFieldValue = vi.fn();
    reorderFormBuilder(
      { active: { id: `section:${student.id}` }, over: { id: `section:${parent.id}` } },
      { values, setFieldValue },
      vi.fn()
    );
    expect(setFieldValue).toHaveBeenCalledWith('sections', [
      { ...parent, displayOrder: student.displayOrder },
      { ...student, displayOrder: parent.displayOrder },
    ]);
  });

  it('includes safe destinations and disables sections in a conditional step for a core field', () => {
    const values = inquiryWithSeparateCoreSections();
    const [student, parent] = values.sections;
    values.layoutType = 1;
    values.sections.push(
      {
        id: 'conditional-target',
        code: 'TARGET',
        name: 'Target',
        displayOrder: 2,
        stepId: 'conditional-step',
        fields: [],
      },
      {
        id: 'conditional-peer',
        code: 'PEER',
        name: 'Peer',
        displayOrder: 3,
        stepId: 'conditional-step',
        stepVisibilityRuleJson: '{"field":"X","operator":"isNotEmpty"}',
        fields: [],
      }
    );
    const choices = getFieldMoveDestinations(values, values, [student.fields[0]]);
    expect(choices).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ value: parent.id, reason: '' }),
        expect.objectContaining({ value: 'conditional-target', reason: expect.any(String) }),
      ])
    );
    expect(choices.find((choice) => choice.value === 'conditional-target')?.reason).not.toBe('');
  });

  it('does not assign a historical negative core-section slot to another section', () => {
    const values = inquiryWithSeparateCoreSections();
    const [student, parent] = values.sections;
    student.code = 'CORE_DETAILS';
    student.displayOrder = -1;
    const setFieldValue = vi.fn();
    reorderFormBuilder(
      { active: { id: 'section:parent' }, over: { id: `section:${student.id}` } },
      { values, setFieldValue },
      vi.fn()
    );
    expect(setFieldValue).toHaveBeenCalledWith('sections', [
      { ...parent, displayOrder: 0 },
      { ...student, displayOrder: 1 },
    ]);
  });

  it('rejects a move result that drops a core field', () => {
    const values = inquiryWithSeparateCoreSections();
    const [student, parent] = values.sections;
    expect(
      getFormBuilderMoveOrderError(values, {
        ...values,
        sections: [{ ...student, fields: student.fields.slice(1) }, parent],
      })
    ).toBe('System fields cannot be removed.');
  });
  it.each([
    ['a', 'b', ['b', 'a', 'c']],
    ['a', 'c', ['b', 'c', 'a']],
    ['c', 'a', ['c', 'a', 'b']],
  ])('moves field %s to the position of %s', (active, over, expected) => {
    const { sections, selectField } = move(`field:first:${active}`, `field:first:${over}`);
    expect(sections?.[0].fields.map((field) => field.id)).toEqual(expected);
    expect(sections?.[0].fields.map((field) => field.displayOrder)).toEqual([0, 1, 2]);
    expect(selectField).toHaveBeenCalledWith('first', active);
  });

  it('moves a field across sections once and follows it to its destination', () => {
    const { sections, selectField } = move('field:first:b', 'field:second:d');
    expect(sections?.[0].fields.map((field) => field.id)).toEqual(['a', 'c']);
    expect(sections?.[1].fields.map((field) => field.id)).toEqual(['b', 'd']);
    expect(sections?.[1].fields[0].sectionId).toBe('second');
    expect(sections?.[0].fields.map((field) => field.displayOrder)).toEqual([0, 1]);
    expect(sections?.[1].fields.map((field) => field.displayOrder)).toEqual([0, 1]);
    expect(selectField).toHaveBeenCalledWith('second', 'b');
  });

  it('reorders sections without changing their field membership', () => {
    const { sections, selectField } = move('section:first', 'section:second');
    expect(sections?.map((section) => section.id)).toEqual(['second', 'first']);
    expect(sections?.map((section) => section.displayOrder)).toEqual([0, 1]);
    expect(sections?.[1].fields.map((field) => field.id)).toEqual(['a', 'b', 'c']);
    expect(selectField).not.toHaveBeenCalled();
  });

  it.each([0, 1] as const)('rejects new address inversions in layout %s', (layoutType) => {
    const values = makeForm();
    values.layoutType = layoutType;
    const [first, second] = values.sections;
    if (layoutType === 1) {
      Object.assign(first, { stepId: 'earlier', stepDisplayOrder: 0 });
      Object.assign(second, { stepId: 'later', stepDisplayOrder: 1 });
    }
    Object.assign(first.fields[0], {
      bindingType: 0,
      bindingKey: 'Address.Country',
      validationJson: '{"format":"country"}',
    });
    Object.assign(first.fields[1], {
      bindingType: 0,
      bindingKey: 'Address.State',
      validationJson: '{"format":"state","countryField":"A"}',
    });
    Object.assign(second.fields[0], {
      bindingType: 0,
      bindingKey: 'Address.City',
      validationJson: '{"format":"city","countryField":"A","stateField":"B"}',
    });
    const setFieldValue = vi.fn();
    const selectField = vi.fn();
    vi.mocked(shikshaMitraToast.warning).mockClear();
    reorderFormBuilder(
      { active: { id: 'field:first:a' }, over: { id: 'section:second' } },
      { values, setFieldValue },
      selectField
    );
    expect(setFieldValue).not.toHaveBeenCalled();
    expect(selectField).not.toHaveBeenCalled();
    expect(shikshaMitraToast.warning).toHaveBeenCalledWith({
      message: expect.stringMatching(/country must come before state/i),
    });
    expect(first.fields[0].bindingKey).toBe('Address.Country');
  });

  it('allows a drag to repair an existing inversion', () => {
    const values = makeForm();
    const [first] = values.sections;
    Object.assign(first.fields[0], {
      bindingType: 0,
      bindingKey: 'PermanentAddress.State',
      validationJson: '{"format":"state","countryField":"B"}',
    });
    Object.assign(first.fields[1], {
      bindingType: 0,
      bindingKey: 'PermanentAddress.Country',
      validationJson: '{"format":"country"}',
    });
    const setFieldValue = vi.fn();
    reorderFormBuilder(
      { active: { id: 'field:first:b' }, over: { id: 'field:first:a' } },
      { values, setFieldValue },
      vi.fn()
    );
    expect(
      setFieldValue.mock.calls[0][1][0].fields.map((field: AdmissionFormField) => field.id)
    ).toEqual(['b', 'a', 'c']);
  });

  it.each([null, 'field:first:a', 'field:missing:a'])('ignores a drop on %s', (over) => {
    const { setFieldValue, selectField } = move('field:first:a', over);
    expect(setFieldValue).not.toHaveBeenCalled();
    expect(selectField).not.toHaveBeenCalled();
  });
});
