import { Card, Grid, Stack, Skeleton } from '@mui/material';

export default function SchoolScheduleLoading() {
  return (
    <Stack
      role="status"
      aria-label="Loading meetings and events"
      aria-busy="true"
      spacing={1}
      sx={{ height: 1, minHeight: 0 }}
    >
      <Stack direction="row" justifyContent="space-between" gap={1} sx={{ p: 1 }}>
        <Skeleton aria-hidden width={164} height={30} />
        <Skeleton aria-hidden variant="rounded" width={145} height={30} />
      </Stack>
      <Card sx={{ p: 1 }}>
        <Grid container spacing={1}>
          {['Board', 'Medium', 'Class', 'Division'].map((item) => (
            <Grid key={item} size={{ xs: 6, sm: 3 }}>
              <Skeleton aria-hidden variant="rounded" height={36} />
            </Grid>
          ))}
        </Grid>
      </Card>
      <Card sx={{ pl: 2, pr: 1, py: 1, borderRadius: 1.5, overflow: 'hidden' }}>
        <Stack direction="row" spacing={2}>
          {[40, 45, 80, 65, 80, 74].map((width, index) => (
            <Skeleton aria-hidden key={index} width={width} sx={{ flexShrink: 0 }} />
          ))}
        </Stack>
      </Card>
      <Card sx={{ flex: 1, minHeight: 0, overflow: 'hidden', p: 2 }}>
        <Stack spacing={2}>
          <Skeleton aria-hidden variant="rounded" width="min(100%, 280px)" height={36} />
          {Array.from({ length: 7 }, (_, index) => (
            <Grid key={index} container spacing={2}>
              {[3, 2, 2, 2, 3].map((width, column) => (
                <Grid key={column} size={width}>
                  <Skeleton aria-hidden />
                </Grid>
              ))}
            </Grid>
          ))}
        </Stack>
      </Card>
    </Stack>
  );
}
