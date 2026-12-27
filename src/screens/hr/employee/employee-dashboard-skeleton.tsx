import { Box, Paper, Skeleton, Typography } from '@mui/material';

import { employeeMetricGridSx } from './profileDashboardComponent/ProfileOverview';

export default function EmployeeDashboardSkeleton() {
  return (
    <Box role="status" aria-label="Loading staff dashboard" sx={{ minWidth: 0 }}>
      <Box sx={employeeMetricGridSx}>
        {["Today's status", 'Attendance', 'Leave balance', 'Pending leave requests'].map(
          (title) => (
            <Paper key={title} variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
              <Typography variant="subtitle2">{title}</Typography>
              <Skeleton width="45%" height={28} sx={{ my: 0.75 }} />
              <Skeleton width="85%" height={18} />
            </Paper>
          )
        )}
      </Box>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 5fr) minmax(0, 7fr)' },
          gap: 1.5,
          mt: 1.5,
        }}
      >
        {['Attendance calendar', 'Upcoming holidays'].map((title) => (
          <Paper key={title} variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
            <Typography variant="subtitle2" component="h3">
              {title}
            </Typography>
            <Skeleton width="55%" sx={{ mb: 1 }} />
            {[1, 2, 3, 4, 5, 6].map((row) => (
              <Skeleton key={row} variant="rounded" height={40} sx={{ mt: 1 }} />
            ))}
          </Paper>
        ))}
      </Box>
      <Skeleton variant="rounded" height={80} sx={{ mt: 1.5 }} />
    </Box>
  );
}
