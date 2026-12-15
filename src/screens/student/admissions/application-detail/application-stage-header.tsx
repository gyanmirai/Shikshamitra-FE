import type { ReactNode } from 'react';

import { Label } from 'src/components/label';
import { Stack, Divider, Typography } from '@mui/material';

import { getStageStatusColor, getStageStatusLabel } from './application-progress-model';

export function ApplicationStageStatus({ status }: { status: number }) {
  return <Label color={getStageStatusColor(status)}>{getStageStatusLabel(status)}</Label>;
}

export function ApplicationStageHeader({
  title,
  details,
  status,
  actions,
  children,
}: {
  title: string;
  details?: ReactNode;
  status?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Stack component="header" spacing={1} sx={{ minWidth: 0, flexShrink: 0 }}>
      <Stack
        role={details ? 'group' : undefined}
        aria-label={details ? 'Stage completion' : undefined}
        direction="row"
        alignItems="center"
        useFlexGap
        flexWrap="wrap"
        gap={1}
      >
        <Stack
          direction="row"
          alignItems="center"
          useFlexGap
          flexWrap="wrap"
          gap={1}
          sx={{ minWidth: 0 }}
        >
          <Typography variant="h6" component="h2" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            {title}
          </Typography>
          {details}
        </Stack>
        {actions}
        {status && (
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="flex-end"
            useFlexGap
            flexWrap="wrap"
            gap={1}
            sx={{ marginInlineStart: 'auto', minWidth: 0, maxWidth: 1 }}
          >
            {status}
          </Stack>
        )}
      </Stack>
      {children}
      <Divider />
    </Stack>
  );
}
