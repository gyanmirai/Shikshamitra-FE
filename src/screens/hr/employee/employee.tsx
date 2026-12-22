'use client';

import type { RootState } from 'src/redux/store';
import type { LabelColor } from 'src/components/label';
import type { IColumn } from 'src/components/customizabaleTable/types';

import dayjs from 'dayjs';
import dynamic from 'next/dynamic';
import Add from '@mui/icons-material/Add';
import { Label } from 'src/components/label';
import { useRouter } from 'src/routes/hooks';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { formatDateOnly } from 'src/utils/date-only';
import { getRoleColor } from 'src/utils/role-colors';
import { useDispatch, useSelector } from 'react-redux';
import CustomDialog from 'src/components/customDialog';
import CustomSelect from 'src/components/custom-select';
import CustomTooltip from 'src/components/custom-tooltip';
import { convertBase64Format } from 'src/utils/base64Formate';
import { LoadingScreen } from 'src/components/loading-screen';
import UserHoverProfile from 'src/components/student-popover';
import { RouterLink } from 'src/routes/components/router-link';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import ThreeDotsActions from 'src/components/three-dots-actions';
import { useMemo, useState, useEffect, useCallback } from 'react';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { useCustomSearchParams } from 'src/hooks/use-search-param';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import { useHrTableQuery } from 'src/screens/hr/hooks/use-hr-table-query';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';
import { RoleColorIndicator } from 'src/components/role-color/RoleColorIndicator';
import { hasGrantedPermission, hasNavigationPermission } from 'src/utils/permissions';
import { EmployeeGroupType, EmployeeGroupTypeFilter } from 'src/enums/employee-group';
import { useGetEmployeeQuery, useGetEmployeeByIdQuery } from 'src/redux/hr/employeeApi';
import { useAcademicOrganizationOptions } from 'src/screens/hr/hooks/useAcademicOrganizationOptions';
import {
  EmployeeStatusType,
  EmployeeStatusTypeColor,
  EmployeeStatusTypeOptions,
} from 'src/enums/employee-status-type';
import {
  Box,
  Card,
  Alert,
  Stack,
  Button,
  Avatar,
  Select,
  MenuList,
  MenuItem,
  InputLabel,
  Typography,
  FormControl,
  DialogActions,
  DialogContent,
  LinearProgress,
} from '@mui/material';

import EmployeeProfile from './employee-profile';
import ChangeStatusForm from './chnage-status-form';
import StaffProbationDialog from './staff-probation-dialog';
import { getEmployeeStatusDisplayValue } from './employee-status-display';
import { salaryEditorHref } from '../payroll/structure/salary-editor-navigation';
import { withStaffDirectoryCapabilities } from './staff-directory-column-capabilities';
import {
  staffDirectoryQuery,
  initialStaffDirectoryFilters,
  staffDirectoryCacheFreshnessSeconds,
} from './staff-directory-query';

const EmployeeForm = dynamic(() => import('./employee-form'), {
  loading: () => <LoadingScreen />,
});

const directoryFilterSx = {
  width: { xs: '100%', sm: 280 },
  flex: { md: '1 1 180px' },
  maxWidth: { xs: '100%', md: 280 },
};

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
      params.delete('step');
      if (value) params.set('mode', 'form');
      else params.delete('mode');
      router.push(`${hrPaths.employee.list}?${params.toString()}`);
    },
    [router]
  );
  const [editData, setEditData] = useState<any>(null);
  const [recentlyUpdatedStaff, setRecentlyUpdatedStaff] = useState<string>();
  const requestedEditId = open ? searchParams.editEmployee || '' : '';
  const canOpenAdd = hasGrantedPermission(permissions, `${hrPermissions.employee.list}.Add`);
  const canOpenEdit = hasGrantedPermission(permissions, `${hrPermissions.employee.list}.Edit`);
  const canOpenSalary =
    hasNavigationPermission(permissions, hrPermissions.payroll.root) &&
    hasGrantedPermission(permissions, [
      hrPermissions.payroll.compensationRevisionActions.view,
      hrPermissions.payroll.compensationRevisionActions.manage,
    ]);
  const requestedEdit = useGetEmployeeByIdQuery(requestedEditId, {
    skip: !requestedEditId || !canOpenEdit,
    refetchOnMountOrArgChange: true,
  });
  const formEmployee = requestedEditId ? requestedEdit.currentData : editData;
  const isEditForm = Boolean(requestedEditId || formEmployee?.id);
  const canOpenForm = isEditForm ? canOpenEdit : canOpenAdd;
  const [createdEmployee, setCreatedEmployee] = useState<{ id: string; name: string }>();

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

  const actions = useCallback(
    ({ popover: pop, row }: any) => (
      <MenuList>
        {canOpenSalary && (
          <MenuItem
            component={RouterLink}
            href={salaryEditorHref(row.id, salaryReturnHref)}
            onClick={() => pop.onClose()}
          >
            <Iconify
              icon="material-symbols:payments-outline-sharp"
              sx={{ height: '16px', width: '16px' }}
            />
            Salary Structure
          </MenuItem>
        )}
        {canOpenEdit && (
          <MenuItem
            onClick={() => {
              pop.onClose();
              openStatusDialog();
              setEditData(row);
            }}
          >
            <Iconify icon="mdi:form-dropdown" sx={{ height: '16px', width: '16px' }} />
            Change Status
          </MenuItem>
        )}
      </MenuList>
    ),
    [canOpenEdit, canOpenSalary, openStatusDialog, salaryReturnHref]
  );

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

  const {
    currentData: employee,
    error: tableError,
    refetch,
    isFetching,
    tableProps: operationalTableProps,
  } = useHrTableQuery(
    {
      table: 'employee-table',
      query: processedEmployeeParams,
      page: employeeParams.page - 1,
      size: employeeParams.pageSize,
      resetPage: () => setEmployeeParams((current) => ({ ...current, page: 1 })),
      skip: open || Boolean(searchParams.employee),
    },
    useQueryAndMutation({
      type: 'query',
      currentQueryAndMutation: useGetEmployeeQuery,
      params: processedEmployeeParams,
      options: {
        skip: open || Boolean(searchParams.employee),
        refetchOnMountOrArgChange: staffDirectoryCacheFreshnessSeconds,
      },
    })
  );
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
    (_e?: any, isSubmit?: boolean) => {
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
      setCreatedEmployee(created);
    },
    [handleClose]
  );
  const handleCloseStatus = (): void => {
    statusDialog.onFalse();
    setEditData(null);
    refetch();
  };

  const tableData = useMemo(
    () =>
      employee?.items?.map((item: any) => {
        const shiftTime =
          item?.shift?.startTime && item?.shift?.endTime
            ? ` (${dayjs(item.shift.startTime, 'HH:mm:ss').format('hh:mm A')} - ${dayjs(item.shift.endTime, 'HH:mm:ss').format('hh:mm A')})`
            : '';

        return {
          ...item,
          dob: formatDateOnly(item?.dob),
          genderValue: item?.gender,
          doi: formatDateOnly(item?.doj),
          roleValue: item?.roleName || 'Not Assigned',
          statusValue: getEmployeeStatusDisplayValue(item?.status, item?.doj),
          shiftName: item?.shift?.name ? `${item.shift.name}${shiftTime}` : 'Not Assigned',
          organization:
            item?.organizationNames?.join(', ') ||
            item?.organizations?.map((org: any) => org.name).join(', ') ||
            '',
        };
      }),
    [employee?.items]
  );
  const sendInstantNotificationDialogValue = useBoolean();

  const handlerSendNotification = () => {
    if (!sendInstantNotificationDialogValue.value) {
      sendInstantNotificationDialogValue.onTrue();
    }
  };

  const columns: IColumn[] = useMemo(
    () =>
      withStaffDirectoryCapabilities([
        {
          id: 'fullName',
          label: 'Name',
          width: 260,
          minWidth: 240,
          sticky: true,
          stickyOnMobile: false,
          align: 'left',
          render(value, row) {
            return (
              <Box
                display="flex"
                alignItems="center"
                gap={1}
                sx={{
                  cursor: 'pointer',
                  minWidth: 0,
                  maxWidth: '100%',
                  overflow: 'hidden',
                  whiteSpace: 'nowrap',
                  textOverflow: 'ellipsis',
                  '&:hover': { color: 'primary.main', textDecoration: 'underline' },
                }}
              >
                <UserHoverProfile
                  user={{
                    name: value,
                    email: row.email,
                    role: row.roleValue,
                    avatarUrl: convertBase64Format(row.profilePicture),
                    organization: row.organization,
                    mobileNo: row.mobileNo,
                    department: row.department,
                    shift: row.shiftName,
                    joinDate: row.doi,
                    employeeId: row.employeeIdentifier,
                  }}
                  onViewProfile={() => setSearchParams('employee', row?.id)}
                  avatarComp={
                    <Avatar
                      alt={value}
                      src={convertBase64Format(row.profilePicture)}
                      sx={{
                        height: 32,
                        width: 32,
                        border: (theme) => `1px solid ${theme.vars.palette.grey[400]}`,
                      }}
                    />
                  }
                />{' '}
                <Button
                  type="button"
                  size="small"
                  aria-label={`View ${value} (${row.employeeIdentifier})`}
                  onClick={() => setSearchParams('employee', row?.id)}
                  sx={{
                    minWidth: 0,
                    justifyContent: 'flex-start',
                    textAlign: 'left',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {value} ({row.employeeIdentifier})
                </Button>
              </Box>
            );
          },
        },
        {
          id: 'roleValue',
          label: 'Role',
          align: 'left',
          sticky: false,
          width: 170,
          minWidth: 140,
          maxWidth: 180,
          render(value, row) {
            return (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <RoleColorIndicator color={getRoleColor(value)} />
                <Label variant="soft">{value}</Label>
              </Box>
            );
          },
        },
        {
          id: 'organization',
          label: 'Organization',
          align: 'left',
          width: 180,
          minWidth: 160,
          cellSx: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
        },
        {
          id: 'shiftName',
          label: 'Shift',
          align: 'left',
          width: 240,
          minWidth: 200,
          maxWidth: 280,
          cellSx: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
        },
        { id: 'mobileNo', label: 'Mobile', width: 128, minWidth: 120, align: 'left' },
        {
          id: 'email',
          label: 'Email',
          align: 'left',
          width: 220,
          minWidth: 180,
          maxWidth: 260,
          cellSx: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
        },
        {
          id: 'isTeaching',
          filterType: 'enum',
          enumOptions: [
            { label: 'Teaching', value: true },
            { label: 'Non-teaching', value: false },
          ],
          label: 'Group',
          width: 120,
          minWidth: 110,
          align: 'left',
          isFilter: false,
          render(value, row) {
            return EmployeeGroupType[value === true ? 0 : 1];
          },
        },
        {
          id: 'doi',
          label: 'DOJ',
          width: 120,
          minWidth: 110,
          filterType: 'date',
          align: 'left',
        },
        {
          id: 'dob',
          label: 'DOB',
          width: 120,
          minWidth: 110,
          filterType: 'date',
          align: 'left',
        },
        {
          id: 'genderValue',
          label: 'Gender',
          align: 'left',
          width: 96,
          minWidth: 90,
          filterType: 'enum',
          enumOptions: [
            { label: 'Male', value: 'Male' },
            { label: 'Female', value: 'Female' },
          ],
        },
        {
          id: 'statusValue',
          filterType: 'enum',
          enumOptions: ['Active', 'Upcoming', 'Inactive', 'Left', 'Retired'].map((value) => ({
            label: value,
            value,
          })),
          label: 'Status',
          isFilter: false,
          sticky: true,
          stickyPosition: 'right' as const,
          width: 92,
          minWidth: 84,
          align: 'left',
          render(value, row) {
            const color =
              value === 'Upcoming'
                ? 'info'
                : (EmployeeStatusTypeColor[row.status as EmployeeStatusType] as LabelColor);
            return <Label color={color}>{String(value || '-')}</Label>;
          },
        },
        {
          id: 'actions',
          label: 'Actions',
          isSort: false,
          sticky: true,
          stickyPosition: 'right' as const,
          isFilter: false,
          width: 112,
          minWidth: 104,
          headerSx: { px: 1.5 },
          cellSx: { px: 1.5 },
          render(value, row) {
            return (
              <ThreeDotsActions
                actions={(props) => actions({ ...props, row })}
                placement="right-top"
                showViewIcon
                showEditIcon={canOpenEdit}
                showThreeDots={canOpenEdit || canOpenSalary}
                handleViewClick={() => {
                  setSearchParams('employee', row?.id);
                }}
                handleEditClick={() => {
                  setEditData(row);
                  setOpen(true);
                }}
              />
            );
          },
        },
      ]),
    [actions, canOpenEdit, canOpenSalary, setOpen, setSearchParams]
  );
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
            heading={`${requestedEditId || formEmployee?.id ? 'Update' : 'Add'} Staff ${formEmployee?.fullName ? `(${formEmployee?.fullName})` : ''}`.trim()}
            links={[
              { name: 'Staff Directory', onClick: () => handleClose() },
              {
                name: `${requestedEditId || formEmployee?.id ? 'Update' : 'Add'} Staff ${formEmployee?.fullName ? `(${formEmployee?.fullName})` : ''}`.trim(),
              },
            ]}
            description="Fill out the form below with personal, contact, and employment details. Required fields are marked with an asterisk (*)."
            isBack
            onBack={handleClose}
          />

          <Card sx={{ height: '100%' }}>
            {!canOpenForm || (requestedEditId && requestedEdit.isError && !formEmployee) ? (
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
            ) : requestedEditId && !formEmployee ? (
              <LoadingScreen />
            ) : (
              <EmployeeForm
                key={formEmployee?.id || 'new'}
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
            action={canOpenAdd ? (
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
            ) : undefined}
            description="Find staff by organization, group or status and open a profile to view details."
          />
          {probationDialog.value && (
            <StaffProbationDialog onClose={probationDialog.onFalse} onOpenBook={(employeeId) => {
              probationDialog.onFalse();
              router.push(`${hrPaths.employee.list}?${new URLSearchParams({ employee: employeeId, tab: 'serviceBook' })}`);
            }} />
          )}
          <Card
            data-testid="hr-employee-list-filters"
            sx={{
              p: 1,
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 1,
            }}
          >
            <Box sx={directoryFilterSx}>
              <CustomSelect
                fullWidth
                label="Organization"
                options={[{ id: 'All', name: 'All Organizations' }, ...organizationOptions]}
                value={employeeParams.mediumStageId || 'All'}
                valueKey="id"
                labelKey="name"
                isLoading={organizationOptionsLoading}
                onChange={(value) => {
                  const nextValue = Array.isArray(value) ? value[0] : value;
                  setEmployeeParams((pre) => ({
                    ...pre,
                    page: 1,
                    mediumStageId: nextValue == null ? 'All' : String(nextValue),
                  }));
                }}
              />
            </Box>
            <FormControl size="small" fullWidth sx={directoryFilterSx}>
              <InputLabel>Group</InputLabel>
              <Select
                label="Group"
                value={employeeParams.isTeaching || 'All'}
                onChange={(event) => {
                  setEmployeeParams((pre) => ({
                    ...pre,
                    page: 1,
                    isTeaching:
                      event.target.value === 'All' ? 'All' : (event.target.value as string),
                  }));
                }}
              >
                <MenuItem value="All">All Groups</MenuItem>
                {EmployeeGroupTypeFilter.map((option) => (
                  <MenuItem key={option.label} value={String(option.value)}>
                    {option.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" fullWidth sx={directoryFilterSx}>
              <InputLabel>Status</InputLabel>
              <Select
                label="Status"
                value={employeeParams.status || 'All'}
                onChange={(event) => {
                  setEmployeeParams((pre) => ({
                    ...pre,
                    page: 1,
                    status: event.target.value === 'All' ? 'All' : (event.target.value as string),
                  }));
                }}
              >
                <MenuItem value="All">All Statuses</MenuItem>
                {EmployeeStatusTypeOptions.map((option) => (
                  <MenuItem key={option.label} value={option.label}>
                    {option.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            {hasGrantedPermission(permissions, `${hrPermissions.employee.list}.View`) && (
              <Button size="small" variant="outlined" onClick={probationDialog.onTrue} sx={{ ml: 'auto' }}>
                Probation decisions
              </Button>
            )}
          </Card>
          <Box sx={{ height: (theme) => theme.spacing(1), flexShrink: 0, display: 'grid', alignItems: 'center' }}>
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
                <Button size="small" variant="outlined" startIcon={<Add />} onClick={() => setOpen(true)}>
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
            wrapperProps={{ sx: { flex: { xs: '0 0 auto', sm: 1 }, minHeight: { xs: 320, sm: 0 } } }}
            tableContainerProps={{ sx: { height: { xs: 'auto', sm: 1 }, minHeight: { xs: 144, sm: 0 } } }}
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
            <ChangeStatusForm
              handleClose={handleCloseStatus}
              employeeId={editData?.id}
              employeeName={editData?.fullName}
              status={editData?.status}
              joiningDate={editData?.doj}
              onStatusUpdated={() => setRecentlyUpdatedStaff(editData?.id)}
            />
          </CustomDialog>
        </>
      ) : (
        <EmployeeProfile
          key={searchParams.employee}
          searchParams={searchParams}
          setSearchParams={setSearchParams}
        />
      )}
      <CustomDialog
        open={Boolean(createdEmployee)}
        handleClose={() => setCreatedEmployee(undefined)}
        title="Staff created"
        maxWidth="sm"
        hasForm={false}
      >
        <DialogContent>
          <Stack spacing={2}>
            <Alert severity="warning">
              <Typography variant="subtitle2">Payroll setup required</Typography>
              <Typography variant="body2">
                {createdEmployee?.name || 'The staff'} is inactive. Set up salary, then activate the
                staff as a separate action.
              </Typography>
            </Alert>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button
            size="small"
            href={
              createdEmployee
                ? `${hrPaths.employee.list}?employee=${createdEmployee.id}`
                : undefined
            }
          >
            View staff
          </Button>
          <Button
            size="small"
            component={RouterLink}
            href={
              createdEmployee
                ? salaryEditorHref(
                    createdEmployee.id,
                    `${hrPaths.employee.list}?employee=${createdEmployee.id}`
                  )
                : hrPaths.employee.list
            }
            variant="contained"
          >
            Set up salary
          </Button>
        </DialogActions>
      </CustomDialog>
    </Box>
  );
};
export default HrEmployee;
