import type { CreateUpdateAdmissionForm } from 'src/redux/student/admissions/admission-forms-api';

import { Formik } from 'formik';
import { it, vi, expect } from 'vitest';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithProviders } from 'src/test/test-utils';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import { FormBuilderSections } from './form-builder-sections';
import { newField, getBlankAdmissionFormInitialValues } from './form-dialog-model';
import { getNewAdmissionFormInitialValues } from './admission-form-template-catalog';

vi.mock('src/components/iconify', () => ({
  Iconify: ({ icon }: { icon: string }) => <svg aria-hidden="true" data-icon={icon} />,
}));
vi.mock('src/redux/student/admissions/admission-forms-api', () => ({
  useGetAdmissionFormSystemFieldsQuery: () => ({
    data: [],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useGetAdmissionFormDataSourcesQuery: () => ({ data: [] }),
}));

it('keeps settings above the builder dialog and its select menus above the settings drawer', async () => {
  const user = userEvent.setup({ delay: null });
  const theme = createTheme(defaultSettings);
  const form = getBlankAdmissionFormInitialValues();
  const section = form.sections[0];
  section.fields = [
    { ...newField(section.id!, 0, 0), code: 'NAME', label: 'Student name' },
    { ...newField(section.id!, 1, 5), code: 'DOB', label: 'Date of birth' },
  ];
  renderWithProviders(
    <ThemeProvider theme={theme}>
      <Dialog open aria-labelledby="visibility-builder-title">
        <DialogTitle id="visibility-builder-title">Form builder</DialogTitle>
        <Formik initialValues={form} onSubmit={() => undefined}>
          {(formik) => <FormBuilderSections formik={formik} />}
        </Formik>
      </Dialog>
    </ThemeProvider>
  );
  await user.click(screen.getByRole('button', { name: 'Edit Student name Field' }));
  await user.click(screen.getByRole('tab', { name: 'Rules' }));
  await user.click(screen.getByRole('combobox', { name: /Show field when/ }));
  const option = screen.getByRole('option', { name: 'Date of birth' });
  const menu = option.closest('.MuiMenu-root')!;
  const drawer = document.querySelector('.MuiDrawer-root')!;
  expect(Number(getComputedStyle(drawer).zIndex)).toBeGreaterThanOrEqual(theme.zIndex.modal);
  expect(Number(getComputedStyle(menu).zIndex)).toBeGreaterThanOrEqual(
    Number(getComputedStyle(drawer).zIndex)
  );
  expect(drawer.compareDocumentPosition(menu)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  await user.click(option);
  expect(screen.getByRole('combobox', { name: /Show field when/ })).toHaveTextContent(
    'Date of birth'
  );
  await user.click(screen.getByRole('combobox', { name: 'Condition' }));
  await user.click(screen.getByRole('option', { name: 'is not empty' }));
  expect(screen.queryByRole('textbox', { name: 'Answer to match' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Clear Condition' }));
  await user.click(screen.getByRole('tab', { name: 'Basic' }));
  await user.click(screen.getByRole('combobox', { name: 'Field type' }));
  await user.click(screen.getByRole('option', { name: 'Textarea' }));
  expect(screen.getByRole('combobox', { name: 'Field type' })).toHaveTextContent('Textarea');
  const done = screen.getByRole('button', { name: 'Done' });
  expect(done.querySelector('[data-icon="hugeicons:tick-01"]')).toBeVisible();
  await user.click(done);
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Close Field Settings' })).not.toBeInTheDocument()
  );
  expect(screen.getByRole('dialog', { name: 'Form builder' })).toBeVisible();
}, 15000);

it('rejects a blank locked field label and retains the last valid copy if the editor is closed', async () => {
  const draft: CreateUpdateAdmissionForm = getNewAdmissionFormInitialValues(0);
  const section = draft.sections.find((item) =>
    item.fields.some((field) => field.label === 'First name')
  )!;
  draft.sections = [
    { ...section, fields: section.fields.filter((field) => field.label === 'First name') },
  ];
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <Formik initialValues={draft} onSubmit={() => undefined}>
        {(formik) => <FormBuilderSections formik={formik} />}
      </Formik>
    </ThemeProvider>
  );

  fireEvent.click(screen.getByRole('button', { name: 'Edit First name Field' }));
  const label = await screen.findByRole('textbox', { name: 'Field label' });
  fireEvent.change(label, { target: { value: '   ' } });
  expect(label).toHaveAccessibleDescription('Field label is required');
  expect(screen.getByRole('button', { name: 'Done' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Close Field Settings' }));
  expect(screen.getByRole('dialog', { name: 'Discard Unsaved Changes?' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
  expect(label).toHaveValue('   ');
  fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
  fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
  await waitFor(() =>
    expect(screen.queryByRole('textbox', { name: 'Field label' })).not.toBeInTheDocument()
  );
  expect(await screen.findByRole('button', { name: 'Edit First name Field' })).toBeVisible();

  fireEvent.click(await screen.findByRole('button', { name: 'Edit First name Field' }));
  const reopenedLabel = await screen.findByRole('textbox', { name: 'Field label' });
  expect(reopenedLabel).toHaveValue('First name');
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(
    screen.queryByRole('dialog', { name: 'Discard Unsaved Changes?' })
  ).not.toBeInTheDocument();
  await waitFor(() =>
    expect(screen.queryByRole('textbox', { name: 'Field label' })).not.toBeInTheDocument()
  );
  fireEvent.click(screen.getByRole('button', { name: 'Edit First name Field' }));
  const changedLabel = await screen.findByRole('textbox', { name: 'Field label' });
  fireEvent.change(changedLabel, { target: { value: 'Discarded name' } });
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Edit First name Field' })).toBeVisible()
  );
  fireEvent.click(screen.getByRole('button', { name: 'Edit First name Field' }));
  const finalLabel = await screen.findByRole('textbox', { name: 'Field label' });
  expect(finalLabel).toHaveValue('First name');
  fireEvent.change(finalLabel, { target: { value: 'Given name' } });
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  expect(await screen.findByRole('button', { name: 'Edit Given name Field' })).toBeVisible();
}, 45000);
