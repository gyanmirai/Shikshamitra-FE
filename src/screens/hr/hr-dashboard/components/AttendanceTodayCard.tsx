'use client';

import type { OperationalOverview } from 'src/redux/hr/hrOperationalDashboardApi';

import { useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { Box, Stack, Button, Typography } from '@mui/material';
import {
  DayStrip,
  SegmentBar,
  SegmentLegend,
  formatDayMonth,
  attendanceStrip,
  SectionSkeleton,
  DashboardSection,
  hasScheduledStaff,
  attendanceSegments,
  AttendanceHeadline,
  SectionStateMessage,
} from 'src/screens/hr/components/dashboard';

import type { DashboardLinks } from '../attention-items';

export function AttendanceTodayCard({
  data,
  links,
}: {
  data?: OperationalOverview;
  links: DashboardLinks;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const trend = data?.trend ?? [];
  const day = trend.find((counts) => counts.date === picked) ?? data?.summary ?? undefined;
  const isToday = day?.date === data?.asOfDate;
  const ready = data?.attendanceState === 'Available' && day;

  return (
    <DashboardSection
      icon="mdi:calendar-check-outline"
      title={day && !isToday ? `Attendance on ${formatDayMonth(day.date)}` : 'Attendance Today'}
      action={
        ready && isToday && day.notMarked > 0 && links.markAttendance ? (
          <Button
            component={RouterLink}
            href={links.markAttendance}
            size="small"
            variant="outlined"
            startIcon={<Iconify icon="mdi:calendar-check-outline" aria-hidden />}
          >
            Mark attendance
          </Button>
        ) : undefined
      }
      link={
        links.attendance
          ? {
              href: day && !isToday ? `${links.attendance}?date=${day.date}` : links.attendance,
              label: 'Open attendance',
            }
          : undefined
      }
    >
      {!data ? (
        <SectionSkeleton rows={5} />
      ) : !ready ? (
        <SectionStateMessage state={data.attendanceState} subject="Attendance" />
      ) : (
        <Stack spacing={1.75}>
          <Box aria-live="polite">
            <AttendanceHeadline day={day} />
          </Box>
          {hasScheduledStaff(day) && (
            <>
              <SegmentBar label="Attendance split" segments={attendanceSegments(day)} />
              <SegmentLegend segments={attendanceSegments(day)} />
            </>
          )}
          {trend.length > 1 && (
            <Box>
              <Typography component="h3" variant="subtitle2" sx={{ mb: 1 }}>
                Last Seven Days
              </Typography>
              <DayStrip
                label="Last seven days"
                selected={day.date}
                onSelect={setPicked}
                {...attendanceStrip(trend)}
              />
            </Box>
          )}
        </Stack>
      )}
    </DashboardSection>
  );
}
