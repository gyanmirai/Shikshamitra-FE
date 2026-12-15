import type { CreateUpdateAdmissionForm } from 'src/redux/student/admissions/admission-forms-api';

import { Formik } from 'formik';
import { useState } from 'react';
import { DndContext } from '@dnd-kit/core';
import { it, vi, expect, describe } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, cleanup, fireEvent } from '@testing-library/react';

import { FormBuilderCanvas } from './form-builder-canvas';
import { getInheritanceBuilderValues } from '../form-inheritance-model';
import { getSystemAdmissionFormTemplate } from '../admission-form-template-catalog';
import {
  newField,
  admissionFormSchema,
  getBlankAdmissionFormInitialValues,
} from '../form-dialog-model';

vi.mock('src/components/iconify', () => ({
  Iconify: ({ icon }: { icon: string }) => <span data-icon={icon} />,
}));

function renderCanvas(onlyBank = false) {
  const template = getSystemAdmissionFormTemplate('student-registration');
  const bank = template.sections.find((section) => section.code === 'BANK_DETAILS')!;
  const retainedSection = template.sections.find((section) => section.stepId !== bank.stepId)!;
  // Exercise step deletion without mounting the full preset again after the active step is removed.
  const initialValues: CreateUpdateAdmissionForm = {
    ...template,
    layoutType: 1,
    sections: onlyBank
      ? [bank]
      : [{ ...retainedSection, fields: retainedSection.fields.slice(0, 1) }, bank],
  };

  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <DndContext>
        <Formik initialValues={initialValues} onSubmit={() => undefined}>
          {(formik) => (
            <>
              <FormBuilderCanvas
                formik={formik}
                selectedSectionId={bank.id}
                selectedFieldId={null}
                onSelect={() => undefined}
                newStepId={null}
                onNewStepReady={() => undefined}
              />
              <output data-testid="section-codes">
                {formik.values.sections.map((section) => section.code).join(',')}
              </output>
            </>
          )}
        </Formik>
      </DndContext>
    </ThemeProvider>
  );
  return { bank, retainedSection };
}

describe('FormBuilderCanvas section deletion', () => {
  it('removes the empty Registration card when its saved fields already appear in the linked layout', async () => {
    const user = userEvent.setup({ delay: null });
    const form = getBlankAdmissionFormInitialValues(1);
    const original = form.sections[0];
    const inquiryId = 'approved-inquiry';
    form.layoutType = 0;
    form.inheritance = {
      enabled: true,
      sources: [{ inquiryFormDefinitionId: inquiryId, layouts: [], fieldMappings: [], requiredFieldIdentities: [] }],
    };
    form.sections = [{ ...original, fields: original.fields.map((field) => ({
      ...field, inquirySectionPlacements: { [inquiryId]: 'INQUIRY_STUDENT' },
    })) }];
    const source = { id: 'inquiry-student', code: 'INQ_STUDENT', sourceSectionCode: 'INQUIRY_STUDENT',
      name: 'Inquiry student details', displayOrder: 0, fields: [{
        ...newField('inquiry-student', 0), label: 'Reference',
        inheritedFrom: { inquiryFormDefinitionId: inquiryId, sourceFieldCode: 'REF', fieldIdentity: 'ref' },
      }] };
    const project = (draft: CreateUpdateAdmissionForm) => getInheritanceBuilderValues(
      draft, { ...form, sections: [source, { ...original, fields: [] }] }, [original.id], [],
      { inquiryFormDefinitionId: inquiryId }
    );
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <DndContext>
          <Formik initialValues={form} onSubmit={() => undefined}>
            {(formik) => (
              <>
                <FormBuilderCanvas
                  formik={formik}
                  effectiveForm={project(formik.values)}
                  projectForm={project}
                  selectedSectionId={original.id}
                  selectedFieldId={null}
                  newStepId={null}
                  onNewStepReady={() => undefined}
                  onSelect={() => undefined}
                />
                <output data-testid="registration-draft">{JSON.stringify(formik.values)}</output>
              </>
            )}
          </Formik>
        </DndContext>
      </ThemeProvider>
    );

    await user.click(screen.getByRole('button', { name: `More Actions For ${original.name} Section` }));
    await user.click(screen.getByRole('button', { name: `Delete ${original.name} Section` }));
    const dialog = screen.getByRole('dialog', { name: 'Remove section from Registration?' });
    expect(within(dialog).queryByRole('combobox')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Remove' }));
    expect(screen.queryByRole('heading', { name: original.name })).not.toBeInTheDocument();
    const draft: CreateUpdateAdmissionForm = JSON.parse(screen.getByTestId('registration-draft').textContent!);
    expect(draft.sections).toEqual(form.sections);
    expect(draft.inheritance?.sources[0].removedEmptyRegistrationSectionCodes).toEqual([original.code]);
    expect(project(draft).sections[0].fields).toHaveLength(original.fields.length + 1);
    expect(project({ ...draft, inheritance: { ...draft.inheritance!, enabled: false } }).sections).toEqual(form.sections);
  });

  it('removes an empty Inquiry section through Registration metadata after a preview refresh', async () => {
    const user = userEvent.setup({ delay: null });
    const form = getBlankAdmissionFormInitialValues(1);
    form.layoutType = 0;
    form.inheritance = {
      enabled: true,
      sources: [{ inquiryFormDefinitionId: 'approved-inquiry', layouts: [], fieldMappings: [], requiredFieldIdentities: [] }],
    };
    const empty = { id: 'inquiry-details', code: 'INQ_SOURCE', sourceSectionCode: 'SOURCE',
      name: 'Inquiry student details', displayOrder: 0, fields: [] };
    const project = (draft: CreateUpdateAdmissionForm) => getInheritanceBuilderValues(
      draft, form, form.sections.map((section) => section.id), [],
      { inquiryFormDefinitionId: 'approved-inquiry', emptyInquirySections: [empty] }
    );
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <DndContext>
          <Formik initialValues={form} onSubmit={() => undefined}>
            {(formik) => (
              <>
                <FormBuilderCanvas
                  formik={formik}
                  effectiveForm={project(formik.values)}
                  selectedSectionId={empty.id}
                  selectedFieldId={null}
                  newStepId={null}
                  onNewStepReady={() => undefined}
                  onSelect={() => undefined}
                />
                <output data-testid="registration-draft">{JSON.stringify(formik.values)}</output>
              </>
            )}
          </Formik>
        </DndContext>
      </ThemeProvider>
    );

    const title = 'Inquiry student details';
    expect(screen.getByRole('heading', { name: title })).toBeVisible();
    await user.click(screen.getByRole('button', { name: `More Actions For ${title} Section` }));
    await user.click(screen.getByRole('button', { name: `Remove ${title} from Registration` }));
    expect(screen.getByRole('dialog', { name: 'Remove section from Registration?' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Remove' }));
    expect(screen.queryByRole('heading', { name: title })).not.toBeInTheDocument();
    const saved = JSON.parse(screen.getByTestId('registration-draft').textContent!);
    expect(saved.sections).toEqual(form.sections);
    expect(saved.inheritance.sources[0].removedEmptySectionCodes).toEqual(['SOURCE']);
  });

  it.each(['another step', 'no destination', 'conditional destination'] as const)(
    'handles deletion of a visually empty section with %s', async (scenario) => {
    const user = userEvent.setup({ delay: null });
    const form = getBlankAdmissionFormInitialValues(1);
    const original = form.sections[0];
    const destination = {
      ...original, id: 'other-section', code: 'OTHER_SECTION', name: 'Other details',
      displayOrder: original.displayOrder + 1, fields: [], stepId: 'other-step', stepName: 'Other step',
      visibilityRuleJson: scenario === 'conditional destination' ? '{"field":"STATUS","value":"active"}' : undefined,
    };
    form.layoutType = 1;
    form.inheritance = { enabled: true, sources: [] };
    form.sections = scenario === 'no destination' ? [original] : [original, destination];
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <DndContext>
          <Formik initialValues={form} onSubmit={() => undefined}>
            {(formik) => (
              <>
                <FormBuilderCanvas
                  formik={formik}
                  effectiveForm={{
                    ...formik.values,
                    sections: formik.values.sections.map((section) =>
                      section.id === original.id ? { ...section, fields: [] } : section
                    ),
                  }}
                  selectedSectionId={original.id}
                  selectedFieldId={null}
                  newStepId={null}
                  onNewStepReady={() => undefined}
                  onSelect={() => undefined}
                />
                <output data-testid="base-draft">{JSON.stringify(formik.values)}</output>
              </>
            )}
          </Formik>
        </DndContext>
      </ThemeProvider>
    );

    await user.click(screen.getByRole('button', { name: 'More Actions For Student Details Section' }));
    await user.click(screen.getByRole('button', { name: 'Delete Student Details Section' }));
    const moveDialog = screen.getByRole('dialog', { name: /Move Fields and Delete Section/ });
    const submit = within(moveDialog).getByRole('button', { name: 'Move and delete' });
    expect(submit).toBeDisabled();
    if (scenario !== 'another step') {
      expect(within(moveDialog).getByText('Add a Registration section to move these saved fields before deleting.')).toBeVisible();
      await user.click(within(moveDialog).getByRole('button', { name: 'Cancel' }));
      expect(JSON.parse(screen.getByTestId('base-draft').textContent!).sections).toEqual(form.sections);
      expect(screen.queryByRole('heading', { name: 'Registration details' })).not.toBeInTheDocument();
      return;
    }
    await user.click(within(moveDialog).getByRole('combobox', { name: /Destination section/ }));
    await user.click(screen.getByRole('option', { name: 'Other details' }));
    await user.click(submit);
    const saved = JSON.parse(screen.getByTestId('base-draft').textContent!);
    expect(saved.sections).toHaveLength(1);
    expect(saved.sections[0].id).toBe(destination.id);
    expect(saved.sections[0].fields.map(({ id }: { id: string }) => id)).toEqual(
      original.fields.map(({ id }) => id)
    );
  }, 15000);

  it('removes Bank Details even when it is the only section in its step', async () => {
    const user = userEvent.setup();
    const { bank, retainedSection } = renderCanvas();
    const steps = screen.getByRole('navigation', { name: 'Form Steps' });
    const bankStepName = bank.stepName ?? bank.name;
    const retainedStepName = retainedSection.stepName ?? retainedSection.name;

    expect(within(steps).getByRole('button', { name: bankStepName })).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'More Actions For Bank Details Section' }));
    await user.click(screen.getByRole('button', { name: 'Delete Bank Details Section' }));
    expect(screen.getByText(/a step is removed if it has no sections left/i)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Delete' }));

    expect(screen.getByTestId('section-codes')).not.toHaveTextContent('BANK_DETAILS');
    expect(screen.getByTestId('section-codes').textContent).not.toBe('');
    expect(screen.getByTestId('section-codes')).toHaveTextContent(retainedSection.code);
    expect(within(steps).queryByRole('button', { name: bankStepName })).not.toBeInTheDocument();
    expect(within(steps).getByRole('button', { name: retainedStepName })).toBeVisible();
  });

  it('allows an empty draft while still requiring a section before save', async () => {
    const user = userEvent.setup();
    renderCanvas(true);

    await user.click(screen.getByRole('button', { name: 'More Actions For Bank Details Section' }));
    await user.click(screen.getByRole('button', { name: 'Delete Bank Details Section' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));

    expect(screen.getByTestId('section-codes').textContent).toBe('');
    expect(screen.getByText(/This draft has no Sections/i)).toBeVisible();
    await expect(
      admissionFormSchema.validate({
        ...getSystemAdmissionFormTemplate('student-registration'),
        sections: [],
      })
    ).rejects.toThrow('Add at least one section');
  });
});

function renderCombinedCanvas(
  layoutType: 0 | 1,
  effectiveLayout = layoutType,
  saved?: CreateUpdateAdmissionForm,
  includeProtectedFields = false
) {
  const base = saved ?? { ...getBlankAdmissionFormInitialValues(1), inheritance: undefined };
  const baseField = { ...newField(base.sections[0].id, 0), label: 'Registration question' };
  if (!base.sections[0].fields.length) base.sections[0].fields = [baseField];
  if (includeProtectedFields) {
    base.sections[0].fields.push({
      ...newField(base.sections[0].id, 1),
      code: 'DATE_OF_BIRTH',
      label: 'Date of birth',
      bindingType: 0,
      bindingKey: 'Applicant.DateOfBirth',
    });
  }
  base.layoutType = layoutType;
  base.fieldsPerRow = 3;
  const sources = ['Student questions', 'Family questions'].map((name, index) => {
    const id = `source-section-${index}`;
    const field = {
      ...newField(id, index),
      label: `Inquiry question ${index + 1}`,
      ...(includeProtectedFields && index === 1
        ? { bindingType: 0 as const, bindingKey: 'Guardian.Email' }
        : {}),
      inheritedFrom: {
        inquiryFormDefinitionId: 'inquiry-a',
        sourceFieldCode: `SOURCE_${index}`,
        fieldIdentity: `custom:source-${index}`,
      },
    };
    return {
      id,
      code: `INQ_SOURCE_${index}`,
      sourceSectionCode: `SOURCE_${index}`,
      name,
      displayOrder: index,
      stepId: 'source-step',
      stepCode: 'SOURCE_STEP',
      stepName: 'Inquiry step',
      stepDisplayOrder: 0,
      fields: [field],
    };
  });
  function CombinedCanvas() {
    const [selected, select] = useState(sources[0].id);
    return (
      <Formik initialValues={base} onSubmit={() => undefined}>
        {(formik) => {
          const project = (values: CreateUpdateAdmissionForm) =>
            getInheritanceBuilderValues(values, {
              ...values,
              layoutType: effectiveLayout,
              sections: [
                ...sources,
                ...values.sections.map((section) => ({
                  ...section,
                  displayOrder: section.displayOrder + sources.length,
                  stepDisplayOrder: values.inheritance?.useRegistrationSteps
                    ? section.stepDisplayOrder
                    : 1,
                })),
              ],
            });
          return (
            <>
              <FormBuilderCanvas
                formik={formik}
                effectiveForm={project(formik.values)}
                projectForm={project}
                selectedSectionId={selected}
                selectedFieldId={null}
                onSelect={(id) => select(id)}
                newStepId={null}
                onNewStepReady={() => undefined}
              />
              <output data-testid="base-draft">{JSON.stringify(formik.values)}</output>
            </>
          );
        }}
      </Formik>
    );
  }
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <DndContext>
        <CombinedCanvas />
      </DndContext>
    </ThemeProvider>
  );
  return { base, sources };
}

describe('combined Inquiry and Registration canvas', () => {
  it('moves a Registration field into a reused section and keeps it editable', async () => {
    const user = userEvent.setup({ delay: null });
    const initial = getBlankAdmissionFormInitialValues(1);
    const section = initial.sections[0];
    section.fields.push({
      ...newField(section.id, section.fields.length),
      label: 'Disability details',
    });
    initial.inheritance = {
      enabled: true,
      useRegistrationSteps: true,
      sources: [
        {
          inquiryFormDefinitionId: 'inquiry-a',
          requiredFieldIdentities: [],
          fieldMappings: [],
          layouts: [],
        },
      ],
    };
    renderCombinedCanvas(1, 1, initial);

    await user.click(screen.getByRole('button', { name: /actions for disability details field/i }));
    await user.click(screen.getByRole('menuitem', { name: 'Move to' }));
    await user.click(screen.getByRole('combobox', { name: 'Destination section' }));
    await user.click(screen.getByRole('option', { name: 'Student questions' }));
    await user.click(screen.getByRole('button', { name: 'Move field' }));

    const saved = JSON.parse(screen.getByTestId('base-draft').textContent!);
    expect(
      saved.sections[0].fields.find(
        (field: { label: string }) => field.label === 'Disability details'
      )
    ).toMatchObject({ inquirySectionPlacements: { 'inquiry-a': 'SOURCE_0' } });
    const reused = screen.getByRole('region', { name: 'Student questions Questions From Inquiry' });
    expect(
      within(reused).getByRole('button', { name: 'Edit Disability details Field' })
    ).toBeVisible();
    expect(screen.getAllByText('Disability details')).toHaveLength(1);

    cleanup();
    renderCombinedCanvas(1, 1, saved);
    const reopened = screen.getByRole('region', {
      name: 'Student questions Questions From Inquiry',
    });
    expect(
      within(reopened).getByRole('button', { name: 'Edit Disability details Field' })
    ).toBeVisible();
    expect(
      within(reopened).getByRole('button', { name: 'View Inquiry question 1 Field' })
    ).toBeVisible();
    await user.click(
      within(reopened).getByRole('button', { name: /actions for disability details field/i })
    );
    await user.click(screen.getByRole('menuitem', { name: 'Move to' }));
    await user.click(screen.getByRole('combobox', { name: 'Destination section' }));
    await user.click(screen.getByRole('option', { name: 'Student Details' }));
    await user.click(screen.getByRole('button', { name: 'Move field' }));
    expect(within(reopened).queryByText('Disability details')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit Disability details Field' })).toBeVisible();
  }, 12000);

  it('moves a reused section with core fields while preserving the authored core field positions', async () => {
    const user = userEvent.setup({ delay: null });
    const initial = getBlankAdmissionFormInitialValues(1);
    initial.sections.push({
      ...initial.sections[0],
      id: 'family',
      code: 'FAMILY',
      name: 'Family details',
      stepId: 'family-step',
      stepCode: 'FAMILY',
      stepName: 'Family',
      stepDisplayOrder: 1,
      displayOrder: 1,
      fields: [newField('family', 0)],
    });
    initial.inheritance = {
      enabled: true,
      useRegistrationSteps: true,
      sources: [
        {
          inquiryFormDefinitionId: 'inquiry-a',
          requiredFieldIdentities: [],
          fieldMappings: [],
          layouts: [],
        },
      ],
    };
    renderCombinedCanvas(1, 1, initial, true);
    const original = JSON.parse(screen.getByTestId('base-draft').textContent!);

    await user.click(screen.getByRole('button', { name: 'Move Family questions to another step' }));
    await user.click(screen.getByRole('combobox', { name: 'Destination step' }));
    await user.click(screen.getByRole('option', { name: 'Step 2 · Family' }));
    await user.click(screen.getByRole('button', { name: 'Move section' }));

    const headings = screen.getAllByRole('heading').map((heading) => heading.textContent);
    expect(headings.indexOf('Family details')).toBeLessThan(headings.indexOf('Family questions'));
    expect(screen.getByRole('button', { name: 'View Inquiry question 2 Field' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Student questions' })).not.toBeInTheDocument();
    const saved = JSON.parse(screen.getByTestId('base-draft').textContent!);
    expect(saved.sections).toEqual(original.sections);
    expect(saved.inheritance.sources[0].sectionPlacements).toEqual([
      { sourceSectionCode: 'SOURCE_1', targetStepCode: 'FAMILY' },
    ]);
  });
  it('keeps the first Registration step editable with locked Inquiry sections inside it', async () => {
    const user = userEvent.setup({ delay: null });
    const initial = {
      ...getBlankAdmissionFormInitialValues(1),
      inheritance: { enabled: true, useRegistrationSteps: true, sources: [] },
    };
    renderCombinedCanvas(1, 1, initial);

    const steps = screen.getByRole('navigation', { name: 'Form Steps' });
    expect(within(steps).queryByRole('button', { name: 'Inquiry step' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Student questions' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Student Details' })).toBeVisible();
    expect(screen.queryByRole('button', { name: /Reorder Inquiry question/ })).toBeNull();

    await user.click(
      within(steps).getByRole('button', { name: 'Actions For Student details step' })
    );
    await user.click(screen.getByRole('menuitem', { name: 'Edit' }));
    const heading = screen.getByRole('textbox', { name: 'Step Heading' });
    fireEvent.change(heading, { target: { value: 'All student details' } });
    await user.click(screen.getByRole('button', { name: 'Finish Editing Step Heading' }));

    expect(within(steps).getByRole('button', { name: 'All student details' })).toBeVisible();
    expect(JSON.parse(screen.getByTestId('base-draft').textContent!)).toMatchObject({
      inheritance: initial.inheritance,
      sections: [{ stepName: 'All student details' }],
    });
  });
  it('renames a reused Inquiry step, keeps its fields locked and restores the title on reopen', async () => {
    const user = userEvent.setup({ delay: null });
    const initial = getBlankAdmissionFormInitialValues(1);
    initial.inheritance = {
      enabled: true,
      sources: [
        {
          inquiryFormDefinitionId: 'inquiry-a',
          requiredFieldIdentities: [],
          fieldMappings: [],
          layouts: [],
        },
      ],
    };
    const { sources } = renderCombinedCanvas(1, 1, initial);
    await user.click(screen.getByRole('button', { name: 'Actions For Inquiry step step' }));
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    await user.click(screen.getByRole('menuitem', { name: 'Edit' }));
    const heading = screen.getByRole('textbox', { name: 'Step Heading' });
    await user.clear(heading);
    await user.type(heading, 'Student Information');
    await user.click(screen.getByRole('button', { name: 'Finish Editing Step Heading' }));
    const saved = JSON.parse(screen.getByTestId('base-draft').textContent!);
    expect(saved.inheritance.sources[0].stepNames.SOURCE_STEP).toBe('Student Information');
    expect(saved.sections).toHaveLength(1);
    expect(sources[0].stepName).toBe('Inquiry step');
    expect(screen.getAllByRole('button', { name: /Reorder Inquiry question/ })).toHaveLength(2);
    cleanup();
    renderCombinedCanvas(1, 1, saved);
    expect(screen.getByRole('button', { name: 'Student Information' })).toBeVisible();
  });
  it('uses the selected Inquiry stepper even when the Registration draft is single-page', () => {
    renderCombinedCanvas(0, 1);
    const navigation = screen.getByRole('navigation', { name: 'Form Steps' });
    expect(within(navigation).getByRole('button', { name: 'Inquiry step' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Student questions' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Family questions' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Student Details' })).not.toBeInTheDocument();
    expect(JSON.parse(screen.getByTestId('base-draft').textContent!).layoutType).toBe(0);
  });
  it('preserves multiple source sections and locks their definitions without copying them into the base draft', async () => {
    const user = userEvent.setup();
    const { base } = renderCombinedCanvas(0);
    expect(screen.getByRole('heading', { name: 'Student questions' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Family questions' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'View Inquiry question 1 Field' })).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Reorder Inquiry question 1' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Edit Student questions section' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Delete Family questions section' })
    ).not.toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'More Actions For Student Details Section' })
    );
    await user.click(screen.getByRole('button', { name: 'Edit Student Details Section' }));
    const heading = screen.getByRole('textbox', { name: 'Section Heading' });
    fireEvent.change(heading, { target: { value: 'Registration details' } });
    await user.keyboard('{Enter}');
    const saved = JSON.parse(screen.getByTestId('base-draft').textContent!);
    expect(saved.sections).toHaveLength(1);
    expect(saved.sections[0]).toEqual({ ...base.sections[0], name: 'Registration details' });
  });

  it('navigates source steps with their original section grouping alongside Registration steps', async () => {
    const user = userEvent.setup();
    renderCombinedCanvas(1);
    const navigation = screen.getByRole('navigation', { name: 'Form Steps' });
    expect(within(navigation).getByRole('button', { name: 'Inquiry step' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Student questions' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Family questions' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Student Details' })).not.toBeInTheDocument();
    expect(
      within(navigation).queryByRole('button', { name: 'Actions For Inquiry step step' })
    ).not.toBeInTheDocument();
    await user.click(within(navigation).getByRole('button', { name: 'Student details' }));
    expect(screen.getByRole('heading', { name: 'Student Details' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Family questions' })).not.toBeInTheDocument();
    expect(JSON.parse(screen.getByTestId('base-draft').textContent!).sections).toHaveLength(1);
  });
});
