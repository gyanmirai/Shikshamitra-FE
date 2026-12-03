import Stack from '@mui/material/Stack';
import Skeleton from '@mui/material/Skeleton';
import { skeletonReducedMotionSx } from 'src/theme/styles/skeleton';

export function ExamListSkeleton() {
  return (
    <Stack aria-hidden spacing={1.25} sx={skeletonReducedMotionSx}>
      {[1, 2, 3].map((row) => (
        <Stack
          key={row}
          direction={{ xs: 'column', md: 'row' }}
          alignItems={{ xs: 'stretch', md: 'center' }}
          gap={1.75}
          sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 1.75 }}
        >
          <Stack direction="row" spacing={1.75} sx={{ flex: 1, minWidth: 0 }}>
            <Skeleton variant="rounded" width={44} height={44} sx={{ flexShrink: 0, borderRadius: 1.5 }} />
            <Stack spacing={0.5} sx={{ flex: 1, minWidth: 0 }}>
              <Skeleton variant="text" width="55%" height={22} sx={{ maxWidth: 184 }} />
              <Skeleton variant="text" width="40%" height={18} sx={{ maxWidth: 132 }} />
              <Skeleton variant="text" width="85%" height={18} sx={{ maxWidth: 320 }} />
            </Stack>
          </Stack>
          <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="flex-end">
            <Skeleton variant="text" width={72} height={24} />
            <Skeleton variant="rounded" width={80} height={24} />
            <Skeleton variant="rounded" width={32} height={32} />
          </Stack>
        </Stack>
      ))}
    </Stack>
  );
}
