import Link from 'next/link';
import { useState } from 'react';
import { hrPaths } from 'src/constants/hr-menus';
import { fDateTime } from 'src/utils/format-time';
import { Alert, Stack, Button, Divider, ListItem, ListItemText } from '@mui/material';
import { usePendingStaffInvitationsQuery } from 'src/redux/hr/notification-history-api';

import { InvitationIntroduction } from './invitation-introduction';
import { NotificationHistory, useNotificationAccess } from './notification-history';

export default function EmployeeNotificationManagement() {
  const { owner, view, invitations, edit } = useNotificationAccess();
  if (!view || !owner || !invitations)
    return (
      <Alert severity="info">
        Sign in with staff onboarding and notification access to review invitations.
      </Alert>
    );
  return (
    <Stack key={owner} spacing={2} divider={<Divider />}>
      <InvitationIntroduction owner={owner} editable={edit} />
      <PendingInvitations owner={owner} />
    </Stack>
  );
}

function PendingInvitations({ owner }: { owner: string }) {
  const [page, setPage] = useState(1);
  const query = usePendingStaffInvitationsQuery(
    { owner, page },
    { refetchOnMountOrArgChange: true }
  );
  return (
    <NotificationHistory
      title="Pending Staff Invitations"
      page={page}
      setPage={setPage}
      query={query}
      description="These applicants have not submitted their forms. Link issue dates do not confirm email delivery. Review an application before replacing its link."
      empty="No invitations are awaiting submission. Refresh after inviting a staff member."
    >
      {query.currentData?.items.map((row) => (
        <ListItem key={row.id} divider disableGutters sx={{ gap: 1, flexWrap: 'wrap' }}>
          <ListItemText
            sx={{ flexBasis: 200, overflowWrap: 'anywhere' }}
            primary={row.fullName || row.applicationNumber}
            secondary={`Issued ${fDateTime(row.linkLastIssuedAt, 'DD MMM YYYY h:mm a [UTC]Z')} · Expiry ${fDateTime(row.tokenExpiresAt, 'DD MMM YYYY h:mm a [UTC]Z')}`}
          />
          <Button
            color="inherit"
            component={Link}
            prefetch={false}
            aria-label={`Review ${row.fullName || row.applicationNumber}`}
            href={`${hrPaths.employee.onboarding}?application=${encodeURIComponent(row.id)}`}
          >
            Review
          </Button>
        </ListItem>
      ))}
    </NotificationHistory>
  );
}
