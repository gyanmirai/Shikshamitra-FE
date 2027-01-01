import type { Dayjs } from 'dayjs';
import type { RootState } from 'src/redux/store';
import type { LabelColor } from 'src/components/label';
import type { IColumn } from 'src/components/customizabaleTable/types';

import dayjs from 'dayjs';
import { useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { varAlpha } from 'src/theme/styles';
import { Label } from 'src/components/label';
import { DatePicker } from '@mui/x-date-pickers';
import { parseWallClockTime } from 'src/utils/time-of-day';
import { Box, Card, Stack, Typography } from '@mui/material';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { durationHours } from 'src/screens/hr/utils/table-values';
import CustomizableTable from 'src/screens/hr/components/hr-table';
import {
  mapEmployeeWiseAttendanceRow,
  useGetEmployeeWiseAttendanceQuery,
} from 'src/redux/attendanceTracking/attendanceTrackingApi';

import {
  ATTENDANCE_TRACKING_STATUS,
  getAttendanceTrackingStatusLabel,
} from '../attendance-tracking/status-mapper';

type EmployeeAttendanceHistoryProps = {
  employeeId?: string;
};

// A 90-day span can return 91 dates because both endpoints are included.
const MAX_ATTENDANCE_HISTORY_ROWS = 91;

const getStatusColor = (status: number | string): LabelColor => {
  const statusLabel = getAttendanceTrackingStatusLabel(Number(status));

  if (statusLabel === 'Present') return 'success';
  if (statusLabel === 'Absent') return 'error';
  if (statusLabel === 'Half Day') return 'info';
  if (statusLabel === 'Rejected Leave') return 'warning';
  if (statusLabel === 'Approved leave' || statusLabel === 'Approved half-day leave') return 'info';

  return 'default';
};

const summaryCards = [
  {
    key: 'present',
    label: 'Present',
    color: 'success',
  },
  {
    key: 'absent',
    label: 'Full Day Leave/Absent',
    color: 'error',
  },
  {
    key: 'halfDay',
    label: 'Half Day',
    color: 'warning',
  },
  {
    key: 'approvedLeave',
    label: 'Approved leave',
    color: 'info',
  },
  {
    key: 'rejectedLeave',
    label: 'Rejected Leave',
    color: 'info',
  },
] as const;

const EmployeeAttendanceHistory = ({ employeeId }: EmployeeAttendanceHistoryProps) => {
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const [startDate, setStartDate] = useState<Dayjs | null>(dayjs().startOf('month'));
  const [endDate, setEndDate] = useState<Dayjs | null>(dayjs().endOf('month'));

  const {
    currentData: data,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useGetEmployeeWiseAttendanceQuery(
    {
      employeeId: employeeId || '',
      startDate: startDate?.format('DD/MM/YYYY') || '',
      endDate: endDate?.format('DD/MM/YYYY') || '',
      academicYearId: currentYear?.id,
      pageSize: MAX_ATTENDANCE_HISTORY_ROWS,
    },
    {
      skip: !employeeId || !startDate || !endDate,
    }
  );

  const attendanceItems: {
    day?: string;
    date: string;
    inTime?: string | null;
    outTime?: string | null;
    hoursWorked?: number | null;
    status?: number;
    description?: string | null;
  }[] = data?.items || [];
  const hasIncompleteHistory = Boolean(data && attendanceItems.length !== data.totalCount);
  const summary = data?.attendanceSummary || {};

  const columns = useMemo<IColumn[]>(
    () => [
      {
        id: 'date',
        label: 'Date',
        filterType: 'date',
        render(value) {
          return value ? dayjs(value).format('DD-MM-YYYY') : '-';
        },
      },
      { id: 'day', label: 'Day' },
      ...[
        { id: 'inTime', label: 'In-Time' },
        { id: 'outTime', label: 'Out-Time' },
      ].map((column): IColumn => ({
        ...column,
        sortValue: (value) =>
          parseWallClockTime(typeof value === 'string' ? value : null)?.format('HH:mm:ss') ?? null,
      })),
      {
        id: 'hoursWorked',
        label: 'Hours Worked',
        filterType: 'number',
        filterValue: (value) => durationHours(value),
        sortValue: (value) => durationHours(value),
      },
      {
        id: 'status',
        label: 'Status',
        filterType: 'enum',
        enumOptions: Object.values(ATTENDANCE_TRACKING_STATUS).map((value) => ({
          value,
          label: getAttendanceTrackingStatusLabel(value),
        })),
        render(value: number | string) {
          return (
            <Label variant="soft" color={getStatusColor(value)}>
              {getAttendanceTrackingStatusLabel(Number(value))}
            </Label>
          );
        },
      },
      { id: 'description', label: 'Description' },
    ],
    []
  );

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <DatePicker
          format="DD-MM-YYYY"
          label="Start Date"
          value={startDate}
          onChange={setStartDate}
          slotProps={{ textField: { size: 'small' } }}
        />
        <DatePicker
          format="DD-MM-YYYY"
          label="End Date"
          value={endDate}
          onChange={setEndDate}
          slotProps={{ textField: { size: 'small' } }}
        />
      </Stack>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: '1fr',
            sm: 'repeat(2, minmax(0, 1fr))',
            md: 'repeat(5, minmax(0, 1fr))',
          },
          gap: 2,
        }}
      >
        {summaryCards.map((card) => (
          <Card
            key={card.key}
            sx={{
              p: 2,
              borderRadius: 1,
              bgcolor: (theme) => varAlpha(theme.vars.palette[card.color].mainChannel, 0.1),
              color: (theme) => theme.vars.palette[card.color].main,
            }}
          >
            <Typography variant="subtitle2">{card.label}</Typography>
            <Typography variant="h4">{summary?.[card.key] || 0}</Typography>
          </Card>
        ))}
      </Box>

      {hasIncompleteHistory && (
        <HrNotice severity="warning">
          Some attendance records are missing. Select a shorter date range to export the complete
          history.
        </HrNotice>
      )}
      <CustomizableTable
        variant="embedded"
        showColumns
        showExport={Boolean(data) && !hasIncompleteHistory}
        showFullScreen
        exportScope="all"
        tableId="employee-attendance-history"
        tableTitle="Staff attendance history"
        exportContext={[
          `Period: ${startDate?.format('DD MMM YYYY')} to ${endDate?.format('DD MMM YYYY')}`,
        ]}
        noDataText={<>No attendance history found.</>}
        isLoading={isLoading || (isFetching && !data)}
        isRefreshing={isFetching && Boolean(data)}
        error={error}
        onRetry={refetch}
        columns={columns}
        data={attendanceItems.map((row) => ({
          ...mapEmployeeWiseAttendanceRow(row),
          day: row?.day,
        }))}
      />
    </Stack>
  );
};

export default EmployeeAttendanceHistory;
