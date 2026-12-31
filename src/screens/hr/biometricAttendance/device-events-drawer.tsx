import { useState } from 'react';
import { fDate, fDateTime } from 'src/utils/format-time';
import { shikshaMitraToast } from 'src/components/toast';
import { Label, type LabelColor } from 'src/components/label';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import {
  Box,
  Alert,
  Button,
  Drawer,
  Divider,
  ListItem,
  Typography,
  ListItemText,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';
import {
  type DeviceEvent,
  type DeviceStatus,
  useAttendanceDeviceEventsQuery,
  useRetryAttendanceDeviceEventMutation,
} from 'src/redux/hr/attendance-device-events-api';

import { HrHistory } from '../components/hr-history';
import { DrawerHeader } from '../policies/components/HRPolicySharedUI';

const statusLabels: Record<DeviceStatus, { label: string; color: LabelColor }> = {
  pending: { label: 'Pending', color: 'warning' },
  failed: { label: 'Failed', color: 'error' },
  applied: { label: 'Applied', color: 'success' },
};
const failureReasons: Record<string, string> = {
  'HR:Attendance:020304': 'Attendance is locked for this date.',
  'HR:Attendance:020313': 'Check the punch times with the provider.',
  'HR:Attendance:020314': 'Check the school holiday calendar.',
  'HR:Attendance:020316': 'Payroll is locked for this date.',
  'HR:Attendance:020317': 'Ask another attendance operator to review this event.',
  'HR:Attendance:020319': 'The provider reused an event ID. Check the source records.',
  'HR:Attendance:020320': 'An attendance mark exists. Review it in the attendance register.',
  'HR:Attendance:020321': 'The attendance policy must use Integrated capture.',
  'HR:Attendance:020323': 'Check the staff schedule for this date.',
  'HR:Attendance:AttendanceTimeZoneSettingChanged':
    'The attendance time zone changed. Verify punch times and review the register.',
  'HR:Attendance:020322':
    'Conflicting punches. Verify the times and correct the attendance register.',
};
const time = (value: string) => fDateTime(value, 'DD MMM YYYY h:mm:ss a [UTC]Z');
const filters = ['all', 'pending', 'failed', 'applied'] as const;

type Props = { owner: string; canAdd: boolean; onClose: () => void };

export default function DeviceEventsDrawer({ owner, canAdd, onClose }: Props) {
  const [status, setStatus] = useState<DeviceStatus | 'all'>('all');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<DeviceEvent | null>(null);
  const query = useAttendanceDeviceEventsQuery(
    { owner, page, status: status === 'all' ? undefined : status },
    { refetchOnMountOrArgChange: true }
  );
  const [retry, request] = useRetryAttendanceDeviceEventMutation();
  const close = () => {
    if (!request.isLoading) onClose();
  };
  const submit = async () => {
    if (
      !canAdd ||
      !selected?.canRetry ||
      selected.status === 'applied' ||
      request.isLoading ||
      query.isError ||
      query.isFetching
    )
      return;
    const { data: row } = await retry({ owner, id: selected.id });
    if (row?.status === 'applied') shikshaMitraToast.success({ message: 'Attendance applied.' });
    else if (row?.status === 'pending')
      shikshaMitraToast.info({ message: 'Waiting for the matching punch.' });
    else if (row)
      shikshaMitraToast.error({
        message: 'The event still needs review. Check its latest status.',
      });
    setSelected(null);
  };
  return (
    <Drawer
      anchor="right"
      open
      onClose={close}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-label': 'Device events',
          'aria-modal': true,
          sx: { width: { xs: '100%', sm: 580 } },
        },
      }}
    >
      <DrawerHeader
        title="Device Events"
        subtitle="All dates in this school"
        onClose={close}
        closeDisabled={request.isLoading}
      />
      <Divider />
      <Box sx={{ p: 2, flex: 1, minHeight: 0, overflowY: 'auto' }}>
        {request.isError && (
          <Alert severity="error" onClose={request.reset}>
            Retry was not confirmed. Check the refreshed events before trying again.
          </Alert>
        )}
        <HrHistory
          title="Punch History"
          page={page}
          setPage={setPage}
          query={query}
          clearFilter={status === 'all' ? undefined : () => setStatus('all')}
          description="A matching in and out pair can mark an unmarked day automatically. Pending events wait for another punch or a retry after an interruption."
          empty="No device events match this view."
          filters={
            <ToggleButtonGroup
              exclusive
              value={status}
              aria-label="Filter device events"
              size="small"
              onChange={(_, next) => {
                if (next) {
                  setStatus(next);
                  setPage(1);
                }
              }}
            >
              {filters.map((key) => (
                <ToggleButton key={key} value={key} sx={{ flex: 1, px: 0.5 }}>
                  {key === 'all' ? 'All' : statusLabels[key].label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          }
        >
          {query.currentData?.items.map((row) => {
            const badge = statusLabels[row.status];
            return (
              <ListItem
                key={row.id}
                disableGutters
                divider
                sx={{ display: 'block', py: 1.5, overflowWrap: 'anywhere' }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <ListItemText
                    primary={`${row.employeeCode || 'Staff member'} · ${fDate(row.attendanceDate, 'DD MMM YYYY')}`}
                    secondary={`${row.integrationProvider} · ${row.externalEventId}`}
                  />
                  <Label color={badge.color}>{badge.label}</Label>
                </Box>
                <Typography variant="body2">
                  {row.direction === 'in' ? 'In' : 'Out'} · {time(row.occurredAt)}
                </Typography>
                {row.pairedOccurredAt && (
                  <Typography variant="body2">
                    {row.direction === 'in' ? 'Out' : 'In'} · {time(row.pairedOccurredAt)}
                  </Typography>
                )}
                {(row.status === 'failed' || (row.status === 'pending' && row.canRetry)) && (
                  <Box
                    sx={{ mt: 1, display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}
                  >
                    <Typography variant="body2" color="text.secondary" sx={{ flex: '1 1 200px' }}>
                      {row.status === 'pending'
                        ? 'Another punch is available. Retry to check this day.'
                        : (failureReasons[row.errorCode ?? ''] ??
                          'Check the attendance register and device records.')}
                    </Typography>
                    {canAdd && row.canRetry && (
                      <Button
                        size="small"
                        variant="outlined"
                        aria-label={`Retry event for ${row.employeeCode || 'staff member'}, ${row.integrationProvider} event ${row.externalEventId}`}
                        onClick={() => setSelected(row)}
                      >
                        Retry event
                      </Button>
                    )}
                  </Box>
                )}
              </ListItem>
            );
          })}
        </HrHistory>
      </Box>
      {selected && canAdd && !query.isError && (
        <ConfirmDialog
          open
          onClose={() => setSelected(null)}
          icon="warning"
          compactBody
          title="Retry this event?"
          content={`Check ${selected.integrationProvider} event ${selected.externalEventId} for ${selected.employeeCode || 'this staff member'} on ${fDate(selected.attendanceDate, 'DD MMM YYYY')} again. This can mark attendance if the day is still unmarked.`}
          action={
            <Button
              variant="contained"
              loading={request.isLoading}
              disabled={query.isFetching}
              onClick={submit}
            >
              Retry
            </Button>
          }
        />
      )}
    </Drawer>
  );
}
