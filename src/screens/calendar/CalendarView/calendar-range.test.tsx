import dayjs from 'dayjs';
import { Provider } from 'react-redux';
import { it, vi, expect } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { skipToken } from '@reduxjs/toolkit/query';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { calendarPermissions } from 'src/constants/calendar-menu';
import EmployeeCalendar from 'src/screens/hr/employee/EmployeeCalendar';
import { defaultSettings } from 'src/components/settings/config-settings';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react';
import globalState, { setCurrentYear, academicYearResolved } from 'src/redux/globalState/globalSlice';

import CalendarView from './index';
import CalendarDashboard from '../Dashboard';

const loadView = vi.hoisted(() => vi.fn());
vi.mock('src/redux/calendar/calendarApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('src/redux/calendar/calendarApi')>()),
  useGetCalendarViewQuery: loadView,
  useGetCalendarOptionsQuery: () => ({}),
}));
vi.mock('src/sections/error', () => ({ View403: () => <div>Access denied</div> }));
vi.mock('src/components/loading-screen', () => ({ SplashScreen: () => <div>Loading</div> }));
vi.mock('src/redux/calendar/GroupManagement/groupManagementApi', () => ({
  useGetGroupsQuery: () => ({}),
}));

function renderCalendar(content: React.ReactNode, yearId?: string, role = 'Admin') {
  const auth = {
    user: { sub: 'staff', tenantid: 'school' },
    employee: { role: { name: role } },
    permissionsInitialized: true,
    permissions: [`${calendarPermissions.view}.View`, 'HR.Calendar.View'].map((name) => ({
      name,
      isGranted: true,
    })),
  };
  const store = configureStore({ reducer: { globalState, auth: () => auth } });
  if (yearId) store.dispatch(setCurrentYear({ id: yearId }));
  render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <LocalizationProvider dateAdapter={AdapterDayjs}>{content}</LocalizationProvider>
      </ThemeProvider>
    </Provider>
  );
  return store;
}

it('shows the calendar grid without fetching events before the year is resolved', async () => {
  loadView.mockReset().mockReturnValue({ isUninitialized: true });
  const store = renderCalendar(<CalendarView />);
  await waitFor(() => expect(document.querySelector('.fc-col-header-cell')).toBeVisible());
  expect(screen.getByRole('progressbar')).toBeVisible();
  expect(screen.queryByText(/Select an academic year/)).toBeNull();
  expect(loadView.mock.calls.every(([arg]) => arg === skipToken)).toBe(true);
  act(() => {
    store.dispatch(academicYearResolved());
  });
  expect(screen.getByText(/Select an academic year/)).toBeVisible();
});

it('prompts staff for a year, loads that year and stops showing data when the year is cleared', async () => {
  loadView
    .mockReset()
    .mockImplementation((filters) =>
      filters === skipToken ? { isUninitialized: true } : { isFetching: true }
    );
  const store = renderCalendar(<EmployeeCalendar />);
  act(() => {
    store.dispatch(academicYearResolved());
  });
  const prompt = 'Select an academic year to view the school calendar.';
  expect(screen.queryByRole('status', { name: 'Loading calendar events' })).toBeNull();
  expect(screen.getByText(prompt)).toBeVisible();
  expect(loadView.mock.calls.every(([arg]) => arg === skipToken)).toBe(true);

  act(() => {
    store.dispatch(setCurrentYear({ id: 'year-a' }));
  });
  expect(await screen.findByRole('progressbar')).toBeVisible();
  await waitFor(() => expect(document.querySelector('.fc-col-header-cell')).toBeVisible());
  expect(loadView).toHaveBeenCalledWith(
    expect.objectContaining({
      owner: 'school:staff',
      academicYearId: 'year-a',
    })
  );
  act(() => {
    store.dispatch(setCurrentYear({}));
  });
  expect(screen.getByText(prompt)).toBeVisible();
  expect(screen.queryByRole('status', { name: 'Loading calendar events' })).toBeNull();
});

it.each(['Admin', 'Principal'])('shows the year prompt on the %s dashboard', (role) => {
  loadView.mockReset().mockReturnValue({ isUninitialized: true });
  renderCalendar(<CalendarDashboard />, undefined, role);
  expect(screen.getByText('Select an academic year to view the school calendar.')).toBeVisible();
  expect(loadView).not.toHaveBeenCalled();
});

it('allows a retry when the selected calendar request fails', async () => {
  const refetch = vi.fn();
  loadView
    .mockReset()
    .mockImplementation((filters) =>
      filters === skipToken ? { isUninitialized: true } : { isError: true, refetch }
    );
  renderCalendar(<EmployeeCalendar />, 'year-a');
  fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
  expect(refetch).toHaveBeenCalledOnce();
});

it('waits for the visible week and loads the next interval on calendar navigation', async () => {
  loadView.mockReset().mockImplementation((filters) => ({
    isUninitialized: filters === skipToken,
    currentData: filters !== skipToken ? { totalCount: 0, items: [] } : undefined,
  }));
  renderCalendar(<CalendarView />, 'year-a');

  const next = await screen.findByRole('button', { name: 'Next week' });
  expect(loadView.mock.calls[0][0]).toBe(skipToken);
  const { visibleStart, visibleEnd } = loadView.mock.lastCall?.[0] ?? {};
  expect(visibleStart).toMatch(/T00:00:00[+-]\d\d:\d\d$/);
  expect(dayjs(visibleEnd).diff(dayjs(visibleStart), 'day')).toBe(7);
  expect(dayjs().isBefore(dayjs(visibleEnd))).toBe(true);
  expect(dayjs().isBefore(dayjs(visibleStart))).toBe(false);
  fireEvent.click(next);
  await waitFor(() => expect(loadView.mock.lastCall?.[0].visibleStart).toBe(visibleEnd));
  expect(screen.getByText('No events or holidays are scheduled for these dates.')).toBeVisible();
});
