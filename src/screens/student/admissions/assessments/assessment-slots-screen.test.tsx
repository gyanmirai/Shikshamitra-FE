import type { Dayjs } from 'dayjs';
import type { AssessmentSlot } from 'src/redux/student/admissions/admission-assessment-slots-api';

import dayjs from 'dayjs';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, beforeEach } from 'vitest';
import { createTheme } from 'src/theme/create-theme';
import { TextField, ThemeProvider } from '@mui/material';
import { defaultSettings } from 'src/components/settings/config-settings';
import { StudentSetupEmbeddingProvider } from 'src/screens/student/setup/embedding';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import AdmissionAssessmentSlotsScreen from './assessment-slots-screen';

const mocks = vi.hoisted(() => ({
  canManage: true,
  canDelete: true,
  create: vi.fn(),
  update: vi.fn(),
  refetch: vi.fn(),
  getSlots: vi.fn(),
}));

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('src/redux/student/admissions/admission-assessment-slots-api', () => ({
  useGetAssessmentSlotsQuery: mocks.getSlots,
  useCreateAssessmentSlotMutation: () => [mocks.create],
  useUpdateAssessmentSlotMutation: () => [mocks.update],
}));
vi.mock('../admission-settings-delete-dialog', () => ({
  AdmissionSettingsDeleteDialog: ({ target }: { target: { kind: string; id: string } }) => (
    <div role="dialog">{target.kind}/{target.id}</div>
  ),
}));
vi.mock('./use-assessment-permissions', () => ({
  useAssessmentPermissions: () => ({ manageSessions: mocks.canManage, deleteSlots: mocks.canDelete }),
}));
vi.mock('../use-admission-draft-guard', () => ({
  useAdmissionDraftGuard: () => ({ requestNavigation: (action: () => void) => action() }),
}));
vi.mock('@mui/x-date-pickers', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@mui/x-date-pickers')>()),
  TimePicker: ({
    label,
    value,
    onChange,
    slotProps,
  }: {
    label: string;
    value: Dayjs | null;
    onChange: (value: Dayjs | null) => void;
    slotProps: { textField: React.ComponentProps<typeof TextField> };
  }) => (
    <TextField
      label={label}
      type="time"
      value={value?.format('HH:mm') ?? ''}
      onChange={(event) =>
        onChange(event.target.value ? dayjs(`2000-01-01T${event.target.value}`) : null)
      }
      {...slotProps.textField}
    />
  ),
}));

const slot = {
  id: 'slot-1',
  name: 'Morning interview',
  assessmentType: 'individualInterview',
  startsAt: '09:00',
  endsAt: '10:30',
  concurrencyStamp: 'version-1',
  canDelete: true,
} satisfies AssessmentSlot;

const mount = (onFormStateChange?: (state: { dirty: boolean; busy: boolean }) => void) => {
  const store = configureStore({ reducer: () => ({ confirmPopup: { isChanges: false } }) });
  return render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        {onFormStateChange ? (
          <StudentSetupEmbeddingProvider onFormStateChange={onFormStateChange}>
            <AdmissionAssessmentSlotsScreen />
          </StudentSetupEmbeddingProvider>
        ) : <AdmissionAssessmentSlotsScreen />}
      </ThemeProvider>
    </Provider>
  );
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.canManage = true;
  mocks.canDelete = true;
  mocks.create.mockReturnValue({ unwrap: () => Promise.resolve(slot) });
  mocks.update.mockReturnValue({ unwrap: () => Promise.resolve(slot) });
  mocks.refetch.mockResolvedValue(undefined);
  mocks.getSlots.mockReturnValue({
    currentData: { items: [slot], totalCount: 1 },
    refetch: mocks.refetch,
  });
});

it('reuses the slots table and locks guide navigation while the slot editor is open', () => {
  const onFormStateChange = vi.fn();
  mount(onFormStateChange);
  expect(screen.getByRole('table', { name: 'Assessment Slots table' })).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Assessment Slots' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Create Slot' }));
  expect(screen.getByRole('dialog')).toBeVisible();
  expect(onFormStateChange).toHaveBeenLastCalledWith({ dirty: true, busy: false });
});

it('shows the duration and opens use review for the selected slot', () => {
  mount();
  expect(screen.getByRole('columnheader', { name: 'Duration' })).toBeVisible();
  expect(screen.getByRole('cell', { name: '1 hr 30 min' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Page description' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Edit slot Morning interview' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Delete Morning interview' }));
  expect(screen.getByRole('dialog')).toHaveTextContent('assessment-slot/slot-1');
});

it('opens a fresh use review even when the list reports a linked session', () => {
  mocks.getSlots.mockReturnValue({
    currentData: { items: [{ ...slot, canDelete: false }], totalCount: 1 },
  });
  mount();
  const remove = screen.getByRole('button', { name: 'Delete Morning interview' });
  expect(remove).toBeEnabled();
  fireEvent.click(remove);
  expect(screen.getByRole('dialog')).toHaveTextContent('assessment-slot/slot-1');
});

it('shows short Edit help while keeping the row name available to assistive technology', async () => {
  mount();
  const edit = screen.getByRole('button', { name: 'Edit slot Morning interview' });
  fireEvent.mouseOver(edit);
  expect(await screen.findByRole('tooltip')).toHaveTextContent(/^Edit slot$/);
});

it('shows short Delete help while keeping the row name available to assistive technology', async () => {
  mount();
  const remove = screen.getByRole('button', { name: 'Delete Morning interview' });
  fireEvent.mouseOver(remove.parentElement!);
  expect(await screen.findByRole('tooltip')).toHaveTextContent(/^Delete$/);
});

it('keeps a duplicate-name error beside Slot name and leaves the dialog open', async () => {
  mocks.create.mockReturnValue({
    unwrap: () =>
      Promise.reject(
        Object.assign(new Error('Duplicate name'), {
          status: 409,
          data: { error: { code: 'Admissions:Assessment:SlotNameInUse' } },
        })
      ),
  });
  mount();
  fireEvent.click(screen.getByRole('button', { name: 'Create Slot' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Create Assessment Slot' }));
  const name = dialog.getByLabelText(/Slot name/);
  fireEvent.change(name, { target: { value: slot.name } });
  fireEvent.change(dialog.getByLabelText(/Starts at/), { target: { value: '09:00' } });
  fireEvent.change(dialog.getByLabelText(/Ends at/), { target: { value: '10:00' } });
  fireEvent.click(dialog.getByRole('button', { name: 'Save' }));
  expect(await dialog.findByText('This slot name already exists. Choose a different name.')).toBeVisible();
  expect(name).toHaveAttribute('aria-invalid', 'true');
  await act(async () => {
    fireEvent.change(dialog.getByLabelText(/Ends at/), { target: { value: '10:30' } });
  });
  expect(name).toHaveAttribute('aria-invalid', 'true');
  fireEvent.change(name, { target: { value: 'Evening interview' } });
  expect(dialog.queryByText('This slot name already exists. Choose a different name.')).not.toBeInTheDocument();
});

it.each(['Create', 'Edit'] as const)('ignores a late duplicate-name response for a corrected %s draft', async (mode) => {
  const mutation = mode === 'Create' ? mocks.create : mocks.update;
  let rejectSave!: (error: unknown) => void;
  mutation.mockReturnValueOnce({
    unwrap: () => new Promise<never>((_resolve, reject) => { rejectSave = reject; }),
  });
  mount();
  fireEvent.click(screen.getByRole('button', {
    name: mode === 'Create' ? 'Create Slot' : 'Edit slot Morning interview',
  }));
  const dialog = within(screen.getByRole('dialog', { name: `${mode} Assessment Slot` }));
  const name = dialog.getByLabelText(/Slot name/);
  fireEvent.change(name, { target: { value: 'Taken interview' } });
  if (mode === 'Create') {
    fireEvent.change(dialog.getByLabelText(/Starts at/), { target: { value: '09:00' } });
    fireEvent.change(dialog.getByLabelText(/Ends at/), { target: { value: '10:00' } });
  }
  fireEvent.click(dialog.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(mutation).toHaveBeenCalledOnce());
  expect(dialog.getByRole('button', { name: 'Saving…' })).toBeDisabled();
  expect(name).toBeDisabled();
  // Deliver a change that raced with the submit lock before resolving the request.
  await act(async () => {
    fireEvent.change(name, { target: { value: 'Evening interview' } });
  });
  expect(name).toHaveValue('Evening interview');
  await act(async () => rejectSave({
    status: 409,
    data: { error: { code: 'Admissions:Assessment:SlotNameInUse' } },
  }));

  expect(dialog.queryByText('This slot name already exists. Choose a different name.')).not.toBeInTheDocument();
  expect(name).toHaveValue('Evening interview');
  fireEvent.click(dialog.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(mutation).toHaveBeenCalledTimes(2);
  const correctedName = expect.objectContaining({ name: 'Evening interview' });
  expect(mutation).toHaveBeenLastCalledWith(
    mode === 'Create' ? correctedName : expect.objectContaining({ input: correctedName })
  );
});

it('keeps the slot name header and cells sticky on the left', () => {
  mount();

  const header = screen.getByRole('columnheader', { name: 'Slot name' });
  const row = screen.getByRole('row', { name: /Morning interview/ });
  const nameCell = within(row).getByRole('cell', { name: 'Morning interview' });

  expect(header).toHaveStyle({ position: 'sticky', left: '0px' });
  expect(nameCell).toHaveStyle({ position: 'sticky', left: '0px' });
});

it('creates a reusable slot using only its name, assessment type, and times', async () => {
  let finishRefresh!: () => void;
  mocks.refetch.mockReturnValue(
    new Promise<void>((resolve) => {
      finishRefresh = resolve;
    })
  );
  mount();
  fireEvent.click(screen.getByRole('button', { name: 'Create Slot' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Create Assessment Slot' }));
  expect(dialog.queryByLabelText(/Room|Capacity|Class|Date/)).not.toBeInTheDocument();
  fireEvent.change(dialog.getByLabelText(/Slot name/), { target: { value: '  Afternoon exam  ' } });
  fireEvent.change(dialog.getByLabelText(/Starts at/), { target: { value: '13:00' } });
  fireEvent.change(dialog.getByLabelText(/Ends at/), { target: { value: '12:00' } });
  fireEvent.click(dialog.getByRole('button', { name: 'Save' }));
  expect(await dialog.findByText('End time must be after start time.')).toBeVisible();
  expect(mocks.create).not.toHaveBeenCalled();

  fireEvent.change(dialog.getByLabelText(/Ends at/), { target: { value: '14:30' } });
  fireEvent.click(dialog.getByRole('button', { name: 'Save' }));
  await waitFor(() =>
    expect(mocks.create).toHaveBeenCalledExactlyOnceWith({
      name: 'Afternoon exam',
      assessmentType: 'exam',
      startsAt: '13:00',
      endsAt: '14:30',
    })
  );
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  const table = screen.getByRole('table', { name: 'Assessment Slots table' });
  expect(table).toHaveAttribute('aria-busy', 'true');
  expect(within(table).queryByText(slot.name)).not.toBeInTheDocument();
  expect(mocks.refetch).toHaveBeenCalledOnce();
  await act(async () => finishRefresh());
  await waitFor(() => expect(table).not.toHaveAttribute('aria-busy'));
  expect(within(table).getByText(slot.name)).toBeVisible();
});

it('opens the editor from the Edit action and saves with its reviewed version', async () => {
  mount();
  fireEvent.click(screen.getByRole('button', { name: 'Edit slot Morning interview' }));
  const editor = within(screen.getByRole('dialog', { name: 'Edit Assessment Slot' }));
  fireEvent.change(editor.getByLabelText(/Slot name/), { target: { value: 'Morning interviews' } });
  fireEvent.click(editor.getByRole('button', { name: 'Save' }));
  await waitFor(() =>
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith({
      id: 'slot-1',
      input: {
        name: 'Morning interviews',
        assessmentType: 'individualInterview',
        startsAt: '09:00',
        endsAt: '10:30',
        concurrencyStamp: 'version-1',
      },
    })
  );
});

it('shows slot details in the table without making the row open a dialog', () => {
  mocks.canManage = false;
  mocks.canDelete = false;
  mount();
  expect(screen.queryByRole('button', { name: 'Create Slot' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument();
  const row = screen.getByRole('row', { name: /Morning interview/ });
  expect(within(row).getByText('Morning interview')).toBeVisible();
  fireEvent.click(within(row).getByText('Morning interview'));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
