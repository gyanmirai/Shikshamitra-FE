'use client';

import type { RootState } from 'src/redux/store';
import type { HrPolicyAssignment } from 'src/redux/hr/hr-policy-api';

import { useSelector } from 'react-redux';
import { useTheme } from '@mui/material/styles';
import { useSearchParams } from 'next/navigation';
import { hrPermissions } from 'src/constants/hr-menus';
import { useMemo, useState, useCallback } from 'react';
import { hasGrantedPermission } from 'src/utils/permissions';
import { useGetWorkCalendarPolicyQuery } from 'src/redux/hr/hr-policy-api';

import { usePolicyAudit } from './use-policy-audit';
import { usePolicyImpact } from './use-policy-impact';
import { usePolicyDrafts } from './use-policy-drafts';
import { usePolicyCatalog } from './use-policy-catalog';
import { toDateInput } from '../hr-policy-workspace-utils';
import { useWorkCalendarDraft } from './use-work-calendar-draft';
import { usePolicySaveCommands } from './use-policy-save-commands';
import { usePolicyVersionWorkflow } from './use-policy-version-workflow';
import { defaultAssignmentForm } from '../hr-policy-workspace.constants';
import { usePolicyAssignmentEditor } from './use-policy-assignment-editor';
import { usePolicyLifecycleCommands } from './use-policy-lifecycle-commands';
import { usePolicyAssignmentCommands } from './use-policy-assignment-commands';

import type { AttendanceNumericField } from '../hr-policy-ui-utils';
import type {
  DrawerState,
  WorkspaceTab,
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
  const { currentYear, academicYearReady } = useSelector((state: RootState) => state.globalState);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const academicYearId = currentYear?.id;

  const [tab, setTab] = useState<WorkspaceTab>(() => resolveInitialTab(tabs, focus, queryTab));

  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [formError, setFormError] = useState('');

  const calendarDraft = useWorkCalendarDraft({ currentYear, tab, setDrawer, setFormError });
  const { calendarForm, openCalendarDrawer } = calendarDraft;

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

  const audit = usePolicyAudit();

  const catalog = usePolicyCatalog({
    academicYearId,
    tab,
    embedded,
    drawer,
    assignmentSearch,
    permissions,
  });
  const { activeCalendars, defaultAttendancePolicy, defaultPayroll, defaultLeavePolicy } = catalog;
  const drafts = usePolicyDrafts({
    currentYear,
    activeCalendars,
    drawer,
    setDrawer,
    setFormError,
    calendarForm,
  });
  const { openPayrollDrawer, openAttendanceDrawer } = drafts.fields;
  const draftCalendarId =
    drawer?.kind === 'payroll'
      ? drafts.fields.payrollForm.workCalendarPolicyId
      : drawer?.kind === 'attendance'
        ? drafts.fields.attendanceCalendarId
        : '';
  const offPage =
    catalog.hasMoreCalendars &&
    Boolean(draftCalendarId) &&
    !catalog.calendars.some((calendar) => calendar.id === draftCalendarId);
  const calendarDetail = useGetWorkCalendarPolicyQuery(draftCalendarId, { skip: !offPage });
  const linkedCalendar =
    offPage &&
    calendarDetail.currentData?.academicYearId === academicYearId &&
    calendarDetail.currentData?.status === 'active'
      ? calendarDetail.currentData
      : undefined;

  const drawerTransitionDuration = useMemo(
    () => ({
      enter: muiTheme.transitions.duration.enteringScreen + 100,
      exit: muiTheme.transitions.duration.leavingScreen,
    }),
    [muiTheme.transitions.duration.enteringScreen, muiTheme.transitions.duration.leavingScreen]
  );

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

  const openAssignmentDrawer = useCallback(
    (item?: HrPolicyAssignment, mode: 'edit' | 'view' = 'edit') => {
      setAssignmentSampleEmployeeId('');
      setFormError('');
      setAssignmentDateError('');
      setAssignmentConflict(null);
      setAssignmentForm(
        item
          ? {
              targetType: item.targetType as PolicyAssignmentTargetType,
              targetKey: item.targetKey,
              targetDisplayName: item.targetDisplayName || '',
              payrollPolicyName: item.payrollPolicyName,
              attendancePolicyName: item.attendancePolicyName,
              leavePolicyName: item.leavePolicyName,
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

  const saveCommands = usePolicySaveCommands({
    drafts,
    currentYear,
    drawer,
    calendarForm,
    openCalendarDrawer,
    clearDrawer,
    setFormError,
    runPolicyOperation,
    previewPolicyImpact,
    runWithImpactConfirmation,
  });
  return {
    tab,
    setTab,

    drawer,

    openAssignmentDrawer,
    closeDrawer,
    discardDrawer,

    activePolicyOperation,
    isPolicyOperationActive,

    ...catalog,
    calendars: linkedCalendar ? [...catalog.calendars, linkedCalendar] : catalog.calendars,
    activeCalendars: linkedCalendar ? [...activeCalendars, linkedCalendar] : activeCalendars,
    calendarDetailError: offPage && !calendarDetail.isFetching && !linkedCalendar,
    refetchCalendarDetail: calendarDetail.refetch,
    ...drafts.fields,
    ...saveCommands,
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

    drawerTransitionDuration,
    ...calendarDraft,
    deleteCalendarState,
    unarchiveCalendarState,
    deletePayrollState,
    unarchivePayrollState,
    payrollDefaultState,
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

    archivePolicy,
    unarchivePolicy,
    setDefaultWithImpact,
    previewPolicyRowImpact,
    academicYearId,
    waitingForYear: !academicYearId && !academicYearReady,
    currentYear,
  } as const;
}

export type HRPolicyWorkspaceContext = ReturnType<typeof useHRPolicyWorkspace>;
