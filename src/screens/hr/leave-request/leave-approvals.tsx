'use client';

import type { Dayjs } from 'dayjs';
import type { RootState } from 'src/redux/store';
import type { IData, IColumn } from 'src/components/customizabaleTable/types';

import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { DatePicker } from '@mui/x-date-pickers';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import CustomDialog from 'src/components/customDialog';
import useMediaQuery from '@mui/material/useMediaQuery';
import CustomTooltip from 'src/components/custom-tooltip';
import { hasGrantedPermission } from 'src/utils/permissions';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import ThreeDotsActions from 'src/components/three-dots-actions';
import { useGetLeaveRequestsQuery } from 'src/redux/hr/leaveApi';
import CustomizableTable from 'src/components/customizabaleTable';
import { useMemo, useState, useEffect, useCallback } from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useHrTableQuery } from 'src/screens/hr/hooks/use-hr-table-query';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';
import { Box, Card, MenuItem, MenuList, TextField, Typography } from '@mui/material';
import { useAcademicOrganizationOptions } from 'src/screens/hr/hooks/useAcademicOrganizationOptions';
import {
  EmployeeLeaveStatusType,
  EmployeeLeaveStatusOptions,
} from 'src/enums/employee-leave-status';
import type { LeaveRequestItem, LeaveSelection, LeaveActionMenu } from './leave-request-row';

import { LeaveRequestForm } from './leave-calender';
import { ApproveRejectForm } from './approve-reject-form';
import { formatLeaveCalendarDateForDisplay } from './leave-request.utils';
import {
  getLeaveStatusColor,
  getLeaveStatusLabel,
  normalizeLeaveStatus,
  getLeaveStatusFilterValue,
} from './leave-status.utils';

type LeaveApprovalsProps = {
  showBreadcrumbs?: boolean;
};

const LeaveApprovals = ({ showBreadcrumbs = true }: LeaveApprovalsProps) => {
  const pinStatus = useMediaQuery('(min-width: 1440px)');
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const skipLeaveRequests = !currentYear?.id;
  const { employee, permissions } = useSelector((state: RootState) => state.auth);
  const canActOnShiftLeave = hasGrantedPermission(
    permissions,
    `${hrPermissions.leaveManagement.leaveCenter}.Add`
  );
  const { byId: organizationById } = useAcademicOrganizationOptions(currentYear?.id);
  const [date, setDate] = useState<Dayjs | null>(() => {
    const today = dayjs();
    const start = currentYear?.startDate ? dayjs(currentYear.startDate) : null;
    const end = currentYear?.endDate ? dayjs(currentYear.endDate) : null;
    if (start && end && (today.isBefore(start, 'month') || today.isAfter(end, 'month'))) {
      return start;
    }
    return today;
  });

  useEffect(() => {
    if (currentYear) {
      const today = dayjs();
      const start = dayjs(currentYear.startDate);
      const end = dayjs(currentYear.endDate);
      if (today.isBefore(start, 'month') || today.isAfter(end, 'month')) {
        setDate(start);
      } else {
        setDate(today);
      }
    }
  }, [currentYear]);
  const [statusFilter, setStatusFilter] = useState<EmployeeLeaveStatusType | ''>(
    EmployeeLeaveStatusType.Pending
  );

  const [page, setPage] = useState({ number: 1, size: 20, search: '', paidType: '' });
  const monthAnchor = date?.format('YYYY-MM-01');
  useEffect(() => {
    setPage((current) => ({ ...current, number: 1 }));
  }, [currentYear?.id, monthAnchor, statusFilter]);
  const exportTable = useHrTableExport('hr-leave-requests', {
    academicYearId: currentYear?.id,
    monthYearAnchor: date?.format('YYYY-MM-01'),
    status: statusFilter === '' ? undefined : statusFilter,
    search: page.search,
    paidType: page.paidType,
  });

  const {
    currentData: data,
    isLoading,
    isFetching,
    error,
    refetch,
    tableProps: operationalTableProps,
  } = useHrTableQuery(
    {
      table: 'hr-leave-requests',
      query: {
        academicYearId: currentYear?.id,
        monthYearAnchor: date?.format('YYYY-MM-01'),
        status: statusFilter === '' ? undefined : statusFilter,
        search: page.search,
        paidType: page.paidType,
      },
      page: page.number - 1,
      size: page.size,
      resetPage: () => setPage((current) => ({ ...current, number: 1 })),
      skip: skipLeaveRequests,
    },
    useQueryAndMutation({
      type: 'query',
      currentQueryAndMutation: useGetLeaveRequestsQuery,
      options: { skip: skipLeaveRequests },
      params: {
        academicYearId: currentYear?.id,
        'month-year': date?.format('MMMM-YYYY')?.toUpperCase(),
        page: page.number,
        pageSize: page.size,
        search: page.search,
        paidType: page.paidType,
        status: statusFilter === '' ? undefined : statusFilter,
      },
    })
  );

  const viewDialog = useBoolean();
  const approveOrRejectConfirmation = useBoolean();
  const [editData, setEditData] = useState<LeaveSelection | null>(null);

  const actions = useCallback(
    ({ popover }: LeaveActionMenu, row: LeaveSelection) => {
      const normalizedStatus = normalizeLeaveStatus(row?.status);
      const isOwnLeave = String(row?.employeeId ?? '') === String(employee?.id ?? '');
      const canAct =
        !isOwnLeave &&
        (normalizedStatus === 'PENDING' || normalizedStatus === 'REVIEWED') &&
        (!(row.shiftHalf || row.approvedSchoolTimeZoneId) || canActOnShiftLeave);

      return (
        <MenuList>
          <MenuItem
            onClick={() => {
              setEditData(row);
              viewDialog.onTrue();
              popover.onClose();
            }}
          >
            <Iconify icon="carbon:view-filled" sx={{ height: '16px', width: '16px' }} />
            View
          </MenuItem>
          {canAct && (
            <MenuItem
              onClick={() => {
                setEditData({ ...row, type: EmployeeLeaveStatusType.Approved });
                approveOrRejectConfirmation.onTrue();
                popover.onClose();
              }}
              sx={{ color: 'success.main' }}
            >
              <Iconify icon="mdi:approve" sx={{ height: '16px', width: '16px' }} />
              {row?.shiftHalf ? 'Review shift hours' : 'Approve'}
            </MenuItem>
          )}
          {canAct && (
            <MenuItem
              onClick={() => {
                setEditData({ ...row, type: EmployeeLeaveStatusType.Rejected });
                approveOrRejectConfirmation.onTrue();
                popover.onClose();
              }}
              sx={{ color: 'error.main' }}
            >
              <Iconify icon="mdi:close-circle" sx={{ height: '16px', width: '16px' }} />
              Reject
            </MenuItem>
          )}
        </MenuList>
      );
    },
    [employee?.id, viewDialog, approveOrRejectConfirmation, canActOnShiftLeave]
  );

  const tableData = useMemo(() => {
    const apiData =
      data?.items?.map((item: LeaveRequestItem) => ({
        id: item.id,
        employeeId: item.employeeId,
        name: item.name || item.employeeName,
        employeeIdentifier: item.employeeIdentifier || item.employeeCode,
        paidType: item.paidType ?? item.leaveType,
        startDate: formatLeaveCalendarDateForDisplay(item.startDate),
        endDate: formatLeaveCalendarDateForDisplay(item.endDate),
        totalDays: item.totalDays,
        organization:
          item.mediumStageName ||
          organizationById.get(String(item?.mediumStageId ?? ''))?.name ||
          '-',
        description: item.description,
        remarks: item.remarks,
        shiftHalf: item.shiftHalf,
        approvedSchoolTimeZoneId: item.approvedSchoolTimeZoneId,
        status: getLeaveStatusFilterValue(item.status),
      })) || [];

    return apiData;
  }, [data, organizationById]);

  const columns: IColumn[] = useMemo(
    () => [
      {
        label: 'Name',
        id: 'name',
        sticky: true,
        minWidth: '12vw',
        align: 'left',
        render(value, row) {
          return (
            <Box display="flex" alignItems="center" gap={1}>
              {value} ({row.employeeIdentifier})
            </Box>
          );
        },
      },
      {
        label: 'Paid Type',
        id: 'paidType',
        filterType: 'enum',
        enumOptions: ['Paid', 'Unpaid'].map((value) => ({ label: value, value })),
        align: 'left',
        minWidth: '10vw',
      },
      {
        label: 'Start Date',
        id: 'startDate',
        filterType: 'date',
        minWidth: '120px',
        align: 'left',
        isDateFilter: true,
      },
      {
        label: 'End Date',
        id: 'endDate',
        filterType: 'date',
        minWidth: '100px',
        align: 'left',
        isDateFilter: true,
      },
      {
        label: 'Total Days',
        id: 'totalDays',
        minWidth: '7vw',
        align: 'left',
        filterType: 'number',
      },
      {
        label: 'Organization',
        id: 'organization',
        align: 'left',
        minWidth: '14vw',
      },
      {
        label: 'Description',
        id: 'description',
        align: 'left',
        minWidth: '14vw',
      },
      {
        label: 'Remarks',
        id: 'remarks',
        align: 'left',
        minWidth: '12vw',
        render(value) {
          return value || '-';
        },
      },
      {
        label: 'Status',
        id: 'status',
        filterType: 'enum',
        align: 'left',
        enumOptions: EmployeeLeaveStatusOptions,
        sticky: pinStatus,
        stickyPosition: 'right' as const,
        minWidth: '100px',
        render(value) {
          return <Label color={getLeaveStatusColor(value)}>{getLeaveStatusLabel(value)}</Label>;
        },
      },
      {
        label: 'Action',
        id: 'action',
        isFilter: false,
        isSort: false,
        sticky: true,
        stickyPosition: 'right' as const,
        render(_value: unknown, row: IData) {
          if (typeof row.id !== 'string') return null;
          const selected: LeaveSelection = { ...row, id: row.id };
          return (
            <ThreeDotsActions placement="right-top" actions={(prop) => actions(prop, selected)} />
          );
        },
      },
    ],
    [actions, pinStatus]
  );

  return (
    <Box sx={{ height: '100%', minHeight: '0', display: 'flex', flexDirection: 'column' }}>
      {showBreadcrumbs && (
        <CustomBreadcrumbs
          heading="Leave Approvals"
          links={[
            { name: 'Leave Center', href: hrPaths.leaveManagement.leaveCenter },
            { name: 'Leave Approvals' },
          ]}
          description="Review and approve or reject staff leave requests."
        />
      )}
      <Card
        sx={{
          display: 'flex',
          p: 1,
          gap: 2,
          pl: 1,
          mb: 1,
          justifyContent: 'space-between',
        }}
      >
        <DatePicker
          label="Month-Year"
          format="MMM-YYYY"
          value={date}
          minDate={dayjs(currentYear?.startDate)}
          maxDate={dayjs(currentYear?.endDate)}
          views={['year', 'month']}
          slotProps={{
            textField: {
              size: 'small',
            },
          }}
          onChange={(newDate) => {
            setDate(newDate);
          }}
        />
        <TextField
          select
          size="small"
          label="Status"
          value={statusFilter}
          sx={{ minWidth: 180 }}
          onChange={(event) => {
            const { value } = event.target;
            setStatusFilter(value === '' ? '' : (Number(value) as EmployeeLeaveStatusType));
          }}
        >
          <MenuItem value="">All Requests</MenuItem>
          {EmployeeLeaveStatusOptions.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </TextField>
      </Card>

      <CustomizableTable
        onExport={exportTable}
        serverSidePagination
        serverSideSearch
        page={page.number - 1}
        rowsPerPage={page.size}
        totalCount={data?.totalCount || 0}
        searchTerm={page.search}
        onServerPagination={(number, size) => setPage((current) => ({ ...current, number, size }))}
        onServerSearch={(search) => setPage((current) => ({ ...current, number: 1, search }))}
        showColumns
        showExport
        showFullScreen
        exportScope="all"
        noDataText="No leave requests found."
        isLoading={isLoading || (isFetching && !data)}
        isRefreshing={isFetching && Boolean(data)}
        paginationDisabled={isFetching}
        error={error}
        onRetry={refetch}
        tableId="leave-approvals-table"
        tableTitle="Leave approvals"
        data={tableData}
        columns={columns}
        {...operationalTableProps}
      />

      <CustomDialog
        open={viewDialog.value}
        handleClose={() => {
          viewDialog.onFalse();
          setEditData(null);
        }}
        title={
          <Box display="flex" flexDirection="row" gap={1} alignItems="center">
            <Typography variant="h5">View Leave Request</Typography>
            <CustomTooltip
              arrow
              placement="right"
              sx={{ textAlign: 'justify' }}
              title="Review the request to see all leave information."
            >
              <Iconify icon="lucide:info" sx={{ cursor: 'pointer' }} color="info.main" />
            </CustomTooltip>
          </Box>
        }
      >
        <LeaveRequestForm editData={editData} />
      </CustomDialog>

      {editData?.type && (
        <CustomDialog
          open={approveOrRejectConfirmation.value}
          handleClose={() => {
            approveOrRejectConfirmation.onFalse();
            setEditData(null);
          }}
          title={
            <Box display="flex" flexDirection="row" gap={1} alignItems="center">
              <Typography variant="h5">
                {editData.type === EmployeeLeaveStatusType.Rejected
                  ? 'Reject Leave Request'
                  : 'Approve Leave Request'}
              </Typography>
              <CustomTooltip
                arrow
                placement="right"
                sx={{ textAlign: 'justify' }}
                title={
                  editData.type === EmployeeLeaveStatusType.Rejected
                    ? 'Remarks are required to reject the leave request.'
                    : 'Review the request and click Approve. Add remarks if you wish to include any additional info.'
                }
              >
                <Iconify icon="lucide:info" sx={{ cursor: 'pointer' }} color="info.main" />
              </CustomTooltip>
            </Box>
          }
        >
          <ApproveRejectForm
            handleClose={() => {
              approveOrRejectConfirmation.onFalse();
              setEditData(null);
            }}
            editData={editData}
          />
        </CustomDialog>
      )}
    </Box>
  );
};

export default LeaveApprovals;

export { ApproveRejectForm } from './approve-reject-form';
