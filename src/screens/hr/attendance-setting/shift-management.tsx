'use client';

import type { RootState } from 'src/redux/store';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Add } from '@mui/icons-material';
import { Box, Button } from '@mui/material';
import { Label } from 'src/components/label';
import { hrPaths } from 'src/constants/hr-menus';
import { useBoolean } from 'src/hooks/use-boolean';
import CustomDialog from 'src/components/customDialog';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { LoadingButton } from 'src/components/loading-button';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import ThreeDotsActions from 'src/components/three-dots-actions';
import CustomizableTable from 'src/screens/hr/components/hr-table';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useHrTableQuery } from 'src/screens/hr/hooks/use-hr-table-query';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';
import { useGetWorkShiftsQuery, useDeleteWorkShiftMutation } from 'src/redux/hr/work-shifts-api';

import { parseShiftTime, ShiftManagementForm } from './shift-management-form';

import type { ShiftRow } from './shift-management-form';

export { ShiftManagementForm };

const formatShiftTime = (value?: string | null) => {
  const parsed = parseShiftTime(value);
  return parsed?.isValid() ? parsed.format('hh:mm A') : value || '';
};

const ShiftManagement = () => {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canAdd = hasGrantedPermission(
    permissions,
    'HR.AttendanceAndLeave.Setting.ShiftManagement.Add'
  );
  const canDelete = hasGrantedPermission(
    permissions,
    'HR.AttendanceAndLeave.Setting.ShiftManagement.Delete'
  );
  const [tablePage, setTablePage] = useState({ number: 1, size: 20 });
  const exportTable = useHrTableExport('hr-shifts', {});
  const confirm = useBoolean();
  const shiftDialog = useBoolean();
  const [editData, setEditData] = useState<ShiftRow | null>(null);
  const [deleteInformation, setDeleteInformation] = useState<ShiftRow | null>(null);

  const {
    data,
    isLoading,
    error: tableError,
    isFetching: tableFetching,
    refetch: retryTable,
    tableProps: operationalTableProps,
  } = useHrTableQuery(
    {
      table: 'hr-shifts',
      genericSearch: true,
      query: {},
      page: tablePage.number - 1,
      size: tablePage.size,
      resetPage: () => setTablePage((current) => ({ ...current, number: 1 })),
    },
    useQueryAndMutation({
      type: 'query',
      currentQueryAndMutation: useGetWorkShiftsQuery,
      params: {
        skipCount: (tablePage.number - 1) * tablePage.size,
        maxResultCount: tablePage.size,
      },
    })
  );

  const [deleteShift, { isLoading: isDeleting }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDeleteWorkShiftMutation,
  });

  const [formState, setFormState] = useState({ dirty: false, busy: false });
  const [discardOpen, setDiscardOpen] = useState(false);
  const requestCloseDialog = () => {
    if (formState.busy) return;
    if (formState.dirty) setDiscardOpen(true);
    else closeDialog();
  };
  const closeDialog = () => {
    setDiscardOpen(false);
    setFormState({ dirty: false, busy: false });
    shiftDialog.onFalse();
    setTimeout(() => setEditData(null), 200);
  };

  const handleDelete = async () => {
    if (!deleteInformation?.id) return;
    try {
      await deleteShift({
        id: deleteInformation.id,
        concurrencyStamp: deleteInformation.concurrencyStamp,
      }).unwrap();
      shikshaMitraToast.success({ message: 'Shift deleted successfully.' });
      setDeleteInformation(null);
      confirm.onFalse();
    } catch (error) {
      shikshaMitraToast.error({
        message: parseApiProblemDetail(error).detail || 'Failed to delete shift.',
      });
    }
  };

  return (
    <Box
      sx={{ height: '100%', minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' }}
    >
      <CustomBreadcrumbs
        heading="Work Shifts"
        slotProps={{
          action: { justifyContent: 'flex-end', alignSelf: { xs: 'flex-end', md: 'center' } },
          heading: {},
          moreLink: {},
          breadcrumbs: {},
        }}
        description="Configure shift timings used by attendance evaluation. Manage advanced attendance rules in Policies & Rules."
        links={[
          { name: 'Attendance Management', href: hrPaths.attendance.dashboard },
          { name: 'Work Shifts' },
        ]}
        action={
          canAdd && (
            <Button
              startIcon={<Add />}
              variant="contained"
              size="small"
              onClick={shiftDialog.onTrue}
              disabled={!canAdd}
            >
              Create work shift
            </Button>
          )
        }
      />

      <CustomizableTable
        showColumns
        showExport
        showFullScreen
        exportScope="all"
        tableId="hr-attendance-shift-management"
        tableTitle="Staff shifts"
        onExport={exportTable}
        error={tableError}
        onRetry={retryTable}
        serverSidePagination
        exportContext={[
          'All shifts matching the table search and column filters, in the selected order.',
        ]}
        page={tablePage.number - 1}
        rowsPerPage={tablePage.size}
        totalCount={data?.totalCount || 0}
        onServerPagination={(number, size) => setTablePage({ number, size })}
        wrapperProps={{ sx: { flex: 1, minHeight: 0 } }}
        tableContainerProps={{ sx: { height: 1 } }}
        isLoading={isLoading || tableFetching}
        noDataText="No shifts configured."
        emptyAction={
          canAdd && (
            <Button size="small" variant="outlined" onClick={shiftDialog.onTrue}>
              Create work shift
            </Button>
          )
        }
        columns={[
          { id: 'shiftName', label: 'Shift Name' },
          {
            id: 'isActive',
            label: 'Status',
            filterType: 'enum',
            enumOptions: [
              { label: 'Active', value: 'Active' },
              { label: 'Inactive', value: 'Inactive' },
            ],
            render: (active: boolean) => (
              <Label color={active ? 'success' : 'default'}>{active ? 'Active' : 'Inactive'}</Label>
            ),
          },
          {
            id: 'startTime',
            label: 'Start Time',
            render: (value: string) => formatShiftTime(value),
          },
          {
            id: 'endTime',
            label: 'End Time',
            render: (value: string) => formatShiftTime(value),
          },
          {
            excludeFromExport: true,
            id: 'action',
            isSort: false,
            isFilter: false,
            sticky: true,
            stickyPosition: 'right' as const,
            align: 'left',
            label: 'Actions',
            minWidth: '70px',
            render: (_value, row) => {
              const shift = row as ShiftRow;

              return (
                <ThreeDotsActions
                  viewLabel={`View ${String(row.shiftName || row.id)}`}
                  editLabel={`Edit ${String(row.shiftName || row.id)}`}
                  deleteLabel={`Delete ${String(row.shiftName || row.id)}`}
                  moreLabel={`More actions for ${String(row.shiftName || row.id)}`}
                  showThreeDots={false}
                  showEditIcon={canAdd}
                  showDeleteIcon={canDelete && !shift.isAssigned}
                  handleEditClick={() => {
                    setEditData(shift);
                    shiftDialog.onTrue();
                  }}
                  handleDeleteClick={() => {
                    setDeleteInformation(shift);
                    confirm.onTrue();
                  }}
                />
              );
            },
          },
        ]}
        data={data?.items || []}
        {...operationalTableProps}
      />

      <ConfirmDialog
        open={confirm.value}
        onClose={() => {
          setDeleteInformation(null);
          confirm.onFalse();
        }}
        title="Delete"
        content={
          <>
            Are you sure you want to delete <strong>{deleteInformation?.shiftName}</strong>?
          </>
        }
        action={
          <LoadingButton
            loading={isDeleting}
            variant="contained"
            color="error"
            size="small"
            onClick={handleDelete}
          >
            Yes
          </LoadingButton>
        }
      />

      <CustomDialog
        hasForm={false}
        hasUnsavedChanges={formState.dirty}
        guardUnsavedChanges={false}
        disableClose={formState.busy}
        maxWidth="sm"
        title={editData ? 'Edit Work Shift' : 'Create Work Shift'}
        titleInfo="Define employee working hours independently of school sessions. Assigned times remain fixed."
        handleClose={requestCloseDialog}
        open={shiftDialog.value}
      >
        <ShiftManagementForm
          handleClose={requestCloseDialog}
          onSaved={closeDialog}
          editData={editData}
          onStateChange={setFormState}
        />
      </CustomDialog>
      <ConfirmDialog
        open={discardOpen}
        onClose={() => setDiscardOpen(false)}
        title="Discard Changes"
        icon="warning"
        cancelText="Keep editing"
        content="Your unsaved work shift changes will be lost."
        action={
          <Button size="small" variant="contained" color="warning" onClick={closeDialog}>
            Discard changes
          </Button>
        }
      />
    </Box>
  );
};

export default ShiftManagement;
