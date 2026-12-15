import type { StudentNotificationOwner } from 'src/redux/student/notifications/request-context';

import { useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { Alert, Stack, Button, Typography } from '@mui/material';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useInitializeStudentNotificationDefaultsMutation } from 'src/redux/student/notifications/template-api';

import { studentNotificationEventLabel } from './notification-events';

export function NotificationTemplateStarters({ identity, eventKey, onAdded }: {
  identity: StudentNotificationOwner;
  eventKey: string;
  onAdded: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [failure, setFailure] = useState('');
  const [initialize, { isLoading }] = useInitializeStudentNotificationDefaultsMutation();

  async function addStarters() {
    setFailure('');
    try {
      const count = await initialize({ ...identity, eventKey }).unwrap();
      setOpen(false);
      if (count === 0) shikshaMitraToast.info({ message: 'No starter drafts added.' });
      else {
        shikshaMitraToast.success({ message: count === 1 ? '1 starter draft added.' : `${count} starter drafts added.` });
        onAdded();
      }
    } catch (error) {
      setFailure(parseApiProblemDetail(error).detail);
    }
  }

  return (
    <>
      <Button size="small" color="inherit" variant="outlined" onClick={() => { setFailure(''); setOpen(true); }}
        startIcon={<Iconify icon={GlobalIcons.draftIcon} width={16} />}>Add starter drafts</Button>
      {open && (
        <ConfirmDialog open title="Add Starter Drafts" icon="info" onClose={() => setOpen(false)}
          disableCancel={isLoading} disableEscapeKeyDown={isLoading} disableBackdropClick={isLoading}
          content={<Stack gap={1}>
            <Typography variant="body2">Add English starter drafts for {studentNotificationEventLabel(eventKey)} for the whole school.</Typography>
            <Typography variant="body2">Review and publish each draft when it is ready to use in a rule.</Typography>
            {failure && <Alert severity="error">{failure}</Alert>}
          </Stack>}
          action={<Button variant="contained" color="inherit" size="small" loading={isLoading} onClick={() => addStarters()}
            startIcon={<Iconify icon={GlobalIcons.draftIcon} width={16} />}>Add starter drafts</Button>}
        />
      )}
    </>
  );
}
