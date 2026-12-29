import type { IData, IColumn } from 'src/components/customizabaleTable/types';
import type { StaffStudentDashboard } from 'src/redux/student/dashboard/student-module-dashboard-types';

import { useTheme } from '@mui/material/styles';
import { fNumber } from 'src/utils/format-number';
import { Box, Stack, Typography } from '@mui/material';
import { Chart, useChart } from 'src/components/chart';
import { EmptyContent } from 'src/components/empty-content';
import CustomizableTable from 'src/components/customizabaleTable';

import { dashboardSafeHref } from '../admin-workspace/admin-phase2-records';
import {
  AdminDashboardPanel,
  DashboardActionLink,
  DashboardWorkspaceLink,
} from '../admin-workspace/admin-dashboard-panel';

export function StaffClassOverview({
  data,
  title = 'Assigned class overview',
}: {
  data: StaffStudentDashboard;
  title?: string;
}) {
  const columns: IColumn[] = [
    { id: 'className', label: 'Class', rowHeader: true },
    { id: 'divisions', label: 'Divisions', align: 'right' },
    { id: 'students', label: 'Students', align: 'right' },
    {
      id: 'action',
      label: 'Action',
      align: 'right',
      render: (_value: unknown, row: IData) => (
        <DashboardActionLink
          href={dashboardSafeHref(row.href)}
          label={`View students in ${row.className}`}
        />
      ),
    },
  ];
  return (
    <AdminDashboardPanel
      title={title}
      icon="mdi:account-group-outline"
      action={
        <DashboardWorkspaceLink
          href={dashboardSafeHref(data.directoryHref)}
          label="View student list"
          text="View list"
          icon="mdi:account-group-outline"
        />
      }
    >
      <CustomizableTable
        variant="compact"
        tableId={`staff-dashboard-${title === 'Class-wise strength' ? 'strength' : 'classes'}`}
        tableTitle={title}
        columns={columns}
        data={data.classes ?? []}
        getRowKey={(row) => row.standardId}
        isSearch={false}
        isFilter={false}
        isPagination={false}
        showToolbar={false}
        showCheckbox={false}
        noDataText="No assigned classes match these filters."
        tableContainerProps={{ sx: { height: 'auto', flex: '0 0 auto', maxHeight: 360 } }}
      />
      {(data.classes?.length ?? 0) > 0 && data.activeStudents != null && (
        <Stack direction="row" justifyContent="space-between" sx={{ pt: 1 }}>
          <Typography variant="subtitle2">Total · {data.rows.length} divisions</Typography>
          <Typography variant="subtitle2">{fNumber(data.activeStudents)} students</Typography>
        </Stack>
      )}
    </AdminDashboardPanel>
  );
}

export function StaffLeaveChart({
  data,
}: {
  data: NonNullable<StaffStudentDashboard['leaveAnalytics']>;
}) {
  const theme = useTheme();
  const values = [data.approved, data.pending, data.rejected];
  const labels = ['Approved', 'Pending', 'Rejected'];
  const colors = [theme.palette.primary.main, theme.palette.warning.light, theme.palette.grey[400]];
  const total = values.reduce((sum, value) => sum + value, 0);
  const options = useChart({
    labels,
    colors,
    legend: { show: false },
    dataLabels: { enabled: false },
    plotOptions: { pie: { donut: { size: '76%', labels: { total: { show: false } } } } },
  });
  return (
    <AdminDashboardPanel
      title="Leave requests"
      icon="mdi:calendar-check-outline"
      description="Requests overlapping the selected school date range, grouped by current status."
      action={
        <DashboardWorkspaceLink
          href={dashboardSafeHref(data.href)}
          label="View leave requests for this period"
          text="View details"
          icon="mdi:arrow-right"
        />
      }
    >
      {!total ? (
        <EmptyContent title="No leave requests in this period" sx={{ py: 2 }} />
      ) : (
        <Stack direction="row" gap={2} flexWrap="wrap" alignItems="center">
          <Box sx={{ position: 'relative', width: 172, height: 172, mx: 'auto', flexShrink: 0 }}>
            <Chart type="donut" series={values} options={options} height={172} aria-hidden />
            <Stack
              alignItems="center"
              justifyContent="center"
              sx={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
            >
              <Typography variant="h5">{fNumber(total)}</Typography>
              <Typography variant="caption">Requests</Typography>
            </Stack>
          </Box>
          <Stack
            component="ul"
            aria-label="Leave request status"
            sx={{ flex: '1 1 128px', m: 0, p: 0, listStyle: 'none' }}
          >
            {labels.map((label, index) => (
              <Stack
                key={label}
                component="li"
                direction="row"
                alignItems="center"
                gap={1}
                sx={{ py: 0.75, borderBottom: '1px solid', borderColor: 'divider' }}
              >
                <Box sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: colors[index] }} />
                <Typography variant="body2" sx={{ flex: 1 }}>
                  {label}
                </Typography>
                <Typography variant="subtitle2">{fNumber(values[index])}</Typography>
                <DashboardActionLink
                  href={dashboardSafeHref(`${data.href}&leaveStatus=${label.toLowerCase()}`)}
                  label={`View ${label.toLowerCase()} leave requests`}
                />
              </Stack>
            ))}
          </Stack>
        </Stack>
      )}
    </AdminDashboardPanel>
  );
}
