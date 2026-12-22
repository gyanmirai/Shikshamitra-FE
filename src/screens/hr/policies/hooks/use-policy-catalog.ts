import type { RootState } from 'src/redux/store';

import dayjs from 'dayjs';
import { useMemo, useState } from 'react';
import { hrPermissions } from 'src/constants/hr-menus';
import { useGetLeavePoliciesQuery } from 'src/redux/hr/leaveApi';
import { hrLeavePolicyPermissions } from 'src/constants/hr-policy-permissions';
import { hasGrantedPermission, hasNavigationPermission } from 'src/utils/permissions';
import { filterPoliciesByArchiveView } from 'src/screens/hr/policies/hr-policy-change-utils';
import {
  useGetPayrollPoliciesQuery,
  useGetAttendancePoliciesQuery,
  useGetWorkCalendarPoliciesQuery,
  useGetPolicyHolidayImpactPreviewQuery,
} from 'src/redux/hr/hr-policy-api';

import { usePolicyAssignmentData } from './use-policy-assignment-data';
import { getAssignmentLeavePolicyName } from '../leave-policy-workspace-utils';
import {
  getItems,
  formatRange,
  optionLabel,
  getLookupOrganizationNames,
  getDefaultPolicySetupState,
  selectSingleActiveDefaultPolicy,
} from '../hr-policy-workspace-utils';

import type {
  DrawerKind,
  DrawerState,
  WorkspaceTab,
  PolicyArchiveView,
  AssignmentTableRow,
} from '../types/hr-policy-workspace.types';

function isActiveLeavePolicy(item: any): boolean {
  return String(item?.status || '').toLowerCase() === 'active' || item?.isActive === true;
}

export function usePolicyCatalog({
  academicYearId,
  tab,
  embedded,
  drawer,
  assignmentSearch,
  permissions,
}: {
  academicYearId?: string;
  tab: WorkspaceTab;
  embedded: boolean;
  drawer: DrawerState;
  assignmentSearch: string;
  permissions: RootState['auth']['permissions'];
}) {
  const [policyArchiveView, setPolicyArchiveView] = useState<Record<DrawerKind, PolicyArchiveView>>(
    { calendar: 'current', payroll: 'current', attendance: 'current', assignment: 'current' }
  );

  const [holidayFilters, setHolidayFilters] = useState({
    workCalendarPolicyId: '',
    payrollPolicyId: '',
    attendancePolicyId: '',
    month: dayjs().format('YYYY-MM'),
    fromDate: '',
    toDate: '',
  });
  const showAssignments = !embedded && tab === 'assignments';
  const showHolidayImpact = tab === 'holiday';
  const needsCalendarOptions =
    embedded || showHolidayImpact || tab === 'payroll' || drawer?.kind === 'attendance';
  const needsPayrollPolicies =
    embedded || showAssignments || showHolidayImpact || tab === 'payroll';
  const needsAttendancePolicies = embedded || showAssignments || showHolidayImpact;
  const {
    assignments,
    assignmentsLoading,
    assignmentsError,
    refetchAssignments,
    assignmentTableProps,
    assignmentPage,
    setAssignmentPage,
    assignmentListArgs,
    employeeOptions,
    employeeLookupSearch,
    setEmployeeLookupSearch,
    employeeSearchLoading,
    groupOptions,
    lookupsLoading,
  } = usePolicyAssignmentData({
    academicYearId,
    showAssignments,
    assignmentSearch,
    editing: drawer?.kind === 'assignment',
  });
  const listArgs = { academicYearId, maxResultCount: 200, isArchived: false };
  const {
    currentData: workCalendarPolicies,
    isFetching: calendarsLoading,
    error: calendarsError,
    refetch: refetchCalendars,
  } = useGetWorkCalendarPoliciesQuery(listArgs, { skip: !academicYearId || !needsCalendarOptions });
  const {
    currentData: payrollPolicies,
    isFetching: payrollLoading,
    error: payrollError,
    refetch: refetchPayroll,
  } = useGetPayrollPoliciesQuery(listArgs, { skip: !academicYearId || !needsPayrollPolicies });
  const {
    currentData: attendancePolicies,
    isFetching: attendanceLoading,
    error: attendanceError,
    refetch: refetchAttendance,
  } = useGetAttendancePoliciesQuery(listArgs, {
    skip: !academicYearId || !needsAttendancePolicies,
  });
  const {
    currentData: leavePolicyData,
    isFetching: leavePoliciesLoading,
    error: leavePoliciesError,
  } = useGetLeavePoliciesQuery(
    { academicYearId, page: 1, pageSize: 500 },
    {
      skip:
        !academicYearId ||
        (!showAssignments && tab !== 'leave') ||
        !hasGrantedPermission(permissions, hrLeavePolicyPermissions.view),
    }
  );

  const {
    data: holidayImpact,
    isFetching: holidayImpactLoading,
    error: holidayImpactError,
  } = useGetPolicyHolidayImpactPreviewQuery(
    {
      academicYearId,
      workCalendarPolicyId: holidayFilters.workCalendarPolicyId || undefined,
      payrollPolicyId: holidayFilters.payrollPolicyId || undefined,
      attendancePolicyId: holidayFilters.attendancePolicyId || undefined,
      month: holidayFilters.month || undefined,
      fromDate: holidayFilters.month ? undefined : holidayFilters.fromDate || undefined,
      toDate: holidayFilters.month ? undefined : holidayFilters.toDate || undefined,
    },
    {
      skip:
        !academicYearId || !holidayFilters.payrollPolicyId || !holidayFilters.attendancePolicyId,
    }
  );

  const calendars = useMemo(() => workCalendarPolicies?.items || [], [workCalendarPolicies?.items]);

  const payroll = useMemo(() => payrollPolicies?.items || [], [payrollPolicies?.items]);

  const attendance = useMemo(() => attendancePolicies?.items || [], [attendancePolicies?.items]);
  const leavePolicies = useMemo(() => getItems<any>(leavePolicyData), [leavePolicyData]);

  const visibleCalendars = filterPoliciesByArchiveView(calendars, policyArchiveView.calendar);
  const visiblePayroll = filterPoliciesByArchiveView(payroll, policyArchiveView.payroll);
  const visibleAttendance = filterPoliciesByArchiveView(attendance, policyArchiveView.attendance);
  const archivedCalendarCount = calendars.filter((item) => item.status === 'archived').length;
  const archivedPayrollCount = payroll.filter((item) => item.status === 'archived').length;
  const archivedAttendanceCount = attendance.filter((item) => item.status === 'archived').length;
  const activeCalendars = calendars.filter((item) => item.status === 'active');
  const activePayroll = payroll.filter((item) => item.status === 'active');
  const activeAttendance = attendance.filter((item) => item.status === 'active');
  const activeLeavePolicies = leavePolicies.filter(isActiveLeavePolicy);

  const defaultPayroll = selectSingleActiveDefaultPolicy(activePayroll);
  const defaultAttendancePolicy = selectSingleActiveDefaultPolicy(activeAttendance);
  const defaultLeavePolicy = selectSingleActiveDefaultPolicy(activeLeavePolicies);
  const getSetupState = (data: any, loading: boolean, error: unknown, items: any[]) =>
    getDefaultPolicySetupState({ data, loading, error, items });
  const leaveSetupState = getSetupState(
    leavePolicyData,
    leavePoliciesLoading,
    leavePoliciesError,
    activeLeavePolicies
  );
  const payrollSetupState = getSetupState(
    payrollPolicies,
    payrollLoading,
    payrollError,
    activePayroll
  );
  const attendanceSetupState = getSetupState(
    attendancePolicies,
    attendanceLoading,
    attendanceError,
    activeAttendance
  );
  const canOpenLeavePolicies = hasNavigationPermission(
    permissions,
    hrPermissions.policies.leavePolicies
  );
  const canOpenPayrollPolicies = hasNavigationPermission(
    permissions,
    hrPermissions.policies.payroll
  );
  const canOpenAttendancePolicies = hasNavigationPermission(
    permissions,
    hrPermissions.policies.attendance
  );

  const assignmentRows = useMemo<AssignmentTableRow[]>(() => {
    const payrollNameById = new Map(payroll.map((item) => [item.id, item.name]));
    const attendanceNameById = new Map(attendance.map((item) => [item.id, item.name]));
    const leaveNameById = new Map(
      leavePolicies.map((item) => [item.id, getAssignmentLeavePolicyName(item)])
    );
    const employeeById = new Map(employeeOptions.map((item) => [item.id, item]));

    return (assignments?.items || []).map((item) => {
      const employeeOption =
        item.targetType === 'employee' ? employeeById.get(item.targetKey) : undefined;
      const target =
        item.targetType === 'employee'
          ? item.targetDisplayName || optionLabel(employeeOption) || 'Unknown staff'
          : item.targetDisplayName || item.targetKey;
      const organization =
        item.targetType === 'employee'
          ? item.targetOrganizationNames?.filter(Boolean).join(', ') ||
            getLookupOrganizationNames(employeeOption).join(', ') ||
            '-'
          : '-';

      return {
        id: item.id,
        assignment: item,
        target,
        targetKey: item.targetKey,
        organization,
        sourceType: item.targetType === 'employee' ? 'Staff' : 'Group',
        payrollPolicyName:
          item.payrollPolicyName ||
          payrollNameById.get(item.payrollPolicyId) ||
          item.payrollPolicyId,
        attendancePolicyName:
          item.attendancePolicyName ||
          attendanceNameById.get(item.attendancePolicyId) ||
          item.attendancePolicyId,
        leavePolicyName:
          item.leavePolicyName ||
          (item.leavePolicyId
            ? leaveNameById.get(item.leavePolicyId) || item.leavePolicyId
            : defaultLeavePolicy
              ? `${getAssignmentLeavePolicyName(defaultLeavePolicy)} (default)`
              : 'Default leave policy unavailable'),
        effective: formatRange(item.effectiveFrom, item.effectiveTo),
        priority: item.priority,
        status: item.isActive ? 'Active' : 'Inactive',
        reason: item.assignmentReason || '-',
      };
    });
  }, [assignments?.items, attendance, defaultLeavePolicy, employeeOptions, leavePolicies, payroll]);

  return {
    calendars,
    payroll,
    attendance,
    leavePolicies,
    visibleCalendars,
    visiblePayroll,
    visibleAttendance,
    archivedCalendarCount,
    archivedPayrollCount,
    archivedAttendanceCount,
    activeCalendars,
    activePayroll,
    activeAttendance,
    activeLeavePolicies,
    assignments,
    assignmentRows,
    assignmentListArgs,
    assignmentTableProps,
    assignmentPage,
    setAssignmentPage,
    assignmentTotal: assignments?.totalCount || 0,
    employeeOptions,
    employeeLookupSearch,
    setEmployeeLookupSearch,
    employeeSearchLoading,
    groupOptions,

    defaultPayroll,
    defaultAttendancePolicy,
    defaultLeavePolicy,
    leaveSetupState,
    payrollSetupState,
    attendanceSetupState,
    canOpenLeavePolicies,
    canOpenPayrollPolicies,
    canOpenAttendancePolicies,

    isLoading:
      calendarsLoading ||
      payrollLoading ||
      attendanceLoading ||
      leavePoliciesLoading ||
      assignmentsLoading ||
      lookupsLoading,
    calendarsLoading,
    payrollLoading,
    attendanceLoading,
    leavePoliciesLoading,
    assignmentsLoading,
    refreshSetupConfiguration: async () => {
      await Promise.all([refetchCalendars(), refetchPayroll(), refetchAttendance()]);
    },
    calendarsError,
    refetchCalendars,
    payrollError,
    attendanceError,
    leavePoliciesError,
    assignmentsError,
    refetchAssignments,

    policyArchiveView,
    setPolicyArchiveView,
    holidayFilters,
    setHolidayFilters,
    holidayImpact,
    holidayImpactLoading,
    holidayImpactError,
  } as const;
}
