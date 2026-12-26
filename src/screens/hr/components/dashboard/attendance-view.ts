import type { DashboardCounts } from 'src/redux/hr/hrOperationalDashboardApi';

import type { StripDay } from './day-strip';
import type { Segment } from './segment-bar';

type StatusCounts = Omit<DashboardCounts, 'date' | 'needsReview'>;

export const attendanceSegments = (counts: StatusCounts): Segment[] => [
  { key: 'present', label: 'Present', value: counts.present, tone: 'positive' },
  { key: 'halfDay', label: 'Half day', value: counts.halfDay, tone: 'partial' },
  { key: 'onLeave', label: 'On leave', value: counts.onLeave, tone: 'away' },
  { key: 'notMarked', label: 'Not marked', value: counts.notMarked, tone: 'pending' },
  { key: 'absent', label: 'Absent', value: counts.absent, tone: 'negative' },
];

/** Staff who should be at work: scheduled that day and not on approved full-day leave. */
export const expectedStaff = (counts: StatusCounts) =>
  counts.present + counts.halfDay + counts.notMarked + counts.absent;

export const attendedStaff = (counts: StatusCounts) => counts.present + counts.halfDay;

const scheduledStaff = (counts: StatusCounts) => expectedStaff(counts) + counts.onLeave;

export type AttendanceDayState =
  'no-staff' | 'needs-setup' | 'day-off' | 'all-away' | 'not-started' | 'marked';

/** Separates days without a meaningful rate, so a holiday or unmarked day never reads as 0%. */
export const attendanceDayState = (counts: StatusCounts): AttendanceDayState => {
  if (counts.staffCount === 0) return 'no-staff';
  if (scheduledStaff(counts) === 0)
    // A few missing calendars do not change what a day off means for everyone else.
    return counts.needsSetup > counts.notScheduled ? 'needs-setup' : 'day-off';
  if (expectedStaff(counts) === 0) return 'all-away';
  if (attendedStaff(counts) + counts.absent === 0 && counts.notMarked > 0) return 'not-started';
  return 'marked';
};

/** Days with scheduled staff have a split worth drawing, even before anyone is marked. */
export const hasScheduledStaff = (counts: StatusCounts) => scheduledStaff(counts) > 0;

const dayNotes: Partial<Record<AttendanceDayState, string>> = {
  'no-staff': 'No eligible staff',
  'needs-setup': 'Work calendar needs setup',
  'day-off': 'Not a working day',
};

export const attendanceStrip = (
  trend: DashboardCounts[],
  unavailableDates: string[] = []
): { days: StripDay[]; max: number } => ({
  days: trend.map((day) => ({
    date: day.date,
    segments: attendanceSegments(day),
    note: unavailableDates.includes(day.date)
      ? 'Academic year unavailable'
      : dayNotes[attendanceDayState(day)],
  })),
  max: Math.max(0, ...trend.map(scheduledStaff)),
});
