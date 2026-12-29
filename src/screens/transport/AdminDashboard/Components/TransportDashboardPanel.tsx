import type { ReactNode } from 'react';

import Link from 'next/link';
import { Iconify } from 'src/components/iconify';
import { EmptyContent } from 'src/components/empty-content';
import { Box, Button, Skeleton, Typography } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';

type Props = {
  title: string;
  icon?: string;
  help?: string;
  action?: ReactNode;
  children: ReactNode;
};

export function TransportDashboardPanel({ title, icon, help, action, children }: Props) {
  return (
    <FormSectionCard
      aria-label={title}
      title={title}
      icon={icon}
      descriptionTooltip={help}
      action={action}
      contentSpacing={1}
      sx={{ display: 'flex', flexDirection: 'column', height: 1, minWidth: 0 }}
      contentSx={{ flex: 1, minHeight: 0, minWidth: 0 }}
    >
      {children}
    </FormSectionCard>
  );
}

export function DashboardViewAll({
  href,
  label,
  text = 'View all',
}: {
  href?: string;
  label: string;
  text?: string;
}) {
  return href ? (
    <Button
      component={Link}
      href={href}
      prefetch={false}
      size="small"
      color="inherit"
      aria-label={label}
      endIcon={<Iconify icon="mdi:chevron-right" width={16} aria-hidden />}
    >
      {text}
    </Button>
  ) : null;
}

export function DashboardPanelBody({
  children,
  isLoading,
  available,
  empty,
  emptyMessage,
  unavailableMessage = 'Data unavailable.',
  height = 210,
}: {
  children: ReactNode;
  isLoading: boolean;
  available: boolean;
  empty?: boolean;
  emptyMessage: string;
  unavailableMessage?: string;
  height?: number;
}) {
  if (isLoading) {
    return <Skeleton variant="rounded" height={height} aria-label="Loading dashboard data" />;
  }

  if (!available) {
    return (
      <Box sx={{ flex: 1, minHeight: height, display: 'grid', placeItems: 'center', p: 2 }}>
        <Typography variant="body2" color="text.secondary" textAlign="center">
          {unavailableMessage}
        </Typography>
      </Box>
    );
  }

  if (empty) {
    return (
      <EmptyContent
        title={emptyMessage}
        slotProps={{ img: { maxWidth: { xs: 88, sm: 160 } } }}
        sx={{ flex: 1, minHeight: height, height: 'auto', px: 2, py: 1 }}
      />
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: height, minWidth: 0 }}>
      {children}
    </Box>
  );
}
