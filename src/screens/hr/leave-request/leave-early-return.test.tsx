import type { LeaveEarlyReturn } from 'src/redux/hr/leaveApi';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import userEvent from '@testing-library/user-event';
import { shikshaMitraToast } from 'src/components/toast';
import { it, vi, expect, describe, afterEach } from 'vitest';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

import { LeaveCreditForm } from './leave-credit-form';
import { LeaveEarlyReturnForm } from './leave-early-return-form';

import type { LeaveSelection } from './leave-request-row';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

const leave: LeaveSelection = {
  id: 'leave-1',
  name: 'Synthetic Staff',
  viewStartDate: '2027-01-28',
  viewEndDate: '2027-02-10',
};

const earlyReturn: LeaveEarlyReturn = {
  leaveId: 'leave-1',
  previousEndDate: '2027-02-10',
  returnDate: '2027-02-03',
  reason: 'Recovered sooner',
  restoredUnits: 7,
  creditUnits: 0,
  creditStatus: 'NotRequired',
  recordedByCurrentUser: false,
};

const renderForm = (form: React.ReactNode) => {
  const store = configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware),
  });
  return render(
    <Provider store={store}>
      <LocalizationProvider dateAdapter={AdapterDayjs}>{form}</LocalizationProvider>
    </Provider>
  );
};

const enterReturnDate = async (value: string) => {
  await userEvent.click(screen.getByRole('spinbutton', { name: 'Day' }));
  await userEvent.keyboard(value);
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Ending leave early', () => {
  it('sends the return date and reason, then reports the restored days', async () => {
    const sent = vi.fn();
    const success = vi.spyOn(shikshaMitraToast, 'success');
    mswServer.use(
      http.get('*/api/auth/session', () => HttpResponse.json(null)),
      http.patch('*/api/leave-management/leave-1/end-early', async ({ request }) => {
        sent(await request.json());
        return HttpResponse.json(earlyReturn);
      })
    );
    const handleClose = vi.fn();
    renderForm(<LeaveEarlyReturnForm leave={leave} handleClose={handleClose} />);

    await enterReturnDate('03022027');
    await userEvent.type(screen.getByLabelText('Reason *'), '  Recovered sooner ');
    await userEvent.click(screen.getByRole('button', { name: 'End leave early' }));

    await waitFor(() => expect(handleClose).toHaveBeenCalledTimes(1));
    expect(sent).toHaveBeenCalledWith({ returnDate: '2027-02-03', reason: 'Recovered sooner' });
    expect(success).toHaveBeenCalledWith({
      message: 'Leave shortened. 7 days returned to the leave balance.',
    });
  });

  it('asks for a reason and a return date inside the leave', async () => {
    const sent = vi.fn();
    mswServer.use(
      http.get('*/api/auth/session', () => HttpResponse.json(null)),
      http.patch('*/api/leave-management/leave-1/end-early', () => {
        sent();
        return HttpResponse.json(earlyReturn);
      })
    );
    renderForm(<LeaveEarlyReturnForm leave={leave} handleClose={vi.fn()} />);
    await enterReturnDate('28012027');
    await userEvent.click(screen.getByRole('button', { name: 'End leave early' }));

    expect(await screen.findByText('Choose a date from 29/01/2027 to 10/02/2027.')).toBeVisible();
    expect(screen.getByText('Enter a reason for ending the leave early.')).toBeVisible();
    expect(sent).not.toHaveBeenCalled();
  });
});

describe('Reviewing a leave balance credit', () => {
  const pending: LeaveEarlyReturn = { ...earlyReturn, creditUnits: 2, creditStatus: 'Pending' };

  it.each([
    ['Approve credit', 'approve'],
    ['Decline credit', 'decline'],
  ])('%s records the decision', async (button, action) => {
    const sent = vi.fn();
    mswServer.use(
      http.get('*/api/auth/session', () => HttpResponse.json(null)),
      http.get('*/api/leave-management/leave-1', () => HttpResponse.json({ earlyReturn: pending })),
      http.patch('*/api/leave-management/leave-1/credit/:action', ({ params }) => {
        sent(params.action);
        return HttpResponse.json(pending);
      })
    );
    const handleClose = vi.fn();
    renderForm(<LeaveCreditForm leave={leave} handleClose={handleClose} />);

    expect(await screen.findByText(/Approving returns 2 days to the leave balance/)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: button }));
    await waitFor(() => expect(handleClose).toHaveBeenCalledTimes(1));
    expect(sent).toHaveBeenCalledWith(action);
  });

  it('does not let the person who ended the leave approve its credit', async () => {
    mswServer.use(
      http.get('*/api/auth/session', () => HttpResponse.json(null)),
      http.get('*/api/leave-management/leave-1', () =>
        HttpResponse.json({ earlyReturn: { ...pending, recordedByCurrentUser: true } })
      )
    );
    renderForm(<LeaveCreditForm leave={leave} handleClose={vi.fn()} />);

    expect(await screen.findByText(/another person must approve the credit/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Approve credit' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Decline credit' })).toBeEnabled();
  });
});
