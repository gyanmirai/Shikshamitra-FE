import type { AssessmentSession } from 'src/redux/student/admissions/admission-assessment-types';

import { it, vi, expect, beforeEach } from 'vitest';
import { renderWithProviders } from 'src/test/test-utils';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { screen, within, fireEvent } from '@testing-library/react';
import { sessionResponse } from 'src/redux/student/admissions/assessment-test-fixture';

import { AssessmentScheduledSlotDialog } from './assessment-scheduled-slot-dialog';

const mocks = vi.hoisted(() => ({
  detail: undefined as AssessmentSession | undefined,
  refetch: vi.fn(),
  canManage: false,
}));

vi.mock('src/components/iconify', () => ({ Iconify: () => <span /> }));
vi.mock('./use-assessment-permissions', () => ({
  useAssessmentPermissions: () => ({ book: true, manageSessions: mocks.canManage }),
}));
vi.mock('src/redux/student/admissions/admission-assessment-planning-api', () => ({
  useGetAssessmentSessionByIdQuery: () => ({
    currentData: mocks.detail,
    isError: false,
    refetch: mocks.refetch,
  }),
  useGetAssessmentSessionResourcesQuery: () => ({}),
  useUpdateSharedAssessmentSessionMutation: () => [vi.fn(), { isLoading: false }],
  useCancelSharedAssessmentSessionMutation: () => [vi.fn(), { isLoading: false }],
}));

beforeEach(() => {
  mocks.canManage = false;
  mocks.detail = {
    ...sessionResponse,
    name: 'School exam · Entrance assessment · 20 Sep 2026',
    bookedCount: 2,
  };
});

const renderDialog = (onClose = vi.fn()) =>
  renderWithProviders(
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <AssessmentScheduledSlotDialog id="session-1" onClose={onClose} />
    </LocalizationProvider>
  );

it('shows the slot facts and accessible help with a single header close control', () => {
  const onClose = vi.fn();
  renderDialog(onClose);
  const dialog = within(screen.getByRole('dialog', { name: 'Scheduled Slot' }));
  expect(dialog.getByRole('button', { name: 'Scheduled Slot information' })).toBeVisible();
  expect(dialog.getByRole('button', { name: 'Schedule information' })).toBeVisible();
  expect(dialog.getByText('Slot name')).toBeVisible();
  expect(dialog.getByText('Entrance assessment')).toBeVisible();
  expect(dialog.getByText('Booked / capacity')).toBeVisible();
  expect(dialog.getByText('2 / 30')).toBeVisible();
  expect(dialog.queryByRole('button', { name: 'Reschedule' })).not.toBeInTheDocument();
  fireEvent.click(dialog.getByRole('button', { name: /^close$/i }));
  expect(onClose).toHaveBeenCalledOnce();
});

it('preserves the saved template name and exposes management actions for a future slot', () => {
  mocks.canManage = true;
  mocks.detail = {
    ...sessionResponse,
    name: 'School exam · Intake group · 20 Sep 2099',
    slotTemplateId: 'template-1',
    startsAt: '2099-09-20T10:00:00Z',
    endsAt: '2099-09-20T11:00:00Z',
  };
  renderDialog();
  const dialog = within(screen.getByRole('dialog', { name: 'Scheduled Slot' }));
  expect(dialog.getByText(mocks.detail.name)).toBeVisible();
  fireEvent.click(dialog.getByRole('button', { name: 'Reschedule' }));
  const form = within(screen.getByRole('dialog', { name: 'Reschedule Slot' }));
  expect(form.getByRole('button', { name: 'Reschedule Slot information' })).toBeVisible();
  fireEvent.click(form.getByRole('button', { name: 'Back' }));
  expect(screen.getByRole('dialog', { name: 'Scheduled Slot' })).toBeVisible();
  fireEvent.click(dialog.getByRole('button', { name: 'Cancel slot' }));
  expect(screen.getByRole('dialog', { name: 'Cancel Scheduled Slot?' })).toBeVisible();
});
