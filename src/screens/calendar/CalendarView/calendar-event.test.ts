import { it, expect } from 'vitest';
import { createTheme, getContrastRatio } from '@mui/material/styles';

import { toCalendarEvent } from './calendar-event';

const { palette } = createTheme();
const event = {
  id: 'one',
  title: 'School meeting',
  calendarItemType: 0,
  color: '',
  startDate: '2026-12-23T00:00:00+05:30',
  endDate: '2026-12-23T00:00:00+05:30',
  startTime: '09:00:00',
  endTime: '10:00:00',
};

it('uses a single local time range without FullCalendar recurrence fields', () => {
  const item = toCalendarEvent(event, palette);
  expect(item).toMatchObject({
    id: '0:one',
    title: event.title,
    start: '2026-12-23T09:00:00',
    end: '2026-12-23T10:00:00',
    allDay: false,
  });
  expect(item).not.toHaveProperty('startTime');
  expect(item).not.toHaveProperty('endTime');
});

it('pads single-digit hours accepted by the event API for the calendar grid', () => {
  const item = toCalendarEvent({ ...event, startTime: '8:05', endTime: '9:45' }, palette);
  expect(item).toMatchObject({ start: '2026-12-23T08:05', end: '2026-12-23T09:45' });
});

it('renders the inclusive last day of a holiday and keeps its source dates available for details', () => {
  const holiday = { ...event, calendarItemType: 1, endDate: '2026-12-24T00:00:00+05:30' };
  const item = toCalendarEvent(holiday, palette);
  expect(item).toMatchObject({ id: '1:one', start: '2026-12-23', end: '2026-12-25', allDay: true });
  expect(holiday.endDate).toBe('2026-12-24T00:00:00+05:30');
});

it.each(['', '#000000', '#ffffff', '#008661'])('keeps event text readable on %s', (color) => {
  const item = toCalendarEvent({ ...event, color }, palette);
  expect(getContrastRatio(item.textColor, item.color)).toBeGreaterThanOrEqual(4.5);
});
