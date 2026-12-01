import { Box, Stack, Skeleton } from '@mui/material';
import { skeletonReducedMotionSx } from 'src/theme/styles/skeleton';

export default function Loading() {
  return (
    <Stack
      spacing={1}
      role="status"
      aria-label="Loading Student workspace"
      aria-busy
      sx={skeletonReducedMotionSx}
    >
      <Skeleton width="min(100%, 280px)" height={40} />
      <Skeleton variant="rounded" width="min(100%, 440px)" height={40} />
      <Stack spacing={2} sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}>
        {Array.from({ length: 6 }, (_, index) => (
          <Box
            key={index}
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'repeat(2, minmax(0, 1fr))',
                md: 'repeat(4, minmax(0, 1fr))',
              },
              gap: 2,
            }}
          >
            <Skeleton width="90%" />
            <Skeleton width="70%" />
            <Skeleton width="80%" sx={{ display: { xs: 'none', md: 'block' } }} />
            <Skeleton width="60%" sx={{ display: { xs: 'none', md: 'block' } }} />
          </Box>
        ))}
      </Stack>
    </Stack>
  );
}
