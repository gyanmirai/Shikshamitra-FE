'use client';

import type { ReactNode } from 'react';
import type { Theme, SxProps } from '@mui/material/styles';
import type { DashboardSectionState } from 'src/redux/hr/hrOperationalDashboardApi';

import { useId } from 'react';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { Box, Card, Stack, Button, Skeleton, Typography } from '@mui/material';

type DashboardSectionProps = {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  link?: { href: string; label: string };
  children: ReactNode;
  sx?: SxProps<Theme>;
};

/** One dashboard region. Its heading stays mounted while the content loads, fails or refreshes. */
export function DashboardSection({
  title,
  description,
  action,
  link,
  children,
  sx,
}: DashboardSectionProps) {
  const headingId = useId();
  return (
    <Card
      component="section"
      aria-labelledby={headingId}
      variant="outlined"
      sx={[
        {
          p: { xs: 2, sm: 2.5 },
          gap: 2,
          minWidth: 0,
          height: '100%',
          display: 'flex',
          borderRadius: 2,
          boxShadow: 'none',
          flexDirection: 'column',
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Stack
        direction="row"
        useFlexGap
        flexWrap="wrap"
        alignItems="flex-start"
        justifyContent="space-between"
        gap={1}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography id={headingId} component="h2" variant="subtitle1">
            {title}
          </Typography>
          {description && (
            <Typography variant="body2" color="text.secondary">
              {description}
            </Typography>
          )}
        </Box>
        {action}
      </Stack>
      <Box sx={{ flex: 1, minWidth: 0 }}>{children}</Box>
      {link && (
        <Box>
          <Button
            component={RouterLink}
            href={link.href}
            size="small"
            color="inherit"
            endIcon={<Iconify icon="mdi:arrow-right" width={16} aria-hidden />}
            sx={{ ml: -1 }}
          >
            {link.label}
          </Button>
        </Box>
      )}
    </Card>
  );
}

/** Missing data is stated in words so it can never be read as a real zero. */
export function SectionStateMessage({
  state,
  subject,
  reason,
}: {
  state: DashboardSectionState | undefined;
  subject: string;
  reason?: string | null;
}) {
  return (
    <Typography variant="body2" color="text.secondary" role="status">
      {state === 'Unavailable'
        ? (reason ?? `${subject} is unavailable for your current staff scope.`)
        : `${subject} could not be loaded. Select Refresh to try again.`}
    </Typography>
  );
}

export function SectionSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <Stack spacing={1.5} aria-hidden="true">
      <Skeleton variant="rounded" width={140} height={36} />
      <Skeleton variant="rounded" height={12} />
      {Array.from({ length: rows }, (_, row) => (
        <Skeleton key={row} variant="rounded" height={20} width={`${88 - row * 12}%`} />
      ))}
    </Stack>
  );
}
