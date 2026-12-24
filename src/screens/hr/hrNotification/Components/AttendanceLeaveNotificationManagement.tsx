import { useState } from 'react';
import { Label } from 'src/components/label';
import { fDateTime } from 'src/utils/format-time';
import { Alert, ListItem, ListItemText } from '@mui/material';
import { useAttendanceDeliveriesQuery } from 'src/redux/hr/notification-history-api';

import { NotificationHistory, useNotificationAccess } from './notification-history';

const eventName: Record<string, string> = {
  0: 'Present',
  1: 'Half-day leave',
  2: 'Full-day leave',
  Present: 'Present',
  HalfDayLeave: 'Half-day leave',
  FullDayLeave: 'Full-day leave',
};

export default function AttendanceLeaveNotificationManagement() {
  const { owner, view } = useNotificationAccess();
  if (!view || !owner)
    return (
      <Alert severity="info">
        Sign in with notification access to review attendance deliveries.
      </Alert>
    );
  return <AttendanceHistory key={owner} owner={owner} />;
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
      description="This history shows recorded notices, newest first. It does not send automatic attendance messages. Check unconfirmed notices with the recipient before contacting them again."
      empty="No attendance or leave deliveries have been recorded."
    >
      {query.currentData?.items.map((row) => (
        <ListItem key={row.id} divider disableGutters sx={{ gap: 1, flexWrap: 'wrap' }}>
          <ListItemText
            sx={{ flexBasis: 200, overflowWrap: 'anywhere' }}
            primary={[row.receiverName || 'Unnamed recipient', row.receiverRole]
              .filter(Boolean)
              .join(' · ')}
            secondary={`${eventName[row.notificationType] ?? 'Attendance'} · ${fDateTime(row.notificationTime, 'DD MMM YYYY h:mm a [UTC]Z')}`}
          />
          <Label color={row.isDelivered ? 'success' : 'warning'}>
            {row.isDelivered ? 'Delivered' : 'Unconfirmed'}
          </Label>
        </ListItem>
      ))}
    </NotificationHistory>
  );
}
