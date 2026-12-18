import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, beforeEach } from 'vitest';
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react';
import { staffSelfServiceApi as api } from 'src/redux/hr/staff-self-service-api';

import MyPayslips from './my-payslips';
import MyAttendance from './my-attendance';
import { indiaToday } from '../hr-dashboard/operational-dashboard-state';

const fixture = vi.hoisted(() => ({
  profile: { tenantid: 'one', sub: 'employee' } as { tenantid: string; sub: string } | null,
  offline: false,
  totalCount: 13,
  request: vi.fn(),
}));
vi.mock('next-auth/react', () => ({ useSession: () => ({ data: { profile: fixture.profile } }) }));
vi.mock('src/redux/service', async () => {
  const { createApi } = await import('@reduxjs/toolkit/query/react');
  return {
    api: createApi({
      endpoints: () => ({}),
      baseQuery: async ({ url, params, expectedSessionOwner }) => {
        fixture.request(url, params, expectedSessionOwner);
        if (fixture.offline || url.endsWith('/pdf')) return { error: { status: 403 } };
        if (url.endsWith('/attendance'))
          return {
            data: { academicYearId: 'year', dataNotice: `Attendance for ${expectedSessionOwner}` },
          };
        return {
          data: {
            items: params.skipCount >= fixture.totalCount
              ? []
              : [{ monthYear: params.skipCount ? '2025-01' : '2026-01' }],
            totalCount: fixture.totalCount,
          },
        };
      },
    }),
  };
});
vi.mock('../employee/profileDashboardComponent/ProfileDashboardAttendance', () => ({
  default: () => <div>Attendance calendar</div>,
}));

beforeEach(() => {
  fixture.profile = { tenantid: 'one', sub: 'employee' };
  fixture.offline = false;
  fixture.totalCount = 13;
  fixture.request.mockClear();
});

function mount() {
  const store = configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  const view = () => (
    <Provider store={store}>
      <MyPayslips />
      <MyAttendance />
    </Provider>
  );
  const { rerender } = render(view());
  return { store, changeSession: () => rerender(view()) };
}

it('removes cached rows, calendar and PDF actions on a denied refresh and recovers on retry', async () => {
  const { store } = mount();
  const download = () => screen.queryByRole('button', { name: 'Download January 2026 payslip' });
  await screen.findByText('Attendance calendar');
  expect(download()).toBeInTheDocument();
  fixture.offline = true;
  const options = { subscribe: false, forceRefetch: true };
  await act(async () => {
    await Promise.all([
      store.dispatch(
        api.endpoints.getMyIssuedPayslips.initiate(
          { owner: 'one:employee', skipCount: 0, maxResultCount: 12 },
          options
        )
      ),
      store.dispatch(
        api.endpoints.getMyStaffAttendance.initiate(
          { owner: 'one:employee', date: indiaToday() },
          options
        )
      ),
    ]);
  });
  await waitFor(() => expect(screen.getAllByText('Retry')).toHaveLength(2));
  expect(download()).toBeNull();
  expect(screen.queryByText('January 2026')).toBeNull();
  expect(screen.queryByLabelText('Go to next page')).toBeNull();
  expect(screen.queryByText('Attendance calendar')).toBeNull();
  expect(screen.queryByText('Attendance for one:employee')).toBeNull();
  fixture.offline = false;
  screen.getAllByText('Retry').forEach((button) => fireEvent.click(button));
  await screen.findByText('Attendance calendar');
  expect(download()).toBeInTheDocument();
});

it('returns to available payslips when the last page disappears during navigation', async () => {
  mount();
  const next = await screen.findByLabelText('Go to next page');
  fixture.totalCount = 12;
  fireEvent.click(next);
  await waitFor(() => expect(fixture.request).toHaveBeenCalledWith(
    '/staff/self/payslips',
    { skipCount: 12, maxResultCount: 12 },
    'one:employee'
  ));
  expect(await screen.findByRole('button', { name: 'Download January 2026 payslip' })).toBeVisible();
});
it('resets the selected date, page and PDF error before querying for another tenant', async () => {
  const { changeSession } = mount();
  fireEvent.click(await screen.findByLabelText('Go to next page'));
  fireEvent.change(screen.getByLabelText('As of date'), { target: { value: '2025-04-15' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Download January 2025 payslip' }));
  await screen.findByText(/could not be downloaded/);
  fixture.request.mockClear();
  fixture.profile = { tenantid: 'two', sub: 'employee' };
  changeSession();
  expect(screen.queryByText(/could not be downloaded/)).toBeNull();
  expect(screen.queryByText('Attendance for one:employee')).toBeNull();
  expect(screen.getByLabelText('As of date')).toHaveValue(indiaToday());
  await screen.findByText('Attendance for two:employee');
  expect(fixture.request).toHaveBeenCalledTimes(2);
  expect(fixture.request).toHaveBeenCalledWith(
    '/staff/self/payslips',
    { skipCount: 0, maxResultCount: 12 },
    'two:employee'
  );
  expect(fixture.request).toHaveBeenCalledWith(
    '/staff/self/attendance',
    { date: indiaToday() },
    'two:employee'
  );
  fixture.profile = null;
  changeSession();
  expect(screen.queryByText('Attendance calendar')).toBeNull();
  expect(screen.queryByText('January 2026')).toBeNull();
  expect(fixture.request).toHaveBeenCalledTimes(2);
});
it.each(['', '2999-01-01'])('explains invalid attendance date "%s" before requesting data', async (value) => {
  mount();
  await screen.findByText('Attendance calendar');
  fixture.request.mockClear();
  const input = screen.getByLabelText('As of date');
  fireEvent.change(input, { target: { value } });
  expect(input).toHaveAccessibleDescription('Choose today or an earlier date.');
  expect(fixture.request).not.toHaveBeenCalled();
  expect(screen.queryByText('Attendance calendar')).toBeNull();
  fireEvent.change(input, { target: { value: '2025-04-15' } });
  await screen.findByText('Attendance calendar');
  expect(input).not.toHaveAttribute('aria-invalid', 'true');
});
