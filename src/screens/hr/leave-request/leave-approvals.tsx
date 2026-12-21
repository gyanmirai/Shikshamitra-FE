'use client';

import type { Dayjs } from 'dayjs';
import type { RootState } from 'src/redux/store';
import type { IColumn } from 'src/components/customizabaleTable/types';

import dayjs from 'dayjs';
import * as Yup from 'yup';
import { useFormik } from 'formik';
import { LoadingButton } from '@mui/lab';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { DatePicker } from '@mui/x-date-pickers';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import CustomTooltip from 'src/components/custom-tooltip';
import { hasGrantedPermission } from 'src/utils/permissions';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import ThreeDotsActions from 'src/components/three-dots-actions';
import CustomizableTable from 'src/components/customizabaleTable';
import { useMemo, useState, useEffect, useCallback } from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useHrTableQuery } from 'src/screens/hr/hooks/use-hr-table-query';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';
import { attendanceSetupMessage } from 'src/screens/hr/recovery/hr-failure';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { useAcademicOrganizationOptions } from 'src/screens/hr/hooks/useAcademicOrganizationOptions';
import {
  EmployeeLeaveStatusType,
  EmployeeLeaveStatusOptions,
} from 'src/enums/employee-leave-status';
import {
  Box,
  Card,
  Alert,
  Button,
  MenuItem,
  MenuList,
  TextField,
  Typography,
  DialogActions,
} from '@mui/material';
import {
  useGetLeaveRequestsQuery,
  useGetLeaveRequestByIdQuery,
  useRejectLeaveRequestMutation,
  useApproveLeaveRequestMutation,
  useGetLeaveApprovalHalfDayPreviewQuery,
} from 'src/redux/hr/leaveApi';

import { LeaveRequestForm } from './leave-calender';
import { leaveRemarksSchema } from './leave-decision-validation';
import { parseApiProblemDetail, buildHalfDayConfirmation, formatLeaveCalendarDateForDisplay } from './leave-request.utils';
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
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const skipLeaveRequests = !currentYear?.id;
  const { employee, permissions } = useSelector((state: RootState) => state.auth);
  const canActOnShiftLeave = hasGrantedPermission(permissions, `${hrPermissions.leaveManagement.leaveCenter}.Add`);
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
  const [editData, setEditData] = useState<any>(null);

  const actions = useCallback(
    ({ popover }: any, row: any) => {
      const normalizedStatus = normalizeLeaveStatus(row?.status);
      const isOwnLeave = String(row?.employeeId ?? '') === String(employee?.id ?? '');
      const canAct =
        !isOwnLeave && (normalizedStatus === 'PENDING' || normalizedStatus === 'REVIEWED') &&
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
      data?.items?.map((item: any) => ({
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
        sticky: true,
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
        render(_value, row) {
          return <ThreeDotsActions placement="right-top" actions={(prop) => actions(prop, row)} />;
        },
      },
    ],
    [actions]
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

export const ApproveRejectForm = ({
  handleClose,
  editData,
}: {
  handleClose: (e: any, isSubmit?: boolean) => void;
  editData: any;
}) => {
  const [approveLeaveRequest, { isLoading: isApproveLeaveRequestLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useApproveLeaveRequestMutation,
  });
  const [rejectLeaveRequest, { isLoading: isRejectLeaveRequestLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useRejectLeaveRequestMutation,
  });
  const isApproval = editData.type === EmployeeLeaveStatusType.Approved;
  const requiresShiftAuthorization = Boolean(editData.shiftHalf || editData.approvedSchoolTimeZoneId);
  const requiresShiftConfirmation = isApproval && requiresShiftAuthorization;
  const detailQuery = useGetLeaveRequestByIdQuery(
    { id: editData.id },
    { skip: !requiresShiftAuthorization, refetchOnMountOrArgChange: true }
  );
  const detail = detailQuery.currentData;
  const canReviewShift = detail?.canApprove === true;
  const previewQuery = useGetLeaveApprovalHalfDayPreviewQuery(editData.id, {
    skip: !requiresShiftConfirmation || !canReviewShift,
    refetchOnMountOrArgChange: true,
  });
  const preview = previewQuery.currentData;
  const authorizationBlocked = requiresShiftAuthorization &&
    (detailQuery.isFetching || detailQuery.isError || detail?.canApprove !== true);
  const approvalBlocked = requiresShiftConfirmation &&
    (!canReviewShift || detailQuery.isFetching || detailQuery.isError || !preview ||
      previewQuery.isFetching || previewQuery.isError);

  const { values, handleChange, errors, touched, handleSubmit } = useFormik({
    initialValues: {
      rejectionReason: '',
    },
    validationSchema: Yup.object({
      rejectionReason: leaveRemarksSchema(editData.type === EmployeeLeaveStatusType.Rejected),
    }),
    onSubmit: async (formikValues) => {
      try {
        if (authorizationBlocked) return;
        if (isApproval) {
          if (approvalBlocked) return;
          await approveLeaveRequest({
            id: editData?.id,
            body: {
              remarks: formikValues.rejectionReason.trim(),
              ...(requiresShiftConfirmation && preview ? buildHalfDayConfirmation(preview) : {}),
            },
          }).unwrap();
        } else if (editData.type === EmployeeLeaveStatusType.Rejected) {
          await rejectLeaveRequest({
            id: editData?.id,
            body: {
              remarks: formikValues.rejectionReason.trim(),
            },
          }).unwrap();
        }
        handleClose(null, true);
      } catch (error) {
        if (requiresShiftConfirmation && parseApiProblemDetail(error).errorCode === 'HR:Leave:HalfDayPreviewStale') {
          await previewQuery.refetch();
        }
      }
    },
  });

  return (
    <>
      <DialogScrollContent>
        {requiresShiftAuthorization && !isApproval && authorizationBlocked && (
          <Alert severity="warning">Rejection is unavailable for this request.</Alert>
        )}
        {requiresShiftConfirmation && (
          detailQuery.isFetching || previewQuery.isFetching ? (
            <Typography role="status" variant="body2">Loading shift hours…</Typography>
          ) : detailQuery.isError || !canReviewShift ? (
            <Alert severity="warning">Approval is unavailable for this request.</Alert>
          ) : previewQuery.isError || !preview ? (
            <Alert severity="warning" action={<Button onClick={() => previewQuery.refetch()}>Retry</Button>}>
              {attendanceSetupMessage(parseApiProblemDetail(previewQuery.error).errorCode)
                ?? 'Shift hours are unavailable for this date.'}
            </Alert>
          ) : (
            <Typography variant="body2" aria-live="polite">
              Leave {preview.leaveStart} to {preview.leaveEnd}. Expected work {preview.expectedWorkStart} to {preview.expectedWorkEnd}
              {' '}({preview.schoolTimeZoneId}).
            </Typography>
          )
        )}
        <TextField
          fullWidth
          multiline
          rows={4}
          label={editData.type === EmployeeLeaveStatusType.Rejected ? 'Remarks *' : 'Remarks'}
          onChange={handleChange}
          name="rejectionReason"
          value={values.rejectionReason}
          error={touched.rejectionReason && !!errors.rejectionReason}
          helperText={touched.rejectionReason && errors.rejectionReason}
          sx={{ mb: 2 }}
        />
      </DialogScrollContent>
      <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
        <Button
          variant="outlined"
          size="small"
          onClick={() => handleClose(null, false)}
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
        >
          Cancel
        </Button>
        <LoadingButton
          variant="contained"
          loading={isApproveLeaveRequestLoading || isRejectLeaveRequestLoading}
          disabled={authorizationBlocked || approvalBlocked}
          onClick={(e: any) => handleSubmit(e)}
          size="small"
          startIcon={
            <Iconify
              icon={
                editData.type === EmployeeLeaveStatusType.Rejected
                  ? GlobalIcons.reject
                  : GlobalIcons.approvedIcon
              }
            />
          }
        >
          {editData.type === EmployeeLeaveStatusType.Rejected ? 'Reject' : 'Approve'}
        </LoadingButton>
      </DialogActions>
    </>
  );
};
