'use client';

import type { RootState } from 'src/redux/store';
import type {
  PayrollPolicy,
  AttendancePolicy,
  WorkCalendarPolicy,
  HrPolicyAssignment,
  EditablePolicyStatus,
  CreateUpdatePayrollPolicy,
  CreateUpdateAttendancePolicy,
} from 'src/redux/hr/hr-policy-api';

import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { useTheme } from '@mui/material/styles';
import { useSearchParams } from 'next/navigation';
import { hrPermissions } from 'src/constants/hr-menus';
import { useMemo, useState, useCallback } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { useGetLeavePoliciesQuery } from 'src/redux/hr/leaveApi';
import { hrLeavePolicyPermissions } from 'src/constants/hr-policy-permissions';
import { hasGrantedPermission, hasNavigationPermission } from 'src/utils/permissions';
import {
  isPayrollPolicyUnchanged,
  filterPoliciesByArchiveView,
  isAttendancePolicyUnchanged,
  isWorkCalendarPolicyUnchanged,
} from 'src/screens/hr/policies/hr-policy-change-utils';
import {
  attendanceNumericRules,
  clampNumericPolicyInput,
  normalizeEditableDefault,
  getNumericPolicyInputError,
  sanitizeNumericPolicyInput,
  isAttendanceThresholdOrderValid,
  getAttendanceOvertimeValidationError,
} from 'src/screens/hr/policies/hr-policy-ui-utils';
import {
  useGetPayrollPoliciesQuery,
  useClonePayrollPolicyMutation,
  useGetAttendancePoliciesQuery,
  useCreatePayrollPolicyMutation,
  useGetWorkCalendarPoliciesQuery,
  useCloneAttendancePolicyMutation,
  useCreateAttendancePolicyMutation,
  useCloneWorkCalendarPolicyMutation,
  useCreateWorkCalendarPolicyMutation,
  useGetPolicyHolidayImpactPreviewQuery,
  useCreatePayrollPolicyWithTokenMutation,
  useUpdatePayrollPolicyWithTokenMutation,
  useCreateAttendancePolicyWithTokenMutation,
  useUpdateAttendancePolicyWithTokenMutation,
  useUpdateWorkCalendarPolicyWithTokenMutation,
} from 'src/redux/hr/hr-policy-api';

import { usePolicyAudit } from './use-policy-audit';
import { usePolicyImpact } from './use-policy-impact';
import { useWorkCalendarDraft } from './use-work-calendar-draft';
import { usePolicyAssignmentData } from './use-policy-assignment-data';
import { usePolicyVersionWorkflow } from './use-policy-version-workflow';
import { usePolicyAssignmentEditor } from './use-policy-assignment-editor';
import { usePolicyLifecycleCommands } from './use-policy-lifecycle-commands';
import { usePolicyAssignmentCommands } from './use-policy-assignment-commands';
import { buildCalendarPayload, getCalendarValidationError } from './work-calendar-draft';
import {
  defaultPayrollForm,
  defaultAttendanceForm,
  defaultAssignmentForm,
  ATTENDANCE_ADVANCED_KEYS,
} from '../hr-policy-workspace.constants';
import {
  getItems,
  toDateInput,
  formatRange,
  optionLabel,
  numberOrNull,
  getErrorMessage,
  buildManualMonthDaysMap,
  getLookupOrganizationNames,
  getAcademicYearMonthRanges,
  getDefaultPolicySetupState,
  buildManualMonthDaysPayload,
  payrollManualMonthDaysToMap,
  selectSingleActiveDefaultPolicy,
  normalizePayrollDayCalculationType,
} from '../hr-policy-workspace-utils';

import type { AttendanceNumericField } from '../hr-policy-ui-utils';
import type {
  DrawerKind,
  DrawerState,
  PayrollForm,
  WorkspaceTab,
  AttendanceForm,
  PolicyArchiveView,
  AssignmentTableRow,
  PolicyAssignmentTargetType,
} from '../types/hr-policy-workspace.types';

export type { AttendanceNumericField };

function findTab(
  tabs: Array<{ value: WorkspaceTab; disabled?: boolean }>,
  value?: WorkspaceTab | null
) {
  return tabs.find((item) => item.value === value);
}

function isDisabledTab(
  tabs: Array<{ value: WorkspaceTab; disabled?: boolean }>,
  value?: WorkspaceTab | null
) {
  return Boolean(findTab(tabs, value)?.disabled);
}

function resolveInitialTab(
  tabs: Array<{ value: WorkspaceTab; disabled?: boolean }>,
  focus?: WorkspaceTab,
  queryTab?: WorkspaceTab | null
): WorkspaceTab {
  if (focus && findTab(tabs, focus) && !isDisabledTab(tabs, focus)) return focus;
  if (queryTab && findTab(tabs, queryTab) && !isDisabledTab(tabs, queryTab)) return queryTab;
  return 'calendars';
}

function hasCustomAttendanceAdvancedSettings(form: AttendanceForm): boolean {
  const defaults = defaultAttendanceForm(form.workCalendarPolicyId);
  return ATTENDANCE_ADVANCED_KEYS.some((key) => form[key] !== defaults[key]);
}

function toEditablePolicyStatus(status?: string): EditablePolicyStatus {
  return status === 'active' ? 'active' : 'draft';
}

function getLeavePolicyName(item: any): string {
  return item?.policyTitle || item?.name || item?.title || item?.id || '-';
}

function isActiveLeavePolicy(item: any): boolean {
  return String(item?.status || '').toLowerCase() === 'active' || item?.isActive === true;
}

export function useHRPolicyWorkspace({
  focus,
  tabs,
  embedded = false,
}: {
  focus?: WorkspaceTab;
  tabs: Array<{ value: WorkspaceTab; label: string; icon: string; disabled?: boolean }>;
  embedded?: boolean;
}) {
  const muiTheme = useTheme();
  const searchParams = useSearchParams();
  const queryTab = searchParams.get('tab') as WorkspaceTab | null;
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const academicYearId = currentYear?.id;

  const [tab, setTab] = useState<WorkspaceTab>(() => resolveInitialTab(tabs, focus, queryTab));

  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [formError, setFormError] = useState('');

  const calendarDraft = useWorkCalendarDraft({ currentYear, tab, setDrawer, setFormError });
  const { calendarForm, openCalendarDrawer } = calendarDraft;

  const [payrollForm, setPayrollForm] = useState<PayrollForm>(defaultPayrollForm());

  const [attendanceForm, setAttendanceForm] = useState<AttendanceForm>(defaultAttendanceForm());
  const [attendanceAdvancedMode, setAttendanceAdvancedMode] = useState(false);

  const canPreviewImpact = hasGrantedPermission(
    permissions,
    hrPermissions.policyActions.previewImpact
  );
  const assignmentEditor = usePolicyAssignmentEditor({
    academicYearId,
    yearStartDate: currentYear?.startDate,
    drawer,
    canPreviewImpact,
  });
  const {
    assignmentForm,
    assignmentSearch,
    setAssignmentForm,
    setAssignmentSampleEmployeeId,
    setAssignmentDateError,
    setAssignmentConflict,
  } = assignmentEditor;
  const [policyArchiveView, setPolicyArchiveView] = useState<Record<DrawerKind, PolicyArchiveView>>(
    { calendar: 'current', payroll: 'current', attendance: 'current', assignment: 'current' }
  );

  const {
    activePolicyOperation,
    isPolicyOperationActive,
    runPolicyOperation,
    impactDrawerOpen,
    impactPreview,
    impactPreviewError,
    pendingImpactAction,
    previewPolicyImpact,
    previewPolicyImpactState,
    openImpactDrawerLoading,
    closeImpactDrawer,
    confirmPendingImpactAction,
    previewPolicyRowImpact,
    runWithImpactConfirmation,
    setImpactPreview,
    setImpactPreviewError,
  } = usePolicyImpact();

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
  const audit = usePolicyAudit();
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

  const [createWorkCalendarPolicy, createCalendarState] = useCreateWorkCalendarPolicyMutation();
  const [updateWorkCalendarPolicyWithToken, updateCalendarState] =
    useUpdateWorkCalendarPolicyWithTokenMutation();
  const [cloneWorkCalendarPolicy, cloneCalendarState] = useCloneWorkCalendarPolicyMutation();

  const [createPayrollPolicy, createPayrollState] = useCreatePayrollPolicyMutation();
  const [createPayrollPolicyWithToken] = useCreatePayrollPolicyWithTokenMutation();
  const [updatePayrollPolicyWithToken, updatePayrollState] =
    useUpdatePayrollPolicyWithTokenMutation();
  const [clonePayrollPolicy, clonePayrollState] = useClonePayrollPolicyMutation();

  const [createAttendancePolicy, createAttendanceState] = useCreateAttendancePolicyMutation();
  const [createAttendancePolicyWithToken] = useCreateAttendancePolicyWithTokenMutation();
  const [updateAttendancePolicyWithToken, updateAttendanceState] =
    useUpdateAttendancePolicyWithTokenMutation();
  const [cloneAttendancePolicy, cloneAttendanceState] = useCloneAttendancePolicyMutation();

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
  const attendanceCalendarId =
    attendanceForm.workCalendarPolicyId ||
    (drawer?.kind === 'attendance' && drawer.mode === 'create' ? activeCalendars[0]?.id || '' : '');
  const activePayroll = payroll.filter((item) => item.status === 'active');
  const activeAttendance = attendance.filter((item) => item.status === 'active');
  const activeLeavePolicies = leavePolicies.filter(isActiveLeavePolicy);

  const drawerTransitionDuration = useMemo(
    () => ({
      enter: muiTheme.transitions.duration.enteringScreen + 100,
      exit: muiTheme.transitions.duration.leavingScreen,
    }),
    [muiTheme.transitions.duration.enteringScreen, muiTheme.transitions.duration.leavingScreen]
  );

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
    const leaveNameById = new Map(leavePolicies.map((item) => [item.id, getLeavePolicyName(item)]));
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
              ? `${getLeavePolicyName(defaultLeavePolicy)} (default)`
              : 'Default leave policy unavailable'),
        effective: formatRange(item.effectiveFrom, item.effectiveTo),
        priority: item.priority,
        status: item.isActive ? 'Active' : 'Inactive',
        reason: item.assignmentReason || '-',
      };
    });
  }, [assignments?.items, attendance, defaultLeavePolicy, employeeOptions, leavePolicies, payroll]);

  const canCreatePolicy = hasGrantedPermission(permissions, hrPermissions.policyActions.create);
  const canEditPolicy = hasGrantedPermission(permissions, hrPermissions.policyActions.edit);
  const canArchivePolicy = hasGrantedPermission(permissions, hrPermissions.policyActions.archive);
  const canSetDefaultPolicy = hasGrantedPermission(
    permissions,
    hrPermissions.policyActions.setDefault
  );
  const canAssignPolicy = hasGrantedPermission(permissions, hrPermissions.policyActions.assign);
  const canClonePolicy = hasGrantedPermission(permissions, hrPermissions.policyActions.clone);
  const canOpenPayrollWorkbench = hasGrantedPermission(
    permissions,
    `${hrPermissions.payroll.runPayroll}.View`
  );
  const canOpenAttendanceRegister = hasGrantedPermission(
    permissions,
    `${hrPermissions.attendance.attendanceTracking}.View`
  );
  const canViewAudit = hasGrantedPermission(permissions, hrPermissions.policyActions.viewAudit);

  const buildPayrollPayload = useCallback((): CreateUpdatePayrollPolicy | null => {
    if (!academicYearId) return null;
    const dayCalculationType = normalizePayrollDayCalculationType(payrollForm.dayCalculationType);
    const manualMonthDaysResult = buildManualMonthDaysPayload({
      academicYearStart: currentYear?.startDate,
      academicYearEnd: currentYear?.endDate,
      manualMonthDays: payrollForm.manualMonthDays,
    });
    return {
      academicYearId,
      workCalendarPolicyId: payrollForm.workCalendarPolicyId,
      name: payrollForm.name.trim(),
      status: payrollForm.status,
      isDefault: normalizeEditableDefault(payrollForm.status, payrollForm.isDefault),
      dayCalculationType,
      manualDays: null,
      manualMonthDays: dayCalculationType === 'manual-days' ? manualMonthDaysResult.items : [],
      saturdayWorkPolicy: payrollForm.saturdayWorkPolicy,
      holidayOverrides: (drawer?.item as PayrollPolicy | undefined)?.holidayOverrides || [],
    };
  }, [academicYearId, currentYear, drawer?.item, payrollForm]);

  const buildAttendancePayload = useCallback((): CreateUpdateAttendancePolicy | null => {
    if (!academicYearId) return null;
    const formToSave = attendanceForm;
    const penaltyDeductionAmount =
      formToSave.penaltyType === 'salary_deduction'
        ? numberOrNull(formToSave.penaltyDeductionAmount)
        : null;
    return {
      academicYearId,
      workCalendarPolicyId: attendanceCalendarId,
      name: formToSave.name.trim(),
      status: formToSave.status,
      isDefault: normalizeEditableDefault(formToSave.status, formToSave.isDefault),
      captureMode: formToSave.captureMode,
      fullDayThresholdPercentage: Number(formToSave.fullDayThresholdPercentage),
      halfDayThresholdPercentage: Number(formToSave.halfDayThresholdPercentage),
      absentThresholdPercentage: Number(formToSave.absentThresholdPercentage),
      missingPunchBehavior: formToSave.missingPunchBehavior,
      manualCorrectionAllowed: formToSave.manualCorrectionAllowed,
      graceTime: Number(formToSave.graceTime || 0),
      maxLateAllowedPerMonth: Number(formToSave.maxLateAllowedPerMonth || 0),
      penaltyType: formToSave.penaltyType,
      penaltyCountThreshold: Number(formToSave.penaltyCountThreshold || 0),
      penaltyDeductionAmount,
      earlyExitEnabled: formToSave.earlyExitEnabled,
      earlyExitGraceTime: Number(formToSave.earlyExitGraceTime || 0),
      overtimeEnabled: formToSave.overtimeEnabled,
      overtimeRate: formToSave.overtimeEnabled ? formToSave.overtimeRate || 'flat' : null,
      minOvertimeMinutes: numberOrNull(formToSave.minOvertimeMinutes),
      holidayWorkBehavior: formToSave.holidayWorkBehavior,
      payrollPreviewEnabled: formToSave.payrollPreviewEnabled,
    };
  }, [academicYearId, attendanceCalendarId, attendanceForm]);

  // --- Diff checks ----------------------------------------------------------
  // Memoization Justification: avoid mapping every holiday when unrelated drawers change.
  const calendarPayload = useMemo(
    () => buildCalendarPayload(calendarForm, academicYearId),
    [calendarForm, academicYearId]
  );
  const payrollPayload = buildPayrollPayload();
  const attendancePayload = buildAttendancePayload();

  const currentCalendarUnchanged = Boolean(
    drawer?.kind === 'calendar' &&
    drawer.mode === 'edit' &&
    drawer.item &&
    calendarPayload &&
    isWorkCalendarPolicyUnchanged(drawer.item as WorkCalendarPolicy, calendarPayload)
  );
  const currentPayrollUnchanged = Boolean(
    drawer?.kind === 'payroll' &&
    drawer.mode === 'edit' &&
    drawer.item &&
    payrollPayload &&
    isPayrollPolicyUnchanged(drawer.item as PayrollPolicy, payrollPayload)
  );
  const currentAttendanceUnchanged = Boolean(
    drawer?.kind === 'attendance' &&
    drawer.mode === 'edit' &&
    drawer.item &&
    attendancePayload &&
    isAttendancePolicyUnchanged(drawer.item as AttendancePolicy, attendancePayload)
  );

  const clearDrawer = useCallback(() => {
    setDrawer(null);
    setFormError('');
    setAssignmentDateError('');
    setAssignmentConflict(null);
  }, [setAssignmentDateError, setAssignmentConflict]);

  const discardDrawer = useCallback(() => {
    if (isPolicyOperationActive) return false;
    clearDrawer();
    return true;
  }, [clearDrawer, isPolicyOperationActive]);
  const closeDrawer = useCallback(() => {
    discardDrawer();
  }, [discardDrawer]);

  const openPayrollDrawer = useCallback(
    (item?: PayrollPolicy) => {
      setFormError('');
      const existingManualMonthDays = item
        ? buildManualMonthDaysMap({
            academicYearStart: currentYear?.startDate,
            academicYearEnd: currentYear?.endDate,
            existing: payrollManualMonthDaysToMap(item.manualMonthDays || []),
            fallbackDays: item.manualDays,
          })
        : {};
      setPayrollForm(
        item
          ? {
              name: item.name,
              status: toEditablePolicyStatus(item.status),
              workCalendarPolicyId: item.workCalendarPolicyId,
              isDefault: item.isDefault,
              dayCalculationType: normalizePayrollDayCalculationType(item.dayCalculationType),
              manualMonthDays: existingManualMonthDays,
              saturdayWorkPolicy: item.saturdayWorkPolicy,
            }
          : defaultPayrollForm(activeCalendars[0]?.id || '')
      );
      setDrawer({ kind: 'payroll', mode: item ? 'edit' : 'create', item });
    },
    [activeCalendars, currentYear]
  );

  const openAttendanceDrawer = useCallback((item?: AttendancePolicy) => {
    setFormError('');
    const nextForm = item
      ? {
          name: item.name,
          status: toEditablePolicyStatus(item.status),
          workCalendarPolicyId: item.workCalendarPolicyId,
          isDefault: item.isDefault,
          captureMode: item.captureMode || 'integrated',
          fullDayThresholdPercentage: String(item.fullDayThresholdPercentage),
          halfDayThresholdPercentage: String(item.halfDayThresholdPercentage),
          absentThresholdPercentage: String(item.absentThresholdPercentage),
          missingPunchBehavior: item.missingPunchBehavior,
          manualCorrectionAllowed: item.manualCorrectionAllowed,
          graceTime: String(item.graceTime),
          maxLateAllowedPerMonth: String(item.maxLateAllowedPerMonth),
          penaltyType: item.penaltyType,
          penaltyCountThreshold: String(item.penaltyCountThreshold),
          penaltyDeductionAmount:
            item.penaltyDeductionAmount == null ? '' : String(item.penaltyDeductionAmount),
          earlyExitEnabled: item.earlyExitEnabled,
          earlyExitGraceTime: String(item.earlyExitGraceTime),
          overtimeEnabled: item.overtimeEnabled,
          overtimeRate: item.overtimeRate || '',
          minOvertimeMinutes:
            item.minOvertimeMinutes == null ? '' : String(item.minOvertimeMinutes),
          holidayWorkBehavior: item.holidayWorkBehavior,
          payrollPreviewEnabled: item.payrollPreviewEnabled,
        }
      : defaultAttendanceForm('');
    setAttendanceForm(nextForm);
    setAttendanceAdvancedMode(item ? hasCustomAttendanceAdvancedSettings(nextForm) : false);
    setDrawer({ kind: 'attendance', mode: item ? 'edit' : 'create', item });
  }, []);

  const openAssignmentDrawer = useCallback(
    (item?: HrPolicyAssignment, mode: 'edit' | 'view' = 'edit') => {
      setAssignmentSampleEmployeeId('');
      setFormError('');
      setAssignmentDateError('');
      setAssignmentConflict(null);
      setEmployeeLookupSearch(item?.targetType === 'employee' ? item.targetDisplayName || '' : '');
      setAssignmentForm(
        item
          ? {
              targetType: item.targetType as PolicyAssignmentTargetType,
              targetKey: item.targetKey,
              targetDisplayName: item.targetDisplayName || '',
              payrollPolicyId: item.payrollPolicyId,
              attendancePolicyId: item.attendancePolicyId,
              leavePolicyId: item.leavePolicyId || '',
              effectiveFrom: toDateInput(item.effectiveFrom),
              effectiveTo: toDateInput(item.effectiveTo),
              priority: String(item.priority ?? 0),
              assignmentReason: item.assignmentReason || '',
              isActive: item.isActive,
            }
          : {
              ...defaultAssignmentForm(currentYear?.startDate),
              payrollPolicyId: defaultPayroll?.id || '',
              attendancePolicyId: defaultAttendancePolicy?.id || '',
              leavePolicyId: defaultLeavePolicy?.id || '',
            }
      );
      setDrawer({ kind: 'assignment', mode: item ? mode : 'create', item });
    },
    [
      currentYear,
      defaultAttendancePolicy?.id,
      defaultLeavePolicy?.id,
      defaultPayroll?.id,
      setEmployeeLookupSearch,
      setAssignmentConflict,
      setAssignmentDateError,
      setAssignmentForm,
      setAssignmentSampleEmployeeId,
    ]
  );

  const {
    deleteCalendarState,
    unarchiveCalendarState,
    deletePayrollState,
    unarchivePayrollState,
    deleteAttendanceState,
    unarchiveAttendanceState,
    payrollDefaultState,
    attendanceDefaultState,
    archivePolicy,
    unarchivePolicy,
    setDefaultWithImpact,
  } = usePolicyLifecycleCommands({
    openImpactDrawerLoading,
    previewPolicyImpact,
    runPolicyOperation,
    runWithImpactConfirmation,
    setImpactPreviewError,
  });

  const versionWorkflow = usePolicyVersionWorkflow({
    academicYearId,
    permissions,
    openCalendarDrawer,
    openPayrollDrawer,
    openAttendanceDrawer,
    runPolicyOperation,
  });
  const assignmentCommands = usePolicyAssignmentCommands({
    academicYearId,
    defaultLeavePolicyId: defaultLeavePolicy?.id,
    drawer,
    assignmentForm,
    clearDrawer,
    setFormError,
    setAssignmentDateError,
    setAssignmentConflict,
    openImpactDrawerLoading,
    setImpactPreview,
    setImpactPreviewError,
    runPolicyOperation,
    runWithImpactConfirmation,
  });

  const clonePolicy = useCallback(
    async (
      type: 'calendar' | 'payroll' | 'attendance',
      item: WorkCalendarPolicy | PayrollPolicy | AttendancePolicy
    ) => {
      await runPolicyOperation(
        {
          key: 'clone-policy',
          title: 'Cloning policy',
          message: 'Preparing a draft copy for editing...',
        },
        async () => {
          try {
            if (type === 'calendar') {
              const cloned = await cloneWorkCalendarPolicy({
                id: item.id,
                name: `${item.name} Copy`,
              }).unwrap();
              openCalendarDrawer(cloned);
            } else if (type === 'payroll') {
              const cloned = await clonePayrollPolicy({
                id: item.id,
                name: `${item.name} Copy`,
              }).unwrap();
              openPayrollDrawer(cloned);
            } else {
              const cloned = await cloneAttendancePolicy({
                id: item.id,
                name: `${item.name} Copy`,
              }).unwrap();
              openAttendanceDrawer(cloned);
            }
            shikshaMitraToast.success({
              message: 'Draft copy created - review and save when ready',
            });
          } catch (error) {
            shikshaMitraToast.error({ message: getErrorMessage(error, 'Could not clone policy.') });
          }
        }
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      cloneAttendancePolicy,
      clonePayrollPolicy,
      cloneWorkCalendarPolicy,
      openAttendanceDrawer,
      openCalendarDrawer,
      openPayrollDrawer,
    ]
  );

  const saveCalendar = useCallback(async () => {
    const errorMessage = getCalendarValidationError(calendarForm, currentYear);
    if (errorMessage) {
      setFormError(errorMessage);
      return;
    }
    const body = calendarPayload;
    if (!body || !academicYearId) return;

    await runPolicyOperation(
      {
        key: 'save-calendar',
        title: drawer?.mode === 'edit' ? 'Saving work calendar' : 'Creating work calendar',
        message:
          drawer?.mode === 'edit'
            ? 'Checking impact and saving the work calendar...'
            : 'Saving the new work calendar...',
      },
      async () => {
        try {
          if (drawer?.mode === 'edit' && drawer.item?.id) {
            const preview = await previewPolicyImpact({
              policyType: 'work_calendar',
              policyId: drawer.item.id,
              academicYearId,
              action: 'update',
              workCalendarPolicy: body,
            }).unwrap();
            await runWithImpactConfirmation(preview, 'Save work calendar', async (token) => {
              await updateWorkCalendarPolicyWithToken({
                id: drawer.item!.id,
                body,
                token,
              }).unwrap();
              shikshaMitraToast.success({ message: 'Work calendar updated successfully' });
              clearDrawer();
            });
          } else {
            await createWorkCalendarPolicy(body).unwrap();
            shikshaMitraToast.success({ message: 'Work calendar created successfully' });
            clearDrawer();
          }
        } catch (error) {
          setFormError(getErrorMessage(error, 'Could not save work calendar policy.'));
        }
      }
    );
  }, [
    academicYearId,
    calendarPayload,
    calendarForm,
    clearDrawer,
    currentYear,
    runPolicyOperation,
    createWorkCalendarPolicy,
    drawer,
    previewPolicyImpact,
    runWithImpactConfirmation,
    updateWorkCalendarPolicyWithToken,
  ]);

  const savePayroll = useCallback(async () => {
    if (!academicYearId || !payrollForm.name.trim() || !payrollForm.workCalendarPolicyId) {
      setFormError('Name and active work calendar are required.');
      return;
    }
    const dayCalculationType = normalizePayrollDayCalculationType(payrollForm.dayCalculationType);
    const isManualDays = dayCalculationType === 'manual-days';
    const manualMonthDaysResult = buildManualMonthDaysPayload({
      academicYearStart: currentYear?.startDate,
      academicYearEnd: currentYear?.endDate,
      manualMonthDays: payrollForm.manualMonthDays,
    });
    if (isManualDays) {
      if (getAcademicYearMonthRanges(currentYear?.startDate, currentYear?.endDate).length === 0) {
        setFormError('Manual Days mode requires an academic year with valid start and end dates.');
        return;
      }
      if (manualMonthDaysResult.error) {
        setFormError(manualMonthDaysResult.error);
        return;
      }
    }
    const body = buildPayrollPayload();
    if (!body) return;
    await runPolicyOperation(
      {
        key: 'save-payroll',
        title: drawer?.mode === 'edit' ? 'Saving payroll policy' : 'Creating payroll policy',
        message:
          drawer?.mode === 'edit'
            ? 'Checking impact and saving the payroll policy...'
            : 'Saving the new payroll policy...',
      },
      async () => {
        try {
          if (drawer?.mode === 'edit' && drawer.item?.id) {
            const preview = await previewPolicyImpact({
              policyType: 'payroll',
              policyId: drawer.item.id,
              academicYearId,
              action: 'update',
              payrollPolicy: body,
            }).unwrap();
            await runWithImpactConfirmation(preview, 'Save payroll policy', async (token) => {
              await updatePayrollPolicyWithToken({ id: drawer.item!.id, body, token }).unwrap();
              shikshaMitraToast.success({ message: 'Payroll policy updated successfully' });
              clearDrawer();
            });
          } else if (body.status === 'active' && body.isDefault) {
            const preview = await previewPolicyImpact({
              policyType: 'payroll',
              academicYearId,
              action: 'create-default',
              payrollPolicy: body,
            }).unwrap();
            await runWithImpactConfirmation(preview, 'Create payroll policy', async (token) => {
              await createPayrollPolicyWithToken({ body, token }).unwrap();
              shikshaMitraToast.success({ message: 'Payroll policy created successfully' });
              clearDrawer();
            });
          } else {
            await createPayrollPolicy(body).unwrap();
            shikshaMitraToast.success({ message: 'Payroll policy created successfully' });
            clearDrawer();
          }
        } catch (error) {
          setFormError(getErrorMessage(error, 'Could not save payroll policy.'));
        }
      }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    academicYearId,
    buildPayrollPayload,
    clearDrawer,
    createPayrollPolicy,
    createPayrollPolicyWithToken,
    currentYear,
    drawer,
    payrollForm,
    previewPolicyImpact,
    runWithImpactConfirmation,
    updatePayrollPolicyWithToken,
  ]);

  const saveAttendance = useCallback(async () => {
    const formToSave = attendanceForm;
    const body = buildAttendancePayload();
    const full = Number(formToSave.fullDayThresholdPercentage);
    const half = Number(formToSave.halfDayThresholdPercentage);
    const absent = Number(formToSave.absentThresholdPercentage);
    if (!body?.name || !body.workCalendarPolicyId) {
      setFormError('Name and active work calendar are required.');
      return;
    }
    if (!isAttendanceThresholdOrderValid(full, half, absent)) {
      setFormError('');
      return;
    }
    const overtimeValidationError = getAttendanceOvertimeValidationError({
      overtimeEnabled: formToSave.overtimeEnabled,
      overtimeRate: formToSave.overtimeRate,
      minOvertimeMinutes: formToSave.minOvertimeMinutes,
    });
    if (overtimeValidationError) {
      setFormError(overtimeValidationError);
      return;
    }
    if (
      formToSave.penaltyType === 'salary_deduction' &&
      (!numberOrNull(formToSave.penaltyDeductionAmount) ||
        Number(formToSave.penaltyDeductionAmount) <= 0)
    ) {
      setFormError('Penalty deduction amount is required when penalty action is Salary Deduction.');
      return;
    }
    const invalidRule = (Object.keys(attendanceNumericRules) as AttendanceNumericField[]).find(
      (field) => getNumericPolicyInputError(formToSave[field] || '', attendanceNumericRules[field])
    );
    if (invalidRule) {
      setFormError(
        getNumericPolicyInputError(
          formToSave[invalidRule] || '',
          attendanceNumericRules[invalidRule]
        )
      );
      return;
    }
    await runPolicyOperation(
      {
        key: 'save-attendance',
        title: drawer?.mode === 'edit' ? 'Saving attendance policy' : 'Creating attendance policy',
        message:
          drawer?.mode === 'edit'
            ? 'Checking impact and saving the attendance policy...'
            : 'Saving the new attendance policy...',
      },
      async () => {
        try {
          if (drawer?.mode === 'edit' && drawer.item?.id) {
            const preview = await previewPolicyImpact({
              policyType: 'attendance',
              policyId: drawer.item.id,
              academicYearId,
              action: 'update',
              attendancePolicy: body,
            }).unwrap();
            await runWithImpactConfirmation(preview, 'Save attendance policy', async (token) => {
              await updateAttendancePolicyWithToken({ id: drawer.item!.id, body, token }).unwrap();
              shikshaMitraToast.success({ message: 'Attendance policy updated successfully' });
              clearDrawer();
            });
          } else if (body.status === 'active' && body.isDefault) {
            const preview = await previewPolicyImpact({
              policyType: 'attendance',
              academicYearId,
              action: 'create-default',
              attendancePolicy: body,
            }).unwrap();
            await runWithImpactConfirmation(preview, 'Create attendance policy', async (token) => {
              await createAttendancePolicyWithToken({ body, token }).unwrap();
              shikshaMitraToast.success({ message: 'Attendance policy created successfully' });
              clearDrawer();
            });
          } else {
            await createAttendancePolicy(body).unwrap();
            shikshaMitraToast.success({ message: 'Attendance policy created successfully' });
            clearDrawer();
          }
        } catch (error) {
          setFormError(getErrorMessage(error, 'Could not save attendance policy.'));
        }
      }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    academicYearId,
    attendanceAdvancedMode,
    attendanceForm,
    buildAttendancePayload,
    clearDrawer,
    createAttendancePolicy,
    createAttendancePolicyWithToken,
    drawer,
    previewPolicyImpact,
    runWithImpactConfirmation,
    updateAttendancePolicyWithToken,
  ]);

  const getAttendanceNumericFieldProps = useCallback(
    (field: AttendanceNumericField) => {
      const rule = attendanceNumericRules[field];
      const value = attendanceForm[field] || '';
      const baseError = getNumericPolicyInputError(value, rule);

      let helperText = baseError || `Allowed range: ${rule.min}-${rule.max}`;
      let hasError = Boolean(baseError);

      if (
        !baseError &&
        (field === 'fullDayThresholdPercentage' ||
          field === 'halfDayThresholdPercentage' ||
          field === 'absentThresholdPercentage')
      ) {
        const full = Number(attendanceForm.fullDayThresholdPercentage || 0);
        const half = Number(attendanceForm.halfDayThresholdPercentage || 0);
        const absent = Number(attendanceForm.absentThresholdPercentage || 0);

        if (!isAttendanceThresholdOrderValid(full, half, absent)) {
          if (field === 'fullDayThresholdPercentage' && full <= half) {
            hasError = true;
            helperText = `Must be greater than half day threshold (${half}%)`;
          } else if (field === 'halfDayThresholdPercentage') {
            if (half >= full) {
              hasError = true;
              helperText = `Must be less than full day threshold (${full}%)`;
            } else if (half < absent) {
              hasError = true;
              helperText = `Must be \u2265 absent threshold (${absent}%)`;
            }
          } else if (field === 'absentThresholdPercentage' && absent > half) {
            hasError = true;
            helperText = `Must be \u2264 half day threshold (${half}%)`;
          }
        }
      }

      return {
        fullWidth: true,
        size: 'small' as const,
        value,
        error: hasError,
        helperText,
        inputProps: { inputMode: 'numeric' as const, maxLength: rule.maxLength },
        onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
          const nextValue = sanitizeNumericPolicyInput(event.target.value, rule);
          setAttendanceForm((current) => ({ ...current, [field]: nextValue }));
        },
        onBlur: () => {
          setAttendanceForm((current) => ({
            ...current,
            [field]: clampNumericPolicyInput(current[field] || '', rule),
          }));
        },
      };
    },
    [attendanceForm]
  );

  return {
    tab,
    setTab,

    drawer,

    openPayrollDrawer,
    openAttendanceDrawer,
    openAssignmentDrawer,
    closeDrawer,
    discardDrawer,

    activePolicyOperation,
    isPolicyOperationActive,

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

    canCreatePolicy,
    canEditPolicy,
    canArchivePolicy,
    canSetDefaultPolicy,
    canAssignPolicy,
    canClonePolicy,
    canPreviewImpact,
    canOpenPayrollWorkbench,
    canOpenAttendanceRegister,
    ...audit,
    canViewAudit,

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

    drawerTransitionDuration,

    ...calendarDraft,
    currentCalendarUnchanged,
    createCalendarState,
    updateCalendarState,
    cloneCalendarState,
    deleteCalendarState,
    unarchiveCalendarState,

    payrollForm,
    setPayrollForm,
    currentPayrollUnchanged,
    createPayrollState,
    updatePayrollState,
    clonePayrollState,
    deletePayrollState,
    unarchivePayrollState,
    payrollDefaultState,

    attendanceForm,
    attendanceCalendarId,
    setAttendanceForm,
    attendanceAdvancedMode,
    setAttendanceAdvancedMode,
    currentAttendanceUnchanged,
    createAttendanceState,
    updateAttendanceState,
    cloneAttendanceState,
    deleteAttendanceState,
    unarchiveAttendanceState,
    attendanceDefaultState,

    ...assignmentEditor,
    ...assignmentCommands,
    formError,
    setFormError,

    impactDrawerOpen,
    impactPreview,
    impactPreviewError,
    pendingImpactAction,
    closeImpactDrawer,
    confirmPendingImpactAction,
    previewPolicyImpactState,

    ...versionWorkflow,

    holidayFilters,
    setHolidayFilters,
    holidayImpact,
    holidayImpactLoading,
    holidayImpactError,

    saveCalendar,
    savePayroll,
    saveAttendance,
    archivePolicy,
    unarchivePolicy,
    setDefaultWithImpact,
    clonePolicy,
    previewPolicyRowImpact,

    getAttendanceNumericFieldProps,

    academicYearId,
    currentYear,
  } as const;
}

export type HRPolicyWorkspaceContext = ReturnType<typeof useHRPolicyWorkspace>;
