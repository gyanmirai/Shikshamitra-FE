import type { Dayjs } from 'dayjs';
import type { AssessmentSlot } from 'src/redux/student/admissions/admission-assessment-slots-api';
import type { AdmissionApplicationStage } from 'src/redux/student/admissions/admission-applications-api';

import dayjs from 'dayjs';
import { it, vi, expect, beforeEach } from 'vitest';
import { createTheme } from 'src/theme/create-theme';
import { TextField, ThemeProvider } from '@mui/material';
import { renderWithProviders } from 'src/test/test-utils';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, screen, within, waitFor, fireEvent } from '@testing-library/react';
import {
  stageKey,
  sessionResponse,
  assessmentResponse,
} from 'src/redux/student/admissions/assessment-test-fixture';

import { AssessmentPipelineBookingDialog } from './assessment-pipeline-booking-dialog';

const mocks = vi.hoisted(() => ({
  permissions: { view: true, book: true, manageSessions: true },
  sessions: vi.fn(),
  slots: vi.fn(),
  run: vi.fn(),
  create: vi.fn(),
  assignment: vi.fn(),
}));

vi.mock('./use-assessment-permissions', () => ({
  useAssessmentPermissions: () => mocks.permissions,
}));
vi.mock('./use-assessment-actions', () => ({ useAssessmentActions: () => mocks.run }));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span /> }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: {
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    dismiss: vi.fn(),
    success: vi.fn(),
  },
}));
vi.mock('src/redux/student/admissions/admission-applications-api', () => ({
  useGetAdmissionApplicationQuery: () => ({
    currentData: {
      applicantName: 'QA Student',
      standardName: 'Class 1',
    },
  }),
}));
vi.mock('src/redux/student/admissions/admission-assessment-sessions-api', () => ({
  useGetAssessmentSessionsQuery: mocks.sessions,
}));
vi.mock('src/redux/student/admissions/admission-assessment-planning-api', () => ({
  useGetAssessmentSessionSlotsQuery: () => ({ currentData: [] }),
}));
vi.mock('src/redux/student/admissions/admission-assessment-slots-api', () => ({
  useGetAssessmentSlotsQuery: mocks.slots,
  useCreateAssessmentSlotMutation: () => [mocks.create],
}));
vi.mock('./assessment-slot-assignment-dialog', () => ({
  AssessmentSlotAssignmentDialog: ({ initialSlot, rows, onClose, onSaved }: {
    initialSlot?: AssessmentSlot;
    rows: { applicationId: string; stageInstanceId: string; applicantName: string }[];
    onSaved: () => void;
    onClose: () => void;
  }) => {
    mocks.assignment({ initialSlot, rows });
    return (
      <div role="dialog" aria-label="Assign Assessment Slot">
        <button type="button" onClick={onClose}>
          Cancel assignment
        </button>
        <button type="button" onClick={onSaved}>
          Complete assignment
        </button>
      </div>
    );
  },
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

const stage = {
  id: stageKey.stageInstanceId,
  definitionStageId: 'definition-1',
  name: 'Entrance assessment',
  status: 1,
} as AdmissionApplicationStage;
const savedSlot = {
  id: 'slot-1',
  concurrencyStamp: 'slot-version',
  name: 'Class 1 · Entrance assessment',
  assessmentType: 'exam',
  startsAt: '10:00',
  endsAt: '11:00',
} satisfies AssessmentSlot;
const draw = (onClose = vi.fn()) =>
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AssessmentPipelineBookingDialog
        assessment={{
          ...assessmentResponse,
          canBook: true,
          policy: { ...assessmentResponse.policy!, schedulingEnabled: true },
        }}
        admissionOfferingId="offering-1"
        stage={stage}
        disabled={false}
        onClose={onClose}
      />
    </ThemeProvider>
  );

const openEditor = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Create slot' }));
  return within(screen.getByRole('dialog', { name: 'Create Assessment Slot' }));
};

const enterSlotTimes = (editor: ReturnType<typeof within>) => {
  fireEvent.change(editor.getByLabelText(/Starts at/), { target: { value: '10:00' } });
  fireEvent.change(editor.getByLabelText(/Ends at/), { target: { value: '11:00' } });
};

const selectExistingSlot = async () => {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Scheduled slot' }));
  fireEvent.click(await screen.findByRole('option', { name: /Entrance exam/ }));
};

const showExistingSlot = () => {
  mocks.sessions.mockReturnValue({
    currentData: [{ ...sessionResponse, startsAt: '2999-01-01T10:00:00Z' }],
    isFetching: false,
    isError: false,
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.permissions.manageSessions = true;
  mocks.slots.mockReturnValue({ currentData: { totalCount: 0, items: [] } });
  mocks.sessions.mockReturnValue({
    currentData: [],
    isFetching: false,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  });
  mocks.run.mockResolvedValue(undefined);
  mocks.create.mockReturnValue({ unwrap: () => Promise.resolve(savedSlot) });
});

it('opens the shared slot editor in place of the booking dialog', () => {
  draw();
  expect(screen.getByRole('dialog', { name: 'Book Assessment Slot' })).toHaveClass('MuiDialog-paper');
  expect(screen.getByText('No assessment slots saved')).toBeVisible();
  const editor = openEditor();
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  expect(editor.getByRole('textbox', { name: /Slot name/ })).toHaveValue(savedSlot.name);
  expect(editor.queryByLabelText(/Room|Capacity|Class|Date/)).not.toBeInTheDocument();
  expect(editor.queryByRole('button', { name: 'Create & book' })).not.toBeInTheDocument();
});

it('opens saved-slot assignment directly when reusable slots exist', () => {
  const onClose = vi.fn();
  mocks.slots.mockReturnValue({ currentData: { totalCount: 1, items: [savedSlot] } });
  draw(onClose);

  expect(screen.getByRole('dialog', { name: 'Assign Assessment Slot' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Create slot' })).not.toBeInTheDocument();
  expect(mocks.sessions).not.toHaveBeenCalled();
  expect(mocks.assignment).toHaveBeenCalledWith({
    rows: [{ ...stageKey, applicantName: 'QA Student' }],
    initialSlot: undefined,
  });
  expect(mocks.create).not.toHaveBeenCalled();
  expect(mocks.run).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Cancel assignment' }));
  expect(onClose).toHaveBeenCalledOnce();
});

it('offers a retry instead of creation if the saved-slot list failed', () => {
  const refetch = vi.fn();
  mocks.slots.mockReturnValue({ isError: true, refetch });
  draw();

  expect(screen.queryByRole('button', { name: 'Create slot' })).not.toBeInTheDocument();
  expect(mocks.assignment).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(refetch).toHaveBeenCalledOnce();
});

it('waits for the saved-slot list to finish loading before offering creation', () => {
  mocks.slots.mockReturnValue({
    currentData: { totalCount: 0, items: [] },
    isFetching: true,
  });
  draw();
  expect(screen.getByRole('status', { name: 'Loading assessment slots' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Create slot' })).not.toBeInTheDocument();
});

it('saves the reusable slot before opening assignment for the current applicant', async () => {
  const onClose = vi.fn();
  draw(onClose);
  const editor = openEditor();
  enterSlotTimes(editor);
  fireEvent.click(editor.getByRole('button', { name: 'Save' }));

  expect(await screen.findByRole('dialog', { name: 'Assign Assessment Slot' })).toBeVisible();
  expect(mocks.create).toHaveBeenCalledExactlyOnceWith({
    name: savedSlot.name,
    assessmentType: 'exam',
    startsAt: '10:00',
    endsAt: '11:00',
  });
  expect(mocks.assignment).toHaveBeenCalledWith(
    expect.objectContaining({
      rows: [{ ...stageKey, applicantName: 'QA Student' }],
      initialSlot: savedSlot,
    })
  );
  expect(mocks.run).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Complete assignment' }));
  expect(onClose).toHaveBeenCalledOnce();
});

it('keeps the slot editor open when saving fails and opens assignment only on success', async () => {
  mocks.create.mockReturnValueOnce({ unwrap: () => Promise.reject(new Error('Save failed')) });
  const onClose = vi.fn();
  draw(onClose);
  const editor = openEditor();
  enterSlotTimes(editor);
  fireEvent.click(editor.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(mocks.create).toHaveBeenCalledOnce());
  await waitFor(() => expect(editor.getByRole('button', { name: 'Save' })).toBeEnabled());

  expect(editor.getByRole('textbox', { name: /Slot name/ })).toHaveValue(savedSlot.name);
  expect(mocks.assignment).not.toHaveBeenCalled();
  fireEvent.click(editor.getByRole('button', { name: 'Save' }));
  expect(await screen.findByRole('dialog', { name: 'Assign Assessment Slot' })).toBeVisible();

  fireEvent.click(screen.getByRole('button', { name: 'Cancel assignment' }));
  expect(onClose).toHaveBeenCalledOnce();
  expect(mocks.create).toHaveBeenCalledTimes(2);
  expect(mocks.run).not.toHaveBeenCalled();
});

it('protects unsaved edits and returns to booking after discarding them', async () => {
  draw();
  const editor = openEditor();
  fireEvent.change(editor.getByRole('textbox', { name: /Slot name/ }), {
    target: { value: 'My slot' },
  });
  fireEvent.click(editor.getByRole('button', { name: 'Cancel' }));
  expect(screen.getByRole('dialog', { name: 'Discard Unsaved Changes?' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
  expect(await screen.findByRole('dialog', { name: 'Book Assessment Slot' })).toBeVisible();
  expect(mocks.create).not.toHaveBeenCalled();
});

it('books an existing scheduled session for staff with booking-only access', async () => {
  const onClose = vi.fn();
  mocks.permissions.manageSessions = false;
  showExistingSlot();
  draw(onClose);
  await selectExistingSlot();
  fireEvent.click(screen.getByRole('button', { name: 'Book slot' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(mocks.run).toHaveBeenCalledWith('book', expect.objectContaining({ sessionId: 'session-1' }));
  expect(mocks.create).not.toHaveBeenCalled();
});

it('blocks duplicate booking attempts and retains the selection after failure', async () => {
  mocks.permissions.manageSessions = false;
  let rejectBooking!: (failure: Error) => void;
  mocks.run.mockReturnValueOnce(
    new Promise((_resolve, reject) => {
      rejectBooking = reject;
    })
  );
  showExistingSlot();
  const onClose = vi.fn();
  draw(onClose);
  await selectExistingSlot();
  fireEvent.click(screen.getByRole('button', { name: 'Book slot' }));
  await waitFor(() => expect(mocks.run).toHaveBeenCalledOnce());

  expect(screen.getByRole('status', { name: 'Booking assessment slot…' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Book slot' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  fireEvent.keyDown(screen.getByRole('dialog', { name: 'Book Assessment Slot' }), {
    key: 'Escape',
  });
  fireEvent.click(screen.getByRole('button', { name: 'Book slot' }));
  expect(onClose).not.toHaveBeenCalled();
  expect(mocks.run).toHaveBeenCalledOnce();

  await act(async () => rejectBooking(new Error('Booking failed')));
  expect(screen.queryByRole('status', { name: 'Booking assessment slot…' })).not.toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Scheduled slot' })).toHaveTextContent('Entrance exam');
  fireEvent.click(screen.getByRole('button', { name: 'Book slot' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
});

it('does not load or offer reusable slots without session-management permission', () => {
  mocks.permissions.manageSessions = false;
  draw();
  expect(screen.queryByRole('button', { name: 'Create slot' })).not.toBeInTheDocument();
  expect(mocks.slots).not.toHaveBeenCalled();
  expect(screen.getByText('No scheduled slots available')).toBeVisible();
});
