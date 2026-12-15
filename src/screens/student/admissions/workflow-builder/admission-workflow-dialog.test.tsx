import { createRef } from 'react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, describe } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import confirmPopup from 'src/redux/confirmPopup/confirmPopupSlice';
import { defaultSettings } from 'src/components/settings/config-settings';
import { guardAcademicContextChange } from 'src/hooks/academic-context-change';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import { getAdmissionWorkflowTemplate } from '../workflow-template';
import { type WorkflowDetails, AdmissionWorkflowDialog } from '../admission-workflow-dialog';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

const registrationForm = { id: 'registration-form', name: 'Student registration', version: 3 };
const fetchRegistrationForms = vi.fn(async () => ({ data: [registrationForm], hasMore: false }));
const duplicateNameMessage = 'A workflow with this name already exists. Enter a different name.';

function renderCreate({
  onSave = vi.fn().mockResolvedValue(undefined),
  onClose = vi.fn(),
  saving = false,
}: {
  onSave?: ReturnType<typeof vi.fn>;
  onClose?: () => void;
  saving?: boolean;
} = {}) {
  const store = configureStore({ reducer: { confirmPopup } });
  render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <AdmissionWorkflowDialog
          open
          saving={saving}
          showStarterJourney
          closeOnSave={false}
          fetchRegistrationForms={fetchRegistrationForms}
          onClose={onClose}
          onSave={onSave as (value: WorkflowDetails) => Promise<void>}
        />
      </ThemeProvider>
    </Provider>
  );
  return onSave;
}

async function selectForm(user: ReturnType<typeof userEvent.setup>, label: string, option: string) {
  await user.click(screen.getByRole('combobox', { name: label }));
  await user.click(await screen.findByRole('option', { name: option }));
}

describe('workflow creation first step', () => {
  it('blocks academic-year changes while workflow creation is saving', () => {
    renderCreate({ saving: true });
    const changeYear = vi.fn();
    expect(guardAcademicContextChange(changeYear)).toBe(true);
    expect(changeYear).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { name: 'Discard Unsaved Changes?' })).toBeNull();
  });
  it('shows a duplicate name error inline, retains details and allows retry with a different name', async () => {
    const user = userEvent.setup();
    const onSave = vi
      .fn()
      .mockRejectedValueOnce({
        status: 403,
        data: { error: { code: 'Admissions.WorkflowNameAlreadyExists' } },
      })
      .mockResolvedValue(undefined);
    renderCreate({ onSave });
    await user.click(screen.getByRole('radio', { name: /Blank workflow/ }));
    const name = screen.getByRole('textbox', { name: 'Workflow name *' });
    const description = screen.getByRole('textbox', { name: 'Description' });
    fireEvent.change(name, { target: { value: 'Main Workflow' } });
    fireEvent.change(description, { target: { value: 'Original description' } });
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText(duplicateNameMessage)).toBeVisible();
    expect(name).toHaveValue('Main Workflow');
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(name).toHaveAccessibleDescription(duplicateNameMessage);
    expect(description).toHaveValue('Original description');
    await act(async () => {
      fireEvent.change(description, { target: { value: 'Preserve these workflow details' } });
    });
    expect(screen.getByText(duplicateNameMessage)).toBeVisible();
    fireEvent.change(name, { target: { value: 'Main Workflow New' } });
    await waitFor(() => expect(screen.queryByText(duplicateNameMessage)).not.toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(2));
    expect(onSave).toHaveBeenLastCalledWith(
      expect.objectContaining({
        name: 'Main Workflow New',
        description: 'Preserve these workflow details',
      })
    );
  });

  it('offers only Standard and Blank and saves Standard with the selected registration form', async () => {
    const user = userEvent.setup();
    const onSave = renderCreate();
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    expect(screen.getByRole('radio', { name: /Standard admission/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /Blank workflow/ })).toBeInTheDocument();
    expect(screen.getByText('Blank workflow')).toBeVisible();
    expect(screen.queryByRole('radio', { name: /Post-Inquiry Admission/ })).toBeNull();
    expect(screen.queryByText('Inquiry Linked')).toBeNull();
    fireEvent.change(screen.getByRole('textbox', { name: 'Workflow name *' }), {
      target: { value: 'After inquiry' },
    });
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('Select a published registration form')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
    await selectForm(user, 'Registration form *', 'Student registration · v3');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        starterJourney: 'standard',
        registrationFormDefinitionId: 'registration-form',
        defaultInquiryFormDefinitionId: null,
      })
    );
  }, 15000);

  it('guards closing the in-page form when details are unsaved', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderCreate({ onClose });
    fireEvent.change(screen.getByRole('textbox', { name: 'Workflow name *' }), {
      target: { value: 'Unsaved admission' },
    });
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Discard Unsaved Changes?' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(onClose).toHaveBeenCalledOnce();
  });
  it('keeps details and template choices together before the journey builder', async () => {
    const user = userEvent.setup();
    renderCreate();

    expect(screen.getByRole('button', { name: 'Step 1: Workflow details' })).toHaveAttribute(
      'aria-current',
      'step'
    );
    expect(screen.getByRole('button', { name: 'Step 2: Build journey' })).toBeDisabled();
    const workspace = screen.getByRole('region', { name: 'Create workflow' });
    expect(workspace).toHaveClass('MuiCard-root');
    expect(workspace).toContainElement(screen.getByRole('button', { name: 'Continue' }));
    expect(workspace).toContainElement(
      screen.getByRole('button', { name: 'Step 1: Workflow details' })
    );
    expect(screen.queryByRole('dialog', { name: /Create workflow/ })).toBeNull();

    const firstTemplate = screen.getByRole('radio', { name: /Standard admission/ });
    const name = screen.getByRole('textbox', { name: 'Workflow name *' });
    expect(firstTemplate.compareDocumentPosition(name)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    expect(screen.queryByText('Choose a Workflow Template')).toBeNull();
    expect(firstTemplate.closest('.MuiCard-root')).not.toHaveTextContent('5 stages');
    expect(screen.queryByRole('radio', { name: /Selective Admission with offer/ })).toBeNull();
    expect(screen.queryByRole('combobox', { name: /Inquiry Form/ })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Journey Preview' })).toBeInTheDocument();
    expect(
      screen
        .getByRole('heading', { name: 'Workflow Details' })
        .compareDocumentPosition(screen.getByRole('heading', { name: 'Journey Preview' }))
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);

    expect(screen.getByRole('textbox', { name: 'Description' })).toBeInTheDocument();
    const preview = screen.getByRole('heading', { name: 'Journey Preview' }).closest('section')!;
    expect(within(preview).getByText('5 Stages')).toBeInTheDocument();
    expect(within(preview).getByText('4 Routes')).toBeInTheDocument();
    const stages = screen.getByLabelText('Standard admission Stage Preview');
    expect(stages).toHaveTextContent(
      /Entrance assessment.*Admission form.*Document verification.*Payment.*Admission finalization/
    );
    await user.click(screen.getByRole('radio', { name: /Blank workflow/ }));
    expect(within(preview).getByText('0 Stages')).toBeInTheDocument();
    expect(within(preview).getByText('0 Routes')).toBeInTheDocument();
    expect(within(preview).getByText('No Stages Yet')).toBeInTheDocument();
  });

  it('keeps the chosen template and registration form without an inquiry default', async () => {
    const user = userEvent.setup();
    const onSave = renderCreate();

    fireEvent.change(screen.getByRole('textbox', { name: 'Workflow name *' }), {
      target: { value: 'Grade 1 Admission' },
    });
    expect(screen.queryByRole('textbox', { name: 'Workflow code *' })).not.toBeInTheDocument();
    await selectForm(user, 'Registration form *', 'Student registration · v3');
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
    expect(onSave.mock.calls[0][0]).toMatchObject({
      name: 'Grade 1 Admission',
      code: '',
      starterJourney: 'standard',
      defaultInquiryFormDefinitionId: null,
      registrationFormDefinitionId: 'registration-form',
    });
  }, 15000);

  it('blocks Continue until the workflow name and published registration form are supplied', async () => {
    const user = userEvent.setup();
    const onSave = renderCreate();

    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('Workflow name is required')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    fireEvent.change(screen.getByRole('textbox', { name: 'Workflow name *' }), {
      target: { value: 'Fresh Admission' },
    });
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByText('Select a published registration form')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Step 1: Workflow details' })).toHaveAttribute(
      'aria-current',
      'step'
    );
  });

  it('allows a blank workflow without a registration form', async () => {
    const user = userEvent.setup();
    const onSave = renderCreate();
    const blankGuidance = /In Step 2: Build Journey, add a stage with Stage Type set to Form/;
    expect(screen.queryByText(blankGuidance)).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole('textbox', { name: 'Workflow name *' }), {
      target: { value: 'Custom Admission' },
    });
    await user.click(screen.getByRole('radio', { name: /Blank workflow/ }));
    expect(screen.queryByRole('combobox', { name: 'Registration form *' })).toBeNull();
    expect(screen.queryByText(blankGuidance)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
    expect(onSave.mock.calls[0][0]).toMatchObject({
      starterJourney: 'empty',
      registrationFormDefinitionId: null,
    });
  });

  it('keeps entered details available for retry when draft creation fails', async () => {
    const user = userEvent.setup();
    const onSave = vi
      .fn()
      .mockRejectedValueOnce(new Error('Unable to create draft'))
      .mockResolvedValueOnce(undefined);
    renderCreate({ onSave });

    fireEvent.change(screen.getByRole('textbox', { name: 'Workflow name *' }), {
      target: { value: 'Retry admission' },
    });
    await user.click(screen.getByRole('radio', { name: /Blank workflow/ }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('textbox', { name: 'Workflow name *' })).toHaveValue('Retry admission');
    expect(screen.getByRole('radio', { name: /Blank workflow/ })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Step 1: Workflow details' })).toHaveAttribute(
      'aria-current',
      'step'
    );

    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(2));
  });

  it('prevents a second Continue while the draft is being created', async () => {
    const user = userEvent.setup();
    let resolveSave: () => void = () => undefined;
    const onSave = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveSave = resolve;
        })
    );
    renderCreate({ onSave });

    fireEvent.change(screen.getByRole('textbox', { name: 'Workflow name *' }), {
      target: { value: 'One draft only' },
    });
    await user.click(screen.getByRole('radio', { name: /Blank workflow/ }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Step 1: Workflow details' })).toBeDisabled();
    expect(onSave).toHaveBeenCalledOnce();

    await act(async () => resolveSave());
  });
});

describe('workflow clone name validation', () => {
  it('shows a duplicate name error in the clone drawer without losing the entered name', async () => {
    const user = userEvent.setup();
    const store = configureStore({ reducer: { confirmPopup } });
    const onClose = vi.fn();
    const navigate = vi.fn();
    const onSave = vi
      .fn()
      .mockRejectedValueOnce({ data: { errorCode: 'Admissions.WorkflowNameAlreadyExists' } })
      .mockResolvedValue(navigate);
    render(
      <Provider store={store}>
        <ThemeProvider theme={createTheme(defaultSettings)}>
          <AdmissionWorkflowDialog
            open
            saving={false}
            title="Clone workflow"
            submitLabel="Clone"
            initialValues={{ name: 'Existing copy', code: '' }}
            onClose={onClose}
            onSave={onSave}
          />
        </ThemeProvider>
      </Provider>
    );
    expect(screen.getByRole('button', { name: 'Workflow Details information' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Clone' }));
    expect(await screen.findByText(duplicateNameMessage)).toBeVisible();
    const name = screen.getByRole('textbox', { name: 'Workflow name *' });
    expect(name).toHaveValue('Existing copy');
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.change(screen.getByRole('textbox', { name: 'Description' }), {
        target: { value: 'Keep this description' },
      });
    });
    expect(screen.getByText(duplicateNameMessage)).toBeVisible();
    fireEvent.change(name, { target: { value: 'New copy' } });
    await waitFor(() => expect(screen.queryByText(duplicateNameMessage)).not.toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: 'Clone' }));
    expect(name).toHaveValue('New copy');
    expect(navigate).not.toHaveBeenCalled();
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(navigate).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledAfter(onClose);
    expect(onSave).toHaveBeenLastCalledWith(
      expect.objectContaining({ name: 'New copy', description: 'Keep this description' })
    );
  });
});

describe('inline workflow details editing', () => {
  function renderEdit(
    onSave = vi.fn().mockResolvedValue(undefined),
    onClose = vi.fn(),
    description: WorkflowDetails['description'] = 'Saved description',
    saving = false
  ) {
    const currentJourney = getAdmissionWorkflowTemplate('assessment', registrationForm.id);
    currentJourney.stages[0].name = 'School-specific registration';
    const closeRequestRef = createRef<() => void>();
    const store = configureStore({ reducer: { confirmPopup } });
    render(
      <Provider store={store}>
        <ThemeProvider theme={createTheme(defaultSettings)}>
          <AdmissionWorkflowDialog
            open
            inline
            saving={saving}
            currentJourney={currentJourney}
            closeRequestRef={closeRequestRef}
            initialRegistrationForm={registrationForm}
            fetchRegistrationForms={fetchRegistrationForms}
            title="Edit workflow name and description"
            submitLabel="Save & continue"
            initialValues={{
              name: 'Existing admission',
              code: 'EXISTING',
              description,
              registrationFormDefinitionId: registrationForm.id,
            }}
            onClose={onClose}
            onSave={onSave}
          />
        </ThemeProvider>
      </Provider>
    );
    return { onSave, onClose, closeRequestRef };
  }

  it('keeps the edited draft open on a duplicate rename and clears the field error on correction', async () => {
    const user = userEvent.setup();
    const onSave = vi
      .fn()
      .mockRejectedValueOnce({ data: { error: { code: 'Admissions.WorkflowNameAlreadyExists' } } })
      .mockResolvedValue(undefined);
    const { onClose } = renderEdit(onSave);
    const name = screen.getByRole('textbox', { name: 'Workflow name *' });
    const description = screen.getByRole('textbox', { name: 'Description' });
    fireEvent.change(name, { target: { value: 'Existing copy' } });
    await user.click(screen.getByRole('button', { name: /Save & continue/i }));
    expect(await screen.findByText(duplicateNameMessage)).toBeVisible();
    expect(name).toHaveValue('Existing copy');
    expect(description).toHaveValue('Saved description');
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.change(name, { target: { value: 'Corrected workflow' } });
    await waitFor(() => expect(screen.queryByText(duplicateNameMessage)).not.toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: /Save & continue/i }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(onSave).toHaveBeenLastCalledWith(
      expect.objectContaining({ name: 'Corrected workflow', description: 'Saved description' })
    );
  });

  it('reuses create layout with templates, form and the actual current journey', async () => {
    const user = userEvent.setup();
    const { onSave, onClose } = renderEdit();
    expect(screen.getByRole('region', { name: 'Edit workflow name and description' })).toHaveClass(
      'MuiCard-root'
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      screen.queryByRole('heading', { name: 'Edit workflow name and description' })
    ).toBeNull();
    expect(screen.queryByRole('button', { name: 'Workflow Information' })).toBeNull();
    expect(screen.queryByText('Step 1 of 2')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Close Workflow Editor' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Step 1: Workflow details' })).toHaveAttribute(
      'aria-current',
      'step'
    );
    expect(screen.getByRole('button', { name: 'Step 2: Build journey' })).toBeEnabled();
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    expect(screen.getByRole('heading', { name: 'Journey Preview' })).toBeInTheDocument();
    expect(screen.getByText('School-specific registration')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Registration form *' })).toHaveValue(
      'Student registration · v3'
    );
    fireEvent.change(screen.getByRole('textbox', { name: 'Workflow name *' }), {
      target: { value: 'Updated admission' },
    });
    await user.click(screen.getByRole('button', { name: 'Save & Continue' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Updated admission',
        code: 'EXISTING',
        description: 'Saved description',
        starterJourney: undefined,
        registrationFormDefinitionId: registrationForm.id,
      })
    );
  });

  it('shows template guidance in a tooltip and closes without saving unchanged details', async () => {
    const user = userEvent.setup();
    const { onSave, onClose } = renderEdit();
    const guidance =
      'Keep your current journey, or choose a template to replace its stages and routes when saving.';
    const info = screen.getByRole('button', { name: 'Workflow Details information' });

    expect(screen.queryByText(guidance)).not.toBeInTheDocument();
    await user.hover(info);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(guidance);
    await user.unhover(info);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalledOnce();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('validates the edited details before navigating with the Build journey step', async () => {
    const { onSave, onClose } = renderEdit();
    fireEvent.change(screen.getByRole('textbox', { name: 'Workflow name *' }), {
      target: { value: '' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Step 2: Build journey' }));
    expect(await screen.findByText('Workflow name is required')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Workflow name *' }), {
      target: { value: 'Edited through step' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Step 2: Build journey' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Edited through step', starterJourney: undefined })
    );
  });

  it('requires confirmation before replacing the journey and can keep the current graph', async () => {
    const user = userEvent.setup();
    const { onSave } = renderEdit();
    await user.click(screen.getByRole('radio', { name: /Standard admission/ }));
    expect(screen.queryByText('School-specific registration')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Save & Continue' }));
    expect(
      await screen.findByRole('dialog', { name: 'Replace Current Journey?' })
    ).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
    await user.click(
      within(screen.getByRole('dialog', { name: 'Replace Current Journey?' })).getByRole('button', {
        name: 'Cancel',
      })
    );
    expect(onSave).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Keep Current Journey' }));
    expect(screen.getByText('School-specific registration')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save & Continue' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ starterJourney: undefined }));
  });

  it('saves an explicitly confirmed replacement, retaining form selection', async () => {
    const user = userEvent.setup();
    const { onSave } = renderEdit();
    await user.click(screen.getByRole('radio', { name: /Standard admission/ }));
    await user.click(screen.getByRole('button', { name: 'Save & Continue' }));
    await user.click(await screen.findByRole('button', { name: 'Replace & Save' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        starterJourney: 'standard',
        registrationFormDefinitionId: registrationForm.id,
      })
    );
  });

  it('guards returning to Build journey with Cancel when details are dirty', async () => {
    const user = userEvent.setup();
    const { onClose, closeRequestRef } = renderEdit();
    fireEvent.change(screen.getByRole('textbox', { name: 'Workflow name *' }), {
      target: { value: 'Unsaved edit' },
    });
    act(() => closeRequestRef.current?.());
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('locks edit Cancel and Save while saving', () => {
    const { onClose, closeRequestRef } = renderEdit(undefined, undefined, 'Saved', true);
    expect(screen.getByRole('button', { name: 'Save & Continue' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel', hidden: true })).toBeDisabled();
    act(() => closeRequestRef.current?.());
    expect(onClose).not.toHaveBeenCalled();
    const changeYear = vi.fn();
    expect(guardAcademicContextChange(changeYear)).toBe(true);
    expect(changeYear).not.toHaveBeenCalled();
  });

  it('retains inline edit values after a save failure', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockRejectedValue(new Error('Save failed'));
    const { onClose } = renderEdit(onSave);
    fireEvent.change(screen.getByRole('textbox', { name: 'Workflow name *' }), {
      target: { value: 'Retry details' },
    });
    await user.click(screen.getByRole('button', { name: 'Save & Continue' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox', { name: 'Workflow name *' })).toHaveValue('Retry details');
  });

  it('treats a persisted null description as an empty optional field', async () => {
    const user = userEvent.setup();
    // Older API records can return null even though this optional client field is typed as string.
    const { onSave } = renderEdit(undefined, undefined, null as unknown as string);
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveValue('');
    await user.click(screen.getByRole('button', { name: 'Save & Continue' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
    expect(screen.queryByText('description cannot be null')).toBeNull();
  });
});
