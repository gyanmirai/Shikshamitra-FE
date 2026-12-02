import { useId, useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { fDate } from 'src/utils/format-time';
import { Iconify } from 'src/components/iconify';
import { Box, Alert, Stack, Button, Skeleton } from '@mui/material';
import { DetailGrid, DetailField, DetailSection } from 'src/components/detail-view';
import { usePersonalNotificationStudentRecordQuery } from 'src/redux/communication/notification-self-api';

type OwnedRecord = { owner: string; id: string };

const statusColors: Readonly<Record<string, 'success' | 'warning' | 'error'>> = {
  Present: 'success',
  Absent: 'warning',
  Pending: 'warning',
  Approved: 'success',
  Rejected: 'error',
};

export function NotificationStudentRecordAction({ owner, id, label }: OwnedRecord & { label: string }) {
  const regionId = useId();
  const [open, setOpen] = useState(false);

  return (
    <Box sx={{ mt: 0.5 }}>
      <Button
        id={`${regionId}-action`}
        size="small"
        color="primary"
        aria-expanded={open}
        aria-controls={regionId}
        endIcon={<Iconify aria-hidden icon={GlobalIcons.expandMore} width={16} sx={{ rotate: open ? '180deg' : undefined }} />}
        onClick={() => setOpen((previous) => !previous)}
        sx={{ px: 0, textAlign: 'left', whiteSpace: 'normal' }}
      >
        {label}
      </Button>
      <Box id={regionId} role="region" aria-labelledby={`${regionId}-action`} hidden={!open} sx={{ mt: 0.5 }}>
        {open && <NotificationStudentRecord owner={owner} id={id} />}
      </Box>
    </Box>
  );
}

function NotificationStudentRecord({ owner, id }: OwnedRecord) {
  const query = usePersonalNotificationStudentRecordQuery({ owner, id }, {
    refetchOnFocus: true,
    refetchOnMountOrArgChange: true,
  });
  const record = query.currentData;

  if (query.isFetching || query.isUninitialized) {
    return (
      <Stack gap={0.5} sx={{ p: 1 }} role="status" aria-label="Loading student record">
        <Skeleton width="50%" />
        <Skeleton width="70%" />
        <Skeleton width="45%" />
      </Stack>
    );
  }

  if (query.isError || !record) {
    const code = query.error && 'status' in query.error ? query.error.status : undefined;
    if (code === 401 || code === 403 || code === 404 || code === 410) {
      return <Alert severity="info">This student record is no longer available.</Alert>;
    }
    return (
      <Alert severity="error" action={<Button size="small" onClick={() => query.refetch()}>Retry</Button>}>
        The student record could not be loaded.
      </Alert>
    );
  }

  const leave = record.sourceType === 'Student.Leave';
  const color = Object.hasOwn(statusColors, record.status) ? statusColors[record.status] : 'default';
  return (
    <DetailSection
      title={leave ? 'Leave Request' : 'Attendance Record'}
      icon={leave ? GlobalIcons.documentIcon : GlobalIcons.calendar}
      helpText={leave ? 'Dates and the current decision for this leave request.' : 'The current attendance status for this school day.'}
    >
      <DetailGrid>
        <DetailField label="Student" value={record.studentName} labelAppearance="standard" />
        <DetailField label={leave ? 'Start date' : 'Date'} value={fDate(record.date)} labelAppearance="standard" />
        {leave && record.endDate && <DetailField label="End date" value={fDate(record.endDate)} labelAppearance="standard" />}
        <DetailField label="Status" value={<Label color={color}>{record.status}</Label>} labelAppearance="standard" />
        {leave && record.decisionReason && (
          <DetailField label="Decision reason" value={record.decisionReason} labelAppearance="standard" fullWidth />
        )}
      </DetailGrid>
    </DetailSection>
  );
}
