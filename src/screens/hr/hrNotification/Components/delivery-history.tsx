import type { HrDelivery } from 'src/redux/hr/hr-delivery-api';

import { useRef, useState } from 'react';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { fDateTime } from 'src/utils/format-time';
import { shikshaMitraToast } from 'src/components/toast';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { Box, Alert, Stack, Button, ListItem, Skeleton, Typography } from '@mui/material';
import { useHrDeliveriesQuery, useRetryHrDeliveryMutation } from 'src/redux/hr/hr-delivery-api';

import { eventInfo } from './event-rules';
import { DeliverySummary } from './delivery-health';
import { NotificationHistory, useNotificationAccess } from './notification-history';
import { statusLabel, DeliveryControls, useDeliveryFilters } from './delivery-filters';

const attendance: Record<string, string> = {
  'Attendance.Present': 'Attendance · Present',
  'Attendance.HalfDay': 'Attendance · Half day',
  'Attendance.Absent': 'Attendance · Absent',
};

function titleFor({ source, eventKey }: HrDelivery) {
  if (source === 'attendance') return attendance[eventKey] || 'Attendance email';
  return eventInfo({ eventKey, sampleSubject: 'HR event' }).name;
}

export default function DeliveryHistory() {
  const { owner, view, enable } = useNotificationAccess();
  if (!owner || !view) {
    return <Alert severity="info">Sign in with notification access to review deliveries.</Alert>;
  }
  return <History key={owner} owner={owner} canRetry={enable} />;
}

function History({ owner, canRetry }: { owner: string; canRetry: boolean }) {
  const controls = useDeliveryFilters();
  const { filters, show, clear, page } = controls;
  const query = useHrDeliveriesQuery(
    { owner, page, ...filters },
    { refetchOnMountOrArgChange: true }
  );
  // History remounts for each owner. Only school totals are shared across filters and pages.
  const health = query.data?.health;
  return (
    <NotificationHistory
      title="Delivery History"
      description="Select a school total to see that status across HR events and attendance emails."
      page={page}
      setPage={(next) => show(filters, next)}
      query={query}
      clearFilter={clear}
      empty={
        clear
          ? 'No deliveries match these filters.'
          : 'New HR events and attendance emails will appear here.'
      }
      filters={
        <>
          {query.isFetching && !health ? (
            <Skeleton variant="rounded" height={86} aria-label="Loading school totals" />
          ) : (
            health &&
            !query.isError && <DeliverySummary health={health} filters={filters} show={show} />
          )}
          <DeliveryControls {...controls} />
        </>
      }
    >
      {query.currentData?.items.map((row) => (
        <DeliveryRow
          key={`${row.source}:${row.id}`}
          row={row}
          owner={owner}
          editable={
            canRetry &&
            !!(row.source === 'attendance' ? health?.attendanceEnabled : health?.eventsEnabled)
          }
        />
      ))}
    </NotificationHistory>
  );
}

function DeliveryRow({
  row,
  editable,
  owner,
}: {
  row: HrDelivery;
  editable: boolean;
  owner: string;
}) {
  const badge = statusLabel[row.status];
  const title = titleFor(row);
  const channel =
    row.channel === 'email' ? 'Email' : row.channel === 'inApp' ? 'In app' : 'Before delivery';
  const queued = fDateTime(row.queuedAt, 'DD MMM YYYY h:mm a [UTC]Z');
  const reference =
    row.status === 'failed' || row.status === 'uncertain' ? `Ref ${row.id.slice(0, 8)}` : '';
  const attempts = row.attempts
    ? `${row.attempts} ${row.attempts === 1 ? 'attempt' : 'attempts'}`
    : '';
  return (
    <ListItem disableGutters divider sx={{ py: 1.5, gap: 1.25, alignItems: 'flex-start' }}>
      <Iconify
        width={21}
        icon={row.channel === 'email' ? 'mdi:email-outline' : 'mdi:bell-outline'}
        sx={{ mt: 0.25, color: 'text.secondary', display: { xs: 'none', sm: 'inline-flex' } }}
      />
      <Box sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
        <Stack
          direction="row"
          gap={1}
          flexWrap="wrap"
          alignItems="center"
          justifyContent="space-between"
        >
          <Typography variant="subtitle2">{title}</Typography>
          <Label color={badge.color}>{badge.label}</Label>
        </Stack>
        <Typography variant="caption" color="text.secondary" component="p">
          {[channel, row.recipient, `Queued ${queued}`, attempts, reference]
            .filter(Boolean)
            .join(' · ')}
        </Typography>
        <Stack direction="row" flexWrap="wrap" gap={1} alignItems="center" sx={{ mt: 0.5 }}>
          <Typography variant="body2" sx={{ flex: '1 1 240px' }}>
            {row.detail}
          </Typography>
          {editable && row.status === 'failed' && row.retryToken && (
            <RetryDelivery
              owner={owner}
              row={row}
              token={row.retryToken}
              description={[title, channel, row.recipient, queued, reference]
                .filter(Boolean)
                .join(' · ')}
            />
          )}
        </Stack>
      </Box>
    </ListItem>
  );
}

function RetryDelivery({
  owner,
  row,
  token,
  description,
}: {
  owner: string;
  row: HrDelivery;
  token: string;
  description: string;
}) {
  const [open, setOpen] = useState(false);
  const [retry, request] = useRetryHrDeliveryMutation();
  const sending = useRef(false);
  const submit = async () => {
    if (sending.current) return;
    sending.current = true;
    try {
      const result = await retry({ owner, id: row.id, source: row.source, retryToken: token });
      if (result.error) {
        shikshaMitraToast.error({
          message: 'Retry not confirmed. Check the refreshed delivery status before trying again.',
        });
      } else {
        shikshaMitraToast.success({ message: 'Delivery queued for another attempt.' });
      }
    } finally {
      sending.current = false;
      setOpen(false);
    }
  };

  return (
    <>
      <Button
        size="small"
        color="inherit"
        variant="outlined"
        onClick={() => setOpen(true)}
        aria-label={`Retry ${description}`}
      >
        Retry
      </Button>
      {open && (
        <ConfirmDialog
          open
          compactBody
          icon="warning"
          title="Retry Delivery?"
          content={
            <Stack spacing={1}>
              <Typography variant="subtitle2">{description}</Typography>
              <Typography variant="body2">
                Queue this failed notification for another attempt. The system checks eligibility
                again before sending.
              </Typography>
            </Stack>
          }
          onClose={() => setOpen(false)}
          action={
            <Button
              loading={request.isLoading}
              onClick={submit}
              variant="contained"
              color="primary"
            >
              Retry delivery
            </Button>
          }
        />
      )}
    </>
  );
}
