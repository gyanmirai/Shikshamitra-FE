import type { ComponentProps } from 'react';
import type { GetGroupedAttendanceRegisterParams } from 'src/redux/hr/attendanceApi';

import { useEffect } from 'react';
import { Box, Alert, Button, CircularProgress } from '@mui/material';
import { useGetGroupedAttendanceRegisterQuery } from 'src/redux/hr/attendanceApi';

import { AttendanceRegisterDays } from './AttendanceRegisterDays';

import type { AttendanceRegisterRow, GroupedAttendanceRegisterRow } from './attendance-register-model';

type Props = ComponentProps<typeof AttendanceRegisterDays> & {
  params: GetGroupedAttendanceRegisterParams;
  onLoaded: (employeeId: string, days: AttendanceRegisterRow[]) => void;
};

export function AttendanceRegisterExpandedDays({ params, onLoaded, group, ...props }: Props) {
  const { currentData, isFetching, isError, refetch } = useGetGroupedAttendanceRegisterQuery(params, {
    skip: Boolean(group.days?.length),
    refetchOnMountOrArgChange: true,
    refetchOnReconnect: true,
  });
  const items = currentData?.items as GroupedAttendanceRegisterRow[] | undefined;
  const days = items?.find((item) => item.employeeId === group.employeeId)?.days;
  useEffect(() => {
    if (!group.days?.length && days && !isFetching && !isError) onLoaded(group.employeeId, days);
  }, [days, group.days?.length, group.employeeId, isError, isFetching, onLoaded]);

  if (group.days?.length) return <AttendanceRegisterDays group={group} {...props} />;
  if (isError) return (
    <Alert severity="error" action={<Button onClick={refetch}>Retry</Button>}>
      Attendance days could not be loaded.
    </Alert>
  );
  if (!currentData) return (
    <Box role="status" sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
      <CircularProgress size={18} /> Loading attendance days…
    </Box>
  );
  if (!days?.length) return <Alert severity="info">No attendance days in this period.</Alert>;
  return <AttendanceRegisterDays group={{ ...group, days }} {...props} canEditRows={props.canEditRows && !isFetching} />;
}
