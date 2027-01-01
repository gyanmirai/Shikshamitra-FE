'use client';

import type { RootState } from 'src/redux/store';

import dynamic from 'next/dynamic';
import Add from '@mui/icons-material/Add';
import { useRouter } from 'src/routes/hooks';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { useDispatch, useSelector } from 'react-redux';
import CustomDialog from 'src/components/customDialog';
import CustomTooltip from 'src/components/custom-tooltip';
import { LoadingScreen } from 'src/components/loading-screen';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import { useMemo, useState, useEffect, useCallback } from 'react';
import CustomizableTable from 'src/screens/hr/components/hr-table';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { useCustomSearchParams } from 'src/hooks/use-search-param';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';
import { useHrTableCriteria } from 'src/screens/hr/hooks/use-hr-table-query';
import { Box, Card, Alert, Button, Typography, LinearProgress } from '@mui/material';
import { hasGrantedPermission, hasNavigationPermission } from 'src/utils/permissions';
import { useGetEmployeeQuery, useGetEmployeeByIdQuery } from 'src/redux/hr/employeeApi';
import { useAcademicOrganizationOptions } from 'src/screens/hr/hooks/useAcademicOrganizationOptions';

import EmployeeProfile from './employee-profile';
import ChangeStatusForm from './chnage-status-form';
import { rehireUnavailableReason } from './staff-rehire';
import StaffProbationDialog from './staff-probation-dialog';
import { StaffCreatedDialog } from './staff-created-dialog';
import { toStaffDirectoryRow } from './staff-directory-row';
import { useDirectoryColumns } from './use-directory-columns';
import { StaffDirectoryFilters } from './staff-directory-filters';
import {
  staffDirectoryQuery,
  initialStaffDirectoryFilters,
  staffDirectoryCacheFreshnessSeconds,
} from './staff-directory-query';

import type { EmployeeDirectoryRecord } from './types';

const EmployeeForm = dynamic(() => import('./employee-form'), {
  loading: () => <LoadingScreen />,
});

const HrEmployee = () => {
  const router = useRouter();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const [staffFormBusy, setStaffFormBusy] = useState(false);
  const { isChanges } = useSelector((state: RootState) => state.confirmPopup);
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const { options: organizationOptions, isLoading: organizationOptionsLoading } =
    useAcademicOrganizationOptions(currentYear?.id);
  const dispatch = useDispatch();
  const statusDialog = useBoolean();
  const { onTrue: openStatusDialog } = statusDialog;
  const probationDialog = useBoolean();

  const {
    getAllParams,
    setParam: setSearchParams,
    deleteParam,
  } = useCustomSearchParams({ employee: '' });
  const searchParams = getAllParams();

  const open = searchParams?.mode === 'form';
  const setOpen = useCallback(
    (value: boolean) => {
      const params = new URLSearchParams(window.location.search);
      params.delete('editEmployee');
      params.delete('rehire');
      params.delete('step');
      if (value) params.set('mode', 'form');
      else params.delete('mode');
      router.push(`${hrPaths.employee.list}?${params.toString()}`);
    },
    [router]
  );
  const [editData, setEditData] = useState<EmployeeDirectoryRecord | null>(null);
  const [recentlyUpdatedStaff, setRecentlyUpdatedStaff] = useState<string>();
  const requestedEditId = open ? searchParams.editEmployee || '' : '';
  const canOpenAdd = hasGrantedPermission(permissions, `${hrPermissions.employee.list}.Add`);
  const canOpenEdit = hasGrantedPermission(permissions, `${hrPermissions.employee.list}.Edit`);
  const canRehire = canOpenEdit && canOpenAdd && hasGrantedPermission(permissions, `${hrPermissions.employee.list}.View`);
  const rehire = open && searchParams.rehire !== undefined;
  const validRehireLink = rehire && canRehire && !requestedEditId && !searchParams.employee &&
    /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(searchParams.rehire);
  const canOpenProfile =
    canOpenEdit || hasGrantedPermission(permissions, `${hrPermissions.employee.list}.View`);
  const canOpenSalary =
    hasNavigationPermission(permissions, hrPermissions.payroll.root) &&
    hasGrantedPermission(permissions, [
      hrPermissions.payroll.compensationRevisionActions.view,
      hrPermissions.payroll.compensationRevisionActions.manage,
    ]);
  const requestedEdit = useGetEmployeeByIdQuery(rehire ? searchParams.rehire : requestedEditId, {
    skip: rehire ? !validRehireLink : !requestedEditId || !canOpenEdit,
    refetchOnMountOrArgChange: true,
  });
  const previous = validRehireLink && requestedEdit.currentData?.id === searchParams.rehire
    ? requestedEdit.currentData as EmployeeDirectoryRecord : undefined;
  const formEmployee = rehire ? null : requestedEditId ? requestedEdit.currentData : editData;
  const isEditForm = Boolean(requestedEditId || formEmployee?.id);
  const staffFormHeading = rehire ? 'Rehire Staff' : staffEditorTitle(isEditForm, formEmployee?.fullName);
  const canOpenForm = isEditForm ? canOpenEdit : canOpenAdd;
  const [createdEmployee, setCreatedEmployee] = useState<{ id: string; name: string; rehire: boolean }>();

  // Clear editData only after the form panel is gone, so the heading
  // never flips from "Update" to "Add" during the close transition.
  useEffect(() => {
    if (!open) {
      setEditData(null);
    }
  }, [open]);

  const [employeeParams, setEmployeeParams] = useState({
    ...initialStaffDirectoryFilters,
    reportingManagerStatus: searchParams.reportingManagerStatus || '',
  });

  useEffect(() => {
    if (
      employeeParams.mediumStageId !== 'All' &&
      !organizationOptionsLoading &&
      !organizationOptions.some((option) => option.id === employeeParams.mediumStageId)
    ) {
      setEmployeeParams((pre) => ({ ...pre, page: 1, mediumStageId: 'All' }));
    }
  }, [employeeParams.mediumStageId, organizationOptions, organizationOptionsLoading]);

  const salaryReturnHref = `${hrPaths.employee.list}?${new URLSearchParams(searchParams)}`;

  const handleServerPagination = useCallback((page: number, rowsPerPage: number) => {
    setEmployeeParams((pre) => ({ ...pre, page, pageSize: rowsPerPage }));
  }, []);

  const handleServerSearch = useCallback((search: string) => {
    setEmployeeParams((pre) => ({ ...pre, page: 1, search }));
  }, []);

  const processedEmployeeParams = useMemo(
    () => staffDirectoryQuery(employeeParams),
    [employeeParams]
  );

  const skipDirectory = open || Boolean(searchParams.employee);
  const { active, filtered, tableProps: operationalTableProps } = useHrTableCriteria({
    table: 'employee-table',
    query: processedEmployeeParams,
    page: employeeParams.page - 1,
    size: employeeParams.pageSize,
    resetPage: () => setEmployeeParams((current) => ({ ...current, page: 1 })),
    skip: skipDirectory,
  });
  const directory = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetEmployeeQuery,
    params: processedEmployeeParams,
    options: {
      skip: skipDirectory || active,
      refetchOnMountOrArgChange: staffDirectoryCacheFreshnessSeconds,
    },
  });
  const {
    currentData: employee,
    error: tableError,
    refetch,
    isFetching,
  } = active ? filtered : directory;
  const hasDirectoryFilters =
    employeeParams.mediumStageId !== 'All' ||
    employeeParams.isTeaching !== 'All' ||
    employeeParams.status !== 'All' ||
    Boolean(employeeParams.reportingManagerStatus);
  const clearDirectoryCriteria = () => {
    operationalTableProps.onServerFilter?.([]);
    setEmployeeParams({ ...initialStaffDirectoryFilters, pageSize: employeeParams.pageSize });
    if (employeeParams.reportingManagerStatus) deleteParam('reportingManagerStatus');
  };
  const exportTable = useHrTableExport('employee-table', processedEmployeeParams);
  useEffect(() => {
    if (!recentlyUpdatedStaff || isFetching) return undefined;
    const timeout = setTimeout(() => setRecentlyUpdatedStaff(undefined), 8000);
    return () => clearTimeout(timeout);
  }, [recentlyUpdatedStaff, isFetching]);
  const handleClose = useCallback(
    (_e?: unknown, isSubmit?: boolean) => {
      if (staffFormBusy) return;
      if (isSubmit || (isChanges && window.confirm('Are you sure you want to leave this page?'))) {
        dispatch(setIsChanges(false));
        setOpen(false);
      } else if (!isChanges) {
        setOpen(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dispatch, isChanges, deleteParam, staffFormBusy, setOpen]
  );
  const handleEmployeeCreated = useCallback(
    (created: { id: string; name: string }) => {
      handleClose(null, true);
      setCreatedEmployee({ ...created, rehire });
    },
    [handleClose, rehire]
  );
  const handleCloseStatus = (): void => {
    statusDialog.onFalse();
    setEditData(null);
    refetch();
  };

  const tableData = useMemo(() => employee?.items?.map(toStaffDirectoryRow), [employee?.items]);

  const sendInstantNotificationDialogValue = useBoolean();

  const handlerSendNotification = () => {
    if (!sendInstantNotificationDialogValue.value) {
      sendInstantNotificationDialogValue.onTrue();
    }
  };

  const onView = useCallback((id: string) => setSearchParams('employee', id), [setSearchParams]);
  const onEdit = useCallback(
    (row: EmployeeDirectoryRecord) => {
      setEditData(row);
      setOpen(true);
    },
    [setOpen]
  );
  const onChangeStatus = useCallback(
    (row: EmployeeDirectoryRecord) => {
      openStatusDialog();
      setEditData(row);
    },
    [openStatusDialog]
  );
  const columns = useDirectoryColumns({
    canRehire,
    canOpenEdit,
    canOpenSalary,
    salaryReturnHref,
    onView,
    onEdit,
    onChangeStatus,
  });
  return (
    <Box
      data-testid="hr-employee-page"
      sx={{
        height: { xs: open || searchParams?.employee ? '100%' : 'auto', sm: '100%' },
        minHeight: 0,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {open ? (
        <Box data-testid="hr-employee-form" display="flex" flexDirection="column" height="100%">
          <CustomBreadcrumbs
            heading={staffFormHeading}
            links={[
              { name: 'Staff Directory', onClick: () => handleClose() },
              {
                name: staffFormHeading,
              },
            ]}
            description="Fill out the form below with personal, contact, and employment details. Required fields are marked with an asterisk (*)."
            isBack
            onBack={handleClose}
          />

          <Card sx={{ height: '100%' }}>
            {rehire && validRehireLink && !previous && requestedEdit.isFetching ? (
              <LoadingScreen />
            ) : rehire && (!previous || requestedEdit.isError || rehireUnavailableReason(previous)) ? (
              <Alert severity="error" action={validRehireLink && (
                <Button size="small" onClick={() => requestedEdit.refetch()}>Retry</Button>
              )}>
                {previous && !requestedEdit.isError ? rehireUnavailableReason(previous) :
                  'Unable to verify the previous employment. Check your access and open Rehire Staff from the latest exit.'}
              </Alert>
            ) : !canOpenForm || (requestedEditId && requestedEdit.isError && !formEmployee) ? (
              <Alert
                severity="error"
                action={
                  requestedEditId && canOpenEdit ? (
                    <Button size="small" onClick={() => requestedEdit.refetch()}>
                      Retry
                    </Button>
                  ) : undefined
                }
              >
                {isEditForm
                  ? 'Unable to open this staff edit form. Check your access or retry.'
                  : 'Unable to open this staff add form. Check your access.'}
              </Alert>
            ) : formEmployee?.hasSubsequentEmployment && searchParams.step !== 'payroll' ? (
              <Alert severity="info">
                A later employment period exists. Open the current record to update personal details.
              </Alert>
            ) : requestedEditId && !formEmployee ? (
              <LoadingScreen />
            ) : (
              <EmployeeForm
                key={previous ? `rehire-${previous.id}` : formEmployee?.id || 'new'}
                createOnly={rehire || (!isEditForm && !canOpenEdit)}
                previousEmployment={previous && previous.statusEffectiveDate ? {
                  id: previous.id,
                  name: previous.fullName || 'this staff member',
                  lastWorkingDay: previous.statusEffectiveDate.slice(0, 10),
                } : undefined}
                initialStep={requestedEditId && searchParams.step === 'payroll' ? 5 : 0}
                onBusyChange={setStaffFormBusy}
                editData={formEmployee}
                handleClose={handleClose}
                onCreated={handleEmployeeCreated}
              />
            )}
          </Card>
        </Box>
      ) : !searchParams?.employee ? (
        <>
          {' '}
          <CustomBreadcrumbs
            heading="Staff Directory"
            slotProps={{
              action: { justifyContent: 'flex-end', alignSelf: { xs: 'flex-end', md: 'center' } },
              heading: {},
              moreLink: {},
              breadcrumbs: {},
            }}
            hideRedundantLink
            links={[{ name: 'Staff Directory' }]}
            action={
              canOpenAdd ? (
                <CustomTooltip title="Add Staff">
                  <Button
                    data-testid="hr-employee-add-button"
                    variant="contained"
                    size="small"
                    startIcon={<Add />}
                    onClick={() => setOpen(true)}
                  >
                    Add Staff
                  </Button>
                </CustomTooltip>
              ) : undefined
            }
            description="Find staff by organization, group or status and open a profile to view details."
          />
          {probationDialog.value && (
            <StaffProbationDialog
              onClose={probationDialog.onFalse}
              onOpenBook={(employeeId) => {
                probationDialog.onFalse();
                router.push(
                  `${hrPaths.employee.list}?${new URLSearchParams({ employee: employeeId, tab: 'serviceBook' })}`
                );
              }}
            />
          )}
          <StaffDirectoryFilters
            employeeParams={employeeParams}
            setEmployeeParams={setEmployeeParams}
            organizationOptions={organizationOptions}
            organizationOptionsLoading={organizationOptionsLoading}
            onProbation={
              hasGrantedPermission(permissions, `${hrPermissions.employee.list}.View`)
                ? probationDialog.onTrue
                : undefined
            }
          />
          <Box
            sx={{
              height: (theme) => theme.spacing(1),
              flexShrink: 0,
              display: 'grid',
              alignItems: 'center',
            }}
          >
            {isFetching && Boolean(employee) && (
              <LinearProgress aria-label="Refreshing staff directory" />
            )}
          </Box>
          <CustomizableTable
            showColumns
            showExport
            showFullScreen
            exportScope="all"
            externalFiltersActive={hasDirectoryFilters}
            onClearCriteria={clearDirectoryCriteria}
            noDataText="No staff in the directory yet."
            emptyAction={
              canOpenAdd && (
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<Add />}
                  onClick={() => setOpen(true)}
                >
                  Add Staff
                </Button>
              )
            }
            onSendNotification={handlerSendNotification}
            isLoading={isFetching && !employee}
            paginationDisabled={isFetching}
            tableId="employee-table"
            tableTitle="Staff directory"
            onExport={exportTable}
            error={tableError}
            onRetry={refetch}
            wrapperProps={{
              sx: { flex: { xs: '0 0 auto', sm: 1 }, minHeight: { xs: 320, sm: 0 } },
            }}
            tableContainerProps={{
              sx: { height: { xs: 'auto', sm: 1 }, minHeight: { xs: 144, sm: 0 } },
            }}
            serverSidePagination
            totalCount={employee?.totalCount}
            maxServerRowsPerPage={500}
            onServerPagination={handleServerPagination}
            serverSideSearch
            onServerSearch={handleServerSearch}
            columns={columns}
            searchTerm={employeeParams.search}
            page={employeeParams.page - 1}
            rowsPerPage={employeeParams.pageSize}
            data={tableData || []}
            rowProps={(row) =>
              row.id === recentlyUpdatedStaff && recentlyUpdatedStaff
                ? { sx: { bgcolor: 'action.selected' } }
                : {}
            }
            defaultSearchTerm={employeeParams.search}
            searchFieldProps={
              employeeParams.search &&
              !isFetching &&
              !tableError &&
              !tableData?.length &&
              !operationalTableProps.filters?.length
                ? { InputProps: { endAdornment: null } }
                : undefined
            }
            {...operationalTableProps}
          />
          <CustomDialog
            data-testid="hr-employee-status-dialog"
            open={statusDialog.value}
            handleClose={handleCloseStatus}
            title={
              <Box display="flex" flexDirection="row" gap={1} alignItems="center">
                <Typography variant="h5">Change Status</Typography>
                <CustomTooltip
                  arrow
                  placement="right"
                  sx={{ textAlign: 'justify' }}
                  title="You can update the staff's current status to reflect their employment situation, such as active, inactive, left or retired"
                >
                  <Iconify icon="lucide:info" sx={{ cursor: 'pointer' }} color="info.main" />
                </CustomTooltip>
              </Box>
            }
          >
            {editData && (
              <ChangeStatusForm
                handleClose={handleCloseStatus}
                employeeId={editData?.id}
                employeeName={editData.fullName ?? ''}
                status={editData?.status}
                awaitingRehireApproval={editData.awaitingRehireApproval}
                joiningDate={editData?.doj}
                onStatusUpdated={() => setRecentlyUpdatedStaff(editData.id)}
              />
            )}
          </CustomDialog>
        </>
      ) : (
        <EmployeeProfile
          key={searchParams.employee}
          searchParams={searchParams}
          setSearchParams={setSearchParams}
        />
      )}
      <StaffCreatedDialog
        createdEmployee={createdEmployee}
        canOpenProfile={canOpenProfile}
        canOpenSalary={canOpenSalary}
        canOpenEdit={canOpenEdit}
        onClose={() => setCreatedEmployee(undefined)}
      />
    </Box>
  );
};
export default HrEmployee;

function staffEditorTitle(editing: boolean, name?: string | null) {
  const title = editing ? 'Update Staff' : 'Add Staff';
  return name ? `${title} (${name})` : title;
}
