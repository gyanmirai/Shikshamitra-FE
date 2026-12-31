import type { ScheduleCalendarItem } from 'src/redux/communication/schoolScheduleApi';

import { it, vi, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithProviders } from 'src/test/test-utils';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { defaultSettings } from 'src/components/settings/config-settings';
import { screen, within, fireEvent, waitFor } from '@testing-library/react';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

import SchoolScheduleCalendar from './SchoolScheduleCalendar';

const mocks = vi.hoisted(() => ({ calendar: vi.fn() }));

vi.mock('src/redux/communication/schoolScheduleApi', () => ({
  useGetSchoolScheduleCalendarQuery: mocks.calendar,
}));
vi.mock('./SchoolScheduleForm', () => ({
  scheduleError: () => 'Could not load the calendar.',
  formatScheduleDate: (date: string) => date,
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

it('moves one calendar into fullscreen and back without losing its date or view', async () => {
  mocks.calendar.mockReturnValue({ currentData: [], isFetching: false, isError: false });
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <SchoolScheduleCalendar
          academicYearId="year-1"
          navigation={{ date: '2026-12-15', view: 'dayGridMonth' }}
          onNavigation={vi.fn()}
          scope={{ boardId: 'board-1' }}
          status="Scheduled"
          onStatusChange={vi.fn()}
          onClearFilters={vi.fn()}
          onOpen={vi.fn()}
          onRecordAction={vi.fn()}
        />
      </LocalizationProvider>
    </ThemeProvider>
  );

  expect(await screen.findByRole('button', { name: 'Choose date, December 2026' })).toBeVisible();
  expect(screen.queryByText('No meetings or events in this date range.')).not.toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Clear filters' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
  expect(await screen.findByRole('button', { name: 'Choose date, January 2027' })).toBeVisible();

  fireEvent.click(screen.getByRole('button', { name: 'Full screen' }));
  const dialog = await screen.findByRole('dialog', { name: 'Meetings & Events Calendar' });
  const calendar = within(dialog);
  expect(await calendar.findByRole('button', { name: 'Choose date, January 2027' })).toBeVisible();
  expect(calendar.getByRole('tab', { name: 'Scheduled 0' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  expect(document.querySelectorAll('.fc')).toHaveLength(1);
  fireEvent.click(calendar.getByRole('button', { name: 'Week' }));
  expect(await calendar.findByRole('button', { name: 'Next week' })).toBeVisible();
  fireEvent.click(calendar.getByRole('button', { name: 'Next week' }));
  const heading = calendar
    .getByRole('button', { name: /^Choose date,/ })
    .getAttribute('aria-label')!;

  fireEvent.click(calendar.getByRole('button', { name: 'Exit full screen' }));
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  expect(await screen.findByRole('button', { name: heading })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Week' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: 'Full screen' })).toHaveFocus();
  expect(screen.getByRole('tab', { name: 'Scheduled 0' })).toHaveAttribute('aria-selected', 'true');
  expect(document.querySelectorAll('.fc')).toHaveLength(1);
  expect(mocks.calendar.mock.lastCall?.[0]).toMatchObject({ scope: { boardId: 'board-1' } });
});

it('exits fullscreen before opening the schedule editor', async () => {
  const meeting: ScheduleCalendarItem = {
    id: 'meeting-1',
    title: 'Staff coordination',
    kind: 'Meeting',
    state: 'Scheduled',
    recurring: false,
    canManage: true,
    version: 'version-1',
    invitees: 2,
    location: 'Staff room',
    timeZone: 'Asia/Kolkata',
    allDay: false,
    date: { key: '2026-12-21', start: '2026-12-21T03:30:00Z', end: '2026-12-21T04:30:00Z' },
  };
  const onRecordAction = vi.fn();
  mocks.calendar.mockReturnValue({ currentData: [meeting], isFetching: false, isError: false });
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <SchoolScheduleCalendar
          academicYearId="year-1"
          navigation={{ date: '2026-12-21', view: 'listWeek' }}
          onNavigation={vi.fn()}
          scope={{}}
          status="All"
          onStatusChange={vi.fn()}
          onClearFilters={vi.fn()}
          onOpen={vi.fn()}
          onRecordAction={onRecordAction}
        />
      </LocalizationProvider>
    </ThemeProvider>
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Full screen' }));
  const dialog = await screen.findByRole('dialog', { name: 'Meetings & Events Calendar' });
  fireEvent.click(await within(dialog).findByRole('button', { name: 'Edit Staff coordination' }));
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  expect(onRecordAction).toHaveBeenCalledExactlyOnceWith(meeting, 'edit', undefined);
  expect(screen.getByRole('button', { name: 'Agenda' })).toHaveAttribute('aria-pressed', 'true');
});
