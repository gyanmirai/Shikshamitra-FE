import { useSearchParams } from 'next/navigation';
import CustomSelect from 'src/components/custom-select';
import { fDate, fDateTime } from 'src/utils/format-time';
import { historyPageSize } from 'src/redux/hr/history-page';
import { Label, type LabelColor } from 'src/components/label';
import { Alert, Stack, Divider, ListItem, ListItemText } from '@mui/material';
import {
  deliveryStatuses,
  useAttendanceDeliveriesQuery,
} from 'src/redux/hr/notification-history-api';

import { NotificationHistory, useNotificationAccess } from './notification-history';
import { attendanceLabels, AttendanceEmailSettings } from './attendance-email-settings';

const deliveryLabels: Record<string, { text: string; color: LabelColor }> = {
  PENDING: { text: 'Pending', color: 'default' },
  PROCESSING: { text: 'Processing', color: 'info' },
  ACCEPTED: { text: 'Accepted by provider', color: 'success' },
  CANCELLED: { text: 'Cancelled', color: 'default' },
  UNCERTAIN: { text: 'Uncertain', color: 'warning' },
  FAILED: { text: 'Failed', color: 'error' },
};

const statusOptions = [
  { label: 'All statuses', value: 'all' },
  ...deliveryStatuses.map((value) => ({ value, label: deliveryLabels[value].text })),
];

function queueAge(queued: string, received?: number) {
  if (!received) return '';
  const minutes = Math.floor((received - Date.parse(queued)) / 60000);
  if (!Number.isFinite(minutes) || minutes < 0) return '';
  if (minutes === 0) return ' · Under a minute';
  return minutes < 60
    ? ` · ${minutes} min`
    : ` · ${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

const eventName: Record<string, string> = {
  0: attendanceLabels[0],
  1: attendanceLabels[1],
  2: attendanceLabels[2],
  Present: attendanceLabels[0],
  HalfDayLeave: attendanceLabels[1],
  FullDayLeave: attendanceLabels[2],
};

export default function AttendanceLeaveNotificationManagement() {
  const { owner, view, enable, disable } = useNotificationAccess();
  if (!view || !owner)
    return (
      <Alert severity="info">
        Sign in with notification access to review attendance deliveries.
      </Alert>
    );
  return (
    <Stack key={owner} spacing={2} divider={<Divider />}>
      <AttendanceEmailSettings owner={owner} enable={enable} disable={disable} />
      <AttendanceHistory owner={owner} />
    </Stack>
  );
}

function AttendanceHistory({ owner }: { owner: string }) {
  const params = useSearchParams();
  const status = deliveryStatuses.find((value) => value === params.get('deliveryStatus'));
  const requested = Number(params.get('deliveryPage'));
  const page =
    Number.isInteger(requested) && requested > 0 && requested * historyPageSize <= 2147483647
      ? requested
      : 1;
  const show = (nextPage: number, nextStatus: string | undefined) => {
    const url = new URL(window.location.href);
    if (nextStatus && nextStatus !== 'all') url.searchParams.set('deliveryStatus', nextStatus);
    else url.searchParams.delete('deliveryStatus');
    if (nextPage > 1) url.searchParams.set('deliveryPage', String(nextPage));
    else url.searchParams.delete('deliveryPage');
    window.history.pushState(null, '', url);
  };
  const query = useAttendanceDeliveriesQuery(
    { owner, page, deliveryStatus: status },
    { refetchOnMountOrArgChange: true }
  );
  return (
    <NotificationHistory
      title="Delivery History"
      page={page}
      setPage={(next) => show(next, status)}
      query={query}
      description={
        status === 'PENDING'
          ? 'Oldest first. Waiting times are estimates as of the last refresh.'
          : 'Newest first. Provider acceptance does not confirm receipt. Check uncertain outcomes with the mail administrator before contacting the employee again.'
      }
      filters={
        <CustomSelect
          label="Delivery status"
          options={statusOptions}
          value={status ?? 'all'}
          onChange={(value) => show(1, String(value))}
          formControlProps={{ sx: { width: { xs: 1, sm: 280 } } }}
        />
      }
      clearFilter={status ? () => show(1, undefined) : undefined}
      empty={
        status
          ? 'No deliveries match this status.'
          : 'No attendance or leave deliveries have been recorded.'
      }
    >
      {query.currentData?.items.map((row) => {
        const badge = deliveryLabels[row.deliveryStatus];
        const waited =
          status === 'PENDING' ? queueAge(row.notificationTime, query.fulfilledTimeStamp) : '';
        return (
          <ListItem key={row.id} divider disableGutters sx={{ gap: 1, flexWrap: 'wrap' }}>
            <ListItemText
              sx={{ flexBasis: 200, overflowWrap: 'anywhere' }}
              primary={[row.receiverName || 'Unnamed recipient', row.receiverRole]
                .filter(Boolean)
                .join(' · ')}
              secondary={`${eventName[row.notificationType] ?? 'Attendance'}${row.attendanceDate ? ` · ${fDate(row.attendanceDate, 'DD MMM YYYY')}` : ''} · Queued ${fDateTime(row.notificationTime, 'DD MMM YYYY h:mm a [UTC]Z')}${waited}`}
            />
            <Label color={badge?.color ?? 'warning'}>{badge?.text ?? 'Unconfirmed'}</Label>
          </ListItem>
        );
      })}
    </NotificationHistory>
  );
}
