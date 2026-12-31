import type { HodStudentDashboard } from 'src/redux/student/dashboard/student-module-dashboard-types';

import { fNumber } from 'src/utils/format-number';
import { EmptyContent } from 'src/components/empty-content';
import { Box, Grid, Stack, Button, Typography, LinearProgress } from '@mui/material';

import { hodDashboardCounts } from './hod-dashboard-data';
import { dashboardProgressSx } from './hod-dashboard-attendance';
import { StudentDashboardIcon } from '../components/student-dashboard-icon';
import {
  AdminDashboardPanel,
  DashboardActionButton,
} from '../admin-workspace/admin-dashboard-panel';

export function HodSyllabusSummary({
  data,
  onOpen,
}: {
  data: HodStudentDashboard;
  onOpen: () => void;
}) {
  const {
    completedChapters: completed,
    totalChapters: total,
    syllabus: behind,
  } = hodDashboardCounts(data);
  const percentage = total && completed != null ? Math.round((completed / total) * 100) : 0;

  return (
    <AdminDashboardPanel
      title="Syllabus progress"
      icon="mdi:book-open-variant-outline"
      description="Current chapter completion across the selected class and subject assignments. Chapters behind schedule are part of the remaining work."
      action={
        total != null && <DashboardActionButton label="View syllabus progress" onClick={onOpen} />
      }
    >
      {completed == null || total == null ? (
        <EmptyContent title="Syllabus progress is unavailable" sx={{ py: 2 }} />
      ) : total === 0 ? (
        <EmptyContent title="No chapters assigned" sx={{ py: 2 }} />
      ) : (
        <Stack spacing={1.5}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
            <Typography variant="subtitle1">
              {fNumber(completed)} / {fNumber(total)} chapters completed
            </Typography>
            <Typography variant="subtitle1">{percentage}%</Typography>
          </Stack>
          <LinearProgress
            variant="determinate"
            value={percentage}
            aria-label="Syllabus completion"
            aria-valuetext={`${completed} of ${total} chapters completed`}
            sx={dashboardProgressSx}
          />
          <Grid container spacing={1}>
            {[
              { label: 'Completed', value: completed },
              { label: 'Remaining', value: total - completed },
              { label: 'Behind schedule', value: behind },
            ].map(({ label, value }) => (
              <Grid key={label} size={{ xs: 12, sm: 4 }}>
                <Box sx={{ px: 1, py: 0.75, bgcolor: 'background.neutral', borderRadius: 1 }}>
                  <Typography variant="caption" color="text.secondary">
                    {label}
                  </Typography>
                  <Typography variant="h6">{value == null ? '—' : fNumber(value)}</Typography>
                </Box>
              </Grid>
            ))}
          </Grid>
        </Stack>
      )}
    </AdminDashboardPanel>
  );
}

export function HodQuickActions({
  data,
  onOpenRegisters,
  onOpenSyllabus,
  onOpenEvaluations,
  onOpenTeam,
}: {
  data: HodStudentDashboard;
  onOpenRegisters: () => void;
  onOpenSyllabus: () => void;
  onOpenEvaluations: () => void;
  onOpenTeam: () => void;
}) {
  const actions = [
    {
      label: 'View registers',
      icon: 'mdi:calendar-check-outline',
      enabled: data.canViewAttendance && data.attendanceAvailability === 'available',
      onClick: onOpenRegisters,
    },
    {
      label: 'Review syllabus',
      icon: 'mdi:book-open-variant-outline',
      enabled: data.canViewProgress,
      onClick: onOpenSyllabus,
    },
    {
      label: 'Review evaluations',
      icon: 'mdi:clipboard-check-outline',
      enabled: data.canViewEvaluations,
      onClick: onOpenEvaluations,
    },
    {
      label: 'View team',
      icon: 'mdi:account-group-outline',
      enabled: data.reportingTeachers != null,
      onClick: onOpenTeam,
    },
  ].filter(({ enabled }) => enabled);
  return (
    <AdminDashboardPanel title="Quick actions" icon="mdi:lightning-bolt-outline">
      {actions.length ? (
        <Grid container spacing={1}>
          {actions.map(({ label, icon, onClick }) => (
            <Grid key={label} size={{ xs: 6, md: 3 }}>
              <Button
                fullWidth
                variant="outlined"
                color="inherit"
                onClick={onClick}
                sx={{
                  height: 1,
                  minHeight: 84,
                  flexDirection: 'column',
                  gap: 0.75,
                  whiteSpace: 'normal',
                  px: 1,
                }}
              >
                <StudentDashboardIcon icon={icon} size={26} />
                {label}
              </Button>
            </Grid>
          ))}
        </Grid>
      ) : (
        <EmptyContent title="No actions available" sx={{ py: 2 }} />
      )}
    </AdminDashboardPanel>
  );
}
