import type {
  HouseStudent,
  HouseDivision,
  HouseLeaderCommand,
} from 'src/redux/student/house-management/house-management-types';

import { useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Alert, Stack, Typography } from '@mui/material';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { LoadingButton } from 'src/components/loading-button';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';

type Props = {
  academicMediumId: string;
  student: HouseStudent & { divisionId: string };
  reviewed: HouseDivision;
  onClose: () => void;
  onSave: (command: HouseLeaderCommand) => Promise<void>;
};

export default function DivisionLeaderDialog({
  academicMediumId,
  student,
  reviewed,
  onClose,
  onSave,
}: Props) {
  const { divisionId } = student;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const removing = student.isDivisionLeader;
  const current = reviewed.leader;
  const matchesCurrent = current?.enrollmentId === student.enrollmentId;
  const allowed = reviewed.canManage && removing === matchesCurrent;
  const title = removing
    ? 'Remove Division Leader?'
    : current
      ? 'Replace Division Leader?'
      : 'Assign Division Leader?';

  return (
    <ConfirmDialog
      open
      title={title}
      icon={removing || current ? 'warning' : 'info'}
      onClose={onClose}
      disableCancel={busy}
      bodyBusy={busy}
      content={
        <Stack spacing={1}>
          {!reviewed.canManage && (
            <Alert severity="warning">Full division scope is required to change the leader.</Alert>
          )}
          {reviewed.canManage && (
            <>
              <Typography variant="subtitle2">
                {reviewed.standardName} / {reviewed.name}
              </Typography>
              <Typography variant="body2">
                Current leader: {current?.studentName ?? 'Vacant'}
              </Typography>
              {allowed ? (
                <Typography variant="body2">
                  {removing
                    ? 'The position will become vacant.'
                    : `New leader: ${student.studentName}`}
                </Typography>
              ) : (
                <Alert severity="info">
                  The appointment has changed. Close this dialog and refresh the student list.
                </Alert>
              )}
            </>
          )}
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      }
      action={
        <LoadingButton
          size="small"
          variant="contained"
          color="inherit"
          loading={busy}
          disabled={!allowed}
          startIcon={<Iconify icon={removing ? GlobalIcons.delete : GlobalIcons.submit} />}
          onClick={async () => {
            if (!allowed || busy) return;
            setBusy(true);
            setError('');
            try {
              await onSave({
                id: divisionId,
                academicMediumId,
                enrollmentId: removing ? null : student.enrollmentId,
                concurrencyStamp: reviewed.concurrencyStamp,
              });
              onClose();
            } catch (failure) {
              setError(parseApiProblemDetail(failure).detail);
            } finally {
              setBusy(false);
            }
          }}
        >
          {removing ? 'Remove' : current ? 'Replace' : 'Assign'}
        </LoadingButton>
      }
    />
  );
}
