'use client';

import { useState } from 'react';
import { useGetMyStaffAttendanceQuery } from 'src/redux/hr/staff-self-service-api';
import { Alert, Stack, Button, TextField, Typography, LinearProgress } from '@mui/material';

import { useStaffSessionOwner } from './use-staff-session-owner';
import { indiaToday } from '../hr-dashboard/operational-dashboard-state';
import ProfileDashboardAttendance from '../employee/profileDashboardComponent/ProfileDashboardAttendance';

export default function MyAttendance() {
  const owner = useStaffSessionOwner();
  return owner ? (
    <AttendanceContent key={owner} owner={owner} />
  ) : (
    <Alert severity="info">A staff session is required to view your attendance.</Alert>
  );
}

function AttendanceContent({ owner }: { owner: string }) {
  const today = indiaToday();
  const [date, setDate] = useState(today);
  const invalidDate = !date || date > today;
  const { currentData, isFetching, isError, refetch } = useGetMyStaffAttendanceQuery(
    { owner, date },
    { skip: invalidDate, refetchOnMountOrArgChange: true }
  );

  const visible = !invalidDate && !isFetching && !isError ? currentData : undefined;

  return (
    <Stack gap={2} sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" component="h1">
        My attendance
      </Typography>
      <TextField
        label="As of date"
        type="date"
        value={date}
        error={invalidDate}
        helperText={invalidDate ? 'Choose today or an earlier date.' : undefined}
        onChange={(event) => setDate(event.target.value)}
        slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: today } }}
        sx={{ maxWidth: 220 }}
      />
      {isFetching && <LinearProgress aria-label="Loading attendance" />}
      {!invalidDate && isError && (
        <Alert severity="error" action={<Button onClick={() => refetch()}>Retry</Button>}>
          Your attendance could not be retrieved. Check that your staff account has access.
        </Alert>
      )}
      {visible?.dataNotice && <Alert severity="info">{visible.dataNotice}</Alert>}
      {visible?.academicYearId && <ProfileDashboardAttendance data={visible} />}
    </Stack>
  );
}
