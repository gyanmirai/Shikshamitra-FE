import type { ReactNode } from 'react';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, afterEach } from 'vitest';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { EmployeeLeaveStatusType } from 'src/enums/employee-leave-status';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

import { HrEventsAndHolidaysForm } from './events-holidays';
import { ApproveRejectForm } from './leave-request/leave-approvals';
import { ShiftManagementForm } from './attendance-setting/shift-management';

const save = vi.hoisted(() => vi.fn(() => ({ unwrap: vi.fn() })));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: () => [save, { isLoading: false }],
}));
vi.mock('src/components/customizabaleTable', () => ({ default: () => null }));
vi.mock('src/components/calender', () => ({ default: () => null }));
vi.mock('./leave-request/leave-calender', () => ({ LeaveRequestForm: () => null }));
vi.mock('src/components/back-popup-check/BackPopUpCheck', () => ({
  BackPopUpChecked: ({ children }: { children: ReactNode }) => children,
}));

afterEach(() => {
  cleanup();
  save.mockClear();
});

it.each([
  [
    'Reject',
    EmployeeLeaveStatusType.Rejected,
    '   ',
    'Enter a reason for rejecting this leave request.',
  ],
  [
    'Approve',
    EmployeeLeaveStatusType.Approved,
    'x'.repeat(2001),
    'Keep remarks to 2,000 characters or fewer.',
  ],
])('keeps invalid remarks in the %s dialog', async (name, type, value, message) => {
  const store = configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware),
  });
  render(
    <Provider store={store}>
      <ApproveRejectForm editData={{ type, id: '1' }} handleClose={vi.fn()} />
    </Provider>
  );
  const field = screen.getByRole('textbox');
  fireEvent.change(field, { target: { value } });
  fireEvent.click(screen.getByRole('button', { name }));
  expect(await screen.findByText(message)).toBeVisible();
  expect(field).toHaveValue(value);
  expect(save).not.toHaveBeenCalled();
});

it('identifies a shift name over the server limit before saving', async () => {
  render(
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <ShiftManagementForm editData={null} handleClose={vi.fn()} />
    </LocalizationProvider>
  );
  fireEvent.change(screen.getByLabelText(/Shift Name/), { target: { value: 'x'.repeat(129) } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(await screen.findByText('Keep the shift name to 128 characters or fewer.')).toBeVisible();
  expect(save).not.toHaveBeenCalled();
});

it('flags blank event text alongside missing dates', async () => {
  render(
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <HrEventsAndHolidaysForm editData={null} handleClose={vi.fn()} />
    </LocalizationProvider>
  );
  fireEvent.change(screen.getByLabelText(/Name/), { target: { value: '  ' } });
  fireEvent.change(screen.getByLabelText(/Description/), { target: { value: '  ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(await screen.findByText('Enter a name for the event or holiday.')).toBeVisible();
  expect(screen.getByText('Enter a description.')).toBeVisible();
  expect(save).not.toHaveBeenCalled();
});
