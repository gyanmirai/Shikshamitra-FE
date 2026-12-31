import type { TeacherStudentDashboard } from 'src/redux/student/dashboard/student-module-dashboard-types';

import Link from 'next/link';
import { useTheme } from '@mui/material/styles';
import { Iconify } from 'src/components/iconify';
import { fNumber } from 'src/utils/format-number';
import { Chart, useChart } from 'src/components/chart';
import { EmptyContent } from 'src/components/empty-content';
import { Box, Grid, Stack, Button, Typography, LinearProgress } from '@mui/material';

import { registerNeedsSubmission } from './teacher-dashboard-attendance';
import { dashboardSafeHref } from '../admin-workspace/admin-phase2-records';
import { StudentDashboardIcon } from '../components/student-dashboard-icon';
import { AdminDashboardPanel } from '../admin-workspace/admin-dashboard-panel';

export function TeacherDailyAttendance({
  data,
  onOpenRegisters,
}: {
  data: TeacherStudentDashboard;
  onOpenRegisters: () => void;
}) {
  const theme = useTheme();
  const registers = data.registers ?? [];
  const expected = registers.filter((row) => row.status !== 'notScheduled');
  const submitted = expected.filter((row) => row.status === 'submitted' || row.status === 'review');
  const marksAvailable = submitted.every(
    (row) => row.present != null && row.absent != null && row.onApprovedLeave != null
  );
  const marks = [
    {
      label: 'Present',
      value: submitted.reduce((sum, row) => sum + (row.present ?? 0), 0),
      color: theme.palette.primary.main,
    },
    {
      label: 'Absent',
      value: submitted.reduce((sum, row) => sum + (row.absent ?? 0), 0),
      color: theme.palette.grey[500],
    },
    {
      label: 'On approved leave',
      value: submitted.reduce((sum, row) => sum + (row.onApprovedLeave ?? 0), 0),
      color: theme.palette.grey[400],
    },
  ];
  const marked = marks.reduce((sum, row) => sum + row.value, 0);
  const chartOptions = useChart({
    labels: marks.map((row) => row.label),
    colors: marks.map((row) => row.color),
    legend: { show: false },
    dataLabels: { enabled: false },
    plotOptions: { pie: { donut: { size: '78%' } } },
  });
  const progressLabel = `${fNumber(submitted.length)} of ${fNumber(expected.length)} ${expected.length === 1 ? 'register' : 'registers'} submitted`;
  return (
    <AdminDashboardPanel
      title={data.schoolDate === data.schoolToday ? 'Today’s Attendance' : 'Attendance summary'}
      icon="mdi:calendar-check-outline"
      description={
        data.provisional
          ? 'Some classes do not have a confirmed attendance schedule.'
          : 'Student marks are counted from submitted registers.'
      }
    >
      {data.availability === 'outsideYear' ? (
        <EmptyContent title="Choose a date in this academic year" />
      ) : data.registers == null ? (
        <EmptyContent title="Attendance is unavailable with your current access" />
      ) : !expected.length ? (
        <EmptyContent title="No attendance registers scheduled" sx={{ py: 1 }} />
      ) : (
        <Stack direction={{ xs: 'column', sm: 'row' }} alignItems="center" gap={2}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            gap={1.5}
            alignItems="center"
            sx={{ flex: 1, minWidth: 0, width: 1 }}
          >
            {marksAvailable && marked > 0 ? (
              <Box sx={{ width: 145, height: 145, position: 'relative', flexShrink: 0 }}>
                <Chart
                  type="donut"
                  options={chartOptions}
                  series={marks.map((row) => row.value)}
                  height={145}
                />
                <Stack
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    pointerEvents: 'none',
                    justifyContent: 'center',
                    alignItems: 'center',
                  }}
                >
                  <Typography variant="h5">{fNumber(marked)}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    Marked
                  </Typography>
                </Stack>
              </Box>
            ) : (
              <Stack alignItems="center" sx={{ flexShrink: 0, minWidth: 110 }}>
                <Typography variant="h5">{marksAvailable ? '0' : '—'}</Typography>
                <Typography variant="caption" color="text.secondary">
                  Marked
                </Typography>
              </Stack>
            )}
            <Stack spacing={0.75} sx={{ flex: 1, minWidth: 0, width: 1 }}>
              {marks.map((row) => (
                <Stack key={row.label} direction="row" gap={0.75} alignItems="center">
                  <Box
                    sx={{
                      width: 9,
                      height: 9,
                      borderRadius: 0.5,
                      bgcolor: row.color,
                      flexShrink: 0,
                    }}
                  />
                  <Typography variant="body2" sx={{ flex: 1 }}>
                    {row.label}
                  </Typography>
                  <Typography variant="subtitle2">
                    {marksAvailable ? fNumber(row.value) : '—'}
                  </Typography>
                </Stack>
              ))}
            </Stack>
          </Stack>
          <Stack spacing={1} sx={{ flex: 1, minWidth: 0, width: 1 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography variant="subtitle2">Registers submitted</Typography>
              <Typography variant="h6">
                {submitted.length}/{expected.length}
              </Typography>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={(submitted.length / expected.length) * 100}
              aria-label="Attendance register submission progress"
              aria-valuetext={progressLabel}
              sx={{
                height: 8,
                borderRadius: 1,
                '@media (prefers-reduced-motion: reduce)': {
                  '& .MuiLinearProgress-bar': { transition: 'none' },
                },
              }}
            />
            <Stack direction="row" gap={1} flexWrap="wrap">
              <Typography variant="caption" color="text.secondary">
                {expected.filter((row) => row.status === 'draft').length} draft
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {expected.filter((row) => row.status === 'missing').length} not started
              </Typography>
            </Stack>
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              startIcon={<Iconify icon="mdi:calendar-check-outline" />}
              onClick={onOpenRegisters}
              sx={{ alignSelf: 'flex-start' }}
            >
              Open registers
            </Button>
          </Stack>
        </Stack>
      )}
    </AdminDashboardPanel>
  );
}

export function TeacherQuickActions({
  data,
  reportHref,
  onOpenPending,
  onOpenLeave,
}: {
  data: TeacherStudentDashboard;
  reportHref?: string;
  onOpenPending: () => void;
  onOpenLeave: () => void;
}) {
  const markable =
    data.registers?.filter((row) => registerNeedsSubmission(row) && row.canMark && row.href) ?? [];
  const actions: { label: string; icon: string; href?: string; onClick?: () => void }[] = [
    ...(markable.length
      ? [
          {
            label: 'Mark attendance',
            icon: 'mdi:calendar-check-outline',
            onClick: onOpenPending,
            href: markable.length === 1 ? dashboardSafeHref(markable[0].href) : undefined,
          },
        ]
      : []),
    ...(data.studentsHref
      ? [
          {
            label: 'View students',
            icon: 'mdi:account-group-outline',
            href: dashboardSafeHref(data.studentsHref),
          },
        ]
      : []),
    ...(data.pendingLeaveCount != null
      ? [{ label: 'Leave requests', icon: 'mdi:calendar-arrow-right', onClick: onOpenLeave }]
      : []),
    ...(reportHref
      ? [{ label: 'Attendance report', icon: 'mdi:chart-box-outline', href: reportHref }]
      : []),
  ];
  if (!actions.length) return null;
  return (
    <AdminDashboardPanel title="Quick actions" icon="mdi:lightning-bolt-outline">
      <Grid container spacing={1}>
        {actions.map((action) => (
          <Grid size={{ xs: 12, sm: 6 }} key={action.label}>
            <Button
              fullWidth
              variant="outlined"
              color="inherit"
              startIcon={<StudentDashboardIcon icon={action.icon} size={24} />}
              endIcon={<Iconify icon="mdi:chevron-right" />}
              sx={{
                justifyContent: 'space-between',
                minHeight: 48,
                textAlign: 'left',
                whiteSpace: 'normal',
              }}
              {...(action.href
                ? { component: Link, href: action.href, prefetch: false }
                : { onClick: action.onClick })}
            >
              {action.label}
            </Button>
          </Grid>
        ))}
      </Grid>
    </AdminDashboardPanel>
  );
}
