import { Iconify } from 'src/components/iconify';
import { fNumber } from 'src/utils/format-number';
import CustomTooltip from 'src/components/custom-tooltip';
import { EmptyContent } from 'src/components/empty-content';
import { Box, Card, Grid, Stack, Button, Skeleton, Typography, IconButton } from '@mui/material';

import { DashboardAnimatedCount } from '../admin-workspace/admin-dashboard-overview';
import { AdminDashboardPanel, DashboardMetricIcon } from '../admin-workspace/admin-dashboard-panel';

import type { hodDashboardCounts } from './hod-dashboard-data';

type Counts = ReturnType<typeof hodDashboardCounts>;
type Action = {
  label: string;
  action: string;
  icon: string;
  value?: number | null;
  onClick: () => void;
};

function attendanceAction(counts: Counts | undefined, onClick: () => void): Action {
  return {
    label: 'Attendance registers to submit',
    action: 'View registers',
    value: counts?.registers,
    icon: 'mdi:clipboard-clock-outline',
    onClick,
  };
}

function evaluationAction(counts: Counts | undefined, onClick: () => void): Action {
  return {
    label: 'Evaluations pending',
    action: 'View evaluations',
    value: counts?.evaluations,
    icon: 'mdi:chart-bar',
    onClick,
  };
}

export function HodDashboardSummary({
  counts,
  onOpenClasses,
  onOpenRegisters,
  onOpenEvaluations,
}: {
  counts?: Counts;
  onOpenClasses: () => void;
  onOpenRegisters: () => void;
  onOpenEvaluations: () => void;
}) {
  const cards: Action[] = [
    {
      label: 'Classes in scope',
      action: 'View classes in scope',
      value: counts?.classes,
      icon: 'mdi:layers-outline',
      onClick: onOpenClasses,
    },
    { ...attendanceAction(counts, onOpenRegisters), label: 'Registers to submit' },
    evaluationAction(counts, onOpenEvaluations),
  ];
  return (
    <Grid container spacing={1.5} aria-label="Student dashboard totals">
      {cards.map(({ label, action, icon, value, onClick }) => (
        <Grid key={label} size={{ xs: 12, sm: 4 }}>
          <Card
            variant="outlined"
            role="group"
            aria-label={label}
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
            <DashboardMetricIcon icon={icon} />
            <Stack sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" fontWeight={600}>
                {label}
              </Typography>
              {!counts ? (
                <Skeleton width={48} height={31} aria-label={`Loading ${label}`} />
              ) : value == null ? (
                <Typography variant="body2" color="text.secondary" aria-label="Unavailable">
                  —
                </Typography>
              ) : (
                <DashboardAnimatedCount key={value} value={value} />
              )}
            </Stack>
            {value != null && (
              <CustomTooltip title={action} describeChild>
                <IconButton
                  size="small"
                  aria-label={`${action} (${fNumber(value)})`}
                  onClick={onClick}
                  sx={{
                    width: { xs: 44, sm: 36 },
                    height: { xs: 44, sm: 36 },
                    color: 'text.secondary',
                  }}
                >
                  <Iconify icon="mdi:arrow-right" width={20} aria-hidden />
                </IconButton>
              </CustomTooltip>
            )}
          </Card>
        </Grid>
      ))}
    </Grid>
  );
}

export function HodDashboardAttention({
  counts,
  onOpenRegisters,
  onOpenSyllabus,
  onOpenEvaluations,
}: {
  counts?: Counts;
  onOpenRegisters: () => void;
  onOpenSyllabus: () => void;
  onOpenEvaluations: () => void;
}) {
  const items: Action[] = [
    attendanceAction(counts, onOpenRegisters),
    {
      label: 'Syllabus progress to review',
      action: 'View syllabus',
      value: counts?.syllabus,
      icon: 'mdi:book-open-variant-outline',
      onClick: onOpenSyllabus,
    },
    evaluationAction(counts, onOpenEvaluations),
  ];
  const rows = items.filter(({ value }) => value != null);

  return (
    <AdminDashboardPanel title="Needs Attention" icon="mdi:calendar-alert-outline">
      {!counts ? (
        <Skeleton variant="rounded" height={138} aria-label="Loading needs attention" />
      ) : !rows.length ? (
        <EmptyContent
          title="No work queues available"
          slotProps={{ img: { width: 90 } }}
          sx={{ py: 2 }}
        />
      ) : (
        <Stack
          component="ul"
          sx={{
            p: 0,
            m: 0,
            listStyle: 'none',
            '& > li + li': { borderTop: 1, borderColor: 'divider' },
          }}
        >
          {rows.map(({ label, value, action, icon, onClick }) => (
            <Box
              key={label}
              component="li"
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: 'auto 1fr auto',
                  sm: 'auto 1fr auto minmax(116px, auto)',
                },
                gap: 1,
                alignItems: 'center',
                py: 0.75,
              }}
            >
              <DashboardMetricIcon icon={icon} />
              <Typography variant="body2">{label}</Typography>
              <Typography variant="subtitle2">{fNumber(value)}</Typography>
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                onClick={onClick}
                sx={{
                  gridColumn: { xs: '2 / -1', sm: 'auto' },
                  justifySelf: 'end',
                  whiteSpace: 'nowrap',
                }}
              >
                {action}
              </Button>
            </Box>
          ))}
        </Stack>
      )}
    </AdminDashboardPanel>
  );
}
