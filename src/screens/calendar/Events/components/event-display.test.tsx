import dayjs from 'dayjs';
import { it, vi, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from 'src/test/test-utils';
import { defaultSettings } from 'src/components/settings/config-settings';

import EventTable from './EventTable';
import EventDetails from './EventDetails/EventDetailsComponent';

import type { IEventAnnouncement } from '../type';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/redux/customQueryAndMutation', () => ({ default: () => ({}) }));
vi.mock('src/redux/calendar/events/eventApi', () => ({ useGetEventByIdQuery: vi.fn() }));

const theme = createTheme(defaultSettings);
const midnight = '2026-12-23T00:00:00+00:00';
const meeting = {
  id: 'meeting',
  title: 'Staff briefing',
  meetingDate: midnight,
  startDate: midnight,
  endDate: midnight,
  status: 0,
  mode: 0,
  eventType: { name: 'Briefing', isMeeting: true },
} as IEventAnnouncement;

const range = {
  ...meeting,
  id: 'ordinary',
  title: 'Staff workshop',
  eventType: { name: 'Workshop', isMeeting: false },
  meetingDate: null,
  startDate: dayjs('2026-12-24T00:30').toISOString(),
  endDate: dayjs('2026-12-25T23:45').toISOString(),
};

it('uses the written meeting day for both event table dates', () => {
  renderWithProviders(
    <ThemeProvider theme={theme}>
      <EventTable
        data={[meeting, range]}
        status="All"
        setStatus={vi.fn()}
        setOpen={vi.fn()}
        onView={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onPublish={vi.fn()}
        onUploadPhotoVideo={vi.fn()}
        onViewGallery={vi.fn()}
      />
    </ThemeProvider>
  );
  const [briefing, workshop] = screen.getAllByTestId('calendar-event-row');
  expect(within(briefing).getAllByText('23-12-2026')).toHaveLength(2);
  expect(within(briefing).getByText('Online')).toBeVisible();
  expect(within(workshop).getByText('24-12-2026')).toBeVisible();
  expect(within(workshop).getByText('25-12-2026')).toBeVisible();
});

it('shows both dates and clocks from ordinary event instants in the viewer time zone', () => {
  const event = { ...range, startTime: '19:00', endTime: '18:15' };
  renderWithProviders(
    <ThemeProvider theme={theme}>
      <EventDetails open onClose={vi.fn()} event={event as unknown as IEventAnnouncement} />
    </ThemeProvider>
  );
  expect(within(screen.getByRole('dialog')).getByText('00:30 - 23:45')).toBeVisible();
});

it('uses the written meeting day in direct details', () => {
  renderWithProviders(
    <ThemeProvider theme={theme}>
      <EventDetails open onClose={vi.fn()} event={meeting} />
    </ThemeProvider>
  );
  const expected = dayjs('2026-12-23').toDate().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  expect(within(screen.getByRole('dialog')).getByText(expected)).toBeVisible();
});

it('shows the saved online meeting URL and the stored repeat pattern in direct details', () => {
  const online = {
    ...meeting,
    mode: 0,
    venue: 'https://school.example/room',
    isRecurring: true,
    recurrenceJson: JSON.stringify({
      repeatFrequency: 'Weekly',
      customDays: ['Monday'],
      repeatUntil: '2027-01-25',
    }),
  };
  renderWithProviders(
    <ThemeProvider theme={theme}>
      <EventDetails open onClose={vi.fn()} event={online} />
    </ThemeProvider>
  );
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.getByRole('link', { name: online.venue })).toHaveAttribute('href', online.venue);
  expect(dialog.getByText('Occurs every Monday until 25 Jan 2027')).toBeVisible();
});
