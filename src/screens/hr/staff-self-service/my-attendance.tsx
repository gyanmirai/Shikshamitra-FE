'use client';

import { useState } from 'react';
import { useGetMyStaffAttendanceQuery } from 'src/redux/hr/staff-self-service-api';
import { Alert, Stack, Button, TextField, Typography, LinearProgress } from '@mui/material';

import { useStaffSessionOwner } from './use-staff-session-owner';
import { indiaToday } from '../hr-dashboard/operational-dashboard-state';
import ProfileDashboardAttendance from '../employee/profileDashboardComponent/ProfileDashboardAttendance';

export default function MyAttendance() {
  const owner = useStaffSessionOwner();
  const today = indiaToday();
  const [date, setDate] = useState(today);
  const { currentData, isFetching, isError, refetch } = useGetMyStaffAttendanceQuery(
    { owner: owner ?? '', date },
    { skip: !owner || !date, refetchOnMountOrArgChange: true }
  );

  return (
    <Stack gap={2} sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" component="h1">
        My attendance
      </Typography>
      <TextField
        label="As of date"
        type="date"
        value={date}
        onChange={(event) => setDate(event.target.value)}
        slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: today } }}
        sx={{ maxWidth: 220 }}
      />
      {isFetching && <LinearProgress aria-label="Loading attendance" />}
      {isError && (
        <Alert severity="error" action={<Button onClick={() => refetch()}>Retry</Button>}>
          Your attendance could not be retrieved. Check that your staff account has access.
        </Alert>
      )}
      {currentData?.dataNotice && <Alert severity="info">{currentData.dataNotice}</Alert>}
      {currentData?.academicYearId && <ProfileDashboardAttendance data={currentData} />}
    </Stack>
  );
}
