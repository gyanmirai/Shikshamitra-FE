import type { StudentDashboardAttendanceToday } from 'src/redux/student/dashboard/student-module-dashboard-types';

import { Iconify } from 'src/components/iconify';
import { fNumber } from 'src/utils/format-number';
import { Box, Stack, Divider, Typography, LinearProgress } from '@mui/material';

import { DashboardWorkspaceLink } from '../admin-workspace/admin-dashboard-panel';

export function PrincipalAttendanceSummary({
  summary,
}: {
  summary: StudentDashboardAttendanceToday;
}) {
  const counts = summary.studentAttendance;
  const submitted = summary.submitted ?? 0;
  const expected = summary.expected ?? 0;
  const completion = expected ? Math.floor((submitted / expected) * 100) : 0;
  const submissionLabel = `${fNumber(submitted)} of ${fNumber(expected)} registers submitted`;
  const registers = [
    { label: 'Submitted', value: submitted, color: 'primary.main' },
    { label: 'Draft', value: summary.draft ?? 0, color: 'warning.light' },
    { label: 'Not started', value: summary.missing ?? 0, color: 'grey.400' },
  ];

  return (
    <Stack spacing={1.5}>
      <Stack spacing={1.25} sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1.5 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
          <Typography variant="subtitle2" component="h3">
            {submissionLabel}
          </Typography>
          <Typography variant="subtitle2" color="text.secondary" aria-hidden>
            {fNumber(completion)}%
          </Typography>
        </Stack>
        <LinearProgress
          aria-label="Registers submitted"
          aria-valuetext={submissionLabel}
          variant="determinate"
          value={completion}
          sx={{
            height: 8,
            borderRadius: 1,
            bgcolor: 'background.neutral',
            '& .MuiLinearProgress-bar': { borderRadius: 1 },
            '@media (prefers-reduced-motion: reduce)': {
              '& .MuiLinearProgress-bar': { transition: 'none' },
            },
          }}
        />
        <Stack
          component="ul"
          direction="row"
          aria-label="Attendance register status"
          gap={1.25}
          sx={{ m: 0, p: 0, listStyle: 'none', flexWrap: 'wrap' }}
        >
          {registers.map(({ label, value, color }) => (
            <Stack component="li" key={label} direction="row" gap={0.5} alignItems="center">
              <Box aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color }} />
              <Typography variant="body2" color="text.secondary">
                {label}
              </Typography>
              <Typography variant="subtitle2">{fNumber(value)}</Typography>
            </Stack>
          ))}
        </Stack>
      </Stack>
      {counts && (
        <Stack spacing={0.75}>
          <Typography variant="body2" color="text.secondary">
            {fNumber(counts.present + counts.absent + counts.onApprovedLeave)} students in submitted
            registers
          </Typography>
          <Box
            component="dl"
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: { xs: 0.5, sm: 1 },
              m: 0,
            }}
          >
            {[
              { label: 'Present', value: counts.present, icon: 'mdi:check-circle-outline' },
              { label: 'Absent', value: counts.absent, icon: 'mdi:close-circle-outline' },
              {
                label: 'On approved leave',
                value: counts.onApprovedLeave,
                icon: 'mdi:calendar-check-outline',
              },
            ].map(({ label, value, icon }) => (
              <Stack
                key={label}
                spacing={0.5}
                justifyContent="space-between"
                sx={{
                  p: { xs: 0.75, sm: 1 },
                  minWidth: 0,
                  borderRadius: 1,
                  bgcolor: 'background.neutral',
                }}
              >
                <Typography component="dt" variant="body2" color="text.secondary">
                  {label}
                </Typography>
                <Typography
                  component="dd"
                  variant="h6"
                  sx={{
                    m: 0,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 0.5,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  <Iconify icon={icon} width={16} sx={{ color: 'text.secondary' }} aria-hidden />
                  {fNumber(value)}
                </Typography>
              </Stack>
            ))}
          </Box>
        </Stack>
      )}
      {summary.href && (
        <>
          <Divider />
          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
            <DashboardWorkspaceLink
              href={summary.href}
              label="View registers"
              text="View registers"
              icon="mdi:calendar-check-outline"
              pendingText="Opening attendance registers"
            />
          </Box>
        </>
      )}
    </Stack>
  );
}
