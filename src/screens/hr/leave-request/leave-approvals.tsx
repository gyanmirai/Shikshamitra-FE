'use client';

import type { RootState } from 'src/redux/store';
import type { IData, IColumn } from 'src/components/customizabaleTable/types';

import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { parseDateOnly } from 'src/utils/date-only';
import CustomDialog from 'src/components/customDialog';
import useMediaQuery from '@mui/material/useMediaQuery';
import CustomTooltip from 'src/components/custom-tooltip';
import { hasGrantedPermission } from 'src/utils/permissions';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import ThreeDotsActions from 'src/components/three-dots-actions';
import CustomizableTable from 'src/screens/hr/components/hr-table';
import { useMemo, useState, useEffect, useCallback } from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useLinkedRecord } from 'src/screens/hr/hooks/use-linked-record';
import { useHrTableQuery } from 'src/screens/hr/hooks/use-hr-table-query';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';
import { useGetLeaveRequestsQuery, useGetLeaveRequestByIdQuery } from 'src/redux/hr/leaveApi';
import { useAcademicOrganizationOptions } from 'src/screens/hr/hooks/useAcademicOrganizationOptions';
import {
  EmployeeLeaveStatusType,
  EmployeeLeaveStatusOptions,
} from 'src/enums/employee-leave-status';
import {
  Box,
  Card,
  Button,
  MenuItem,
  MenuList,
  TextField,
  Typography,
  DialogActions,
} from '@mui/material';

import { LeaveRequestForm } from './leave-calender';
import { LeaveCreditForm } from './leave-credit-form';
import { ApproveRejectForm } from './approve-reject-form';
import { LeaveEarlyReturnForm } from './leave-early-return-form';
import { formatLeaveCalendarDateForDisplay } from './leave-request.utils';
import {
  getLeaveStatusColor,
  getLeaveStatusLabel,
  normalizeLeaveStatus,
  getLeaveStatusFilterValue,
} from './leave-status.utils';

import type { LeaveSelection, LeaveActionMenu, LeaveRequestItem } from './leave-request-row';

const CREDIT_PENDING = 'credit-pending';
type LeaveFilter = EmployeeLeaveStatusType | typeof CREDIT_PENDING | '';

const toLeaveQuery = (filter: LeaveFilter) =>
  filter === CREDIT_PENDING
    ? { creditPending: true }
    : { status: filter === '' ? undefined : filter };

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
  const [selection, setSelection] = useState<{ yearId?: string; month: string }>({ month: '' });
  const months = useMemo(() => {
    const start = parseDateOnly(currentYear?.startDate)?.startOf('month');
    const end = parseDateOnly(currentYear?.endDate);
    if (!start || !end || end.isBefore(start)) return [];
    return Array.from({ length: end.diff(start, 'month') + 1 }, (_, i) => start.add(i, 'month'));
  }, [currentYear?.startDate, currentYear?.endDate]);
  const date = currentYear?.id === selection.yearId
    ? months.find((month) => month.format('YYYY-MM') === selection.month)
    : undefined;
  const [statusFilter, setStatusFilter] = useState<LeaveFilter>(EmployeeLeaveStatusType.Pending);

  const [page, setPage] = useState({ number: 1, size: 20, search: '', paidType: '' });
  const monthAnchor = date?.format('YYYY-MM-01');
  useEffect(() => {
    setPage((current) => ({ ...current, number: 1 }));
  }, [currentYear?.id, monthAnchor, statusFilter]);
  const exportTable = useHrTableExport('hr-leave-requests', {
    academicYearId: currentYear?.id,
    monthYearAnchor: monthAnchor,
    ...toLeaveQuery(statusFilter),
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
        monthYearAnchor: monthAnchor,
        ...toLeaveQuery(statusFilter),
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
        'month-year': monthAnchor,
        page: page.number,
        pageSize: page.size,
        search: page.search,
        paidType: page.paidType,
        ...toLeaveQuery(statusFilter),
      },
    })
  );

  const viewDialog = useBoolean();
  const approveOrRejectConfirmation = useBoolean();
  const [balanceAction, setBalanceAction] = useState<{
    kind: 'end-early' | 'credit';
    leave: LeaveSelection;
  } | null>(null);
  const [editData, setEditData] = useState<LeaveSelection | null>(null);

  const allowedDecisions = useCallback(
    (row: LeaveSelection) => {
      const status = normalizeLeaveStatus(row.status);
      const isOwnLeave = String(row.employeeId ?? '') === String(employee?.id ?? '');
      return {
        isOwnLeave,
        canAct:
          !isOwnLeave &&
          (status === 'PENDING' || status === 'REVIEWED') &&
          (!(row.shiftHalf || row.approvedSchoolTimeZoneId) || canActOnShiftLeave),
        canReviewCredit: !isOwnLeave && row.creditPending === true,
      };
    },
    [employee?.id, canActOnShiftLeave]
  );

  const [linkedLeaveId, clearLinkedLeave] = useLinkedRecord('leave');
  const linkedDetail = useGetLeaveRequestByIdQuery(
    { id: linkedLeaveId },
    { skip: !linkedLeaveId, refetchOnMountOrArgChange: true }
  );
  const linkedItem = linkedLeaveId && !linkedDetail.isError ? linkedDetail.currentData : undefined;
  const linkedLeave: LeaveSelection | null = linkedItem
    ? {
        id: linkedLeaveId,
        name: linkedItem.employeeName,
        employeeId: linkedItem.employeeId,
        status: linkedItem.status,
        shiftHalf: linkedItem.shiftHalf,
        approvedSchoolTimeZoneId: linkedItem.approvedSchoolTimeZoneId,
        creditPending: linkedItem.earlyReturn?.creditStatus === 'Pending',
      }
    : null;
  const linkedDecisions = linkedLeave && allowedDecisions(linkedLeave);
  const decideLinked = (type: EmployeeLeaveStatusType) => {
    if (!linkedLeave) return;
    setEditData({ ...linkedLeave, type });
    approveOrRejectConfirmation.onTrue();
    clearLinkedLeave();
  };

  const actions = useCallback(
    ({ popover }: LeaveActionMenu, row: LeaveSelection) => {
      const normalizedStatus = normalizeLeaveStatus(row?.status);
      const { isOwnLeave, canAct, canReviewCredit } = allowedDecisions(row);
      const canEndEarly =
        !isOwnLeave &&
        normalizedStatus === 'APPROVED' &&
        !row.creditPending &&
        String(row.viewStartDate ?? '').slice(0, 10) !== String(row.viewEndDate ?? '').slice(0, 10);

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
          {canEndEarly && (
            <MenuItem
              onClick={() => {
                setBalanceAction({ kind: 'end-early', leave: row });
                popover.onClose();
              }}
            >
              <Iconify icon="mdi:calendar-arrow-left" sx={{ height: '16px', width: '16px' }} />
              End leave early
            </MenuItem>
          )}
          {canReviewCredit && (
            <MenuItem
              onClick={() => {
                setBalanceAction({ kind: 'credit', leave: row });
                popover.onClose();
              }}
            >
              <Iconify icon="mdi:calendar-check" sx={{ height: '16px', width: '16px' }} />
              Review balance credit
            </MenuItem>
          )}
        </MenuList>
      );
    },
    [allowedDecisions, viewDialog, approveOrRejectConfirmation]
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
        viewStartDate: item.startDate,
        viewEndDate: item.endDate,
        creditPending: item.creditPending === true,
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
        render(value, row) {
          return (
            <Box display="flex" flexDirection="column" alignItems="flex-start" gap={0.5}>
              <Label color={getLeaveStatusColor(value)}>{getLeaveStatusLabel(value)}</Label>
              {row.creditPending && <Label color="warning">Credit pending</Label>}
            </Box>
          );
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
          flexWrap: 'wrap',
        }}
      >
        <TextField
          select
          size="small"
          label="Month"
          value={date?.format('YYYY-MM') ?? 'all'}
          disabled={skipLeaveRequests}
          sx={{ minWidth: 180 }}
          onChange={(event) => setSelection({ yearId: currentYear?.id, month: event.target.value })}
        >
          <MenuItem value="all">All months</MenuItem>
          {months.map((month) => (
            <MenuItem key={month.format('YYYY-MM')} value={month.format('YYYY-MM')}>
              {month.format('MMMM YYYY')}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          size="small"
          label="Status"
          value={statusFilter}
          sx={{ minWidth: 180 }}
          onChange={(event) => {
            const { value } = event.target;
            setStatusFilter(
              value === '' || value === CREDIT_PENDING
                ? value
                : (Number(value) as EmployeeLeaveStatusType)
            );
          }}
        >
          <MenuItem value="">All Requests</MenuItem>
          {EmployeeLeaveStatusOptions.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
          <MenuItem value={CREDIT_PENDING}>Credit pending</MenuItem>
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
        open={viewDialog.value || Boolean(linkedLeaveId)}
        handleClose={() => {
          viewDialog.onFalse();
          setEditData(null);
          clearLinkedLeave();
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
        <LeaveRequestForm editData={linkedLeaveId ? { id: linkedLeaveId } : editData} />
        {(linkedDecisions?.canAct || linkedDecisions?.canReviewCredit) && (
          <DialogActions>
            {linkedDecisions.canAct && (
              <>
                <Button
                  size="small"
                  color="error"
                  variant="outlined"
                  onClick={() => decideLinked(EmployeeLeaveStatusType.Rejected)}
                >
                  Reject
                </Button>
                <Button
                  size="small"
                  variant="contained"
                  onClick={() => decideLinked(EmployeeLeaveStatusType.Approved)}
                >
                  {linkedLeave?.shiftHalf ? 'Review shift hours' : 'Approve'}
                </Button>
              </>
            )}
            {linkedDecisions.canReviewCredit && (
              <Button
                size="small"
                variant="contained"
                onClick={() => {
                  setBalanceAction({ kind: 'credit', leave: linkedLeave! });
                  clearLinkedLeave();
                }}
              >
                Review balance credit
              </Button>
            )}
          </DialogActions>
        )}
      </CustomDialog>

      {balanceAction && (
        <CustomDialog
          open
          handleClose={() => setBalanceAction(null)}
          title={balanceAction.kind === 'end-early' ? 'End Leave Early' : 'Review Leave Balance Credit'}
          titleInfo={
            balanceAction.kind === 'end-early'
              ? 'Use this when someone returns to work before their approved leave ends.'
              : 'Credits for a locked payroll month need approval from a second person.'
          }
        >
          {balanceAction.kind === 'end-early' ? (
            <LeaveEarlyReturnForm
              leave={balanceAction.leave}
              handleClose={() => setBalanceAction(null)}
            />
          ) : (
            <LeaveCreditForm
              leave={balanceAction.leave}
              handleClose={() => setBalanceAction(null)}
            />
          )}
        </CustomDialog>
      )}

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
