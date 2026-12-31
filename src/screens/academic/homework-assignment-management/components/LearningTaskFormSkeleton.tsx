import { Box, Grid, Skeleton } from '@mui/material';
import { Scrollbar } from 'src/components/scrollbar';

export const cardStyle = {
  p: { xs: 1.5, sm: 2 },
  borderRadius: 2,
  border: 1,
  borderColor: 'divider',
  bgcolor: 'background.paper',
};

export function LearningTaskFormSkeleton({ showSchedule = false }: { showSchedule?: boolean }) {
  return (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: 'background.neutral',
      }}
    >
      <Scrollbar sx={{ height: '100%', p: 2 }}>
        <Grid container>
          {/* Basic Details Skeleton */}
          <Grid size={{ xs: 12 }}>
            <Box sx={{ ...cardStyle, mb: 2 }}>
              <Skeleton variant="text" width={180} height={28} sx={{ mb: 0.5 }} />
              <Skeleton variant="text" width={260} height={20} sx={{ mb: 2 }} />
              <Grid container spacing={1}>
                {[...Array(6)].map((_, i) => (
                  <Grid size={{ xs: 12, md: 6 }} key={i}>
                    <Skeleton variant="rounded" height={40} />
                  </Grid>
                ))}
              </Grid>
            </Box>
          </Grid>

          {/* Description & Attachments Skeleton */}
          <Grid size={{ xs: 12 }}>
            <Box sx={{ ...cardStyle, mb: 2 }}>
              <Skeleton variant="text" width={220} height={28} sx={{ mb: 0.5 }} />
              <Skeleton variant="text" width={300} height={20} sx={{ mb: 2 }} />
              <Skeleton variant="rounded" height={160} sx={{ mb: 2 }} />
              <Skeleton variant="rounded" height={80} />
            </Box>
          </Grid>

          {showSchedule && (
            <Grid size={{ xs: 12 }}>
              <Box sx={{ ...cardStyle, mb: 2 }}>
                <Skeleton variant="text" width={200} height={28} sx={{ mb: 0.5 }} />
                <Skeleton variant="text" width={280} height={20} sx={{ mb: 2 }} />
                <Grid container spacing={1}>
                  {[...Array(4)].map((_, i) => (
                    <Grid size={{ xs: 12, md: 6 }} key={i}>
                      <Skeleton variant="rounded" height={40} />
                    </Grid>
                  ))}
                </Grid>
              </Box>
            </Grid>
          )}
          {/* Submission Type Skeleton */}
          <Grid size={{ xs: 12 }}>
            <Box sx={{ ...cardStyle, mb: 2 }}>
              <Skeleton variant="text" width={160} height={28} sx={{ mb: 0.5 }} />
              <Skeleton variant="text" width={280} height={20} sx={{ mb: 2 }} />
              <Grid container spacing={1}>
                {[...Array(3)].map((_, i) => (
                  <Grid size={{ xs: 12, md: 4 }} key={i}>
                    <Skeleton variant="rounded" height={60} />
                  </Grid>
                ))}
              </Grid>
            </Box>
          </Grid>
        </Grid>
      </Scrollbar>

      {/* Action Buttons Skeleton */}
      <Box
        sx={{
          p: 2,
          display: 'flex',
          justifyContent: 'flex-end',
          gap: 1,
          borderTop: (theme) => `1px dashed ${theme.palette.divider}`,
          bgcolor: 'background.paper',
        }}
      >
        <Skeleton variant="rounded" width={90} height={34} />
        <Skeleton variant="rounded" width={90} height={34} />
      </Box>
    </Box>
  );
}
