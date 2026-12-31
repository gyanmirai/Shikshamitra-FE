import { useState } from 'react';
import { Label } from 'src/components/label';
import { shikshaMitraToast } from 'src/components/toast';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import {
  List,
  Alert,
  Stack,
  Button,
  Skeleton,
  ListItem,
  Typography,
  ListItemText,
} from '@mui/material';
import {
  type AttendanceStatus,
  useAttendanceEmailRulesQuery,
  useChangeAttendanceEmailMutation,
} from 'src/redux/hr/notification-history-api';

import { ReadFailure } from './notification-history';

export const attendanceLabels = ['Present', 'Half day', 'Absent'] as const;
const statuses: AttendanceStatus[] = [0, 1, 2];

type Props = { owner: string; enable: boolean; disable: boolean };

export function AttendanceEmailSettings({ owner, enable, disable }: Props) {
  const query = useAttendanceEmailRulesQuery(owner, { refetchOnMountOrArgChange: true });
  const [change, request] = useChangeAttendanceEmailMutation();
  const [selected, setSelected] = useState<AttendanceStatus | null>(null);
  const rules = query.currentData?.items;
  const ruleFor = (status: AttendanceStatus) =>
    rules?.find((rule) => rule.employeeAttendanceStatusType === status);
  const current = selected !== null ? ruleFor(selected) : undefined;
  const action = current ? 'Disable' : 'Enable';
  const allowed = current ? disable : enable;
  const submit = async () => {
    if (!allowed || selected === null || request.isLoading || query.isFetching || query.isError)
      return;
    const result = await change(
      current ? { owner, remove: current.id } : { owner, enable: selected }
    );
    if (!result.error) shikshaMitraToast.success({ message: 'Attendance email settings updated.' });
    setSelected(null);
  };

  return (
    <Stack spacing={1}>
      <Typography variant="h6">Attendance Emails</Typography>
      <Typography variant="body2" color="text.secondary">
        Only the marked employee receives email at their active school login address. New marks and
        changes can trigger one email per status per attendance date.
      </Typography>
      {request.isError && (
        <Alert severity="error" onClose={request.reset}>
          Change was not confirmed. Check the refreshed settings before trying again.
        </Alert>
      )}
      {query.isError ? (
        <ReadFailure error={query.error} retry={query.refetch} />
      ) : !rules ? (
        <Skeleton aria-label="Loading attendance emails" variant="rounded" height={144} />
      ) : (
        <List disablePadding aria-label="Attendance emails" aria-busy={query.isFetching}>
          {statuses.map((status) => {
            const enabled = !!ruleFor(status);
            const label = attendanceLabels[status];
            const verb = enabled ? 'Disable' : 'Enable';
            return (
              <ListItem key={status} disableGutters sx={{ gap: 1 }}>
                <ListItemText primary={label} />
                <Label color={enabled ? 'success' : 'default'}>{enabled ? 'On' : 'Off'}</Label>
                {(enabled ? disable : enable) && (
                  <Button
                    size="small"
                    color="inherit"
                    variant="outlined"
                    aria-label={`${verb} ${label} emails`}
                    disabled={query.isFetching || request.isLoading}
                    onClick={() => setSelected(status)}
                  >
                    {verb}
                  </Button>
                )}
              </ListItem>
            );
          })}
        </List>
      )}
      {selected !== null && allowed && !query.isError && rules && (
        <ConfirmDialog
          open
          compactBody
          onClose={() => setSelected(null)}
          icon={current ? 'warning' : 'info'}
          title={`${action} ${attendanceLabels[selected]} emails?`}
          content={
            current
              ? 'This stops new emails for this status across the school. Emails already being sent or accepted cannot be recalled.'
              : 'This applies to the entire school. Future changes to this status will queue an email for the marked employee.'
          }
          action={
            <Button
              variant="contained"
              color={current ? 'warning' : 'primary'}
              loading={request.isLoading}
              disabled={query.isFetching}
              onClick={submit}
            >
              {action}
            </Button>
          }
        />
      )}
    </Stack>
  );
}
