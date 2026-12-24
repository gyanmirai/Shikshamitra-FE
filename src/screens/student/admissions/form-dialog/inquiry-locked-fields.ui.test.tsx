import { Formik } from 'formik';
import { it, vi, expect } from 'vitest';
import { DndContext } from '@dnd-kit/core';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import { FormBuilderProperties } from './form-builder-properties';
import { FormBuilderCanvas } from './components/form-builder-canvas';
import {
  newField,
  getAdmissionFormInitialValues,
  getBlankAdmissionFormInitialValues,
} from './form-dialog-model';

vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden="true" /> }));
vi.mock('src/redux/student/admissions/admission-forms-api', () => ({
  useGetAdmissionFormSystemFieldsQuery: () => ({ data: [], isLoading: false, isError: false }),
}));

function renderLockedCanvas(
  stepper = false,
  settings = false,
  purpose: 0 | 1 = 0,
  saved?: ReturnType<typeof getBlankAdmissionFormInitialValues>
) {
  const form = saved ?? getBlankAdmissionFormInitialValues(purpose);
  form.supportedLanguages = ['en', 'hi'];
  form.layoutType = stepper ? 1 : 0;
  const section = form.sections[0];
  if (!saved) section.fields.push({ ...newField(section.id, 3), label: 'School notes' });
  return render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <DndContext>
        <Formik initialValues={form} onSubmit={() => undefined}>
          {(formik) => (
            <>
              {settings ? (
                <FormBuilderProperties
                  formik={formik}
                  selectedLocation={{ sectionIndex: 0, fieldIndex: 0 }}
                />
              ) : (
                <FormBuilderCanvas
                  formik={formik}
                  selectedSectionId={section.id}
                  selectedFieldId={null}
                  onSelect={vi.fn()}
                  newStepId={null}
                  onNewStepReady={vi.fn()}
                />
              )}
              <output data-testid="form-values">{JSON.stringify(formik.values)}</output>
            </>
          )}
        </Formik>
      </DndContext>
    </ThemeProvider>
  );
}

it('offers Inquiry layout actions while protecting core deletion', async () => {
  renderLockedCanvas();
  const user = userEvent.setup();
  expect(screen.getByRole('button', { name: 'Reorder First name' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Reorder Parent name' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Reorder Parent contact number' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Reorder Student Details' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Edit First name Field' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Edit School notes Field' })).toBeEnabled();
  const menu = screen.getByRole('button', { name: 'Actions For First name field' });
  await user.click(menu);
  expect(screen.getByRole('menuitem', { name: 'Move to' })).toBeEnabled();
  expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveAttribute('aria-disabled', 'true');
  await user.keyboard('{Escape}');
  await user.click(
    screen.getByRole('button', { name: 'More Actions For Student Details Section' })
  );
  expect(screen.getByRole('button', { name: 'Delete Student Details Section' })).toBeDisabled();
});

it('blocks step deletion containing locked fields', async () => {
  renderLockedCanvas(true);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Actions For Student details step' }));
  expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveAttribute('aria-disabled', 'true');
  expect(
    JSON.parse(screen.getByTestId('form-values').textContent!).sections[0].fields
  ).toHaveLength(7);
});

it.each([0, 1] as const)('edits copy for protected fields on form type %s', (purpose) => {
  const form = getBlankAdmissionFormInitialValues(purpose);
  form.defaultLanguage = 'hi';
  renderLockedCanvas(false, true, purpose, form);

  expect(screen.getByRole('combobox', { name: 'Field type' })).toHaveAttribute(
    'aria-disabled',
    'true'
  );
  expect(screen.getByRole('switch', { name: 'Required field' })).toBeDisabled();
  expect(screen.queryByRole('tab', { name: 'Rules' })).toBeNull();
  expect(screen.queryByRole('textbox', { name: 'Default value' })).toBeNull();

  fireEvent.change(screen.getByDisplayValue('First name'), { target: { value: 'Your name' } });
  fireEvent.change(screen.getAllByRole('textbox', { name: 'Field label' })[1], {
    target: { value: 'बच्चे का नाम' },
  });
  fireEvent.change(screen.getAllByRole('textbox', { name: 'Placeholder' })[1], {
    target: { value: 'नाम लिखें' },
  });
  fireEvent.change(screen.getAllByRole('textbox', { name: 'Help text' })[1], {
    target: { value: 'जन्म प्रमाणपत्र के अनुसार' },
  });
  fireEvent.change(screen.getAllByRole('textbox', { name: 'Required / validation message' })[1], {
    target: { value: 'बच्चे का नाम लिखें' },
  });
  const field = JSON.parse(screen.getByTestId('form-values').textContent ?? '{}').sections[0]
    .fields[0];
  expect(field).toMatchObject({
    label: 'Your name',
    bindingKey: 'Applicant.FirstName',
    fieldType: 0,
    required: true,
    translations: {
      hi: {
        label: 'बच्चे का नाम',
        placeholder: 'नाम लिखें',
        helpText: 'जन्म प्रमाणपत्र के अनुसार',
        validationMessage: 'बच्चे का नाम लिखें',
      },
    },
  });
});

it('offers Registration core layout actions while protecting deletion', async () => {
  renderLockedCanvas(false, false, 1);
  const user = userEvent.setup();
  expect(screen.getByRole('button', { name: 'Reorder First name' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Reorder Student Details' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Edit First name Field' })).toBeEnabled();
  await user.click(screen.getByRole('button', { name: 'Actions For First name field' }));
  expect(screen.getByRole('menuitem', { name: 'Move to' })).toBeEnabled();
  expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveAttribute('aria-disabled', 'true');
  await user.keyboard('{Escape}');
  await user.click(
    screen.getByRole('button', { name: 'More Actions For Student Details Section' })
  );
  expect(screen.getByRole('button', { name: 'Delete Student Details Section' })).toBeDisabled();
});

it('retains core ownership after a renamed label is saved and reopened', async () => {
  const user = userEvent.setup();
  const legacy = getBlankAdmissionFormInitialValues(0);
  legacy.sections[0].fields[0].label = 'Child given name';
  const saved = getAdmissionFormInitialValues({
    ...legacy,
    id: 'saved',
    version: 1,
    status: 0,
    sectionCount: 1,
    purpose: 0,
  } as Parameters<typeof getAdmissionFormInitialValues>[0]);
  renderLockedCanvas(false, false, 0, saved);
  expect(screen.getByRole('button', { name: 'Edit Child given name Field' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Reorder Child given name' })).toBeEnabled();
  await user.click(
    screen.getByRole('button', { name: 'More Actions For Student Details Section' })
  );
  expect(screen.getByRole('button', { name: 'Delete Student Details Section' })).toBeDisabled();
});
