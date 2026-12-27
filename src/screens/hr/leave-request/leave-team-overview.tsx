'use client';

import type { DashboardLeave } from 'src/redux/hr/hrOperationalDashboardApi';

import { hrPaths } from 'src/constants/hr-menus';
import { Iconify } from 'src/components/iconify';
import { useHRAccessKey } from 'src/hooks/use-hr-access-key';
import { Box, Alert, Stack, Button, Typography } from '@mui/material';
import { useGetHRLeaveTeamOverviewQuery } from 'src/redux/hr/hrOperationalDashboardApi';
import {
  formatUpdatedAt,
  isDashboardAccessError,
} from 'src/screens/hr/hr-dashboard/operational-dashboard-state';
import {
  Figure,
  plural,
  DayStrip,
  DayCounts,
  PersonList,
  formatCount,
  type Segment,
  SegmentLegend,
  type StripDay,
  type PersonRow,
  describeListed,
  SectionSkeleton,
  DashboardSection,
  formatLeaveDates,
} from 'src/screens/hr/components/dashboard';

const APPROVALS_HREF = `${hrPaths.leaveManagement.leaveCenter}?tab=approvals`;

const daySegments = (away: number, halfDay: number): Segment[] => [
  { key: 'fullDay', label: 'Full day', value: Math.max(0, away - halfDay), tone: 'away' },
  { key: 'halfDay', label: 'Half day', value: halfDay, tone: 'partial' },
];

function ListNote({ children }: { children: (string | number | null | undefined)[] }) {
  const notes = children.filter(Boolean);
  if (notes.length === 0) return null;
  return (
    <Typography variant="body2" color="text.secondary">
      {notes.join('. ')}.
    </Typography>
  );
}

/** What a reviewer needs before deciding: who is waiting, who is away and which days are thin. */
export function LeaveTeamOverviewPanel() {
  const accessKey = useHRAccessKey();
  const query = useGetHRLeaveTeamOverviewQuery(
    { accessKey },
    {
      refetchOnFocus: true,
      refetchOnReconnect: true,
      refetchOnMountOrArgChange: true,
      pollingInterval: 60_000,
      skipPollingIfUnfocused: true,
    }
  );
  const denied = isDashboardAccessError(query.error);
  const data = denied ? undefined : query.currentData;

  if (denied)
    return (
      <Alert severity="warning">
        Team leave is unavailable. Ask your administrator to review your permissions and staff
        scope.
      </Alert>
    );
  if (!data && query.isError)
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={() => query.refetch()}>
            Try again
          </Button>
        }
      >
        Team leave could not be loaded.
      </Alert>
    );

  const today = data?.asOfDate ?? '';
  const days: StripDay[] = (data?.days ?? []).map((day) => ({
    date: day.date,
    segments: daySegments(day.away, day.halfDay),
    note: day.away === 0 ? 'Nobody away' : undefined,
  }));
  const row = (leave: DashboardLeave, trailing: string, href?: string): PersonRow => ({
    id: leave.leaveId,
    name: leave.name,
    secondary: leave.department,
    trailing,
    href,
    linkLabel: href && `Review leave request from ${leave.name}`,
  });

  return (
    <Stack spacing={1.5} aria-busy={!data}>
      {data && (
        <Stack
          direction="row"
          gap={1}
          alignItems="center"
          justifyContent="space-between"
          sx={{ px: 1 }}
        >
          <Typography variant="caption" color="text.secondary" role="status">
            {query.isError ? 'Stale · ' : ''}Updated {formatUpdatedAt(data.generatedAt)} IST
          </Typography>
          <Button
            size="small"
            color="inherit"
            disabled={query.isFetching}
            onClick={() => query.refetch()}
            startIcon={<Iconify icon="mdi:refresh" aria-hidden />}
          >
            Refresh
          </Button>
        </Stack>
      )}
      <Box
        sx={{
          gap: 2,
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) minmax(0, 1fr)' },
        }}
      >
        <DashboardSection
          icon="mdi:clipboard-text-clock-outline"
          title="Requests to Decide"
          link={{ href: APPROVALS_HREF, label: 'Open approvals' }}
        >
          {!data ? (
            <SectionSkeleton rows={4} />
          ) : data.pendingCount === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No leave requests are waiting for you.
            </Typography>
          ) : (
            <Stack spacing={1.5}>
              <Figure value={formatCount(data.pendingCount)}>
                waiting
                {data.pendingStartingSoon > 0 &&
                  `, ${formatCount(data.pendingStartingSoon)} starting within two days or already started`}
              </Figure>
              <PersonList
                label="Requests to decide"
                rows={data.pending.map((leave) =>
                  row(
                    leave,
                    formatLeaveDates(leave, today),
                    `${APPROVALS_HREF}&leave=${encodeURIComponent(leave.leaveId)}`
                  )
                )}
              />
              <ListNote>
                {[
                  describeListed(data.pending.length, data.pendingCount),
                  data.oldestPendingDays &&
                    `The oldest request has waited ${plural(data.oldestPendingDays, 'day')}`,
                ]}
              </ListNote>
            </Stack>
          )}
        </DashboardSection>
        <DashboardSection
          icon="mdi:calendar-clock-outline"
          title="Team Availability"
          description="Approved leave, next 14 days"
        >
          {!data ? (
            <SectionSkeleton rows={4} />
          ) : (
            <Stack spacing={2}>
              <Figure value={formatCount(data.awayToday)}>
                of {plural(data.staffCount, 'staff member')} away today
              </Figure>
              <SegmentLegend
                columns={2}
                segments={daySegments(data.awayToday, data.days[0]?.halfDay ?? 0)}
              />
              <DayStrip
                label="Staff away by day"
                height={88}
                max={Math.max(...data.days.map((day) => day.away), 0)}
                days={days}
              />
              <DayCounts days={days} />
              {data.upcoming.length > 0 && (
                <PersonList
                  label="Approved leave in the next 14 days"
                  rows={data.upcoming.map((leave) => row(leave, formatLeaveDates(leave, today)))}
                />
              )}
              <ListNote>{[describeListed(data.upcoming.length, data.upcomingCount)]}</ListNote>
            </Stack>
          )}
        </DashboardSection>
      </Box>
    </Stack>
  );
}
