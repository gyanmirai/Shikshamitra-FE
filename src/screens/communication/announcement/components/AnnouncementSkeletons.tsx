import type { ReactNode } from 'react';

import { Card, Grid, Stack, Skeleton } from '@mui/material';

export function AnnouncementSkeletonRegion({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <Stack role="status" aria-label={label} aria-busy="true" spacing={1} sx={{ minWidth: 0 }}>
      {children}
    </Stack>
  );
}

export function AnnouncementFieldSkeleton({ label }: { label: string }) {
  return (
    <AnnouncementSkeletonRegion label={label}>
      <Skeleton aria-hidden variant="rounded" height={36} />
    </AnnouncementSkeletonRegion>
  );
}

export default function AnnouncementWorkspaceSkeleton() {
  return (
    <AnnouncementSkeletonRegion label="Loading announcements">
      <Skeleton aria-hidden variant="text" width={184} height={32} />
      <Card sx={{ p: 1 }}>
        <Grid container spacing={1}>
          {Array.from({ length: 4 }, (_, index) => (
            <Grid key={index} size={{ xs: 12, sm: 3 }}>
              <Skeleton aria-hidden variant="rounded" height={36} />
            </Grid>
          ))}
        </Grid>
      </Card>
      <Card sx={{ pl: 2, pr: 1, py: 1, borderRadius: 1.5 }}>
        <Stack direction="row" spacing={2}>
          {[42, 58, 82, 82].map((width, index) => (
            <Skeleton aria-hidden key={index} variant="text" width={width} height={28} />
          ))}
        </Stack>
      </Card>
      <Card sx={{ p: 2 }}>
        <Stack spacing={2}>
          <Skeleton aria-hidden variant="rounded" width="min(100%, 280px)" height={36} />
          {Array.from({ length: 6 }, (_, index) => (
            <Grid key={index} container spacing={2}>
              {[5, 4, 3].map((columns) => (
                <Grid key={columns} size={columns}>
                  <Skeleton aria-hidden variant="text" height={26} />
                </Grid>
              ))}
            </Grid>
          ))}
        </Stack>
      </Card>
    </AnnouncementSkeletonRegion>
  );
}
