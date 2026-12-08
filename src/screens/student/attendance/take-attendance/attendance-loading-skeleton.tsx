import { Stack, Skeleton } from '@mui/material';
import { skeletonReducedMotionSx } from 'src/theme/styles/skeleton';

export default function AttendanceLoadingSkeleton({ label }: { label: string }) {
  return (
    <Stack
      role="status"
      aria-label={label}
      aria-busy
      spacing={1}
      sx={{ p: 2, ...skeletonReducedMotionSx }}
    >
      <Skeleton variant="rounded" height={40} />
      {Array.from({ length: 5 }, (_, index) => (
        <Skeleton key={index} variant="rounded" height={44} />
      ))}
    </Stack>
  );
}
