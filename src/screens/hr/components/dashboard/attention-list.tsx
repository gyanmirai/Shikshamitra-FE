'use client';

import type { LabelColor } from 'src/components/label/types';

import { useState } from 'react';
import { Label } from 'src/components/label';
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

const urgencyLabel: Record<AttentionItem['urgency'], { label: string; color: LabelColor }> = {
  now: { label: 'Today', color: 'error' },
  soon: { label: 'Soon', color: 'warning' },
  later: { label: 'Open', color: 'default' },
};

/** Phones collapse the end of the queue. Wider screens have room for every item. */
const PHONE_ITEMS = 6;

/** A ranked work queue. The caller supplies items in the order they should be handled. */
export function AttentionList({ items }: { items: AttentionItem[] }) {
  const [showAll, setShowAll] = useState(false);
  const hidden = items.length - PHONE_ITEMS;
  return (
    <div>
      <Stack component="ul" spacing={0.5} sx={{ p: 0, m: 0, mx: -1, listStyle: 'none' }}>
        {items.map((item, index) => {
          const urgency = urgencyLabel[item.urgency];
          const content = (
            <>
              <Iconify
                aria-hidden
                icon={item.icon}
                width={20}
                sx={{ mt: 0.25, flexShrink: 0, color: 'text.secondary' }}
              />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
                  {item.title}
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ overflowWrap: 'anywhere' }}
                >
                  {item.detail}
                </Typography>
              </Box>
              <Label variant="inverted" color={urgency.color} sx={{ flexShrink: 0 }}>
                {urgency.label}
              </Label>
              {item.href && (
                <Iconify
                  aria-hidden
                  width={18}
                  icon="mdi:chevron-right"
                  sx={{ flexShrink: 0, alignSelf: 'center', color: 'text.secondary' }}
                />
              )}
            </>
          );
          const layout = {
            gap: 1.5,
            p: 1,
            minHeight: 44,
            display: 'flex',
            borderRadius: 1,
            color: 'inherit',
            textDecoration: 'none',
            alignItems: 'flex-start',
          } as const;
          return (
            <Box
              component="li"
              key={item.id}
              sx={{
                display: { xs: showAll || index < PHONE_ITEMS ? 'block' : 'none', sm: 'block' },
              }}
            >
              {item.href ? (
                <Box
                  component={RouterLink}
                  href={item.href}
                  sx={{
                    ...layout,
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
              )}
            </Box>
          );
        })}
      </Stack>
      {hidden > 0 && (
        <Button
          size="small"
          color="inherit"
          aria-expanded={showAll}
          onClick={() => setShowAll((value) => !value)}
          sx={{ mt: 0.5, ml: -1, display: { sm: 'none' } }}
        >
          {showAll ? 'Show fewer' : `Show ${hidden} more`}
        </Button>
      )}
    </div>
  );
}
