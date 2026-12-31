import type { ReactElement } from 'react';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import userEvent from '@testing-library/user-event';
import { act, render, waitFor } from '@testing-library/react';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { EmployeeLeaveStatusType } from 'src/enums/employee-leave-status';
import confirmPopupReducer from 'src/redux/confirmPopup/confirmPopupSlice';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import globalStateReducer, { setCurrentYear } from 'src/redux/globalState/globalSlice';

import LeaveApprovals, { ApproveRejectForm } from './leave-approvals';

const captureLeaveTable = vi.hoisted(() => vi.fn());

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

it.each([
  ['HR:Leave:HalfDayShiftRequired', 'This employee needs a work shift assigned for the selected date.'],
  ['HR:Attendance:AttendanceTimeZoneUnavailable', 'Verify the school time zone and any time zone saved with this attendance or leave record.'],
  ['HR:Attendance:AttendanceTimeZoneConflict', 'The saved attendance and leave time zones disagree. Review the records before continuing.'],
])('shows the setup prerequisite for %s and still allows an authorized rejection', async (errorCode, message) => {
  const previewCalls = vi.fn();
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json(null)),
    http.get('*/api/leave-management/marked-leave', () => HttpResponse.json({ canApprove: true })),
    http.get('*/api/leave-management/marked-leave/half-day-preview', () => {
      previewCalls();
      return HttpResponse.json({ errorCode }, { status: 409 });
    })
  );
  const store = configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware),
  });
  const handleClose = vi.fn();
  const editData = { id: 'marked-leave', shiftHalf: 'first', type: EmployeeLeaveStatusType.Approved };
  const screen = render(
    <Provider store={store}><ApproveRejectForm editData={editData} handleClose={handleClose} /></Provider>
  );
  try {
    expect(await screen.findByText(message)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled();
    screen.rerender(
      <Provider store={store}>
        <ApproveRejectForm editData={{ ...editData, type: EmployeeLeaveStatusType.Rejected }} handleClose={handleClose} />
      </Provider>
    );
    await waitFor(() => expect(screen.getByRole('button', { name: 'Reject' })).toBeEnabled());
    expect(previewCalls).toHaveBeenCalledTimes(1);
  } finally {
    screen.unmount();
    store.dispatch(api.util.resetApiState());
  }
});

it('names the worked days before unpaid leave removes their pay and approves only after confirming', async () => {
  const bodies: unknown[] = [];
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json(null)),
    http.patch('*/api/leave-management/worked-leave/approve', async ({ request }) => {
      bodies.push(await request.json());
      return bodies.length === 1
        ? HttpResponse.json(
            {
              errorCode: 'HR:Leave:WorkedDaysConfirmationRequired',
              data: { workedDates: ['2026-10-05', '2026-10-06'] },
            },
            { status: 409 }
          )
        : HttpResponse.json({ id: 'worked-leave' });
    })
  );
  const store = configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware),
  });
  const handleClose = vi.fn();
  const screen = render(
    <Provider store={store}>
      <ApproveRejectForm
        editData={{ id: 'worked-leave', type: EmployeeLeaveStatusType.Approved }}
        handleClose={handleClose}
      />
    </Provider>
  );
  try {
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('05-10-2026, 06-10-2026');
    expect(handleClose).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Approve anyway' }));
    await waitFor(() => expect(handleClose).toHaveBeenCalledWith(null, true));
    expect(bodies).toEqual([
      { remarks: '' },
      { remarks: '', confirmedWorkedDates: ['2026-10-05', '2026-10-06'] },
    ]);
  } finally {
    screen.unmount();
    store.dispatch(api.util.resetApiState());
  }
});

vi.mock('src/components/customizabaleTable', () => ({
  default: (props: unknown) => {
    captureLeaveTable(props);
    return null;
  },
}));
vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock('./leave-calender', () => ({ LeaveRequestForm: () => null }));
vi.mock('src/screens/hr/hooks/useAcademicOrganizationOptions', () => ({
  useAcademicOrganizationOptions: () => ({ byId: {} }),
}));

it('waits for the academic year before requesting leave approvals', async () => {
  const requestedMonths: (string | null)[] = [];
  const requestedYearIds: (string | null)[] = [];
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json(null)),
    http.get('*/api/leave-management', ({ request }) => {
      requestedMonths.push(new URL(request.url).searchParams.get('month-year'));
      requestedYearIds.push(new URL(request.url).searchParams.get('academicYearId'));
      return HttpResponse.json({
        items: [{
          id: 'marked-leave',
          employeeId: 'synthetic-staff',
          employeeName: 'Synthetic staff',
          mediumStageName: 'Synthetic division',
          status: 'Pending',
          shiftHalf: 'First',
          startDate: '2026-03-09',
          endDate: '2026-03-09',
        }],
        totalCount: 1,
      });
    })
  );
  const store = configureStore({
    reducer: {
      [api.reducerPath]: api.reducer,
      auth: () => ({ employee: null }),
      confirmPopup: confirmPopupReducer,
      globalState: globalStateReducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware),
  });
  const screen = render(
    <Provider store={store}>
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <LeaveApprovals showBreadcrumbs={false} />
      </LocalizationProvider>
    </Provider>
  );

  try {
    const initialLeaveQueries = Object.values(store.getState()[api.reducerPath].queries).filter(
      (query) => query?.endpointName === 'getLeaveRequests'
    );
    expect(initialLeaveQueries).toHaveLength(0);

    const calendarYear = new Date().getFullYear();
    act(() => {
      store.dispatch(
        setCurrentYear({
          id: 'school-year-1',
          startDate: `${calendarYear}-01-01`,
          endDate: `${calendarYear}-12-31`,
        })
      );
    });

    await waitFor(() => expect(requestedYearIds).toEqual(['school-year-1']));
    expect(requestedMonths).toEqual([null]);
    await userEvent.click(screen.getByRole('combobox', { name: 'Month' }));
    await userEvent.click(screen.getByRole('option', { name: `March ${calendarYear}` }));
    await waitFor(() => expect(requestedMonths).toEqual([null, `${calendarYear}-03-01`]));
    await userEvent.click(screen.getByRole('combobox', { name: 'Month' }));
    await userEvent.click(screen.getByRole('option', { name: 'All months' }));
    expect(screen.getByRole('combobox', { name: 'Month' })).toHaveTextContent('All months');
    await waitFor(() => expect(captureLeaveTable).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: [expect.objectContaining({ id: 'marked-leave', shiftHalf: 'First' })] })
    ));
  } finally {
    screen.unmount();
    store.dispatch(api.util.resetApiState());
  }
});

it('filters pending balance credits and offers the matching row actions', async () => {
  const requested = vi.fn();
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json(null)),
    http.get('*/api/leave-management', ({ request }) => {
      const { searchParams } = new URL(request.url);
      requested(searchParams.get('creditPending'), searchParams.get('status'));
      const row = {
        employeeId: 'synthetic-staff',
        mediumStageName: 'Synthetic division',
        status: 'Approved',
      };
      return HttpResponse.json({
        items: [
          { ...row, id: 'running', startDate: '2027-01-28', endDate: '2027-02-10' },
          { ...row, id: 'one-day', startDate: '2027-01-28', endDate: '2027-01-28' },
          { ...row, id: 'credit', startDate: '2027-01-28', endDate: '2027-01-31', creditPending: true },
          { ...row, id: 'own', employeeId: 'me', startDate: '2027-01-28', endDate: '2027-02-10' },
        ],
        totalCount: 4,
      });
    })
  );
  const store = configureStore({
    reducer: {
      [api.reducerPath]: api.reducer,
      auth: () => ({ employee: { id: 'me' } }),
      confirmPopup: confirmPopupReducer,
      globalState: globalStateReducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware),
  });
  store.dispatch(setCurrentYear({ id: 'school-year-1', startDate: '2026-04-01', endDate: '2027-03-31' }));
  const screen = render(
    <Provider store={store}>
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <LeaveApprovals showBreadcrumbs={false} />
      </LocalizationProvider>
    </Provider>
  );

  try {
    await userEvent.click(screen.getByRole('combobox', { name: 'Status' }));
    await userEvent.click(screen.getByRole('option', { name: 'Credit pending' }));
    await waitFor(() => expect(requested).toHaveBeenLastCalledWith('true', null));

    type Row = { id: string };
    const latestTable = () =>
      captureLeaveTable.mock.lastCall![0] as {
        data: Row[];
        columns: { id: string; render: (value: unknown, row: Row) => ReactElement<ActionProps> }[];
      };
    type ActionProps = { actions: (menu: { popover: { onClose: () => void } }) => ReactElement };
    await waitFor(() => expect(latestTable().data).toHaveLength(4));
    const { data, columns } = latestTable();
    const labels = data.map((row) => {
      const cell = columns.find((column) => column.id === 'action')!.render(null, row);
      const menu = render(cell.props.actions({ popover: { onClose: vi.fn() } }));
      const text = Array.from(menu.container.querySelectorAll('li')).map((item) => item.textContent);
      menu.unmount();
      return [row.id, text];
    });
    expect(labels).toEqual([
      ['running', ['View', 'End leave early']],
      ['one-day', ['View']],
      ['credit', ['View', 'Review balance credit']],
      ['own', ['View']],
    ]);
  } finally {
    screen.unmount();
    store.dispatch(api.util.resetApiState());
  }
});

it('opens the request a notification links to and offers the decision directly', async () => {
  const id = '8c5d8f0e-0c0b-4a63-9a4e-6f2d3b1a7c55';
  let employeeId = 'synthetic-staff';
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json(null)),
    http.get('*/api/leave-management', () => HttpResponse.json({ items: [], totalCount: 0 })),
    http.get(`*/api/leave-management/${id}`, () =>
      HttpResponse.json({ id, employeeId, employeeName: 'Synthetic staff', status: 'Pending' })
    )
  );
  const open = () => {
    window.history.replaceState(null, '', `/hr/leave-center?tab=approvals&leave=${id}`);
    const store = configureStore({
      reducer: {
        [api.reducerPath]: api.reducer,
        auth: () => ({ employee: { id: 'me' } }),
        confirmPopup: confirmPopupReducer,
        globalState: globalStateReducer,
      },
      middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware),
    });
    store.dispatch(setCurrentYear({ id: 'school-year-1', startDate: '2026-04-01', endDate: '2027-03-31' }));
    return render(
      <Provider store={store}>
        <LocalizationProvider dateAdapter={AdapterDayjs}>
          <LeaveApprovals showBreadcrumbs={false} />
        </LocalizationProvider>
      </Provider>
    );
  };
  const screen = open();
  await userEvent.click(await screen.findByRole('button', { name: 'Approve' }));
  expect(await screen.findByRole('heading', { level: 5, name: 'Approve Leave Request' })).toBeVisible();
  expect(window.location.search).toBe('?tab=approvals');
  screen.unmount();

  // A person never decides their own request, even through the link.
  employeeId = 'me';
  const own = open();
  expect(await own.findByRole('heading', { level: 5, name: 'View Leave Request' })).toBeVisible();
  await waitFor(() => expect(own.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument());
  own.unmount();
  window.history.replaceState(null, '', '/');
});
