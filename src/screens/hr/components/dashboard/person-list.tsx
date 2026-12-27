'use client';

import type { ReactNode } from 'react';

import { RouterLink } from 'src/routes/components';
import { Box, Link, Stack, Avatar, Typography } from '@mui/material';

export type PersonRow = {
  id: string;
  name: string;
  secondary?: ReactNode;
  trailing?: ReactNode;
  href?: string;
  linkLabel?: string;
};

const initials = new Intl.Segmenter();

export function PersonList({ rows, label }: { rows: PersonRow[]; label: string }) {
  return (
    <Stack component="ul" aria-label={label} sx={{ p: 0, m: 0, listStyle: 'none' }}>
      {rows.map((row) => (
        <Box
          key={row.id}
          component="li"
          sx={{
            py: 1.25,
            gap: 1.25,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            '& + &': { borderTop: 1, borderColor: 'divider' },
          }}
        >
          <Avatar
            aria-hidden
            sx={{
              width: 32,
              height: 32,
              typography: 'subtitle2',
              bgcolor: 'action.selected',
              color: 'text.primary',
            }}
          >
            {initials.segment(row.name.trim()).containing(0)?.segment.toUpperCase()}
          </Avatar>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            {row.href ? (
              <Link
                component={RouterLink}
                href={row.href}
                aria-label={row.linkLabel}
                variant="subtitle2"
                color="inherit"
                underline="always"
                sx={{
                  display: 'inline-block',
                  py: { xs: 1, md: 0 },
                  my: { xs: -1, md: 0 },
                  textUnderlineOffset: '3px',
                  textDecorationColor: (theme) => theme.palette.text.disabled,
                  overflowWrap: 'anywhere',
                }}
              >
                {row.name}
              </Link>
            ) : (
              <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
                {row.name}
              </Typography>
            )}
            {row.secondary && (
              <Typography variant="body2" color="text.secondary" component="div">
                {row.secondary}
              </Typography>
            )}
          </Box>
          {row.trailing && (
            <Typography
              component="div"
              variant="body2"
              color="text.secondary"
              sx={{ maxWidth: '40%', textAlign: 'right' }}
            >
              {row.trailing}
            </Typography>
          )}
        </Box>
      ))}
    </Stack>
  );
}
