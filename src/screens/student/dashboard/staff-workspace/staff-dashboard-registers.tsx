import type { IData, IColumn } from 'src/components/customizabaleTable/types';
import type { StaffDashboardDivision } from 'src/redux/student/dashboard/student-module-dashboard-types';

import { Typography } from '@mui/material';
import { Label } from 'src/components/label';
import { fNumber } from 'src/utils/format-number';
import CustomizableTable from 'src/components/customizabaleTable';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';

import { registerStatuses } from '../teacher-workspace/teacher-dashboard-attendance';
import {
  AdminDashboardPanel,
  DashboardWorkspaceLink,
} from '../admin-workspace/admin-dashboard-panel';

function registerColumns({
  showRegister,
  showStudents,
  showActions,
}: {
  showRegister: boolean;
  showStudents: boolean;
  showActions: boolean;
}): IColumn[] {
  const columns: IColumn[] = [
    { id: 'className', label: 'Class', rowHeader: true },
    { id: 'divisionName', label: 'Division' },
  ];
  if (showStudents) {
    columns.push({
      id: 'studentCount',
      label: 'Students',
      align: 'right',
      render: (_value, row) => {
        const { studentCount } = row as StaffDashboardDivision;
        return studentCount == null ? '—' : fNumber(studentCount);
      },
    });
  }
  if (showRegister) {
    columns.push({
      id: 'registerStatus',
      label: 'Register status',
      minWidth: 132,
      render: (_value, row) => {
        const { registerStatus } = row as StaffDashboardDivision;
        const status = registerStatus && registerStatuses[registerStatus];
        return status ? (
          <Label color={status.tone}>{status.label}</Label>
        ) : (
          <Typography
            component="span"
            variant="body2"
            color="text.secondary"
            aria-label="Unavailable"
          >
            —
          </Typography>
        );
      },
    });
  }
  if (showActions) {
    columns.push({
      id: 'registerHref',
      label: 'Action',
      align: 'right',
      excludeFromExport: true,
      render: (_value, row) => {
        const { className, divisionName, registerHref } = row as StaffDashboardDivision;
        return (
          <DashboardWorkspaceLink
            href={registerHref || undefined}
            label={`View register for ${className} ${divisionName}`}
            text="View register"
            icon="mdi:clipboard-text-outline"
          />
        );
      },
    });
  }
  return columns.map((column) => ({ ...column, isFilter: false, isSort: false }));
}

const getDivisionKey = (row: IData) => (row as StaffDashboardDivision).divisionId;
const previewPageSize = 4;

function StaffRegisterTable({
  rows,
  title,
  showAttendance,
  showStudents,
  dialog = false,
  loading = false,
  refreshing = false,
}: {
  rows: StaffDashboardDivision[];
  title: string;
  showAttendance: boolean;
  showStudents: boolean;
  dialog?: boolean;
  loading?: boolean;
  refreshing?: boolean;
}) {
  const columns = registerColumns({
    showRegister: showAttendance,
    showStudents,
    showActions: showAttendance && rows.some((row) => Boolean(row.registerHref)),
  });
  return (
    <CustomizableTable
      variant="embedded"
      tableId={
        dialog ? 'student-staff-dashboard-pending-registers' : 'student-staff-dashboard-classes'
      }
      tableTitle={title}
      columns={columns}
      data={rows}
      getRowKey={getDivisionKey}
      isLoading={loading}
      isRefreshing={refreshing}
      isShowedDense={false}
      isSearch={false}
      isFilter={false}
      isPagination={dialog || rows.length > previewPageSize}
      rowsPerPage={dialog ? 10 : previewPageSize}
      rowsPerPageOptions={dialog ? [10] : [previewPageSize]}
      showToolbar={false}
      showCheckbox={false}
      noDataText={
        dialog
          ? 'No registers are pending for this date.'
          : 'No assigned divisions match these filters.'
      }
      wrapperProps={{ sx: { boxShadow: 'none', minWidth: 0 } }}
    />
  );
}

export function StaffClassAttendance({
  rows,
  directoryHref,
  showAttendance,
  showStudents,
  loading,
  refreshing,
}: {
  rows: StaffDashboardDivision[];
  directoryHref?: string;
  showAttendance: boolean;
  showStudents: boolean;
  loading: boolean;
  refreshing: boolean;
}) {
  const title = showAttendance ? 'Class Attendance' : 'Assigned classes';
  return (
    <AdminDashboardPanel
      title={title}
      icon="mdi:account-group-outline"
      action={
        <DashboardWorkspaceLink
          href={directoryHref}
          label="View student list"
          text="View student list"
          icon="mdi:account-group-outline"
        />
      }
    >
      <StaffRegisterTable
        title={title}
        rows={rows}
        showAttendance={showAttendance}
        showStudents={showStudents}
        loading={loading}
        refreshing={refreshing}
      />
    </AdminDashboardPanel>
  );
}

export function StaffPendingRegistersDialog({
  rows,
  onClose,
}: {
  rows: StaffDashboardDivision[];
  onClose: () => void;
}) {
  return (
    <CustomDialog
      open
      title="Pending registers"
      maxWidth="sm"
      hasForm={false}
      guardUnsavedChanges={false}
      handleClose={onClose}
    >
      <DialogScrollContent>
        <StaffRegisterTable
          title="Pending registers"
          rows={rows}
          showAttendance
          showStudents={false}
          dialog
        />
      </DialogScrollContent>
    </CustomDialog>
  );
}
