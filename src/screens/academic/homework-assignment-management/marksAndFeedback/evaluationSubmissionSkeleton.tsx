import { DialogScrollContent } from 'src/components/customDialog';
import { Card, Grid, Stack, Skeleton, DialogActions } from '@mui/material';

export default function EvaluationSubmissionSkeleton({ hasRubric }: { hasRubric: boolean }) {
  return (
    <>
      <DialogScrollContent role="status" aria-label="Loading student submission" aria-busy>
        <Stack spacing={1.5} aria-hidden="true">
          <Grid container spacing={1.5}>
            {[0, 1, 2].map((card) => (
              <Grid key={card} size={{ xs: 12, md: 4 }}>
                <Card variant="outlined" sx={{ p: 2 }}>
                  <Stack direction="row" spacing={1.5} alignItems="center">
                    {card < 2 && (
                      <Skeleton variant={card === 0 ? 'circular' : 'rounded'} width={40} height={40} animation={false} />
                    )}
                    <Stack sx={{ flex: 1 }}>
                      <Skeleton width="70%" animation={false} />
                      <Skeleton width="50%" animation={false} />
                    </Stack>
                  </Stack>
                </Card>
              </Grid>
            ))}
          </Grid>
          <Card variant="outlined" sx={{ p: 2 }}>
            <Skeleton width={200} height={28} animation={false} />
            <Skeleton width="40%" animation={false} />
          </Card>
          {hasRubric && (
            <Card variant="outlined" sx={{ p: 2 }}>
              <Skeleton width={155} height={28} animation={false} />
              <Skeleton variant="rounded" height={56} animation={false} />
            </Card>
          )}
          <Card variant="outlined" sx={{ p: 2 }}>
            <Skeleton width={190} height={28} animation={false} />
            <Skeleton variant="rounded" height={112} animation={false} />
          </Card>
        </Stack>
      </DialogScrollContent>
      <DialogActions aria-hidden="true" sx={{ p: 2, flexShrink: 0, borderTop: 1, borderColor: 'divider' }}>
        <Skeleton variant="rounded" width={75} height={30} animation={false} sx={{ mr: 'auto' }} />
        <Skeleton variant="rounded" width={75} height={30} animation={false} />
      </DialogActions>
    </>
  );
}
