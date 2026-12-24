import { useState } from 'react';
import { fDate, fDateTime } from 'src/utils/format-time';
import { Label, type LabelColor } from 'src/components/label';
import { Alert, Stack, Divider, ListItem, ListItemText } from '@mui/material';
import { useAttendanceDeliveriesQuery } from 'src/redux/hr/notification-history-api';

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
  const [page, setPage] = useState(1);
  const query = useAttendanceDeliveriesQuery({ owner, page }, { refetchOnMountOrArgChange: true });
  return (
    <NotificationHistory
      title="Delivery History"
      page={page}
      setPage={setPage}
      query={query}
      description="Newest first. Provider acceptance does not confirm receipt. Check uncertain messages with the employee before contacting them again."
      empty="No attendance or leave deliveries have been recorded."
    >
      {query.currentData?.items.map((row) => {
        const status = deliveryLabels[row.deliveryStatus];
        return (
          <ListItem key={row.id} divider disableGutters sx={{ gap: 1, flexWrap: 'wrap' }}>
            <ListItemText
              sx={{ flexBasis: 200, overflowWrap: 'anywhere' }}
              primary={[row.receiverName || 'Unnamed recipient', row.receiverRole]
                .filter(Boolean)
                .join(' · ')}
              secondary={`${eventName[row.notificationType] ?? 'Attendance'}${row.attendanceDate ? ` · ${fDate(row.attendanceDate, 'DD MMM YYYY')}` : ''} · Queued ${fDateTime(row.notificationTime, 'DD MMM YYYY h:mm a [UTC]Z')}`}
            />
            <Label color={status?.color ?? 'warning'}>{status?.text ?? 'Unconfirmed'}</Label>
          </ListItem>
        );
      })}
    </NotificationHistory>
  );
}
