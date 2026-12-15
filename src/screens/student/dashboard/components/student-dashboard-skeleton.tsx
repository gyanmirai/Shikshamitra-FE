import { studentPaths } from 'src/constants/student-menu';
import { Box, Grid, Card, Stack, Skeleton } from '@mui/material';
import { skeletonReducedMotionSx } from 'src/theme/styles/skeleton';

import { studentAcademicFilterRowSx } from '../../student-academic-filter-layout';

export const isStudentDashboardPath = (pathname: string | null) =>
  pathname?.replace(/\/$/, '') === studentPaths.dashboard;

export function StudentDashboardSkeleton({ showHeading = true }: { showHeading?: boolean }) {
  return (
    <Stack
      spacing={1.5}
      role="status"
      aria-label="Loading student dashboard"
      aria-busy
      sx={skeletonReducedMotionSx}
    >
      {showHeading && <Skeleton variant="text" width={205} height={36} />}
      <Card variant="outlined" sx={{ p: 1, borderRadius: 2 }}>
        <Stack
          direction={{ xs: 'column', lg: 'row' }}
          spacing={1}
          alignItems={{ xs: 'stretch', lg: 'center' }}
        >
          <Box
            sx={{
              ...studentAcademicFilterRowSx,
              flex: 1,
              '& > .MuiSkeleton-root': studentAcademicFilterRowSx['& > .MuiFormControl-root'],
            }}
          >
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton variant="rounded" key={index} height={36} />
            ))}
          </Box>
          <Skeleton
            variant="rounded"
            width={82}
            height={30}
            sx={{ flexShrink: 0, alignSelf: { xs: 'flex-end', lg: 'center' } }}
          />
        </Stack>
      </Card>
      <Grid container spacing={1.5}>
        {Array.from({ length: 4 }, (_, index) => (
          <Grid key={index} size={{ xs: 12, sm: 6, lg: 3 }}>
            <Card variant="outlined" sx={{ p: 1.5, minHeight: 84, borderRadius: 2 }}>
              <Skeleton variant="text" width="60%" />
              <Skeleton variant="text" width={45} height={31} />
            </Card>
          </Grid>
        ))}
      </Grid>
      <Grid container spacing={1.5}>
        {[7, 5].map((width) => (
          <Grid key={width} size={{ xs: 12, lg: width }}>
            <Card variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
              <Skeleton variant="text" width={150} height={29} />
              <Box sx={{ mt: 1 }}>
                <Skeleton variant="rounded" height={172} />
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Stack>
  );
}
