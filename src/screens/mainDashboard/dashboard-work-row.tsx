'use client';

import NextLink from 'next/link';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, ListItem, Typography, ListItemButton } from '@mui/material';

import { safeDashboardHref, dashboardDisplayValue } from './dashboard-widget-presentation';

import type { DashboardWidget } from './dashboard-types';

export function DashboardWorkRow({
  widget,
  icon,
  ariaLabel,
}: {
  widget: DashboardWidget;
  icon?: string;
  ariaLabel?: string;
}) {
  const href = safeDashboardHref(widget.drilldownUrl);
  const value = dashboardDisplayValue(widget);
  const { priority } = widget;
  const priorityLabel = priority === 'critical' ? 'Critical priority' : 'High priority';
  const content = (
    <Stack spacing={0.75} sx={{ minWidth: 0, width: 1, py: 1.25, overflowWrap: 'anywhere' }}>
      {(!icon || widget.owner || widget.dueLabel) && (
        <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
          {widget.owner && (
            <Typography variant="caption" color="text.secondary">
              {widget.owner}
            </Typography>
          )}
          {widget.dueLabel && <Label>{widget.dueLabel}</Label>}
        </Stack>
      )}
      <Stack direction="row" alignItems="baseline" justifyContent="space-between" spacing={1}>
        <Typography component="h3" variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
          {widget.title}
        </Typography>
        {value !== undefined && (
          <Typography
            component="span"
            variant="subtitle2"
            sx={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {value}
          </Typography>
        )}
      </Stack>
      {widget.subtitle && (
        <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
          {widget.subtitle}
        </Typography>
      )}
      {(priority === 'high' || priority === 'critical') && (
        <Label
          color={priority === 'critical' ? 'error' : 'warning'}
          sx={{ alignSelf: 'flex-start' }}
        >
          {priorityLabel}
        </Label>
      )}
    </Stack>
  );
  const rowContent = icon ? (
    <Stack direction="row" alignItems="center" spacing={1.5} sx={{ width: 1, minWidth: 0 }}>
      <Box
        sx={{
          display: 'grid',
          placeItems: 'center',
          width: 36,
          height: 36,
          flexShrink: 0,
          borderRadius: 0.75,
          color: 'text.secondary',
          bgcolor: 'background.neutral',
        }}
      >
        <Iconify icon={icon} width={20} aria-hidden />
      </Box>
      {content}
      {href && (
        <Iconify
          icon="mdi:chevron-right"
          width={18}
          aria-hidden
          sx={{ color: 'text.secondary', flexShrink: 0 }}
        />
      )}
    </Stack>
  ) : (
    content
  );
  return (
    <ListItem
      disablePadding
      data-testid={`dashboard-widget-${widget.id}`}
      sx={{
        borderBottom: '1px solid',
        borderColor: 'divider',
        '&:last-child': { borderBottom: 0 },
      }}
    >
      {href ? (
        <ListItemButton
          component={NextLink}
          href={href}
          aria-label={
            ariaLabel ??
            (icon ? undefined : `${widget.actionLabel || 'View details'}: ${widget.title}`)
          }
          aria-description={
            ariaLabel
              ? [
                  value,
                  widget.subtitle,
                  priority === 'critical' || priority === 'high' ? priorityLabel : undefined,
                ]
                  .filter(Boolean)
                  .join('. ')
              : undefined
          }
          sx={{
            px: 0.5,
            minHeight: icon ? 48 : undefined,
            '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' },
          }}
        >
          {rowContent}
        </ListItemButton>
      ) : (
        <Box sx={{ px: 0.5, width: 1 }}>{rowContent}</Box>
      )}
    </ListItem>
  );
}
