import type { Dayjs } from 'dayjs';
import type { AssessmentSlot } from 'src/redux/student/admissions/admission-assessment-slots-api';
import type { AssessmentRosterItem } from 'src/redux/student/admissions/admission-assessment-roster-api';

import dayjs from 'dayjs';
import { skipToken } from '@reduxjs/toolkit/query';
import { it, vi, expect, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithProviders } from 'src/test/test-utils';
import { act, screen, waitFor, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';
import {
  sessionResponse,
  assessmentResponse,
} from 'src/redux/student/admissions/assessment-test-fixture';

import { AssessmentSlotAssignmentDialog } from './assessment-slot-assignment-dialog';

const mocks = vi.hoisted(() => ({
  slotType: 'exam',
  occupancy: vi.fn(),
  preview: vi.fn(),
  confirm: vi.fn(),
  saved: vi.fn(),
  errorToast: vi.fn(),
}));

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: mocks.errorToast },
}));
vi.mock('@mui/x-date-pickers', () => ({
  DatePicker: ({ disabled, onChange }: { disabled?: boolean; onChange: (date: Dayjs) => void }) => (
    <button type="button" disabled={disabled} onClick={() => onChange(dayjs('2999-12-01'))}>
      Pick a date
    </button>
  ),
}));
vi.mock('src/redux/student/admissions/admission-assessment-slots-api', () => ({
  useLazyGetAssessmentSlotsQuery: () => [
    () => ({
      unwrap: async () => ({
        items: [
          {
            id: 'slot-1',
            name: 'Morning assessment',
            assessmentType: mocks.slotType,
            startsAt: '09:00',
            endsAt: '10:00',
          },
        ],
        totalCount: 1,
      }),
    }),
  ],
}));
vi.mock('src/redux/student/admissions/admission-assessment-planning-api', () => ({
  useGetAssessmentSessionResourcesQuery: () => ({
    currentData: {
      rooms: [{ id: 'room-1', roomName: 'Library', buildingName: 'Main Hall', floorName: 'Ground floor', capacity: 10 }],
      interviewers: [{ id: 'staff-1', name: 'Teacher' }],
    },
  }),
}));
vi.mock('src/redux/student/admissions/admission-assessment-slot-assignments-api', () => ({
  useGetAssessmentSlotOccupancyQuery: mocks.occupancy,
  usePreviewAssessmentSlotAssignmentMutation: () => [
    (input: unknown) => ({ unwrap: () => mocks.preview(input) }),
  ],
  useConfirmAssessmentSlotAssignmentMutation: () => [
    (input: unknown) => ({ unwrap: () => mocks.confirm(input) }),
    { isLoading: false },
  ],
}));

const row: AssessmentRosterItem = {
  applicationId: 'app-1',
  stageInstanceId: 'stage-1',
  applicantId: 'applicant-1',
  applicantName: 'QA Student',
  applicationNumber: 'APP-1',
  stageName: 'Assessment',
  assessment: assessmentResponse,
  isActive: true,
  applicationStatus: 1,
  stageStatus: 1,
  queue: 'toBook',
};

beforeEach(() => {
  mocks.slotType = 'exam';
  mocks.occupancy.mockReset();
  mocks.occupancy.mockImplementation((input: unknown) =>
    input === skipToken ? {} : { currentData: { bookedCount: 3 } }
  );
  mocks.preview.mockReset();
  mocks.confirm.mockReset();
  mocks.saved.mockReset();
  mocks.errorToast.mockClear();
});

async function fillAssignment() {
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AssessmentSlotAssignmentDialog rows={[row]} onClose={vi.fn()} onSaved={mocks.saved} />
    </ThemeProvider>
  );
  fireEvent.click(screen.getByRole('combobox', { name: /slot/i }));
  fireEvent.click(await screen.findByRole('option', { name: /Morning assessment/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Pick a date' }));
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /Institute room/ }));
  expect(await screen.findByText('Main Hall › Ground floor')).toBeVisible();
  await act(async () => {
    fireEvent.click(screen.getByRole('option', { name: 'Library' }));
  });
}

it('shows the summary with placeholders before the date and room are entered', () => {
  const slot: AssessmentSlot = {
    id: 'new-slot',
    name: 'New morning assessment',
    assessmentType: 'exam',
    startsAt: '09:00',
    endsAt: '10:00',
    concurrencyStamp: 'version-1',
  };
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AssessmentSlotAssignmentDialog
        rows={[row]}
        initialSlot={slot}
        onClose={vi.fn()}
        onSaved={mocks.saved}
      />
    </ThemeProvider>
  );

  expect(screen.getByRole('combobox', { name: /slot/i })).toHaveValue(
    'New morning assessment · 09:00 AM–10:00 AM'
  );
  expect(screen.getByText('Room capacity')).toBeVisible();
  expect(screen.getByText('Students already assigned')).toBeVisible();
  expect(screen.getAllByText('—')).toHaveLength(2);
  expect(mocks.occupancy).toHaveBeenLastCalledWith(skipToken, expect.any(Object));
  expect(mocks.preview).not.toHaveBeenCalled();
  expect(mocks.confirm).not.toHaveBeenCalled();
});

it('shows selection-specific room capacity and bookings before Submit validates availability', async () => {
  await fillAssignment();

  expect(screen.getByRole('combobox', { name: /Institute room/ })).toHaveValue('Library');
  expect(screen.getByText('Room capacity')).toBeVisible();
  expect(screen.getByText('10')).toBeVisible();
  expect(screen.getByText('Students already assigned')).toBeVisible();
  expect(screen.getByText('3')).toBeVisible();
  expect(mocks.occupancy).toHaveBeenLastCalledWith({
    slotId: 'slot-1', date: '2999-12-01', roomId: 'room-1', stageInstanceIds: ['stage-1'],
  }, expect.any(Object));
  expect(mocks.preview).not.toHaveBeenCalled();
  expect(mocks.confirm).not.toHaveBeenCalled();
});

it('shows a simple toast for the rejected slot time and hides the selection count', async () => {
  mocks.preview.mockRejectedValue({
    status: 400,
    data: { error: { data: { Reason: 'Choose a name and future assessment time.' } } },
  });
  await fillAssignment();
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

  await waitFor(() =>
    expect(mocks.errorToast).toHaveBeenCalledExactlyOnceWith({
      message: 'Choose a future date or a slot that starts later.',
    })
  );
  expect(screen.queryByText('Choose a name and future assessment time.')).not.toBeInTheDocument();
  expect(screen.queryByText('1 student selected')).not.toBeInTheDocument();
  expect(mocks.confirm).not.toHaveBeenCalled();
});

it('shows a room conflict as a toast and keeps the assignment form ready to retry', async () => {
  mocks.occupancy.mockReturnValue({ isError: true });
  mocks.preview.mockRejectedValue({
    status: 409,
    data: { error: { data: { Reason: 'The room is already booked at this time.' } } },
  });
  await fillAssignment();
  expect(screen.getByText('Unavailable')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

  await waitFor(() =>
    expect(mocks.errorToast).toHaveBeenCalledExactlyOnceWith({
      message: 'The room is already booked at this time.',
    })
  );
  expect(screen.queryByText('The room is already booked at this time.')).not.toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: /slot/i })).toHaveValue(
    'Morning assessment · 09:00 AM–10:00 AM'
  );
  expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled();
  expect(mocks.confirm).not.toHaveBeenCalled();
});

it('retries the same selected booking and confirmation key after an uncertain response', async () => {
  mocks.preview.mockResolvedValue({
    availableCount: 10,
    previewFingerprint: 'reviewed',
    warnings: [],
    proposedBookings: [
      {
        applicationId: row.applicationId,
        stageInstanceId: row.stageInstanceId,
        concurrencyStamp: 'fresh-stamp',
      },
    ],
  });
  mocks.confirm.mockRejectedValueOnce({ status: 'FETCH_ERROR' });
  mocks.confirm.mockResolvedValueOnce({ bookedCount: 1, session: sessionResponse });
  await fillAssignment();
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Assign slot' }));

  const retry = await screen.findByRole('button', { name: 'Retry confirmation' });
  expect(screen.getByRole('combobox', { name: /slot/i })).toBeDisabled();
  expect(screen.getByRole('combobox', { name: /Institute room/ })).toBeDisabled();
  fireEvent.click(retry);

  await waitFor(() => expect(mocks.saved).toHaveBeenCalledOnce());
  expect(mocks.preview).toHaveBeenCalledExactlyOnceWith({
    slotId: 'slot-1',
    date: '2999-12-01',
    roomId: 'room-1',
    stageInstanceIds: ['stage-1'],
  });
  const expectedCommand = {
    slotId: 'slot-1',
    date: '2999-12-01',
    roomId: 'room-1',
    previewFingerprint: 'reviewed',
    bookings: [
      { applicationId: 'app-1', stageInstanceId: 'stage-1', concurrencyStamp: 'fresh-stamp' },
    ],
    idempotencyKey: expect.any(String),
  };
  expect(mocks.confirm).toHaveBeenCalledTimes(2);
  expect(mocks.confirm).toHaveBeenNthCalledWith(1, expectedCommand);
  expect(mocks.confirm.mock.calls[1][0]).toEqual(mocks.confirm.mock.calls[0][0]);
});

it('requires an interviewer before previewing an interview slot', async () => {
  mocks.slotType = 'individualInterview';
  await fillAssignment();
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

  expect(await screen.findByText('Select an interviewer')).toBeVisible();
  expect(mocks.preview).not.toHaveBeenCalled();
});
