import type { ReactNode } from 'react';
import type { FormikProps } from 'formik';
import type {
  AdmissionForm,
  CreateUpdateAdmissionForm,
} from 'src/redux/student/admissions/admission-forms-api';

import { vi, it, expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen, within, waitFor } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import { AdmissionFormDialog } from './admission-form-dialog';
import { getBlankAdmissionFormInitialValues } from './form-dialog/form-dialog-model';

const dispatch = vi.hoisted(() => vi.fn());
const formNameAvailability = vi.hoisted(() => ({
  trigger: vi.fn(({ name }: { name: string }) => ({
    unwrap: async () => ({
      isAvailable: name.trim().toLowerCase() !== 'main reg form stage 8th',
      message:
        name.trim().toLowerCase() === 'main reg form stage 8th'
          ? "A form named 'MAIN REG form Stage 8th' already exists in Current forms. Use a different name or create a new version of the existing form."
          : undefined,
    }),
  })),
}));
vi.mock('react-redux', () => ({
  useDispatch: () => dispatch,
  useSelector: (selector: (state: unknown) => unknown) =>
    selector({ confirmPopup: { isChanges: false } }),
}));
vi.mock('src/redux/student/admissions/admission-forms-api', () => ({
  useLazyCheckAdmissionFormNameQuery: () => [formNameAvailability.trigger],
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
// Keep the real dialog, details, Formik and stepper; isolate field-library API reads.
vi.mock('./form-dialog/form-builder-sections', () => ({
  FormBuilderSections: ({
    footer,
    formik,
  }: {
    footer?: ReactNode;
    formik: FormikProps<CreateUpdateAdmissionForm>;
  }) => (
    <>
      <h2>Build fields</h2>
      <button
        type="button"
        onClick={() =>
          formik.setFieldValue('sections', [
            ...formik.values.sections,
            {
              id: 'unfinished',
              code: 'UNFINISHED',
              name: 'Unfinished section',
              displayOrder: 99,
              fields: [],
            },
          ])
        }
      >
        Add unfinished section
      </button>
      {footer}
    </>
  ),
}));
vi.mock('./form-dialog/components/form-builder-review', () => ({
  FormBuilderReview: () => <h2>Review draft</h2>,
}));
vi.mock('./form-dialog/components/form-builder-print-layout', () => ({
  FormBuilderPrintLayout: ({ formik }: { formik: FormikProps<CreateUpdateAdmissionForm> }) => (
    <>
      <h2>Print layout preview</h2>
      <label htmlFor="print-photo">
        Show student photo
        <input
          id="print-photo"
          type="checkbox"
          checked={formik.values.printSettings?.showPhoto ?? true}
          onChange={(event) =>
            formik.setFieldValue('printSettings.showPhoto', event.target.checked)
          }
        />
      </label>
      <button type="button" onClick={() => formik.setFieldValue('name', '')}>
        Clear earlier required name
      </button>
    </>
  ),
}));

async function clickContinue(user: { click: (element: HTMLElement) => Promise<void> }) {
  const button = screen.getByRole('button', { name: 'Continue' });
  await waitFor(() => expect(button).toBeEnabled());
  await user.click(button);
}

it('saves a draft from Build form with an unfinished section without advancing or publishing', async () => {
  const user = userEvent.setup();
  const onSave = vi.fn().mockResolvedValue(undefined);
  const onPublishNow = vi.fn();
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AdmissionFormDialog
        open
        initialPurpose={0}
        saving={false}
        onClose={vi.fn()}
        onSave={onSave}
        onPublishNow={onPublishNow}
      />
    </ThemeProvider>
  );
  await user.click(screen.getByRole('textbox', { name: 'Form Name *' }));
  await user.paste('Incomplete inquiry test');
  await clickContinue(user);
  await screen.findByRole('heading', { name: 'Build fields' });
  await user.click(screen.getByRole('button', { name: 'Add unfinished section' }));
  await user.click(screen.getByRole('button', { name: 'Continue' }));
  expect(screen.getByRole('heading', { name: 'Build fields' })).toBeVisible();
  expect(onSave).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Draft' }));
  await waitFor(() =>
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        sections: expect.arrayContaining([
          expect.objectContaining({ id: 'unfinished', fields: [] }),
        ]),
      })
    )
  );
  expect(onPublishNow).not.toHaveBeenCalled();
});

it.each([
  { purpose: 0, title: 'Edit Inquiry Form' },
  { purpose: 1, title: 'Edit Registration Form' },
] as const)(
  'opens $title in the full-screen editor while details load',
  async ({ purpose, title }) => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const props = {
      editingId: 'form',
      initialPurpose: purpose,
      saving: false,
      onClose,
      onSave: vi.fn(),
      onPublishNow: vi.fn(),
    };
    const theme = createTheme(defaultSettings);
    const { rerender } = render(
      <ThemeProvider theme={theme}>
        <AdmissionFormDialog open {...props} />
      </ThemeProvider>
    );

    const editor = screen.getByRole('dialog', { name: title });
    expect(editor).toHaveClass('MuiDialog-paperFullScreen');
    expect(screen.getByRole('status', { name: 'Loading form details' })).toHaveAttribute(
      'aria-busy',
      'true'
    );
    expect(editor.querySelector('.MuiSkeleton-rounded')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Form Name *' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'close' }));
    expect(onClose).toHaveBeenCalledOnce();

    const editing = {
      ...getBlankAdmissionFormInitialValues(purpose),
      id: 'form',
      name: 'Latest form',
      version: 1,
      status: 0,
      concurrencyStamp: 'fresh',
    } as AdmissionForm;
    rerender(
      <ThemeProvider theme={theme}>
        <AdmissionFormDialog open editing={editing} {...props} />
      </ThemeProvider>
    );

    expect(screen.getByRole('dialog', { name: title })).toHaveClass('MuiDialog-paperFullScreen');
    expect(screen.queryByRole('status', { name: 'Loading form details' })).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Form Name *' })).toHaveValue('Latest form');
  }
);

it('keeps the form draft on Keep editing and discards only after an explicit styled decision', async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AdmissionFormDialog
        open
        saving={false}
        onClose={onClose}
        onSave={vi.fn()}
        onPublishNow={vi.fn()}
      />
    </ThemeProvider>
  );
  await user.click(screen.getByRole('textbox', { name: 'Form Name *' }));
  await user.paste('Unsaved registration');
  await user.click(screen.getByRole('button', { name: 'close' }));
  expect(await screen.findByText('Discard Unsaved Changes?')).toBeVisible();
  expect(onClose).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Keep editing' }));
  expect(screen.getByRole('textbox', { name: 'Form Name *' })).toHaveValue('Unsaved registration');
  await user.click(screen.getByRole('button', { name: 'close' }));
  await user.click(screen.getByRole('button', { name: 'Discard' }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('shows duplicate-name guidance on Form details and blocks continuing or saving', async () => {
  const user = userEvent.setup();
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AdmissionFormDialog
        open
        initialPurpose={1}
        saving={false}
        onClose={vi.fn()}
        onSave={vi.fn()}
        onPublishNow={vi.fn()}
      />
    </ThemeProvider>
  );

  const name = screen.getByRole('textbox', { name: 'Form Name *' });
  await user.clear(name);
  await user.paste('MAIN REG form Stage 8th');

  expect(await screen.findByText('This form name is already in use.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Draft' })).toBeDisabled();
  await user.clear(name);
  await user.paste('New registration form');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled());
  expect(screen.queryByText('This form name is already in use.')).not.toBeInTheDocument();
});

it('explains both required language fields after clearing and focuses Applicant Languages on Continue', async () => {
  const user = userEvent.setup({ delay: null });
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AdmissionFormDialog
        open
        initialPurpose={0}
        saving={false}
        onClose={vi.fn()}
        onSave={vi.fn()}
        onPublishNow={vi.fn()}
      />
    </ThemeProvider>
  );

  const languages = screen.getByRole('combobox', { name: 'Applicant Languages *' });
  const defaultLanguage = screen.getByRole('combobox', { name: /Default Language/ });
  await user.click(screen.getByRole('textbox', { name: 'Form Name *' }));
  await user.paste('Language test form');
  await user.click(screen.getByRole('button', { name: 'English' }).querySelector('svg')!);
  await waitFor(() =>
    expect(languages).toHaveAccessibleDescription('Choose at least one language')
  );
  expect(defaultLanguage).toHaveAccessibleDescription('Choose the default language');
  await clickContinue(user);
  await waitFor(() => expect(languages).toHaveFocus());
  expect(screen.queryByRole('heading', { name: 'Build fields' })).not.toBeInTheDocument();

  await user.click(languages);
  await user.click(await screen.findByRole('option', { name: 'Gujarati' }));
  await user.keyboard('{Escape}');
  expect(defaultLanguage).toHaveTextContent('Gujarati');
  await clickContinue(user);
  expect(await screen.findByRole('heading', { name: 'Build fields' })).toBeVisible();
}, 45000);

it.each([
  { purpose: 0 as const, type: 'Inquiry' },
  { purpose: 1 as const, type: 'Registration' },
])(
  'validates and preserves the $type draft when navigating back and saving',
  async ({ purpose, type }) => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onPublishNow = vi.fn();
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <AdmissionFormDialog
          open
          initialPurpose={purpose}
          saving={false}
          onClose={vi.fn()}
          onSave={onSave}
          onPublishNow={onPublishNow}
        />
      </ThemeProvider>
    );
    await clickContinue(user);
    expect(screen.getByRole('radiogroup', { name: /Form Type/i })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Build fields' })).not.toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.queryByText('Start with a Form')).not.toBeInTheDocument();
    const name = `New ${type} form`;
    await user.click(screen.getByRole('textbox', { name: 'Form Name *' }));
    await user.paste(name);
    await clickContinue(user);
    await screen.findByRole('heading', { name: 'Build fields' });
    await user.click(screen.getByRole('button', { name: 'Back' }));
    await screen.findByRole('radiogroup', { name: /Form Type/i });
    expect(screen.getByRole('textbox', { name: 'Form Name *' })).toHaveValue(name);
    expect(screen.getByRole('heading', { name: new RegExp(`Create ${type} Form`) })).toBeVisible();
    await clickContinue(user);
    await screen.findByRole('heading', { name: 'Build fields' });
    await user.click(screen.getByRole('button', { name: 'Draft' }));
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({ name, purpose, fieldsPerRow: 2 })
      )
    );
    expect(onPublishNow).not.toHaveBeenCalled();
  }
);

it.each([
  { purpose: 0 as const, type: 'Inquiry' },
  { purpose: 1 as const, type: 'Registration' },
])(
  'keeps the selected $type type and confirms the publication impact before saving',
  async ({ purpose, type }) => {
    const user = userEvent.setup();
    const onPublishNow = vi.fn().mockResolvedValue(undefined);
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <AdmissionFormDialog
          open
          initialPurpose={purpose === 0 ? 1 : 0}
          saving={false}
          onClose={vi.fn()}
          onSave={vi.fn()}
          onPublishNow={onPublishNow}
        />
      </ThemeProvider>
    );
    await user.click(screen.getByRole('radio', { name: new RegExp(`${type} Form`, 'i') }));
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: new RegExp(`Create ${type} Form`) })).toBeVisible()
    );
    const formDetailsStep = screen.getByRole('button', { name: 'Step 1: Form details' });
    const progress = formDetailsStep.closest('.MuiStepper-root');
    expect(progress).toHaveClass('MuiStepper-horizontal');
    expect(progress).not.toHaveClass('MuiStepper-alternativeLabel');
    if (purpose === 1) {
      expect(screen.getByRole('button', { name: 'Step 4: Print layout' })).toBeDisabled();
    }
    await user.click(screen.getByRole('textbox', { name: 'Form Name *' }));
    await user.paste(`New ${type} form`);
    await clickContinue(user);
    await screen.findByRole('heading', { name: 'Build fields' });
    expect(screen.getByRole('heading', { name: new RegExp(`Create ${type} Form`) })).toBeVisible();
    await clickContinue(user);
    await screen.findByRole('heading', { name: 'Review draft' });
    expect(screen.getByRole('heading', { name: new RegExp(`Create ${type} Form`) })).toBeVisible();
    if (purpose === 1) {
      expect(screen.queryByRole('button', { name: 'Publish' })).not.toBeInTheDocument();
      const printStep = screen.getByRole('button', { name: 'Step 4: Print layout' });
      await user.click(printStep);
      await screen.findByRole('heading', { name: 'Print layout preview' });
      expect(screen.getByRole('button', { name: /Step 4: Print layout/i })).toHaveAttribute(
        'aria-current',
        'step'
      );
      expect(onPublishNow).not.toHaveBeenCalled();
    } else {
      expect(
        screen.queryByRole('heading', { name: 'Print layout preview' })
      ).not.toBeInTheDocument();
    }
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    const confirmation = await screen.findByRole('dialog', { name: 'Publish Form?' });
    expect(within(confirmation).getByText(`New ${type} form`)).toBeVisible();
    expect(confirmation).toHaveAccessibleDescription(
      /version 1 will become available for new admission offerings/i
    );
    expect(onPublishNow).not.toHaveBeenCalled();
    await user.click(within(confirmation).getByRole('button', { name: 'Cancel' }));
    expect(onPublishNow).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Publish Form?' })).getByRole('button', {
        name: 'Publish',
      })
    );
    await waitFor(() =>
      expect(onPublishNow).toHaveBeenCalledWith(expect.objectContaining({ purpose }))
    );
    expect(onPublishNow).toHaveBeenCalledOnce();
  },
  45000
);

it('restores print choices on reopen, retains them across Back and saves the changed draft', async () => {
  const user = userEvent.setup();
  const onSave = vi.fn().mockResolvedValue(undefined);
  const editing = {
    ...getBlankAdmissionFormInitialValues(1),
    id: 'form',
    name: 'Registration',
    version: 1,
    sectionCount: 1,
    status: 0,
    printSettings: {
      layout: 'spacious',
      paperSize: 'A4',
      showSchoolHeader: true,
      showPhoto: false,
      showSignature: true,
    },
  } as AdmissionForm;
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AdmissionFormDialog
        open
        editing={editing}
        saving={false}
        onClose={vi.fn()}
        onSave={onSave}
        onPublishNow={vi.fn()}
      />
    </ThemeProvider>
  );
  await clickContinue(user);
  await clickContinue(user);
  await clickContinue(user);
  const photo = await screen.findByRole('checkbox', { name: 'Show student photo' });
  expect(photo).not.toBeChecked();
  await user.click(photo);
  await user.click(screen.getByRole('button', { name: 'Back' }));
  await screen.findByRole('heading', { name: 'Review draft' });
  await clickContinue(user);
  expect(await screen.findByRole('checkbox', { name: 'Show student photo' })).toBeChecked();
  await user.click(screen.getByRole('button', { name: 'Draft' }));
  await waitFor(() =>
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        printSettings: { ...editing.printSettings, template: 'simple', showPhoto: true },
      })
    )
  );
});

it('revalidates earlier stages before publishing from Print layout', async () => {
  const user = userEvent.setup();
  const onPublishNow = vi.fn();
  const editing = {
    ...getBlankAdmissionFormInitialValues(1),
    id: 'form',
    name: 'Registration',
    version: 1,
    sectionCount: 1,
    status: 0,
  } as AdmissionForm;
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AdmissionFormDialog
        open
        editing={editing}
        saving={false}
        onClose={vi.fn()}
        onSave={vi.fn()}
        onPublishNow={onPublishNow}
      />
    </ThemeProvider>
  );
  await clickContinue(user);
  await clickContinue(user);
  await clickContinue(user);
  await user.click(await screen.findByRole('button', { name: 'Clear earlier required name' }));
  await user.click(screen.getByRole('button', { name: 'Publish' }));
  expect(onPublishNow).not.toHaveBeenCalled();
  expect(screen.getByRole('heading', { name: 'Print layout preview' })).toBeVisible();
});

it('keeps the version blocker beside the Print layout actions until a print setting changes', async () => {
  const user = userEvent.setup();
  const message =
    'This draft is the same as the published form. Make and save a change before publishing.';
  const checkUnchangedVersion = vi.fn().mockResolvedValue(message);
  const onPublishNow = vi.fn().mockResolvedValue(undefined);
  const editing = {
    ...getBlankAdmissionFormInitialValues(1),
    id: 'form',
    name: 'Registration',
    version: 2,
    status: 0,
  } as AdmissionForm;
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AdmissionFormDialog
        open
        editing={editing}
        saving={false}
        onClose={vi.fn()}
        onSave={vi.fn()}
        onPublishNow={onPublishNow}
        checkUnchangedVersion={checkUnchangedVersion}
      />
    </ThemeProvider>
  );
  await clickContinue(user);
  await clickContinue(user);
  await clickContinue(user);

  expect(await screen.findByText(message)).toBeVisible();
  const publish = screen.getByRole('button', { name: 'Review changes' });
  expect(publish).toBeDisabled();
  expect(publish).toHaveAccessibleDescription(message);
  expect(screen.getByRole('button', { name: 'Draft' })).toBeEnabled();

  await user.click(screen.getByRole('checkbox', { name: 'Show student photo' }));
  expect(screen.queryByText(message)).toBeNull();
  await user.click(publish);
  await waitFor(() => expect(onPublishNow).toHaveBeenCalledOnce());
});
