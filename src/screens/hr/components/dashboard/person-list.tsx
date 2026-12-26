'use client';

import type { ReactNode } from 'react';

import { RouterLink } from 'src/routes/components';
import { Box, Link, Stack, Typography } from '@mui/material';

export type PersonRow = {
  id: string;
  name: string;
  secondary?: ReactNode;
  trailing?: ReactNode;
  href?: string;
  linkLabel?: string;
};

export function PersonList({ rows, label }: { rows: PersonRow[]; label: string }) {
  return (
    <Stack component="ul" aria-label={label} sx={{ p: 0, m: 0, listStyle: 'none' }}>
      {rows.map((row) => (
        <Box
          key={row.id}
          component="li"
          sx={{
            py: 1,
            gap: 1.5,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            '& + &': { borderTop: 1, borderColor: 'divider' },
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            {row.href ? (
              <Link
                component={RouterLink}
                href={row.href}
                aria-label={row.linkLabel}
                variant="subtitle2"
                color="inherit"
                underline="always"
                sx={{
                  py: { xs: 1, md: 0 },
                  display: 'inline-block',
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
              sx={{ flexShrink: 0, textAlign: 'right' }}
            >
              {row.trailing}
            </Typography>
          )}
        </Box>
      ))}
    </Stack>
  );
}
