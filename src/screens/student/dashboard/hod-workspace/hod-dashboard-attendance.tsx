import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  HodStudentDashboard,
  HodDashboardRegister,
} from 'src/redux/student/dashboard/student-module-dashboard-types';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { fNumber } from 'src/utils/format-number';
import { Chart, useChart } from 'src/components/chart';
import { EmptyContent } from 'src/components/empty-content';
import { formatDateOnly } from 'src/utils/date-only';
import CustomizableTable from 'src/components/customizabaleTable';
import { Box, Stack, Button, Skeleton, Typography, useTheme } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';

import { hodClasses, hodClassKey } from './hod-dashboard-data';
import {
  AdminDashboardPanel,
  DashboardWorkspaceLink,
} from '../admin-workspace/admin-dashboard-panel';
import {
  registerStatuses,
  registerNeedsSubmission,
} from '../teacher-workspace/teacher-dashboard-attendance';

export function HodRegisterStatus({ status }: { status: HodDashboardRegister['status'] }) {
  const { label, tone } = registerStatuses[status];
  return <Label color={tone}>{label}</Label>;
}

const registerColumns: IColumn[] = (
  [
    { id: 'className', label: 'Class', rowHeader: true, minWidth: 120 },
    {
      id: 'status',
      label: 'Register status',
      minWidth: 100,
      render: (status: HodDashboardRegister['status']) => <HodRegisterStatus status={status} />,
    },
    {
      id: 'action',
      label: 'Action',
      align: 'right',
      excludeFromExport: true,
      render: (_value, row) => (
        <DashboardWorkspaceLink
          href={row.href ?? undefined}
          label={`Open attendance register for ${row.className}`}
          text="Open register"
          icon="mdi:calendar-check-outline"
        />
      ),
    },
  ] satisfies IColumn[]
).map((column) => ({ ...column, isSort: false, isFilter: false }));

export function HodRegistersDialog({
  open,
  data,
  onClose,
  pendingOnly = true,
}: {
  open: boolean;
  data: HodStudentDashboard;
  onClose: () => void;
  pendingOnly?: boolean;
}) {
  const classes = new Map(hodClasses(data.rows).map(({ id, label }) => [id, label]));
  const registers = data.registers
    .filter((register) =>
      pendingOnly ? registerNeedsSubmission(register) : register.status !== 'notScheduled'
    )
    .map((register) => ({
      ...register,
      className: classes.get(hodClassKey(register)),
    }));
  return (
    <CustomDialog
      open={open}
      handleClose={onClose}
      title={
        pendingOnly
          ? 'Registers to Submit'
          : `Attendance Registers · ${formatDateOnly(data.date, 'D MMM YYYY')}`
      }
      maxWidth="sm"
      hasForm={false}
      guardUnsavedChanges={false}
    >
      <DialogScrollContent>
        <CustomizableTable
          variant="embedded"
          tableId="hod-dashboard-registers"
          tableTitle={pendingOnly ? 'Registers to submit' : 'Attendance registers'}
          columns={registerColumns}
          data={registers}
          getRowKey={(row) => hodClassKey(row as HodDashboardRegister)}
          isShowedDense={false}
          isSearch={false}
          isFilter={false}
          isPagination={false}
          showToolbar={false}
          showCheckbox={false}
          noDataText={
            pendingOnly
              ? 'No registers to submit for this date.'
              : 'No registers expected for this date.'
          }
          wrapperProps={{ sx: { boxShadow: 'none' } }}
        />
      </DialogScrollContent>
    </CustomDialog>
  );
}

export const dashboardProgressSx = {
  height: 8,
  borderRadius: 1,
  '& .MuiLinearProgress-bar': { borderRadius: 1 },
  '@media (prefers-reduced-motion: reduce)': {
    '& .MuiLinearProgress-bar': { transition: 'none' },
  },
} as const;

export function HodDashboardAttendance({
  data,
  loading,
  onOpenRegisters,
}: {
  data?: HodStudentDashboard;
  loading: boolean;
  onOpenRegisters: () => void;
}) {
  const theme = useTheme();
  const registers = data?.registers ?? [];
  const expected = registers.filter(({ status }) => status !== 'notScheduled').length;
  const submitted = registers.filter(
    ({ status }) => status === 'submitted' || status === 'review'
  ).length;
  const draft = registers.filter(({ status }) => status === 'draft').length;
  const missing = registers.filter(({ status }) => status === 'missing').length;
  const review = registers.filter(({ status }) => status === 'review').length;
  const percentage = expected ? (100 * submitted) / expected : 0;
  const progressLabel = `${fNumber(submitted)} of ${fNumber(expected)} ${expected === 1 ? 'register' : 'registers'} submitted`;
  const states = [
    { label: 'Submitted', count: submitted, color: theme.palette.primary.main },
    { label: 'Draft', count: draft, color: theme.palette.grey[500] },
    { label: 'Not started', count: missing, color: theme.palette.grey[400] },
  ] as const;
  const options = useChart({
    labels: states.map(({ label }) => label),
    colors: states.map(({ color }) => color),
    dataLabels: { enabled: false },
    legend: { show: false },
    plotOptions: { pie: { donut: { size: '78%' } } },
  });

  return (
    <AdminDashboardPanel
      title="Attendance registers"
      icon="mdi:calendar-check-outline"
      description={
        registers.some((register) => register.provisional)
          ? 'Some classes do not have a confirmed attendance schedule.'
          : undefined
      }
      action={
        data?.canViewAttendance &&
        data.attendanceAvailability === 'available' && (
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            startIcon={<Iconify icon="mdi:calendar-check-outline" />}
            onClick={onOpenRegisters}
          >
            View registers
          </Button>
        )
      }
    >
      {loading ? (
        <Skeleton variant="rounded" height={100} aria-label="Loading attendance" />
      ) : !data?.canViewAttendance ? (
        <EmptyContent
          title="Attendance is unavailable with your current access"
          slotProps={{ img: { width: 90 } }}
          sx={{ py: 2 }}
        />
      ) : data.attendanceAvailability === 'outsideYear' ? (
        <EmptyContent
          title="Choose a date in this academic year"
          slotProps={{ img: { width: 90 } }}
          sx={{ py: 2 }}
        />
      ) : !expected ? (
        <EmptyContent
          title="No registers expected for this date"
          slotProps={{ img: { width: 90 } }}
          sx={{ py: 2 }}
        />
      ) : (
        <Stack spacing={1}>
          <Stack direction={{ xs: 'column', sm: 'row' }} gap={2} alignItems="center">
            <Box
              role="progressbar"
              aria-label="Attendance register submission progress"
              aria-valuetext={progressLabel}
              aria-valuenow={Math.round(percentage)}
              aria-valuemin={0}
              aria-valuemax={100}
              sx={{ width: 150, height: 150, flexShrink: 0, position: 'relative' }}
            >
              <Chart
                type="donut"
                options={options}
                series={states.map(({ count }) => count)}
                height={150}
              />
              <Stack
                sx={{
                  position: 'absolute',
                  inset: 0,
                  justifyContent: 'center',
                  alignItems: 'center',
                  pointerEvents: 'none',
                }}
              >
                <Typography variant="h5">
                  {fNumber(submitted)} / {fNumber(expected)}
                </Typography>
                <Typography variant="caption" color="text.secondary" textAlign="center">
                  Registers
                  <br />
                  submitted
                </Typography>
              </Stack>
            </Box>
            <Stack spacing={1} sx={{ flex: 1, width: 1 }}>
              {states.map(({ label, count, color }) => (
                <Stack key={label} direction="row" gap={1} alignItems="center">
                  <Box
                    sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: color, flexShrink: 0 }}
                  />
                  <Typography variant="body2" sx={{ flex: 1 }}>
                    {label}
                  </Typography>
                  <Typography variant="subtitle2">{fNumber(count)}</Typography>
                </Stack>
              ))}
            </Stack>
          </Stack>
          {review > 0 && (
            <Typography variant="caption" color="text.secondary">
              {fNumber(review)} submitted {review === 1 ? 'register needs' : 'registers need'}{' '}
              review
            </Typography>
          )}
        </Stack>
      )}
    </AdminDashboardPanel>
  );
}
