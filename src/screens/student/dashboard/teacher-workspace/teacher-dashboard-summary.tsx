import type { TeacherStudentDashboard } from 'src/redux/student/dashboard/student-module-dashboard-types';

import { Iconify } from 'src/components/iconify';
import { fNumber } from 'src/utils/format-number';
import CustomTooltip from 'src/components/custom-tooltip';
import { Card, Grid, Stack, Skeleton, Typography, IconButton } from '@mui/material';

import { DashboardAnimatedCount } from '../admin-workspace/admin-dashboard-overview';
import { DashboardActionLink, DashboardMetricIcon } from '../admin-workspace/admin-dashboard-panel';

export function TeacherDashboardSummary({
  data,
  pendingCount,
  divisionId,
  isToday,
  onOpenClasses,
  onOpenPending,
  onOpenAbsences,
}: {
  data?: TeacherStudentDashboard;
  pendingCount?: number;
  divisionId?: string;
  isToday: boolean;
  onOpenClasses?: () => void;
  onOpenPending?: () => void;
  onOpenAbsences?: () => void;
}) {
  const cards = [
    {
      id: 'classes',
      label: 'Assigned classes',
      value: data && (divisionId ? 1 : data.classes.length),
      icon: 'mdi:school-outline',
      action: 'View assigned classes',
      onClick: onOpenClasses,
    },
    {
      id: 'students',
      label: 'Active students',
      value: data?.activeStudents,
      icon: 'mdi:account-group-outline',
      action: 'View students',
      href: data?.studentsHref || undefined,
    },
    {
      id: 'pending',
      label: isToday ? 'Registers to submit today' : 'Registers to submit',
      value: pendingCount,
      icon: 'mdi:clipboard-clock-outline',
      action: 'View registers to submit',
      onClick: pendingCount ? onOpenPending : undefined,
    },
    {
      id: 'absences',
      label: 'Absent in submitted registers',
      value: data?.absentCount,
      icon: 'mdi:account-off-outline',
      action: 'View absences',
      onClick: data?.absences?.length ? onOpenAbsences : undefined,
    },
  ];

  return (
    <Grid container spacing={1.5} aria-label="Student dashboard totals">
      {cards.map((card) => (
        <Grid key={card.id} size={{ xs: 12, sm: 6, lg: 3 }}>
          <Card
            variant="outlined"
            sx={{
              p: 1.5,
              minHeight: 84,
              height: 1,
              borderRadius: 2,
              display: 'flex',
              alignItems: 'center',
              gap: 1,
            }}
          >
            <DashboardMetricIcon icon={card.icon} />
            <Stack
              justifyContent="space-between"
              sx={{ alignSelf: 'stretch', minWidth: 0, flex: 1 }}
            >
              <Typography variant="body2" fontWeight={600}>
                {card.label}
              </Typography>
              {!data ? (
                <Skeleton width={48} height={31} aria-label={`Loading ${card.label}`} />
              ) : card.value != null ? (
                <DashboardAnimatedCount key={card.value} value={card.value} />
              ) : (
                <Typography variant="body2" color="text.secondary" aria-label="Unavailable">
                  —
                </Typography>
              )}
            </Stack>
            {data && card.onClick ? (
              <CustomTooltip title={card.action} describeChild>
                <IconButton
                  size="small"
                  aria-label={card.action}
                  onClick={card.onClick}
                  sx={{
                    width: { xs: 44, sm: 36 },
                    height: { xs: 44, sm: 36 },
                    color: 'text.secondary',
                  }}
                >
                  <Iconify icon="mdi:arrow-right" width={20} aria-hidden />
                </IconButton>
              </CustomTooltip>
            ) : (
              <DashboardActionLink
                href={card.href}
                label={card.action}
                ariaLabel={
                  card.value == null
                    ? card.action
                    : `${card.label}: ${fNumber(card.value)}. Open workspace`
                }
              />
            )}
          </Card>
        </Grid>
      ))}
    </Grid>
  );
}
