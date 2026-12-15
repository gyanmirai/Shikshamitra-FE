import { GlobalIcons } from 'src/utils/icons';
import { Box, Stack, Skeleton } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';
import { skeletonReducedMotionSx } from 'src/theme/styles/skeleton';

export const inquiryInterestGridSx = {
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
  gap: 2,
};

export function InquiryInterestFieldsSkeleton({ label }: { label?: string }) {
  return (
    <Box
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-busy={label ? true : undefined}
      sx={{ ...inquiryInterestGridSx, ...skeletonReducedMotionSx }}
    >
      {['board', 'medium', 'class', 'offering'].map((field) => (
        <Skeleton key={field} variant="rounded" sx={{ height: 40, borderRadius: 1, mb: 1.5 }} />
      ))}
    </Box>
  );
}

export function InquiryFormSkeleton({ label = 'Loading Inquiry Form' }: { label?: string }) {
  return (
    <Stack
      role="status"
      aria-label={label}
      aria-busy
      sx={{
        flex: 1,
        minHeight: 0,
        minWidth: 0,
        overflowY: 'auto',
        p: { xs: 1.5, sm: 2 },
        ...skeletonReducedMotionSx,
      }}
    >
      <FormSectionCard title="Admission Interest" icon={GlobalIcons.admissionInterest}>
        <InquiryInterestFieldsSkeleton />
      </FormSectionCard>
    </Stack>
  );
}
