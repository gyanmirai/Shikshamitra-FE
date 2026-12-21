'use client';

import type { Dayjs } from 'dayjs';
import type { RootState } from 'src/redux/store';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type { GetGroupedAttendanceRegisterParams } from 'src/redux/hr/attendanceApi';

import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { useSearchParams } from 'next/navigation';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import { hasGrantedPermission } from 'src/utils/permissions';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import CustomizableTable from 'src/components/customizabaleTable';
import { useLazyGetEmployeeQuery } from 'src/redux/hr/employeeApi';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';
import { useHrTableCriteria } from 'src/screens/hr/hooks/use-hr-table-query';
import { PaginatedSearchSelect } from 'src/components/paginated-search-select';
import { CustomDateRangePicker } from 'src/components/custom-date-range-picker';
import { useAcademicOrganizationOptions } from 'src/screens/hr/hooks/useAcademicOrganizationOptions';
import {
  Box,
  Chip,
  Stack,
  Button,
  Select,
  Collapse,
  Checkbox,
  MenuItem,
  TextField,
  IconButton,
  InputLabel,
  Typography,
  FormControl,
} from '@mui/material';
import {
  useAdjustAttendanceRegisterMutation,
  useGetGroupedAttendanceRegisterQuery,
  useBulkAdjustAttendanceRegisterMutation,
  useLazyGetGroupedAttendanceRegisterQuery,
} from 'src/redux/hr/attendanceApi';

import { isRegisterQueryLocked } from './table-query-guard';
import { AttendanceAdjustmentDialog } from './AttendanceAdjustmentDialog';
import { AttendanceRegisterExpandedDays } from './AttendanceRegisterExpandedDays';
import {
  statusMeta,
  toWireTime,
  STATUS_OPTIONS,
  getDayIdentifier,
  toEditableStatus,
  editableStatusMeta,
  type RegisterStatus,
  type AttendanceDraft,
  type AttendanceRegisterRow,
  type GroupedAttendanceRegisterRow,
} from './attendance-register-model';
import {
  adjustmentInTime,
  adjustmentOutTime,
  validateAttendanceDraft,
  getAttendanceAdjustmentTimes,
  needsAttendanceAdjustmentRefresh,
  reconcileBulkAttendanceAdjustment,
  isUnresolvedLegacyHalfDayAdjustment,
  getSingleAttendanceAdjustmentFailure,
  buildBulkAttendanceAdjustmentBatches,
  preservesAttendanceAdjustmentPunches,
} from './adjustment-state';

import type { AttendanceDraftErrors, AttendanceAdjustmentResult } from './adjustment-state';

type PayrollState = 'All' | 'Editable' | 'Locked';
type ExceptionFilter = 'All' | 'NeedsAttention' | 'Absent' | 'HalfDay' | 'MissingPunch' | 'Locked';

const PAYROLL_STATES: Array<{ label: string; value: PayrollState }> = [
  { label: 'All payroll states', value: 'All' },
  { label: 'Editable only', value: 'Editable' },
  { label: 'Locked only', value: 'Locked' },
];

const EXCEPTION_FILTERS: Array<{ label: string; value: ExceptionFilter }> = [
  { label: 'All', value: 'All' },
  { label: 'Needs attention', value: 'NeedsAttention' },
  { label: 'Absent', value: 'Absent' },
  { label: 'Half day', value: 'HalfDay' },
  { label: 'Missing punch', value: 'MissingPunch' },
  { label: 'Locked', value: 'Locked' },
];

const REGISTER_TABLE_MIN_WIDTH = 1080;

const getEmployeeCode = (option: any) =>
  option?.employeeCode || option?.employeeIdentifier || option?.code || '';

const getEmployeeName = (option: any) =>
  option?.employeeName ||
  option?.fullName ||
  [option?.firstName, option?.middleName, option?.lastName].filter(Boolean).join(' ') ||
  '';

const getEmployeeOptionLabel = (option: any) => {
  if (typeof option === 'string') return option;

  const name = getEmployeeName(option);
  const code = getEmployeeCode(option);

  return [name, code ? `(${code})` : ''].filter(Boolean).join(' ').trim();
};

const getDefaultFilters = () => ({
  startDate: dayjs().startOf('month') as Dayjs | null,
  endDate: dayjs() as Dayjs | null,
  educationMediumStageIds: [] as string[],
  employeeId: '',
  employeeGroup: 'all' as 'all' | 'Teaching' | 'NonTeaching',
  department: '',
  status: 'all' as 'all' | (typeof STATUS_OPTIONS)[number]['value'],
  payrollState: 'All' as PayrollState,
  exceptionFilter: 'All' as ExceptionFilter,
  search: '',
});

const MAX_REGISTER_DATE_SPAN = 366;
const REGISTER_SORT_COLUMNS = ['employeeName', 'present', 'employeeGroup', 'department'];

const attendanceTargetKey = (row: AttendanceRegisterRow) => `${row.employeeId}_${row.attendanceDate}`;
const refreshedAdjustmentMessage = 'Attendance refreshed. Review the retained draft before saving again.';
const unavailableAdjustmentMessage = 'The affected attendance could not be refreshed in the current view. Your draft is retained. Check the register filters and current access before trying again.';

function getDashboardFilters(start: string | null, end: string | null, employeeId: string | null) {
  const startDate = dayjs(start);
  const endDate = dayjs(end);
  if (
    !startDate.isValid() ||
    !endDate.isValid() ||
    startDate.format('YYYY-MM-DD') !== start ||
    endDate.format('YYYY-MM-DD') !== end ||
    endDate.isBefore(startDate, 'day') ||
    endDate.diff(startDate, 'day') > MAX_REGISTER_DATE_SPAN
  )
    return null;

  return {
    startDate,
    endDate,
    employeeId:
      employeeId && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(employeeId)
        ? employeeId
        : '',
  };
}

const AttendanceTrackingScreen = () => {
  const dashboardParams = useSearchParams();
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canAdjust = hasGrantedPermission(
    permissions,
    `${hrPermissions.attendance.attendanceTracking}.Add`
  );
  const dashboardStart = dashboardParams.get('startDate');
  const dashboardEnd = dashboardParams.get('endDate');
  const dashboardEmployee = dashboardParams.get('employeeId');
  const dashboardFilters = useMemo(
    () => getDashboardFilters(dashboardStart, dashboardEnd, dashboardEmployee),
    [dashboardStart, dashboardEnd, dashboardEmployee]
  );
  const [filters, setFilters] = useState(() => ({ ...getDefaultFilters(), ...dashboardFilters }));
  const appliedDashboardFilters = React.useRef(dashboardFilters);
  useEffect(() => {
    if (appliedDashboardFilters.current === dashboardFilters) return;
    appliedDashboardFilters.current = dashboardFilters;
    if (dashboardFilters) {
      setFilters((previous) => ({ ...previous, ...dashboardFilters }));
      setPage(1);
      setSelectedIds([]);
    }
  }, [dashboardFilters]);
  const [selectedEmployeeOption, setSelectedEmployeeOption] = useState<any | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editRow, setEditRow] = useState<AttendanceRegisterRow | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkRows, setBulkRows] = useState<AttendanceRegisterRow[] | null>(null);
  const [adjustmentRetryBlocked, setAdjustmentRetryBlocked] = useState(false);
  const [isSavingAdjustment, setIsSavingAdjustment] = useState(false);
  const adjustmentInFlight = React.useRef(false);
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = useState(false);
  const [periodError, setPeriodError] = useState('');
  const [departmentInput, setDepartmentInput] = useState('');
  const [draft, setDraft] = useState<AttendanceDraft>({
    status: 'Present' as RegisterStatus,
    inTime: '',
    outTime: '',
    remarks: '',
    reason: '',
  });
  const [draftErrors, setDraftErrors] = useState<AttendanceDraftErrors>({});
  const [adjustmentError, setAdjustmentError] = useState<string | null>(null);
  const isDashboardEmployee = Boolean(
    filters.employeeId && filters.employeeId === dashboardFilters?.employeeId
  );
  const academicYearId = isDashboardEmployee ? undefined : currentYear?.id;
  const { options: stages, isLoading: stagesLoading } = useAcademicOrganizationOptions(
    academicYearId,
    advancedFiltersOpen || filters.educationMediumStageIds.length > 0
  );
  const [findEmployees] = useLazyGetEmployeeQuery();
  const fetchStaffOptions = useCallback(
    async (search: string, nextPage: number) => {
      const result = await findEmployees({
        page: nextPage,
        pageSize: 50,
        search,
      }).unwrap();
      return {
        data: result.items || [],
        hasMore: nextPage * 50 < result.totalCount,
      };
    },
    [findEmployees]
  );
  const previousYear = React.useRef(academicYearId);
  const changingYear = previousYear.current !== academicYearId;
  useEffect(() => {
    if (previousYear.current === academicYearId) return;
    previousYear.current = academicYearId;
    setFilters((prev) => ({ ...prev, educationMediumStageIds: [] }));
    setPage(1);
    setSelectedIds([]);
  }, [academicYearId]);

  const queryParams = useMemo(
    () => ({
      startDate: filters.startDate ? filters.startDate.format('YYYY-MM-DD') : '',
      endDate: filters.endDate ? filters.endDate.format('YYYY-MM-DD') : '',
      academicYearId,
      educationMediumStageIds: filters.educationMediumStageIds,
      employeeId: filters.employeeId,
      employeeGroup: filters.employeeGroup === 'all' ? undefined : filters.employeeGroup,
      department: filters.department,
      status: filters.status === 'all' ? undefined : filters.status,
      payrollState: filters.payrollState,
      exceptionFilter: filters.exceptionFilter,
      search: filters.search,
      skipCount: (page - 1) * pageSize,
      maxResultCount: pageSize,
    }),
    [academicYearId, filters, page, pageSize]
  );

  const [adjustAttendance, { isLoading: isAdjusting }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useAdjustAttendanceRegisterMutation,
  });

  const [bulkAdjustAttendance, { isLoading: isBulkAdjusting }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useBulkAdjustAttendanceRegisterMutation,
  });

  const queryLocked = isRegisterQueryLocked({
    editRow,
    bulkOpen,
    isAdjusting,
    isBulkAdjusting,
  });
  const missingYear = !academicYearId && !isDashboardEmployee;
  const skipRegister = missingYear || changingYear;
  const summaryParams = useMemo(() => ({ ...queryParams, includeDays: false }), [queryParams]);
  const { active, filtered, nativeSort, tableProps } = useHrTableCriteria({
    table: 'hr-attendance-register',
    query: summaryParams,
    page: page - 1,
    size: pageSize,
    resetPage: () => {
      setPage(1);
      setSelectedIds([]);
    },
    skip: skipRegister,
    locked: queryLocked,
    nativeSortColumns: REGISTER_SORT_COLUMNS,
  });
  const registerParams = { ...queryParams, sorting: nativeSort };
  const registerQuery = useGetGroupedAttendanceRegisterQuery({ ...registerParams, includeDays: false }, {
    skip: skipRegister || active,
    refetchOnMountOrArgChange: true,
    refetchOnReconnect: true,
  });
  const {
    currentData,
    isLoading,
    isFetching,
    error: tableError,
    refetch: retryTable,
    fulfilledTimeStamp: pageVersion,
  } = active ? filtered : registerQuery;
  const data = currentData as
    { items: GroupedAttendanceRegisterRow[]; totalCount: number } | undefined;
  const exportRegister = useHrTableExport('hr-attendance-register', registerParams);
  const exportTable = (request: Parameters<typeof exportRegister>[0]) =>
    exportRegister(nativeSort ? { ...request, sorts: [] } : request);
  const canEditRows = canAdjust && !isFetching && !tableError;

  const rows = useMemo(() => data?.items ?? [], [data?.items]);
  useEffect(() => {
    if (!filters.employeeId || selectedEmployeeOption?.id === filters.employeeId) return;
    const row = rows.find((item) => item.employeeId === filters.employeeId);
    if (!row) return;
    const option = {
      id: row.employeeId,
      employeeName: row.employeeName,
      employeeCode: row.employeeCode,
    };
    setSelectedEmployeeOption(option);
  }, [rows, filters.employeeId, selectedEmployeeOption?.id]);
  const [fetchEmployeeDays] = useLazyGetGroupedAttendanceRegisterQuery();
  const detailScope = JSON.stringify(queryParams);
  const [loadedDetails, setLoadedDetails] = useState<{
    scope: string;
    pageVersion?: number;
    days: Record<string, AttendanceRegisterRow[]>;
  }>({ scope: '', days: {} });
  const getEmployeeDayParams = (employeeId: string): GetGroupedAttendanceRegisterParams => ({
    ...queryParams,
    employeeId,
    skipCount: 0,
    maxResultCount: 1,
    includeDays: true,
  });
  const rememberDays = useCallback((employeeId: string, days: AttendanceRegisterRow[]) => {
    setLoadedDetails((previous) => ({
      scope: detailScope,
      pageVersion,
      days: {
        ...(previous.scope === detailScope && previous.pageVersion === pageVersion ? previous.days : {}),
        [employeeId]: days,
      },
    }));
  }, [detailScope, pageVersion]);
  const allDayRows = useMemo(
    () => rows.flatMap((row) =>
      (loadedDetails.scope === detailScope && loadedDetails.pageVersion === pageVersion ? loadedDetails.days[row.employeeId] : undefined) ?? row.days ?? []
    ),
    [detailScope, loadedDetails, pageVersion, rows]
  );
  const getLoadedDays = (group: GroupedAttendanceRegisterRow) =>
    (loadedDetails.scope === detailScope && loadedDetails.pageVersion === pageVersion ? loadedDetails.days[group.employeeId] : undefined) ?? group.days ?? [];
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const selectableDayRows = useMemo(() => allDayRows.filter((row) => row.canEdit), [allDayRows]);
  const selectedRows = useMemo(
    () =>
      selectedIdSet.size
        ? allDayRows.filter((row) => selectedIdSet.has(getDayIdentifier(row)))
        : [],
    [allDayRows, selectedIdSet]
  );
  const bulkTargetRows = bulkRows ?? selectedRows;
  const editableBulkRows = bulkTargetRows.filter((row) => row.canEdit);
  const blockedSelectedCount = bulkTargetRows.length - editableBulkRows.length;

  const resetPaging = () => {
    setPage(1);
    setSelectedIds([]);
  };

  const setFilter = <Key extends keyof typeof filters>(key: Key, value: (typeof filters)[Key]) => {
    if (queryLocked) return;
    setFilters((prev) => ({ ...prev, [key]: value }));
    resetPaging();
  };

  const resetFilters = () => {
    if (queryLocked) return;
    setFilters(getDefaultFilters());
    setDepartmentInput('');
    setPeriodError('');
    setSelectedEmployeeOption(null);
    resetPaging();
  };
  useEffect(() => {
    const department = departmentInput.trim();
    if (queryLocked || department === filters.department) return undefined;
    const timer = setTimeout(() => {
      setFilters((previous) => ({ ...previous, department }));
      setPage(1);
      setSelectedIds([]);
    }, 300);
    return () => clearTimeout(timer);
  }, [departmentInput, filters.department, queryLocked]);

  const setPeriod = ([startDate, endDate]: [Dayjs | null, Dayjs | null]) => {
    if (queryLocked || !startDate?.isValid() || !endDate?.isValid()) return;
    if (
      endDate.isBefore(startDate, 'day') ||
      endDate.diff(startDate, 'day') > MAX_REGISTER_DATE_SPAN
    ) {
      setPeriodError('Choose an end date within 366 days of the start date.');
      return;
    }
    setPeriodError('');
    if (startDate.isSame(filters.startDate, 'day') && endDate.isSame(filters.endDate, 'day'))
      return;
    setFilters((previous) => ({ ...previous, startDate, endDate }));
    resetPaging();
  };
  const shiftMonth = (offset: number) => {
    if (queryLocked || !filters.startDate) return;
    const month = filters.startDate.add(offset, 'month');
    const now = dayjs();
    setPeriod([month.startOf('month'), month.isSame(now, 'month') ? now : month.endOf('month')]);
  };
  const appliedFilters = [
    ...filters.educationMediumStageIds.map((id) => ({
      key: id,
      label: `Division: ${stages.find((stage) => stage.id === id)?.label || id}`,
      clear: () =>
        setFilter(
          'educationMediumStageIds',
          filters.educationMediumStageIds.filter((value) => value !== id)
        ),
    })),
    ...(filters.employeeId
      ? [
          {
            key: 'employeeId',
            label: `Staff: ${selectedEmployeeOption ? getEmployeeOptionLabel(selectedEmployeeOption) : filters.employeeId}`,
            clear: () => {
              setSelectedEmployeeOption(null);
              setFilter('employeeId', '');
            },
          },
        ]
      : []),
    ...(
      [
        'employeeGroup',
        'department',
        'status',
        'payrollState',
        'exceptionFilter',
        'search',
      ] as const
    )
      .filter((key) => filters[key] && !['all', 'All'].includes(filters[key]))
      .map((key) => ({
        key,
        label: `${{ employeeGroup: 'Group', department: 'Department contains', status: 'Attendance status', payrollState: 'Payroll state', exceptionFilter: 'Exceptions', search: 'Search' }[key]}: ${key === 'status' ? statusMeta(filters[key]).label : key === 'exceptionFilter' ? EXCEPTION_FILTERS.find((option) => option.value === filters[key])?.label : key === 'employeeGroup' && filters[key] === 'NonTeaching' ? 'Non teaching' : filters[key]}`,
        clear: () => {
          if (key === 'department') setDepartmentInput('');
          setFilter(key, getDefaultFilters()[key]);
        },
      })),
  ];

  const openEdit = (row: AttendanceRegisterRow) => {
    if (!canEditRows || !row.canEdit) return;
    setEditRow(row);
    setDraftErrors({});
    setAdjustmentError(null);
    setDraft({
      status: toEditableStatus(row.status),
      inTime: adjustmentInTime(row),
      outTime: adjustmentOutTime(row),
      remarks: row.remarks || '',
      reason: '',
    });
  };

  const closeDialogs = () => {
    setEditRow(null);
    setBulkOpen(false);
    setBulkRows(null);
    setAdjustmentRetryBlocked(false);
    setDraftErrors({});
    setAdjustmentError(null);
  };

  const adjustmentRows = editRow ? [editRow] : bulkTargetRows;
  const savingAdjustment = isSavingAdjustment || isAdjusting || isBulkAdjusting;
  const remarksOnlyAdjustment = isUnresolvedLegacyHalfDayAdjustment(editRow);
  const singleMetadataOnly = remarksOnlyAdjustment || Boolean(editRow?.isMarked &&
    draft.status === toEditableStatus(editRow.status) && preservesAttendanceAdjustmentPunches(draft, editRow));

  const adjustmentTimes = getAttendanceAdjustmentTimes(draft, adjustmentRows);
  const explicitEdits = singleMetadataOnly || adjustmentRows.some((row) => row.requiresExplicitPunchEdit);

  const refreshAdjustmentTargets = async () => {
    try {
      if (rows.some((group) => group.days?.length)) {
        const refreshed = await retryTable().unwrap() as { items: GroupedAttendanceRegisterRow[] };
        return new Map(refreshed.items.flatMap((group) => group.days)
          .map((row) => [attendanceTargetKey(row), row]));
      }

      const refreshed = new Map<string, AttendanceRegisterRow>();
      const refreshedPage = await retryTable().unwrap() as { items: GroupedAttendanceRegisterRow[] };
      const visibleEmployees = new Set(refreshedPage.items.map((group) => group.employeeId));
      const employees = [...new Set(adjustmentRows.map((row) => row.employeeId))]
        .filter((employeeId) => visibleEmployees.has(employeeId));
      await employees.reduce(async (previous, employeeId) => {
        await previous;
        const result = await fetchEmployeeDays(getEmployeeDayParams(employeeId)).unwrap() as {
          items: GroupedAttendanceRegisterRow[];
        };
        const days = result.items.find((group) => group.employeeId === employeeId)?.days ?? [];
        rememberDays(employeeId, days);
        days.forEach((day) => refreshed.set(attendanceTargetKey(day), day));
      }, Promise.resolve());
      return refreshed;
    } catch {
      return null;
    }
  };

  const buildAdjustmentPayload = (row: AttendanceRegisterRow) => {
    const keepStatus = row.isMarked && draft.status === toEditableStatus(row.status);
    const statusOnly = row.captureMode === 'manual_status';
    const clearStatusOnlyPunches = statusOnly && !keepStatus;
    const inOperation = singleMetadataOnly ? 'keep' : clearStatusOnlyPunches ? 'clear' : draft.inPunchOperation ?? 'keep';
    const outOperation = singleMetadataOnly ? 'keep' : clearStatusOnlyPunches ? 'clear' : draft.outPunchOperation ?? 'keep';
    const keepOnly = inOperation === 'keep' && outOperation === 'keep';
    return ({
    ...(row.attendanceId
      ? { attendanceId: row.attendanceId }
      : { employeeId: row.employeeId, attendanceDate: row.attendanceDate }),
    ...(!singleMetadataOnly && (!explicitEdits || !keepStatus || !keepOnly) ? { statusWire: editableStatusMeta(draft.status).wire } : {}),
    ...(explicitEdits ? {
      inPunchEdit: { operation: inOperation, ...(inOperation === 'replace' && { value: draft.inTime.trim() }) },
      outPunchEdit: { operation: outOperation, ...(outOperation === 'replace' && { value: draft.outTime.trim() }) },
    } : {
      inTime: toWireTime(adjustmentTimes.inTime),
      outTime: toWireTime(adjustmentTimes.outTime),
    }),
    remarks: draft.remarks,
    reason: draft.reason,
    });
  };

  const saveInline = async () => {
    if (!editRow || adjustmentInFlight.current || adjustmentRetryBlocked) return;

    const errors = validateAttendanceDraft(draft, singleMetadataOnly ? [] : adjustmentRows);
    if (Object.keys(errors).length) {
      setDraftErrors(errors);
      return;
    }

    adjustmentInFlight.current = true;
    setIsSavingAdjustment(true);
    try {
      const result = await adjustAttendance(buildAdjustmentPayload(editRow)).unwrap();
      const failure = getSingleAttendanceAdjustmentFailure(result);
      if (failure) {
        if (needsAttendanceAdjustmentRefresh(result)) {
          const refreshed = await refreshAdjustmentTargets();
          const latest = refreshed?.get(attendanceTargetKey(editRow));
          if (latest?.canEdit && latest.requiresExplicitPunchEdit) {
            setEditRow(latest);
            setDraft((previous) => {
              const inChanged = previous.inTime !== adjustmentInTime(editRow);
              const outChanged = previous.outTime !== adjustmentOutTime(editRow);
              return {
                ...previous,
                status: previous.status === toEditableStatus(editRow.status) ? toEditableStatus(latest.status) : previous.status,
                remarks: previous.remarks === (editRow.remarks || '') ? latest.remarks || '' : previous.remarks,
                inTime: inChanged ? previous.inTime : adjustmentInTime(latest),
                outTime: outChanged ? previous.outTime : adjustmentOutTime(latest),
                inPunchOperation: inChanged ? previous.inTime ? 'replace' : 'clear' : 'keep',
                outPunchOperation: outChanged ? previous.outTime ? 'replace' : 'clear' : 'keep',
              };
            });
            setAdjustmentError(refreshedAdjustmentMessage);
          } else {
            setAdjustmentRetryBlocked(true);
            setAdjustmentError(unavailableAdjustmentMessage);
          }
          return;
        }
        setAdjustmentError(failure);
        return;
      }
      setAdjustmentError(null);
      shikshaMitraToast.success({ message: 'Attendance adjusted.' });
      closeDialogs();
    } catch {
      shikshaMitraToast.error({ message: 'Failed to adjust attendance.' });
    } finally {
      adjustmentInFlight.current = false;
      setIsSavingAdjustment(false);
    }
  };

  const saveBulk = async () => {
    if (adjustmentInFlight.current || adjustmentRetryBlocked) return;
    if (!editableBulkRows.length) {
      shikshaMitraToast.error({ message: 'No editable rows selected.' });
      return;
    }

    const batches = buildBulkAttendanceAdjustmentBatches(draft, editableBulkRows);
    const classificationRows = batches.flatMap(({ targets, payload }) => payload.statusWire ? targets : []);
    const errors = validateAttendanceDraft(draft, classificationRows);
    if (Object.keys(errors).length) {
      setDraftErrors(errors);
      return;
    }

    adjustmentInFlight.current = true;
    setIsSavingAdjustment(true);
    try {
      const empty = Promise.resolve<{ targets: AttendanceRegisterRow[]; result?: AttendanceAdjustmentResult }[]>([]);
      const acknowledgements = await batches
        .reduce(async (previous, { targets, payload }) => {
          const completedRequests = await previous;
          const result = await bulkAdjustAttendance(payload).unwrap().catch(() => undefined);
          return [...completedRequests, { targets, result }];
        }, empty);
      const outcome = reconcileBulkAttendanceAdjustment(acknowledgements);
      if (!outcome.complete) {
        let { pendingRows, retryBlocked, message } = outcome;
        if (!retryBlocked && outcome.refreshRows.length) {
          const refreshed = await refreshAdjustmentTargets();
          if (!refreshed || outcome.refreshRows.some((row) => !refreshed.get(attendanceTargetKey(row))?.requiresExplicitPunchEdit)) {
            retryBlocked = true;
            message = `${message}\n${unavailableAdjustmentMessage}`;
          } else {
            pendingRows = pendingRows.map((row) => refreshed.get(attendanceTargetKey(row)) ?? row);
            setDraft((previous) => ({
              ...previous,
              inPunchOperation: previous.inPunchOperation ?? (previous.inTime ? 'replace' : 'keep'),
              outPunchOperation: previous.outPunchOperation ?? (previous.outTime ? 'replace' : 'keep'),
            }));
            retryBlocked = !pendingRows.some((row) => row.canEdit);
            message = `${message}\n${retryBlocked ? unavailableAdjustmentMessage : refreshedAdjustmentMessage}`;
          }
        }
        setBulkRows(pendingRows);
        setSelectedIds(pendingRows.map(getDayIdentifier));
        setAdjustmentRetryBlocked(retryBlocked);
        setAdjustmentError(message);
        return;
      }
      shikshaMitraToast.success({ message: `Updated ${outcome.updatedCount} row(s).` });
      setSelectedIds([]);
      closeDialogs();
    } catch {
      setAdjustmentRetryBlocked(true);
      setAdjustmentError(
        'The bulk adjustment outcome could not be confirmed. Your draft is retained. Close and refresh the register before submitting again to avoid repeating successful updates.'
      );
    } finally {
      adjustmentInFlight.current = false;
      setIsSavingAdjustment(false);
    }
  };

  const getEditableDayIds = (group: GroupedAttendanceRegisterRow) =>
    getLoadedDays(group).filter((day) => day.canEdit).map(getDayIdentifier);

  const isGroupSelected = (group: GroupedAttendanceRegisterRow) => {
    const editableIds = getEditableDayIds(group);
    return editableIds.length > 0 && editableIds.every((id) => selectedIdSet.has(id));
  };

  const isGroupIndeterminate = (group: GroupedAttendanceRegisterRow) => {
    const editableIds = getEditableDayIds(group);
    const selectedEditableCount = editableIds.filter((id) => selectedIdSet.has(id)).length;
    return selectedEditableCount > 0 && selectedEditableCount < editableIds.length;
  };

  const toggleGroupSelection = (group: GroupedAttendanceRegisterRow, checked: boolean) => {
    const editableIds = getEditableDayIds(group);
    setSelectedIds((prev) =>
      checked
        ? Array.from(new Set([...prev, ...editableIds]))
        : prev.filter((id) => !editableIds.includes(id))
    );
  };

  const toggleDaySelection = (attendanceId: string, checked: boolean) => {
    setSelectedIds((prev) =>
      checked
        ? Array.from(new Set([...prev, attendanceId]))
        : prev.filter((id) => id !== attendanceId)
    );
  };

  const openBulk = (targets: AttendanceRegisterRow[]) => {
    if (!canEditRows || !targets.some((row) => row.canEdit)) return;
    setBulkRows(targets);
    setAdjustmentRetryBlocked(false);
    setAdjustmentError(null);
    setDraft({
      status: 'Present', inTime: '', outTime: '', remarks: '', reason: '',
      ...(targets.some((row) => row.canEdit && row.requiresExplicitPunchEdit) && {
        inPunchOperation: 'keep', outPunchOperation: 'keep',
      }),
    });
    setDraftErrors({});
    setBulkOpen(true);
  };

  const columns: IColumn[] = [
    {
      id: 'select',
      excludeFromExport: true,
      sticky: true,
      label: (
        <Checkbox
          size="small"
          inputProps={{
            'aria-label': 'Select loaded editable attendance on this page',
          }}
          disabled={!canEditRows || !selectableDayRows.length}
          checked={
            selectableDayRows.length > 0 &&
            selectableDayRows.every((row) => selectedIdSet.has(getDayIdentifier(row)))
          }
          indeterminate={
            selectedIds.length > 0 &&
            !selectableDayRows.every((row) => selectedIdSet.has(getDayIdentifier(row)))
          }
          onChange={(event) => {
            setSelectedIds(
              event.target.checked ? selectableDayRows.map((row) => getDayIdentifier(row)) : []
            );
          }}
        />
      ),
      width: 36,
      minWidth: 36,
      stickyPosition: 'left',
      isSort: false,
      isFilter: false,
      headerSx: {
        px: 0.5,
      },
      cellSx: {
        px: 0.5,
      },
      render: (_value, row: any) => (
        <Checkbox
          size="small"
          disabled={!canEditRows || getEditableDayIds(row).length === 0}
          inputProps={{
            'aria-label': `Select editable attendance for ${row.employeeName}`,
          }}
          checked={isGroupSelected(row)}
          indeterminate={isGroupIndeterminate(row)}
          onChange={(event) => toggleGroupSelection(row, event.target.checked)}
        />
      ),
    },
    {
      id: 'employeeName',
      label: 'Staff',
      width: 220,
      minWidth: 220,
      sticky: true,
      align: 'left',
      stickyPosition: 'left',
      filterType: 'string',
      isSort: true,
      isFilter: true,
      render: (value, row: any) => (
        <Stack spacing={0.35}>
          <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.25 }}>
            {value}
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap>
            {[row.employeeCode, row.educationMediumStageName].filter(Boolean).join(' / ')}
          </Typography>
        </Stack>
      ),
      children: (row) => (
        <AttendanceRegisterExpandedDays
          group={row as GroupedAttendanceRegisterRow}
          params={getEmployeeDayParams(row.employeeId)}
          onLoaded={rememberDays}
          canEditRows={canEditRows}
          selectedIdSet={selectedIdSet}
          toggleDaySelection={toggleDaySelection}
          openEdit={openEdit}
        />
      ),
    },
    {
      id: 'present',
      label: 'Attendance',
      align: 'left',
      width: 140,
      minWidth: 140,
      filterType: 'number',
      isSort: true,
      isFilter: true,
      render: (_value, row: any) => (
        <Stack spacing={0.35}>
          <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.25 }}>
            {row.present} / {row.recordedDays}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Present days
          </Typography>
        </Stack>
      ),
    },
    {
      id: 'exceptions',
      label: 'Exceptions',
      align: 'left',
      width: 190,
      minWidth: 190,
      isSort: true,
      isFilter: true,
      filterType: 'string',
      render: (_value, row: any) => (
        <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
          {row.absent > 0 && (
            <Label color="error" variant="soft">
              Absent {row.absent}
            </Label>
          )}
          {row.halfDay > 0 && (
            <Label color="warning" variant="soft">
              Half day {row.halfDay}
            </Label>
          )}
          {row.missingPunch > 0 && (
            <Label color="warning" variant="soft">
              Missing {row.missingPunch}
            </Label>
          )}
          {row.locked > 0 && (
            <Label color="error" variant="soft">
              Locked {row.locked}
            </Label>
          )}
          {!row.hasExceptions && (
            <Label color="success" variant="soft">
              Clear
            </Label>
          )}
        </Stack>
      ),
    },
    {
      id: 'employeeGroup',
      label: 'Group',
      width: 130,
      minWidth: 130,
      align: 'left',
      filterType: 'enum',
      enumOptions: [
        { label: 'Teaching', value: 'Teaching' },
        { label: 'Non teaching', value: 'NonTeaching' },
      ],
      render: (value) => (value === 'NonTeaching' ? 'Non teaching' : value),
      isSort: true,
      isFilter: true,
    },
    {
      id: 'department',
      label: 'Department',
      width: 120,
      minWidth: 120,
      align: 'left',
      filterType: 'string',
      isSort: true,
      isFilter: true,
      defaultHidden: true,
    },
    {
      id: 'editability',
      label: 'Editability',
      align: 'left',
      width: 145,
      minWidth: 145,
      isSort: true,
      isFilter: true,
      filterType: 'string',
      render: (_value, row: any) => (
        <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
          <Label color="info" variant="soft">
            {row.editable} editable
          </Label>
          {row.locked > 0 && (
            <Label color="error" variant="soft">
              {row.locked} locked
            </Label>
          )}
        </Stack>
      ),
    },
    {
      excludeFromExport: true,
      id: 'actions',
      label: 'Actions',
      width: 96,
      minWidth: 96,
      align: 'left',
      isSort: false,
      isFilter: false,
      sticky: true,
      stickyPosition: 'right',
      headerSx: {
        right: 0,
        boxShadow: '-4px 0 8px rgba(0,0,0,0.08)',
      },
      cellSx: {
        right: 0,
        bgcolor: 'background.paper',
        boxShadow: '-4px 0 8px rgba(0,0,0,0.08)',
      },
      render: (_value, row: any) => (
        <CustomTooltip title={getLoadedDays(row).length ? "Bulk adjust editable days for this staff member" : "Expand staff to load attendance days"} arrow>
          <span>
            <IconButton
              size="small"
              aria-label={`Adjust attendance for ${row.employeeName || 'staff member'}`}
              disabled={!canEditRows || getEditableDayIds(row).length === 0}
              onClick={() =>
                openBulk(getLoadedDays(row).filter((day) => day.canEdit))
              }
            >
              <Iconify icon="solar:pen-2-bold" width={18} />
            </IconButton>
          </span>
        </CustomTooltip>
      ),
    },
  ];

  const renderAdjustmentDialog = (isBulk: boolean) => (
    <AttendanceAdjustmentDialog
      open={isBulk ? bulkOpen : Boolean(editRow)}
      isBulk={isBulk}
      editableCount={editableBulkRows.length}
      blockedSelectedCount={blockedSelectedCount}
      savingAdjustment={savingAdjustment}
      adjustmentRetryBlocked={adjustmentRetryBlocked}
      remarksOnly={remarksOnlyAdjustment}
      adjustmentRows={adjustmentRows}
      adjustmentError={adjustmentError}
      draft={draft}
      draftErrors={draftErrors}
      setDraft={setDraft}
      setDraftErrors={setDraftErrors}
      onClose={() => {
        if (!adjustmentInFlight.current) closeDialogs();
      }}
      onSave={isBulk ? saveBulk : saveInline}
    />
  );

  return (
    <Box
      sx={{
        height: '100%',
        minHeight: 0,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 0,
      }}
    >
      <CustomBreadcrumbs
        layout="inline"
        action={
          canAdjust && (
            <Button
              size="small"
              variant="contained"
              startIcon={<Iconify icon="solar:pen-2-bold" />}
              disabled={!canEditRows || !selectedRows.some((row) => row.canEdit)}
              onClick={() => openBulk(selectedRows)}
            >
              Bulk adjust{selectedRows.length ? ` (${selectedRows.length})` : ''}
            </Button>
          )
        }
        heading="Attendance Register"
        description="Review staff attendance and resolve exceptions for the selected period."
        links={[
          { name: 'Attendance Management', href: hrPaths.attendance.dashboard },
          { name: 'Attendance Register' },
        ]}
      />

      <Stack spacing={1} sx={{ px: 1, pb: 1, flexShrink: 0 }}>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          <Stack
            direction="row"
            spacing={0.5}
            alignItems="center"
            role="group"
            aria-label="Register period navigation"
            sx={{ width: { xs: 1, sm: 'auto' }, minWidth: 0 }}
          >
            <CustomTooltip title="Previous month">
              <IconButton
                size="small"
                aria-label="Previous month"
                disabled={queryLocked}
                onClick={() => shiftMonth(-1)}
              >
                <Iconify icon="solar:alt-arrow-left-linear" />
              </IconButton>
            </CustomTooltip>
            <Box sx={{ flex: { xs: 1, sm: '0 0 256px' }, minWidth: 0 }}>
              <CustomDateRangePicker
                label="Register period"
                title="Register Period"
                value={[filters.startDate, filters.endDate]}
                dateFormat="DD/MM/YYYY"
                disabled={queryLocked}
                onChange={setPeriod}
              />
            </Box>
            <CustomTooltip title="Next month">
              <IconButton
                size="small"
                aria-label="Next month"
                disabled={queryLocked}
                onClick={() => shiftMonth(1)}
              >
                <Iconify icon="solar:alt-arrow-right-linear" />
              </IconButton>
            </CustomTooltip>
          </Stack>
          <Button
            size="small"
            color="inherit"
            disabled={queryLocked}
            onClick={() => {
              const defaults = getDefaultFilters();
              setPeriod([defaults.startDate, defaults.endDate]);
            }}
          >
            This month
          </Button>
          <Button
            size="small"
            color="inherit"
            variant={advancedFiltersOpen ? 'soft' : 'outlined'}
            startIcon={<Iconify icon="solar:filter-linear" />}
            aria-expanded={advancedFiltersOpen}
            aria-controls="attendance-register-filters"
            onClick={() => setAdvancedFiltersOpen((prev) => !prev)}
          >
            Filters{appliedFilters.length ? ` (${appliedFilters.length})` : ''}
          </Button>
          {!!appliedFilters.length && (
            <Button size="small" color="inherit" disabled={queryLocked} onClick={resetFilters}>
              Reset filters
            </Button>
          )}
          <Typography
            variant="caption"
            role="status"
            aria-live="polite"
            color="text.secondary"
            sx={{ ml: 'auto' }}
          >
            {tableError
              ? 'Attendance could not be loaded'
              : isFetching
                ? data
                  ? 'Refreshing attendance…'
                  : 'Loading attendance…'
                : data
                  ? `${data.totalCount} staff found`
                  : missingYear
                    ? 'Select an academic year'
                    : 'Loading attendance…'}
          </Typography>
        </Stack>
        {periodError && (
          <Typography role="alert" variant="caption" color="error">
            {periodError}
          </Typography>
        )}
        <Collapse in={advancedFiltersOpen} timeout="auto" unmountOnExit>
          <Box
            id="attendance-register-filters"
            role="region"
            aria-label="Attendance register filters"
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: '1fr',
                sm: 'repeat(2, minmax(0, 1fr))',
                lg: 'repeat(4, minmax(0, 1fr))',
              },
              gap: 1.5,
              py: 0.5,
            }}
          >
            <CustomSelect
              multiple
              isSearch
              size="small"
              fullWidth
              label="Divisions"
              disabled={queryLocked}
              isLoading={stagesLoading}
              value={filters.educationMediumStageIds}
              options={stages.map((stage) => ({
                value: stage.id,
                label: stage.label,
              }))}
              onChange={(value) =>
                setFilter(
                  'educationMediumStageIds',
                  value.filter((id): id is string => typeof id === 'string')
                )
              }
              renderValue={(value) => (value.length ? `${value.length} selected` : 'All divisions')}
              helperText="All divisions, or any selected academic organization assignment."
            />
            <PaginatedSearchSelect
              size="small"
              fullWidth
              label="Staff"
              disabled={queryLocked}
              value={selectedEmployeeOption}
              fetchOptions={fetchStaffOptions}
              getOptionLabel={getEmployeeOptionLabel}
              getOptionKey={(option: any) => option.id}
              isOptionEqualToValue={(option: any, value: any) => option.id === value.id}
              filterOptions={(options) => options}
              onChange={(_event, value: any) => {
                setSelectedEmployeeOption(value);
                setFilter('employeeId', value?.id || '');
              }}
            />

            <FormControl size="small" fullWidth disabled={queryLocked}>
              <InputLabel id="register-group-label">Staff group</InputLabel>
              <Select
                label="Staff group"
                labelId="register-group-label"
                value={filters.employeeGroup}
                onChange={(event) => setFilter('employeeGroup', event.target.value)}
              >
                <MenuItem value="all">All groups</MenuItem>
                <MenuItem value="Teaching">Teaching</MenuItem>
                <MenuItem value="NonTeaching">Non teaching</MenuItem>
              </Select>
            </FormControl>
            <FormControl size="small" fullWidth disabled={queryLocked}>
              <InputLabel id="register-status-label">Attendance status</InputLabel>
              <Select
                label="Attendance status"
                labelId="register-status-label"
                value={filters.status}
                onChange={(event) => setFilter('status', event.target.value)}
              >
                <MenuItem value="all">All statuses</MenuItem>
                {STATUS_OPTIONS.map((item) => (
                  <MenuItem key={item.value} value={item.value}>
                    {item.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" fullWidth disabled={queryLocked}>
              <InputLabel id="register-payroll-label">Payroll state</InputLabel>
              <Select
                label="Payroll state"
                labelId="register-payroll-label"
                value={filters.payrollState}
                onChange={(event) => setFilter('payrollState', event.target.value)}
              >
                {PAYROLL_STATES.map((item) => (
                  <MenuItem key={item.value} value={item.value}>
                    {item.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              size="small"
              label="Department contains"
              value={departmentInput}
              disabled={queryLocked}
              onChange={(event) => setDepartmentInput(event.target.value)}
            />
            <CustomSelect
              size="small"
              fullWidth
              label="Staff with exceptions"
              disabled={queryLocked}
              value={filters.exceptionFilter}
              options={EXCEPTION_FILTERS}
              onChange={(value) => {
                const match = EXCEPTION_FILTERS.find((option) => option.value === value);
                if (match) setFilter('exceptionFilter', match.value);
              }}
            />
          </Box>
          <Typography variant="caption" color="text.secondary">
            Criteria combine with search across all pages. Attendance status and payroll state
            narrow the days and totals shown; exceptions match staff within those days. Export
            includes all matching staff.
          </Typography>
        </Collapse>
        {appliedFilters.length > 0 && (
          <Stack
            direction="row"
            gap={0.75}
            flexWrap="wrap"
            useFlexGap
            aria-label="Applied register filters"
          >
            {appliedFilters.map((filter) => (
              <Chip
                key={filter.key}
                size="small"
                label={filter.label}
                onDelete={queryLocked ? undefined : filter.clear}
              />
            ))}
          </Stack>
        )}
      </Stack>

      <CustomizableTable
        showColumns
        showExport
        showFullScreen
        exportScope="all"
        tableId="hr-attendance-register"
        tableTitle="Attendance register"
        onExport={exportTable}
        error={tableError}
        onRetry={retryTable}
        columns={columns}
        data={rows}
        getRowKey={(row) => row.employeeId}
        isLoading={
          changingYear || (!skipRegister && !tableError && (isLoading || (isFetching && !data)))
        }
        isRefreshing={isFetching && !!data}
        {...tableProps}
        serverSide
        serverSidePagination
        totalCount={data?.totalCount || 0}
        serverSideSearch
        searchTerm={filters.search}
        searchFieldProps={{ disabled: queryLocked }}
        paginationDisabled={queryLocked}
        onServerSearch={(search) => setFilter('search', search)}
        page={page - 1}
        rowsPerPage={pageSize}
        onServerPagination={(nextPage, nextPageSize) => {
          if (queryLocked) return;
          setPage(nextPage);
          setPageSize(nextPageSize);
          setSelectedIds([]);
        }}
        wrapperProps={{ sx: { flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' } }}
        tableContainerProps={{
          sx: {
            height: 1,
            minHeight: 0,
            overflowY: 'auto',
            overflowX: 'auto',
            '& .simplebar-content-wrapper': {
              overflowX: 'auto !important',
              overflowY: 'auto !important',
            },
            '& .simplebar-content': {
              minWidth: '100%',
            },
            '& .MuiTableHead-root .MuiTableRow-root > .MuiTableCell-root:first-of-type': {
              width: 44,
              minWidth: 44,
              px: 0.5,
              textAlign: 'center',
            },
            '& .MuiTableBody-root .MuiTableRow-root > .MuiTableCell-root:first-of-type': {
              width: 44,
              minWidth: 44,
              px: 0.5,
              textAlign: 'center',
            },
            '& .MuiTableBody-root .MuiTableCell-root[colspan]': {
              px: 0,
              py: 0,
            },
            '& .MuiTableBody-root .MuiTableCell-root[colspan] .MuiCollapse-root > .MuiBox-root': {
              m: 0,
            },
            '& .MuiTable-root': {
              minWidth: REGISTER_TABLE_MIN_WIDTH,
              width: '100%',
              tableLayout: 'auto',
            },
          },
        }}
        noDataText={
          missingYear ? (
            'Select an academic year to view attendance.'
          ) : (
            <Stack spacing={1} alignItems="center">
              <Typography>No staff attendance matches this period and filters.</Typography>
              <Button size="small" onClick={resetFilters}>
                Reset filters
              </Button>
            </Stack>
          )
        }
      />

      {renderAdjustmentDialog(false)}
      {renderAdjustmentDialog(true)}
    </Box>
  );
};

export default AttendanceTrackingScreen;
