import type { Dayjs } from 'dayjs';
import type { RootState } from 'src/redux/store';
import type { GetGroupedAttendanceRegisterParams } from 'src/redux/hr/attendanceApi';

import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { useSearchParams } from 'next/navigation';
import { hrPermissions } from 'src/constants/hr-menus';
import { hasGrantedPermission } from 'src/utils/permissions';
import { useLazyGetEmployeeQuery } from 'src/redux/hr/employeeApi';
import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';
import { useHrTableCriteria } from 'src/screens/hr/hooks/use-hr-table-query';
import { useAcademicOrganizationOptions } from 'src/screens/hr/hooks/useAcademicOrganizationOptions';
import {
  useGetGroupedAttendanceRegisterQuery,
  useLazyGetGroupedAttendanceRegisterQuery,
} from 'src/redux/hr/attendanceApi';

import { selectRegisterYearId } from './register-year';
import {
  getDayIdentifier,
  type AttendanceRegisterRow,
  type GroupedAttendanceRegisterRow,
} from './attendance-register-model';
import {
  getDefaultFilters,
  getDashboardFilters,
  registerFilterLabels,
  MAX_REGISTER_DATE_SPAN,
  type RegisterFilterKey,
  appliedRegisterFilterLabel,
} from './register-filters';

export type RegisterEmployeeOption = {
  id: string;
  employeeCode?: string | null;
  employeeIdentifier?: string | null;
  code?: string | null;
  employeeName?: string | null;
  fullName?: string | null;
  firstName?: string | null;
  middleName?: string | null;
  lastName?: string | null;
};

const getEmployeeCode = (option: RegisterEmployeeOption) =>
  option?.employeeCode || option?.employeeIdentifier || option?.code || '';

const getEmployeeName = (option: RegisterEmployeeOption) =>
  option?.employeeName ||
  option?.fullName ||
  [option?.firstName, option?.middleName, option?.lastName].filter(Boolean).join(' ') ||
  '';

export const getEmployeeOptionLabel = (option: RegisterEmployeeOption | string) => {
  if (typeof option === 'string') return option;

  const name = getEmployeeName(option);
  const code = getEmployeeCode(option);

  return [name, code ? `(${code})` : ''].filter(Boolean).join(' ').trim();
};

const REGISTER_SORT_COLUMNS = ['employeeName', 'present', 'employeeGroup', 'department'];
export function useAttendanceRegister(queryLocked: boolean) {
  const dashboardParams = useSearchParams();
  const selectedYear = useSelector(selectRegisterYearId);
  const academicYearReady = useSelector((state: RootState) => state.globalState.academicYearReady);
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
  const [selectedEmployeeOption, setSelectedEmployeeOption] =
    useState<RegisterEmployeeOption | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = useState(false);
  const [periodError, setPeriodError] = useState('');
  const [departmentInput, setDepartmentInput] = useState('');
  const isDashboardEmployee = Boolean(
    filters.employeeId && filters.employeeId === dashboardFilters?.employeeId
  );
  const academicYearId = isDashboardEmployee ? undefined : selectedYear;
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
  const registerQuery = useGetGroupedAttendanceRegisterQuery(
    { ...registerParams, includeDays: false },
    {
      skip: skipRegister || active,
      refetchOnMountOrArgChange: true,
      refetchOnReconnect: true,
    }
  );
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
  const rememberDays = useCallback(
    (employeeId: string, days: AttendanceRegisterRow[]) => {
      setLoadedDetails((previous) => ({
        scope: detailScope,
        pageVersion,
        days: {
          ...(previous.scope === detailScope && previous.pageVersion === pageVersion
            ? previous.days
            : {}),
          [employeeId]: days,
        },
      }));
    },
    [detailScope, pageVersion]
  );
  const getLoadedDays = useCallback(
    (group: GroupedAttendanceRegisterRow) =>
      (loadedDetails.scope === detailScope && loadedDetails.pageVersion === pageVersion
        ? loadedDetails.days[group.employeeId]
        : undefined) ??
      group.days ??
      [],
    [detailScope, loadedDetails, pageVersion]
  );
  const allDayRows = useMemo(() => rows.flatMap(getLoadedDays), [rows, getLoadedDays]);
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const selectableDayRows = useMemo(() => allDayRows.filter((row) => row.canEdit), [allDayRows]);
  const selectedRows = useMemo(
    () =>
      selectedIdSet.size
        ? allDayRows.filter((row) => selectedIdSet.has(getDayIdentifier(row)))
        : [],
    [allDayRows, selectedIdSet]
  );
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

    ...(Object.keys(registerFilterLabels) as RegisterFilterKey[])
      .filter((key) => filters[key] && !['all', 'All'].includes(filters[key]))
      .map((key) => ({
        key,
        label: appliedRegisterFilterLabel(key, filters),
        clear: () => {
          if (key === 'department') setDepartmentInput('');
          setFilter(key, getDefaultFilters()[key]);
        },
      })),
  ];

  return {
    canAdjust,
    canEditRows,
    selectedRows,
    filters,
    shiftMonth,
    setPeriod,
    resetFilters,
    advancedFiltersOpen,
    setAdvancedFiltersOpen,
    appliedFilters,
    tableError,
    isFetching,
    data,
    missingYear: missingYear && Boolean(academicYearReady),
    waitingForYear: missingYear && !academicYearReady,
    periodError,
    stagesLoading,
    stages,
    setFilter,
    selectedEmployeeOption,
    fetchStaffOptions,
    setSelectedEmployeeOption,
    departmentInput,
    setDepartmentInput,
    exportTable,
    retryTable,
    rows,
    changingYear,
    skipRegister,
    isLoading,
    tableProps,
    page,
    pageSize,
    setPage,
    setPageSize,
    setSelectedIds,
    fetchEmployeeDays,
    getEmployeeDayParams,
    rememberDays,
    selectableDayRows,
    selectedIdSet,
    getLoadedDays,
  };
}
