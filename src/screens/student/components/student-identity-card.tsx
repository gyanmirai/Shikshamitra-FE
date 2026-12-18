'use client';

import type { Ref, ReactNode } from 'react';

import { Box, Card, Stack, Typography } from '@mui/material';

import StudentPhotoAvatar from './student-photo-avatar';

type Props = {
  name: string;
  studentId?: string | null;
  hasPhoto?: boolean;
  avatarFallback?: string;
  metadata?: string;
  titleAction?: ReactNode;
  actions?: ReactNode;
  ariaLabel?: string;
  titleId?: string;
  titleRef?: Ref<HTMLHeadingElement>;
};

export default function StudentIdentityCard({
  name,
  studentId,
  hasPhoto,
  avatarFallback,
  metadata,
  titleAction,
  actions,
  ariaLabel,
  titleId,
  titleRef,
}: Props) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase();

  return (
    <Card
      component={ariaLabel ? 'section' : 'header'}
      variant="outlined"
      aria-label={ariaLabel}
      sx={{
        p: 1.5,
        display: 'grid',
        alignItems: 'center',
        gridTemplateColumns: {
          xs: '40px minmax(0, 1fr)',
          sm: actions ? '40px minmax(0, 1fr) auto' : '40px minmax(0, 1fr)',
        },
        gap: 1,
        bgcolor: 'background.paper',
        borderRadius: 2,
        flexShrink: 0,
      }}
    >
      <StudentPhotoAvatar
        studentId={studentId}
        hasPhoto={hasPhoto}
        alt=""
        variant="rounded"
        sx={{ bgcolor: 'action.selected', color: 'text.secondary' }}
      >
        {(avatarFallback ?? initials) || '—'}
      </StudentPhotoAvatar>
      <Box
        sx={{
          minWidth: 0,
          ...(titleAction && {
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) auto',
            alignItems: 'start',
            columnGap: 1,
          }),
        }}
      >
        <Typography
          ref={titleRef}
          tabIndex={titleRef ? -1 : undefined}
          id={titleId}
          component="h2"
          variant="h6"
          sx={{ overflowWrap: 'anywhere' }}
        >
          {name}
        </Typography>
        {titleAction}
        {metadata && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: 'block', overflowWrap: 'anywhere', gridColumn: '1 / -1' }}
          >
            {metadata}
          </Typography>
        )}
      </Box>
      {actions && (
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          useFlexGap
          flexWrap="wrap"
          sx={{
            minWidth: 0,
            gridColumn: { xs: '1 / -1', sm: 'auto' },
            justifyContent: { xs: 'flex-start', sm: 'flex-end' },
          }}
        >
          {actions}
        </Stack>
      )}
    </Card>
  );
}
