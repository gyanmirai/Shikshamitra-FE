'use client';

import type { AttendanceDashboard } from 'src/redux/hr/hrOperationalDashboardApi';

import { hrPaths } from 'src/constants/hr-menus';
import { Box, Stack, Typography } from '@mui/material';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import {
  DayStrip,
  DayCounts,
  SegmentBar,
  formatCount,
  SegmentLegend,
  formatDayMonth,
  attendanceStrip,
  SectionSkeleton,
  DashboardSection,
  hasScheduledStaff,
  attendanceSegments,
  AttendanceHeadline,
} from 'src/screens/hr/components/dashboard';

import { AttendanceFollowUp } from './attendance-follow-up';
import { AttendanceDepartments } from './attendance-departments';

const twoColumns = {
  gap: 2,
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 5fr) minmax(0, 7fr)' },
};

function DailyStatus({ data, unavailable }: { data: AttendanceDashboard; unavailable: boolean }) {
  const { summary } = data;
  const segments = attendanceSegments(summary);
  return (
    <DashboardSection
      icon="mdi:calendar-check-outline"
      title="Daily Status"
      description={
        !unavailable && summary.staffCount > 0
          ? `${formatCount(summary.staffCount)} eligible staff`
          : undefined
      }
    >
      {unavailable ? (
        <HrNotice>
          Staff scope could not be resolved for this date because the academic year is missing or
          overlaps another year.
        </HrNotice>
      ) : summary.staffCount === 0 ? (
        <HrNotice>No eligible staff in your scope for this date.</HrNotice>
      ) : (
        <Stack spacing={2.5}>
          <AttendanceHeadline day={summary} />
          {hasScheduledStaff(summary) && (
            <>
              <SegmentBar label="Attendance split" height={16} segments={segments} />
              <SegmentLegend columns={2} segments={segments} />
            </>
          )}
          {(summary.notScheduled > 0 || summary.needsSetup > 0) && (
            <Typography variant="body2" color="text.secondary">
              {[
                summary.notScheduled > 0 && `${formatCount(summary.notScheduled)} not scheduled`,
                summary.needsSetup > 0 &&
                  `${formatCount(summary.needsSetup)} without a work calendar`,
              ]
                .filter(Boolean)
                .join(', ')}
              . They are not counted in the rate.
            </Typography>
          )}
        </Stack>
      )}
    </DashboardSection>
  );
}

function AttendanceTrend({ data }: { data: AttendanceDashboard }) {
  const { trend, unavailableDates, summary } = data;
  const available = trend.filter((day) => !unavailableDates.includes(day.date));
  const strip = attendanceStrip(trend, unavailableDates);
  return (
    <DashboardSection
      icon="mdi:chart-bar"
      title="Seven-Day Attendance"
      description={`${formatDayMonth(trend[0].date)} to ${formatDayMonth(summary.date)}. A taller column means more scheduled staff.`}
    >
      {available.some((day) => day.staffCount > 0) ? (
        <Stack spacing={1.5}>
          <DayStrip label="Attendance by day" height={150} selected={summary.date} {...strip} />
          <DayCounts
            days={strip.days}
            dayHref={(date) => `${hrPaths.attendance.dashboard}?date=${date}`}
          />
        </Stack>
      ) : (
        <Typography variant="body2" color="text.secondary">
          {available.length
            ? 'No attendance trend for this period.'
            : 'No academic year could be resolved for this period.'}
        </Typography>
      )}
    </DashboardSection>
  );
}

export function AttendanceDashboardContent({
  data,
  canTrack,
  registerHref,
}: {
  data: AttendanceDashboard;
  canTrack: boolean;
  registerHref?: string;
}) {
  const unavailable = data.unavailableDates.includes(data.summary.date);
  const canViewNames = canTrack && data.review !== undefined;
  const groups = canViewNames && !unavailable ? (data.groups ?? []) : [];

  return (
    <Stack spacing={2}>
      <Box sx={twoColumns}>
        <DailyStatus data={data} unavailable={unavailable} />
        <AttendanceTrend data={data} />
      </Box>
      <AttendanceFollowUp
        data={data}
        unavailable={unavailable}
        canViewNames={canViewNames}
        registerHref={registerHref}
      />
      {groups.length > 0 && <AttendanceDepartments groups={groups} />}
    </Stack>
  );
}

export function AttendanceDashboardSkeleton() {
  return (
    <Box aria-busy="true" sx={twoColumns}>
      <DashboardSection icon="mdi:calendar-check-outline" title="Daily Status">
        <SectionSkeleton rows={4} />
      </DashboardSection>
      <DashboardSection icon="mdi:chart-bar" title="Seven-Day Attendance">
        <SectionSkeleton rows={4} />
      </DashboardSection>
    </Box>
  );
}
