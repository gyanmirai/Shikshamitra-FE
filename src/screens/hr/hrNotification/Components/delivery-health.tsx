import type { DeliveryHealth, DeliveryFilters } from 'src/redux/hr/hr-delivery-api';

import { Iconify } from 'src/components/iconify';
import { fDateTime } from 'src/utils/format-time';
import { Box, Stack, Alert, Button, Typography } from '@mui/material';

import { statusLabel, allDeliveries } from './delivery-filters';

const counts = [
  { status: 'pending', icon: 'mdi:clock-outline', color: 'text.secondary' },
  { status: 'processing', icon: 'mdi:progress-clock', color: 'info.main' },
  { status: 'failed', icon: 'mdi:alert-circle-outline', color: 'error.main' },
  { status: 'uncertain', icon: 'mdi:help-circle-outline', color: 'warning.main' },
] as const;

type Props = {
  health: DeliveryHealth;
  filters: DeliveryFilters;
  show: (next: DeliveryFilters) => void;
};

export function DeliverySummary({ health, filters, show }: Props) {
  const paused = [
    !health.eventsEnabled && 'HR events',
    !health.attendanceEnabled && 'attendance emails',
  ]
    .filter(Boolean)
    .join(' and ');
  return (
    <Stack gap={1.25}>
      {paused && (
        <Alert severity="warning">
          Delivery paused for {paused}. Contact your platform administrator.
        </Alert>
      )}
      <Stack
        direction="row"
        alignItems="baseline"
        flexWrap="wrap"
        justifyContent="space-between"
        gap={0.5}
      >
        <Typography variant="subtitle2" component="h3">
          School Totals
        </Typography>
        {!!health.pending && health.oldestPendingAt && (
          <Typography color="text.secondary" variant="body2">
            Oldest pending since {fDateTime(health.oldestPendingAt, 'DD MMM YYYY h:mm a [UTC]Z')}
          </Typography>
        )}
      </Stack>
      <Box
        role="group"
        aria-label="Filter across all sources and channels"
        sx={{
          display: 'grid',
          gap: 1,
          gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
        }}
      >
        {counts.map(({ status, icon, color }) => {
          const active =
            filters.status === status && filters.source === 'all' && filters.channel === 'all';
          const count = health[status];
          return (
            <Button
              key={status}
              color={active ? 'primary' : 'inherit'}
              variant={active ? 'soft' : 'outlined'}
              aria-pressed={active}
              onClick={() => show(active ? allDeliveries : { ...allDeliveries, status })}
              sx={{
                px: { xs: 1, sm: 1.5 },
                py: 1.25,
                height: 'auto',
                gap: 0.75,
                justifyContent: 'start',
                flexWrap: 'wrap',
                border: 1,
                borderColor: active ? 'primary.main' : 'divider',
              }}
            >
              <Iconify icon={icon} width={19} sx={{ color: count ? color : 'text.disabled' }} />
              <Typography variant="body2" component="span">
                {statusLabel[status].label}
              </Typography>
              <Typography
                variant="h6"
                component="span"
                sx={{ ml: 'auto', fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}
              >
                {count.toLocaleString()}
              </Typography>
            </Button>
          );
        })}
      </Box>
    </Stack>
  );
}
