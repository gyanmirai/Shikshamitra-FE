import type { Dayjs } from 'dayjs';
import type { AssessmentSlot } from 'src/redux/student/admissions/admission-assessment-slots-api';

import dayjs from 'dayjs';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, beforeEach } from 'vitest';
import { createTheme } from 'src/theme/create-theme';
import { TextField, ThemeProvider } from '@mui/material';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import AdmissionAssessmentSlotsScreen from './assessment-slots-screen';

const mocks = vi.hoisted(() => ({
  canManage: true,
  create: vi.fn(),
  update: vi.fn(),
  refetch: vi.fn(),
  getSlots: vi.fn(),
}));

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/toast', () => ({ shikshaMitraToast: { success: vi.fn() } }));
vi.mock('src/redux/student/admissions/admission-assessment-slots-api', () => ({
  useGetAssessmentSlotsQuery: mocks.getSlots,
  useCreateAssessmentSlotMutation: () => [mocks.create],
  useUpdateAssessmentSlotMutation: () => [mocks.update],
}));
vi.mock('./use-assessment-permissions', () => ({
  useAssessmentPermissions: () => ({ manageSessions: mocks.canManage }),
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
} satisfies AssessmentSlot;

const mount = () => {
  const store = configureStore({ reducer: () => ({ confirmPopup: { isChanges: false } }) });
  return render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <AdmissionAssessmentSlotsScreen />
      </ThemeProvider>
    </Provider>
  );
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.canManage = true;
  mocks.create.mockReturnValue({ unwrap: () => Promise.resolve(slot) });
  mocks.update.mockReturnValue({ unwrap: () => Promise.resolve(slot) });
  mocks.getSlots.mockReturnValue({
    currentData: { items: [slot], totalCount: 1 },
    refetch: mocks.refetch,
  });
});

it('creates a reusable slot using only its name, assessment type, and times', async () => {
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
});

it('opens a slot from the row and saves edits with its reviewed version', async () => {
  mount();
  fireEvent.keyDown(screen.getByRole('row', { name: 'View Slot Morning interview' }), {
    key: 'Enter',
  });
  const details = within(screen.getByRole('dialog', { name: 'View Assessment Slot' }));
  expect(details.getByText('Individual Interview')).toBeVisible();
  expect(details.getByText('09:00 AM')).toBeVisible();
  fireEvent.click(details.getByRole('button', { name: 'Edit' }));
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

it('lets View-only staff open a slot without offering create or edit', () => {
  mocks.canManage = false;
  mount();
  expect(screen.queryByRole('button', { name: 'Create Slot' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('row', { name: 'View Slot Morning interview' }));
  const details = within(screen.getByRole('dialog', { name: 'View Assessment Slot' }));
  expect(details.getByText('Morning interview')).toBeVisible();
  expect(details.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
});
