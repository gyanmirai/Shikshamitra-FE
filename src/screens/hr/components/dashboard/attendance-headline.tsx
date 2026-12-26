'use client';

import type { DashboardCounts } from 'src/redux/hr/hrOperationalDashboardApi';

import { Typography } from '@mui/material';

import { Figure } from './figure';
import { plural, formatShare, formatCount, formatWeekday } from './format';
import {
  attendedStaff,
  expectedStaff,
  attendanceDayState,
  type AttendanceDayState,
} from './attendance-view';

const messages: Record<Exclude<AttendanceDayState, 'marked'>, (day: DashboardCounts) => string> = {
  'no-staff': () => 'No eligible staff in your scope',
  'needs-setup': (day) => `Work calendars need setup for ${plural(day.needsSetup, 'staff member')}`,
  'day-off': (day) => `No staff scheduled on ${formatWeekday(day.date)}`,
  'all-away': () => 'All scheduled staff are on leave',
  'not-started': (day) => `Not marked yet for ${plural(day.notMarked, 'staff member')}`,
};

/** Leads with the attendance rate, or says in words why the day has none. */
export function AttendanceHeadline({ day }: { day: DashboardCounts }) {
  const state = attendanceDayState(day);
  if (state !== 'marked')
    return (
      <Typography variant="h5" component="p">
        {messages[state](day)}
      </Typography>
    );
  return (
    <Figure value={formatShare(attendedStaff(day), expectedStaff(day))}>
      {formatCount(attendedStaff(day))} of {plural(expectedStaff(day), 'expected staff member')}{' '}
      present{day.notMarked > 0 && `, ${formatCount(day.notMarked)} not marked yet`}
    </Figure>
  );
}
