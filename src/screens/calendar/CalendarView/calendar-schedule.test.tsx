import dayjs from 'dayjs';
import { it, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import CommonCalender from 'src/components/calender';
import { render, waitFor } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import { toCalendarEvent } from './calendar-event';
import { buildEventPayload } from '../Events/components/buildEventPayload';
import { getEventInitialValues } from '../Events/components/getEventInitialValues';

const theme = createTheme(defaultSettings);

it('renders the requested range and single-digit meeting clocks on the same calendar day', async () => {
  const date = '2026-12-23';
  const scheduled = buildEventPayload(
    {
      ...getEventInitialValues(null, {}),
      title: 'Activity',
      isMeeting: false,
      startDate: dayjs(`${date}T11:15`),
      endDate: dayjs(`${date}T12:30`),
    },
    'year'
  );
  if (!scheduled.startDate || !scheduled.endDate) throw new Error('Activity dates missing');
  const items = [
    {
      id: 'activity',
      title: scheduled.title,
      calendarItemType: 0,
      startDate: scheduled.startDate,
      endDate: scheduled.endDate,
      startTime: scheduled.startTime,
      endTime: scheduled.endTime,
    },
    {
      id: 'meeting',
      title: 'Meeting',
      calendarItemType: 0,
      startDate: date,
      endDate: date,
      startTime: '9:00',
      endTime: '10:00',
    },
  ];
  const rendered = new Map<string, string[]>();
  render(
    <ThemeProvider theme={theme}>
      <CommonCalender
        data={items.map((item) => toCalendarEvent(item, theme.palette))}
        showCalendarToolbar={false}
        initialView="timeGridWeek"
        initialDate={date}
        eventDidMount={({ event }) => {
          rendered.set(event.title, [event.startStr.slice(0, 16), event.endStr.slice(0, 16)]);
        }}
      />
    </ThemeProvider>
  );
  await waitFor(() => expect(rendered.size).toBe(2));
  expect(rendered.get('Activity')).toEqual([`${date}T11:15`, `${date}T12:30`]);
  expect(rendered.get('Meeting')).toEqual([`${date}T09:00`, `${date}T10:00`]);
});
