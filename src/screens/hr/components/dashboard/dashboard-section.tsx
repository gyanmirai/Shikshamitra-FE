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
  icon: string;
  description?: ReactNode;
  action?: ReactNode;
  link?: { href: string; label: string };
  children: ReactNode;
  sx?: SxProps<Theme>;
};

/** One dashboard region. Its heading stays mounted while the content loads, fails or refreshes. */
export function DashboardSection({
  title,
  icon,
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
          p: { xs: 1.75, sm: 2.5 },
          gap: 2,
          minWidth: 0,
          height: '100%',
          display: 'flex',
          borderRadius: 2,
          boxShadow: (theme) => theme.customShadows?.z1 ?? 'none',
          fontVariantNumeric: 'tabular-nums',
          overflowWrap: 'anywhere',
          flexDirection: 'column',
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Stack
        direction="row"
        useFlexGap
        flexWrap="wrap"
        alignItems="center"
        justifyContent="space-between"
        gap={1}
      >
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
          <Box
            sx={(theme) => ({
              width: 36,
              height: 36,
              display: 'grid',
              placeItems: 'center',
              borderRadius: 1.25,
              flexShrink: 0,
              color: 'primary.dark',
              bgcolor: 'primary.lighter',
              ...theme.applyStyles('dark', { color: 'primary.light', bgcolor: 'primary.darker' }),
            })}
          >
            <Iconify icon={icon} width={21} aria-hidden />
          </Box>
          <Box>
            <Typography id={headingId} component="h2" variant="h6">
              {title}
            </Typography>
            {description && (
              <Typography variant="body2" color="text.secondary">
                {description}
              </Typography>
            )}
          </Box>
        </Stack>
        {(action || link) && (
          <Stack
            direction="row"
            useFlexGap
            flexWrap="wrap"
            gap={1}
            alignItems="center"
            sx={{ ml: 'auto' }}
          >
            {action}
            {link && (
              <Button
                component={RouterLink}
                href={link.href}
                size="small"
                color="inherit"
                endIcon={<Iconify icon="mdi:arrow-right" width={16} aria-hidden />}
              >
                {link.label}
              </Button>
            )}
          </Stack>
        )}
      </Stack>
      <Box sx={{ flex: 1, minWidth: 0 }}>{children}</Box>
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
