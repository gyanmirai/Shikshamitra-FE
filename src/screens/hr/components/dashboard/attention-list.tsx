'use client';

import { useState } from 'react';
import { varAlpha } from 'src/theme/styles';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { Box, Stack, Button, Typography } from '@mui/material';

export type AttentionItem = {
  id: string;
  title: string;
  detail: string;
  icon: string;
  href?: string;
  urgency: 'now' | 'soon' | 'later';
};

const groups = [
  { urgency: 'now', label: 'Today', color: 'error' },
  { urgency: 'soon', label: 'Soon', color: 'warning' },
  { urgency: 'later', label: 'Open', color: 'grey' },
] as const;

const PHONE_ITEMS = 6;

function Task({ item }: { item: AttentionItem }) {
  const content = (
    <>
      <Iconify icon={item.icon} width={19} aria-hidden sx={{ mt: 0.25, color: 'text.secondary' }} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="subtitle2">{item.title}</Typography>
        <Typography variant="body2" color="text.secondary">
          {item.detail}
        </Typography>
      </Box>
      {item.href && (
        <Iconify
          icon="mdi:chevron-right"
          width={18}
          aria-hidden
          sx={{ alignSelf: 'center', color: 'text.secondary' }}
        />
      )}
    </>
  );
  const layout = { display: 'flex', alignItems: 'flex-start', gap: 1, px: 1, py: 1.25 };
  return item.href ? (
    <Box
      component={RouterLink}
      href={item.href}
      sx={{
        ...layout,
        color: 'inherit',
        borderRadius: 1,
        textDecoration: 'none',
        '&:hover': { bgcolor: 'action.hover' },
        '&:focus-visible': {
          outline: '2px solid',
          outlineOffset: -2,
          outlineColor: 'primary.main',
        },
      }}
    >
      {content}
    </Box>
  ) : (
    <Box sx={layout}>{content}</Box>
  );
}

/** Keep the ranked order and the six-item phone limit across urgency groups. */
export function AttentionList({ items }: { items: AttentionItem[] }) {
  const [showAll, setShowAll] = useState(false);
  const hidden = items.length - PHONE_ITEMS;
  const visibleAt = (index: number) => ({
    xs: showAll || index < PHONE_ITEMS ? 'block' : 'none',
    sm: 'block',
  });
  return (
    <Box sx={{ containerType: 'inline-size' }}>
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          '@container (min-width: 680px)': {
            gridAutoFlow: 'column',
            gridAutoColumns: 'minmax(0, 1fr)',
          },
        }}
      >
        {groups.map(({ urgency, label, color }) => {
          const tasks = items.filter((item) => item.urgency === urgency);
          if (!tasks.length) return null;
          const start = items.indexOf(tasks[0]);
          return (
            <Box key={urgency} sx={{ minWidth: 0, display: visibleAt(start) }}>
              <Typography
                component="h3"
                variant="subtitle2"
                sx={(theme) => ({
                  px: 1,
                  py: 0.625,
                  borderRadius: 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  bgcolor: color === 'grey' ? 'action.hover' : `${color}.lighter`,
                  color: color === 'grey' ? 'text.primary' : `${color}.darker`,
                  ...theme.applyStyles('dark', {
                    bgcolor:
                      color === 'grey' || !theme.vars
                        ? 'action.hover'
                        : varAlpha(theme.vars.palette[color].mainChannel, 0.16),
                    color: color === 'grey' ? 'text.primary' : `${color}.light`,
                  }),
                })}
              >
                <Box
                  component="span"
                  sx={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    bgcolor: color === 'grey' ? 'grey.500' : `${color}.main`,
                  }}
                />
                {label}
              </Typography>
              <Stack component="ul" aria-label={label} sx={{ p: 0, m: 0, listStyle: 'none' }}>
                {tasks.map((item, index) => (
                  <Box
                    component="li"
                    key={item.id}
                    sx={{
                      display: visibleAt(start + index),
                      '& + &': { borderTop: 1, borderColor: 'divider' },
                    }}
                  >
                    <Task item={item} />
                  </Box>
                ))}
              </Stack>
            </Box>
          );
        })}
      </Box>
      {hidden > 0 && (
        <Button
          size="small"
          color="inherit"
          aria-expanded={showAll}
          onClick={() => setShowAll((value) => !value)}
          sx={{ mt: 0.5, display: { sm: 'none' } }}
        >
          {showAll ? 'Show fewer' : `Show ${hidden} more`}
        </Button>
      )}
    </Box>
  );
}
