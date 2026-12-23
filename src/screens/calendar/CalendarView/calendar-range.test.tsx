import dayjs from 'dayjs';
import store from 'src/redux/store';
import { Provider } from 'react-redux';
import { it, vi, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

import CalendarView from './index';

const loadView = vi.hoisted(() => vi.fn());
vi.mock('../use-calendar-view', () => ({ useCalendarView: loadView }));
vi.mock('src/redux/calendar/events/eventTypeApi', () => ({
  useGetEventTypeOptionsQuery: () => ({}),
}));
vi.mock('src/redux/communication/holiday/holidayDataApi', () => ({
  useGetHolidayTypeQuery: () => ({}),
}));

it('waits for the visible week and loads the next interval on calendar navigation', async () => {
  loadView.mockImplementation((filters) => ({
    isUninitialized: !filters,
    currentData: filters ? { totalCount: 0, items: [] } : undefined,
  }));
  render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <LocalizationProvider dateAdapter={AdapterDayjs}>
          <CalendarView />
        </LocalizationProvider>
      </ThemeProvider>
    </Provider>
  );

  const next = await screen.findByRole('button', { name: 'Next week' });
  expect(loadView.mock.calls[0][0]).toBeNull();
  const { visibleStart, visibleEnd } = loadView.mock.lastCall?.[0] ?? {};
  expect(visibleStart).toMatch(/T00:00:00[+-]\d\d:\d\d$/);
  expect(dayjs(visibleEnd).diff(dayjs(visibleStart), 'day')).toBe(7);
  expect(dayjs().isBefore(dayjs(visibleEnd))).toBe(true);
  expect(dayjs().isBefore(dayjs(visibleStart))).toBe(false);
  fireEvent.click(next);
  await waitFor(() => expect(loadView.mock.lastCall?.[0].visibleStart).toBe(visibleEnd));
  expect(screen.getByText('No events or holidays are scheduled for these dates.')).toBeVisible();
});
