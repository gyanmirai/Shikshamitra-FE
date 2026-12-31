'use client';

import type { TooltipProps } from '@mui/material';
import type { RootState, AppDispatch } from 'src/redux/store';
import type { IParams } from 'src/components/customizabaleTable/types';
import type { RollNumberScope } from 'src/redux/student/onboarding/student-roll-number-batches-api';
import type {
  StudentOnboardingListInput,
  StudentSiblingParentSelection,
  StudentGuardianAccessSelection,
} from 'src/redux/student/onboarding/student-onboarding-types';

import { Label } from 'src/components/label';
import { useDispatch, useSelector } from 'react-redux';
import { shikshaMitraToast } from 'src/components/toast';
import { studentPaths } from 'src/constants/student-menu';
import { hasGrantedPermission } from 'src/utils/permissions';
import { financePermissions } from 'src/constants/finance-menu';
import { StudentFeedback } from 'src/components/student-feedback';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { useAssignmentContextsQuery } from 'src/redux/finance/studentFeeAssignment';
import { readOnboardingDashboardQueue } from 'src/utils/student-dashboard-drilldown';
import { useStudentDrawerExit } from 'src/screens/student/components/use-student-drawer-exit';
import { Box, Stack, Button, Skeleton, TextField, Typography, DialogActions } from '@mui/material';
import { renderUnsavedConfirmation } from 'src/components/confirm-dialog/render-unsaved-confirmation';
import { StudentDivisionChangeDialog } from 'src/screens/student/studentProfile/student-division-change-dialog';
import { useGetRollNumberBatchContextQuery } from 'src/redux/student/onboarding/student-roll-number-batches-api';
import {
  readAcademicFilterIds,
  academicClassFilterInput,
} from 'src/utils/student-academic-filter-query';
import {
  useGetStudentOnboardingCaseQuery,
  useGetStudentOnboardingCasesQuery,
  useActivateStudentOnboardingMutation,
  useGetStudentOnboardingFilterOptionsQuery,
  useRefreshStudentOnboardingReadinessMutation,
} from 'src/redux/student/onboarding/student-onboarding-api';

import StudentSetupTable from './student-setup-table';
import StudentSetupDrawer from './student-setup-drawer';
import { preloadStudentSetup } from './preload-student-setup';
import { useOnboardingSettings } from '../onboarding-settings-context';
import StudentRollNumberWorkspace from './student-roll-number-workspace';
import { useStudentSetupAssignment } from './use-student-setup-assignment';
import StudentSetupAssignmentToolbar from './student-setup-assignment-toolbar';
import StudentIdentifierLockControls from './student-identifier-lock-controls';
import { type StudentSetupView, parseStudentSetupView } from './student-setup-view';
import StudentOnboardingOperationDialog from './student-onboarding-operation-dialog';
import StudentSetupAutoAssignmentDialog from './student-setup-auto-assignment-dialog';
import StudentSetupTaskNavigation, { StudentSetupTaskPanel } from './student-setup-task-navigation';
import StudentQuickSetupPage, { type StudentQuickSetupPageState } from './student-quick-setup-page';
import {
  getOnboardingErrorMessage,
  getOnboardingDivisionFullWarning,
} from './student-onboarding-messages';
import {
  getStudentSetupRollAutoTargets,
  getStudentSetupAssignmentValue,
} from './student-setup-assignment-model';
import {
  type ReadinessFilters,
  StudentSetupMoreFilters,
  StudentSetupFilterChips,
} from './student-setup-readiness-filters';
import {
  mapOnboardingCaseToItem,
  type StudentOnboardingItem,
  withCurrentEnrollmentPlacement,
} from './student-onboarding-model';
import {
  ALL_DIVISIONS,
  StudentSetupFilters,
  UNASSIGNED_DIVISION,
  resolveStudentSetupAcademicScope,
} from './student-setup-academic-filters';
import {
  studentSetupSortFields,
  studentSetupStatusOptions,
  activeStudentSetupStatuses,
  cancelledStudentSetupStatus,
} from './student-setup-worklist-config';

import type { StudentAssignmentType } from './student-onboarding-operation-dialog';

const studentSetupTooltip = (
  <Box sx={{ p: 1.5, maxWidth: 340 }}>
    <Typography variant="subtitle2" fontWeight={700} gutterBottom>
      Student setup
    </Typography>
    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
      Check what is pending for each student: class and division, GR and roll numbers, documents,
      and app login.
    </Typography>
    <Typography variant="caption" fontWeight={700} color="text.primary">
      Recommended flow
    </Typography>
    <Box component="ol" sx={{ m: 0, pl: 2, '& li': { mt: 0.25 } }}>
      <Typography component="li" variant="caption" color="text.secondary">
        Choose a task view to focus the worklist.
      </Typography>
      <Typography component="li" variant="caption" color="text.secondary">
        Use academic filters to narrow the student group.
      </Typography>
      <Typography component="li" variant="caption" color="text.secondary">
        Use the next-step button to finish pending work, or open the student to review their setup.
      </Typography>
    </Box>
  </Box>
);

function writeStudentSetupAcademicScope(
  params: URLSearchParams,
  scope: ReturnType<typeof resolveStudentSetupAcademicScope>
) {
  Object.entries(scope).forEach(([key, value]) => {
    if (value) params.set(key, value);
    else params.delete(key);
  });
}

const textFilterOperators = ['contains', 'equals', 'startsWith', 'endsWith'] as const;
const numberFilterOperators = ['equals', 'greaterThan', 'lessThan', 'between'] as const;

function getTextFilterOperator(value: string | null) {
  return textFilterOperators.find((operator) => operator === value) ?? 'contains';
}

function getNumberFilterOperator(value: string | null) {
  return numberFilterOperators.find((operator) => operator === value) ?? 'equals';
}

type StudentSetupAssignmentView = Exclude<StudentSetupView, 'readiness'>;

const assignmentViewMeta: Record<StudentSetupAssignmentView, { title: string }> = {
  fees: { title: 'Fee structure confirmation' },
  credentials: { title: 'App login' },
  'gr-number': { title: 'GR Number' },
  'roll-number': { title: 'Roll Number' },
  division: { title: 'Division' },
};

export default function StudentSetupScreen() {
  const drawerExit = useStudentDrawerExit();
  const { reopen: reopenSetupDrawer } = drawerExit;
  const caseDrawerReturnFocus = useRef<HTMLElement | null>(null);
  const dispatch = useDispatch<AppDispatch>();
  const [drawerTaskView, setDrawerTaskView] = useState<StudentSetupView | null>(null);
  const [caseDrawer, setCaseDrawer] = useState<'details' | 'fees' | null>(null);
  const [quickSetupState, setQuickSetupState] = useState<StudentQuickSetupPageState>({
    dirty: false,
    busy: false,
  });
  const selectedSnapshot = useRef<StudentOnboardingItem | null>(null);
  const setupReturnFocus = useRef<HTMLElement | null>(null);
  const setupWasOpen = useRef(false);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const dashboardQueue = readOnboardingDashboardQueue(searchParams.get('dashboard'));
  const dashboardActivity =
    searchParams.get('dashboardActivity') === 'setupCompleted' ? 'setupCompleted' : undefined;
  const activityFrom = dashboardActivity
    ? searchParams.get('activityFrom') || undefined
    : undefined;
  const activityTo = dashboardActivity ? searchParams.get('activityTo') || undefined : undefined;
  const dashboardScope = Boolean(dashboardQueue || dashboardActivity);
  const academicYearId = dashboardScope
    ? searchParams.get('year') || currentYear?.id
    : currentYear?.id;
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canManageOnboarding = hasGrantedPermission(permissions, 'Students.Onboarding.Add');
  const canRequestRecordChange =
    hasGrantedPermission(permissions, 'Students.Records.Changes.View') &&
    hasGrantedPermission(permissions, 'Students.Records.Changes.Add');
  const canCancelOnboarding = hasGrantedPermission(permissions, 'Students.Onboarding.Add');
  const { settings } = useOnboardingSettings();
  const activeView = parseStudentSetupView(searchParams.get('view') || dashboardQueue || null);
  const focusedCaseId = searchParams.get('case');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(focusedCaseId);
  const [enrolledDivisionChange, setEnrolledDivisionChange] = useState<{
    studentId: string;
    academicYearId: string;
  } | null>(null);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [feeConfirmationErrors, setFeeConfirmationErrors] = useState<Record<string, true>>({});
  const updateFeeConfirmationError = useCallback((id: string, hasError: boolean) => {
    setFeeConfirmationErrors((current) => {
      if (Boolean(current[id]) === hasError) return current;
      const next = { ...current };
      if (hasError) next[id] = true;
      else delete next[id];
      return next;
    });
  }, []);
  const [grAutoDraft, setGrAutoDraft] = useState<{
    contextKey: string;
    students: StudentOnboardingItem[];
  } | null>(null);
  const [correctionContext, setCorrectionContext] = useState<string | null>(null);
  const [autoAssignment, setAutoAssignment] = useState<{
    type: StudentAssignmentType;
    students: StudentOnboardingItem[];
  } | null>(null);
  const [lockInteraction, setLockInteraction] = useState(false);
  const [rollWorkspace, setRollWorkspace] = useState<{
    scope: RollNumberScope;
    caseIds?: string[];
    batchId?: string;
  } | null>(null);
  const navigationRef = useRef<(action: () => void) => void>((action) => action());
  const navigate = useCallback((action: () => void) => navigationRef.current(action), []);
  const [assignmentRequest, setAssignmentRequest] = useState<{
    type: StudentAssignmentType;
    studentIds: string[];
  } | null>(null);
  const [showFilterAlert, setShowFilterAlert] = useState(true);
  const filterOptionsQuery = useGetStudentOnboardingFilterOptionsQuery(academicYearId ?? '', {
    skip: !academicYearId,
  });
  const taskFilters = activeView !== 'readiness' && !dashboardScope;
  const showUnassigned =
    !dashboardScope && ['readiness', 'gr-number', 'roll-number'].includes(activeView);
  const options = filterOptionsQuery.currentData;
  const scope = dashboardScope
    ? {
        board: readAcademicFilterIds(searchParams.get('board'))[0] ?? '',
        medium: readAcademicFilterIds(searchParams.get('medium'))[0] ?? '',
        class: searchParams.get('class') ?? '',
        division: searchParams.get('division') ?? '',
      }
    : resolveStudentSetupAcademicScope(options, searchParams, showUnassigned, !taskFilters);
  const {
    board: selectedBoardId,
    medium: selectedMediumId,
    class: selectedStandardId,
    division: divisionFilterValue,
  } = scope;
  const hasSingleClass = readAcademicFilterIds(selectedStandardId).length === 1;
  const selectedDivisionId = hasSingleClass ? divisionFilterValue : '';
  const unassignedSelected = showUnassigned && selectedDivisionId === UNASSIGNED_DIVISION;
  const namedDivisionIds = readAcademicFilterIds(selectedDivisionId).filter(
    (id) => id !== UNASSIGNED_DIVISION
  );
  const scopeClass = hasSingleClass ? readAcademicFilterIds(selectedStandardId)[0] : undefined;
  const validTaskClass = filterOptionsQuery.currentData?.standards.some(
    (standard) => standard.id === scopeClass && standard.parentId === selectedMediumId
  );
  const taskDivisionId =
    validTaskClass &&
    namedDivisionIds.length === 1 &&
    filterOptionsQuery.currentData?.divisions.some(
      (division) => division.id === namedDivisionIds[0] && division.parentId === scopeClass
    )
      ? namedDivisionIds[0]
      : undefined;
  const taskScopeReady = Boolean(
    validTaskClass &&
    (activeView === 'readiness' ||
      activeView === 'division' ||
      taskDivisionId ||
      unassignedSelected)
  );
  const worklistScopeReady = Boolean(
    dashboardScope ||
    (selectedBoardId && selectedMediumId && (activeView === 'readiness' || taskScopeReady))
  );
  const placementDivisionId = searchParams.get('placementDivision') ?? '';
  const statusFilter = activeView === 'readiness' ? searchParams.get('status') : null;
  const cancelledOnly = statusFilter === String(cancelledStudentSetupStatus);
  const selectedStatusOption = studentSetupStatusOptions.find(({ statuses }) =>
    statuses.some((status) => String(status) === statusFilter)
  );
  const studentNameFilter = searchParams.get('studentName')?.trim() ?? '';
  const ownerNameFilter = searchParams.get('ownerName')?.trim() ?? '';
  const studentNameOperator = getTextFilterOperator(searchParams.get('studentNameOp'));
  const ownerNameOperator = getTextFilterOperator(searchParams.get('ownerNameOp'));
  const rollNumberOperator = getNumberFilterOperator(searchParams.get('rollOp'));
  const rollNumberFilter = Number(searchParams.get('rollNumber'));
  const rollNumberMin = Number(searchParams.get('rollMin'));
  const rollNumberMax = Number(searchParams.get('rollMax'));
  const hasRollNumberFilter = searchParams.has('rollNumber') && Number.isFinite(rollNumberFilter);
  const hasRollNumberRange =
    searchParams.has('rollMin') &&
    searchParams.has('rollMax') &&
    Number.isFinite(rollNumberMin) &&
    Number.isFinite(rollNumberMax);
  const rollFilterApplicable = activeView === 'roll-number' || activeView === 'division';
  const placementFilterApplicable = true;
  const selectedSortColumn = searchParams.get('sort');
  const selectedSortDirection = searchParams.get('direction') === 'desc' ? 'desc' : 'asc';
  const sortAppliesToView =
    (selectedSortColumn !== 'rollNumberTask' || rollFilterApplicable) &&
    (selectedSortColumn !== 'statusLabel' || activeView === 'readiness');
  const sorts: IParams['sorts'] =
    selectedSortColumn &&
    sortAppliesToView &&
    Object.prototype.hasOwnProperty.call(studentSetupSortFields, selectedSortColumn)
      ? [{ column: selectedSortColumn, direction: selectedSortDirection }]
      : [];
  const sortOrder = sorts[0]
    ? `${studentSetupSortFields[sorts[0].column]} ${sorts[0].direction}`
    : undefined;
  const [tablePage, setTablePage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const searchTerm = searchParams.get('search') ?? '';
  const [refreshReadiness, refreshReadinessState] = useRefreshStudentOnboardingReadinessMutation();
  const [activateOnboarding, activateOnboardingState] = useActivateStudentOnboardingMutation();
  const today = activeView === 'readiness' && searchParams.get('today') === 'true';
  const originalsPending =
    activeView === 'readiness' && searchParams.get('originalsPending') === 'true';
  const readinessFilters = { today, originalsPending };
  const hasWorklistFilters =
    Boolean(
      readAcademicFilterIds(selectedStandardId).length ||
      readAcademicFilterIds(selectedDivisionId).length
    ) ||
    Boolean(placementDivisionId) ||
    today ||
    originalsPending;

  const applyReadinessFilters = (values: ReadinessFilters) =>
    navigate(() => {
      const next = new URLSearchParams(searchParams.toString());
      Object.entries(values).forEach(([key, applied]) => {
        if (applied) next.set(key, 'true');
        else next.delete(key);
      });
      setTablePage(1);
      setSelectedStudentIds([]);
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });

  const changeAcademicFilter = useCallback(
    (key: 'board' | 'medium' | 'class' | 'division', value: string) =>
      navigate(() => {
        const next = new URLSearchParams(searchParams.toString());
        if (!value || (dashboardScope && value === ALL_DIVISIONS)) next.delete(key);
        else next.set(key, value);
        if (key === 'board') ['medium', 'class', 'division'].forEach((item) => next.delete(item));
        if (key === 'medium') ['class', 'division'].forEach((item) => next.delete(item));
        if (key === 'class') next.delete('division');
        next.delete('placementDivision');
        if (!dashboardScope) {
          writeStudentSetupAcademicScope(
            next,
            resolveStudentSetupAcademicScope(options, next, showUnassigned, !taskFilters)
          );
        }
        setTablePage(1);
        setSelectedStudentIds([]);
        const query = next.toString();
        router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
      }),
    [navigate, pathname, router, searchParams, dashboardScope, options, showUnassigned, taskFilters]
  );

  const clearWorklistFilters = () =>
    navigate(() => {
      const next = new URLSearchParams(searchParams.toString());
      ['class', 'division', 'placementDivision', 'today', 'originalsPending'].forEach((key) =>
        next.delete(key)
      );
      if (!dashboardScope) {
        writeStudentSetupAcademicScope(
          next,
          resolveStudentSetupAcademicScope(options, next, showUnassigned, !taskFilters)
        );
      }
      setTablePage(1);
      setSelectedStudentIds([]);
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });

  const handleColumnFilterChange = (filters: IParams['filters']) =>
    navigate(() => {
      const latest = (column: string) =>
        filters.filter((filter) => filter.column === column).at(-1);
      const statusOption = studentSetupStatusOptions.find(
        ({ label }) => label === latest('statusLabel')?.value
      );
      const placementFilter = latest(activeView === 'division' ? 'divisionTask' : 'placement');
      const studentFilter = latest('studentName');
      const ownerFilter = latest('ownerName');
      const rollFilter = latest('rollNumberTask');
      const next = new URLSearchParams(searchParams.toString());
      [
        'status',
        'placementDivision',
        'studentName',
        'studentNameOp',
        'ownerName',
        'ownerNameOp',
        'rollNumber',
        'rollMin',
        'rollMax',
        'rollOp',
      ].forEach((key) => next.delete(key));
      if (activeView === 'readiness') {
        if (latest('statusLabel')?.value === 'Cancelled')
          next.set('status', String(cancelledStudentSetupStatus));
        else if (statusOption) next.set('status', statusOption.value);
      }
      if (placementFilter?.value) next.set('placementDivision', String(placementFilter.value));
      if (studentFilter?.value) {
        next.set('studentName', String(studentFilter.value));
        next.set('studentNameOp', getTextFilterOperator(studentFilter.type));
      }
      if (ownerFilter?.value) {
        next.set('ownerName', String(ownerFilter.value));
        next.set('ownerNameOp', getTextFilterOperator(ownerFilter.type));
      }
      if (rollFilter) {
        const operator = getNumberFilterOperator(rollFilter.type);
        if (operator === 'between' && rollFilter.value && typeof rollFilter.value === 'object') {
          next.set('rollMin', String(rollFilter.value.min));
          next.set('rollMax', String(rollFilter.value.max));
          next.set('rollOp', operator);
        } else if (Number.isFinite(Number(rollFilter.value))) {
          next.set('rollNumber', String(rollFilter.value));
          next.set('rollOp', operator);
        }
      }
      setTablePage(1);
      setSelectedStudentIds([]);
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });

  const handleSortChange = (nextSorts: IParams['sorts']) =>
    navigate(() => {
      const sort = nextSorts.at(-1);
      const next = new URLSearchParams(searchParams.toString());
      if (sort && Object.prototype.hasOwnProperty.call(studentSetupSortFields, sort.column)) {
        next.set('sort', sort.column);
        next.set('direction', sort.direction);
      } else {
        next.delete('sort');
        next.delete('direction');
      }
      setTablePage(1);
      setSelectedStudentIds([]);
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });

  const queryArgs = useMemo<StudentOnboardingListInput>(
    () => ({
      academicYearId: academicYearId || '',
      dashboardQueue,
      dashboardActivity,
      activityFrom,
      activityTo,
      useCurrentPlacement:
        !dashboardScope && (activeView === 'division' || activeView === 'roll-number')
          ? true
          : undefined,
      boardId: selectedBoardId || undefined,
      mediumId: selectedMediumId || undefined,
      ...academicClassFilterInput(selectedStandardId),
      ...(!dashboardScope
        ? {
            divisionId: taskDivisionId,
            includeUnassignedDivisions:
              activeView === 'division' && taskDivisionId ? true : undefined,
            unassignedDivisionOnly:
              unassignedSelected || (activeView === 'division' && !taskDivisionId)
                ? true
                : undefined,
          }
        : readAcademicFilterIds(selectedDivisionId).length > 1
          ? { divisionIds: readAcademicFilterIds(selectedDivisionId) }
          : {
              divisionId: readAcademicFilterIds(selectedDivisionId).filter(
                (id) => id !== UNASSIGNED_DIVISION
              )[0],
            }),
      placementDivisionId: placementFilterApplicable ? placementDivisionId || undefined : undefined,
      status: cancelledOnly ? cancelledStudentSetupStatus : undefined,
      statuses:
        activeView === 'readiness' && !cancelledOnly && !dashboardScope
          ? (selectedStatusOption?.statuses ?? activeStudentSetupStatuses)
          : undefined,
      pendingTask: undefined,
      enteredToday: today || undefined,
      physicalOriginalsPending: originalsPending || undefined,
      studentNameFilter: studentNameFilter || undefined,
      studentNameOperator: studentNameFilter ? studentNameOperator : undefined,
      ownerNameFilter: ownerNameFilter || undefined,
      ownerNameOperator: ownerNameFilter ? ownerNameOperator : undefined,
      rollNumberFilter:
        rollFilterApplicable && hasRollNumberFilter && rollNumberOperator !== 'between'
          ? rollNumberFilter
          : undefined,
      rollNumberMin:
        rollFilterApplicable && hasRollNumberRange && rollNumberOperator === 'between'
          ? rollNumberMin
          : undefined,
      rollNumberMax:
        rollFilterApplicable && hasRollNumberRange && rollNumberOperator === 'between'
          ? rollNumberMax
          : undefined,
      rollNumberOperator:
        rollFilterApplicable && (hasRollNumberFilter || hasRollNumberRange)
          ? rollNumberOperator
          : undefined,
      sorting: sortOrder,
      search: searchTerm.trim() || undefined,
      skipCount: (tablePage - 1) * rowsPerPage,
      maxResultCount: rowsPerPage,
    }),
    [
      academicYearId,
      dashboardQueue,
      dashboardActivity,
      activityFrom,
      activityTo,
      dashboardScope,
      activeView,
      today,
      originalsPending,
      selectedBoardId,
      selectedMediumId,
      selectedDivisionId,
      taskDivisionId,
      unassignedSelected,
      placementDivisionId,
      placementFilterApplicable,
      cancelledOnly,
      selectedStatusOption?.statuses,
      studentNameFilter,
      studentNameOperator,
      ownerNameFilter,
      ownerNameOperator,
      rollNumberFilter,
      rollNumberMin,
      rollNumberMax,
      rollNumberOperator,
      hasRollNumberFilter,
      hasRollNumberRange,
      rollFilterApplicable,
      sortOrder,
      rowsPerPage,
      searchTerm,
      selectedStandardId,
      tablePage,
    ]
  );

  const onboardingQuery = useGetStudentOnboardingCasesQuery(queryArgs, {
    skip: !academicYearId || !worklistScopeReady,
  });
  const { refetch: refetchWorklist } = onboardingQuery;
  const credentialDeliveryPending =
    activeView === 'readiness' &&
    Boolean(
      onboardingQuery.currentData?.items.some(
        (item) => Boolean(item.studentEnrollmentId) && item.credentialsPending && item.status !== 5
      )
    );
  useEffect(() => {
    if (!credentialDeliveryPending || selectedStudentId) return undefined;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') refetchWorklist();
    }, 15_000);
    return () => window.clearInterval(interval);
  }, [credentialDeliveryPending, refetchWorklist, selectedStudentId]);
  const placementOptions = useMemo(() => {
    if (!options) return [];
    const mediumIds = new Set(
      options.mediums
        .filter((medium) => medium.parentId === selectedBoardId)
        .map((medium) => medium.id)
    );
    const standards = options.standards.filter(
      (standard) =>
        standard.parentId === selectedMediumId &&
        mediumIds.has(String(standard.parentId)) &&
        (!readAcademicFilterIds(selectedStandardId).length ||
          readAcademicFilterIds(selectedStandardId).includes(standard.id))
    );
    const standardNames = new Map(standards.map((standard) => [standard.id, standard.name]));
    return options.divisions
      .filter((division) => standardNames.has(String(division.parentId)))
      .map((division) => ({
        value: division.id,
        label: `${standardNames.get(String(division.parentId))} / ${division.name}`,
      }));
  }, [options, selectedBoardId, selectedMediumId, selectedStandardId]);
  const columnFilters: IParams['filters'] = [
    ...(studentNameFilter
      ? [
          {
            column: 'studentName',
            type: studentNameOperator,
            value: studentNameFilter,
            valueType: 'string',
            label: 'Student',
          },
        ]
      : []),
    ...(placementFilterApplicable && placementDivisionId
      ? [
          {
            column: activeView === 'division' ? 'divisionTask' : 'placement',
            type: 'equals',
            value: placementDivisionId,
            valueType: 'enum',
            label:
              activeView === 'division'
                ? 'Current placement'
                : activeView === 'readiness'
                  ? 'Class & Division'
                  : 'Placement',
            displayValue:
              placementOptions.find((option) => option.value === placementDivisionId)?.label ??
              'Selected division',
          },
        ]
      : []),
    ...(ownerNameFilter
      ? [
          {
            column: 'ownerName',
            type: ownerNameOperator,
            value: ownerNameFilter,
            valueType: 'string',
            label: 'Owner',
          },
        ]
      : []),
    ...(rollFilterApplicable && (hasRollNumberFilter || hasRollNumberRange)
      ? [
          {
            column: 'rollNumberTask',
            type: rollNumberOperator,
            value:
              rollNumberOperator === 'between'
                ? { min: rollNumberMin, max: rollNumberMax }
                : rollNumberFilter,
            valueType: 'number',
            label: 'Roll number',
          },
        ]
      : []),
    ...(selectedStatusOption || cancelledOnly
      ? [
          {
            column: 'statusLabel',
            type: 'equals',
            value: selectedStatusOption?.label ?? 'Cancelled',
            valueType: 'enum',
            label: 'Status',
            displayValue: selectedStatusOption?.label ?? 'Cancelled',
          },
        ]
      : []),
  ];
  useEffect(() => {
    if (!options || dashboardScope) return;
    const current = searchParams.toString();
    const next = new URLSearchParams(current);
    writeStudentSetupAcademicScope(
      next,
      resolveStudentSetupAcademicScope(options, next, showUnassigned, !taskFilters)
    );
    if (
      placementDivisionId &&
      !placementOptions.some((option) => option.value === placementDivisionId)
    )
      next.delete('placementDivision');
    const query = next.toString();
    if (query !== current)
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [
    options,
    dashboardScope,
    taskFilters,
    showUnassigned,
    placementDivisionId,
    placementOptions,
    searchParams,
    router,
    pathname,
  ]);
  const readsCurrentPlacement = activeView === 'division' || activeView === 'roll-number';
  const liveRows = useMemo(
    () =>
      (onboardingQuery.currentData?.items ?? []).map((item) => {
        const row = mapOnboardingCaseToItem(item);
        return readsCurrentPlacement ? withCurrentEnrollmentPlacement(row) : row;
      }),
    [onboardingQuery.currentData?.items, readsCurrentPlacement]
  );
  const assignmentType =
    activeView === 'division' || activeView === 'gr-number' || activeView === 'roll-number'
      ? activeView
      : undefined;
  const assignmentContextKey = [
    academicYearId ?? '',
    selectedBoardId,
    selectedMediumId,
    selectedStandardId,
    selectedDivisionId,
    activeView,
    searchParams.toString(),
    tablePage,
    rowsPerPage,
  ].join(':');
  const stagedGr = grAutoDraft?.contextKey === assignmentContextKey ? grAutoDraft : null;
  const assignment = useStudentSetupAssignment({
    rows: liveRows,
    type: assignmentType,
    canManage: canManageOnboarding,
    grAssignmentMode: settings.grNumber.assignmentMode,
    enrolledRollCorrectionYearId: canRequestRecordChange ? academicYearId : undefined,
    contextKey: assignmentContextKey,
    totalCount: onboardingQuery.currentData?.totalCount ?? 0,
  });
  const { displayedRows } = assignment;
  const sourceRows = displayedRows;
  const rollClassIds = readAcademicFilterIds(selectedStandardId);
  const rollDivisionIds = taskDivisionId ? [taskDivisionId] : [];
  const hasSingleDivision = rollDivisionIds.length === 1;
  const selectedDivision = filterOptionsQuery.currentData?.divisions.find(
    (division) => division.id === taskDivisionId
  );
  const rollScope =
    academicYearId && rollClassIds.length === 1 && hasSingleDivision
      ? { academicYearId, standardId: rollClassIds[0], divisionId: rollDivisionIds[0] }
      : undefined;
  const rollContext = useGetRollNumberBatchContextQuery(rollScope!, {
    skip: activeView !== 'roll-number' || !rollScope,
  });
  const canViewFeeAssignments = hasGrantedPermission(
    permissions,
    `${financePermissions.fees.structureAssign}.View`
  );
  const financeFeeStudentIds = useMemo(() => {
    if (activeView !== 'fees' || !canViewFeeAssignments) return [];
    return [
      ...new Set(
        liveRows.flatMap((row) =>
          row.studentEnrollmentId && row.studentId && row.currentEnrollment !== null
            ? [row.studentId]
            : []
        )
      ),
    ];
  }, [activeView, canViewFeeAssignments, liveRows]);
  const feeAssignmentsQuery = useAssignmentContextsQuery(
    {
      academicYearId: academicYearId ?? '',
      studentIds: financeFeeStudentIds,
      includeEditDetails: false,
    },
    { skip: !academicYearId || financeFeeStudentIds.length === 0 }
  );
  const feeAssignments = useMemo(
    () =>
      new Map(
        feeAssignmentsQuery.isError
          ? []
          : feeAssignmentsQuery.currentData?.map(({ studentId, status }) => [studentId, status])
      ),
    [feeAssignmentsQuery.currentData, feeAssignmentsQuery.isError]
  );
  const interactionBusy =
    assignment.busy || lockInteraction || quickSetupState.busy || Boolean(rollWorkspace);
  const { requestNavigation, confirmation } = useUnsavedNavigation(
    assignment.form.dirty || quickSetupState.dirty,
    {
      guardContextChanges: true,
      renderConfirmation: renderUnsavedConfirmation,
      blockNavigation: interactionBusy || Boolean(autoAssignment) || Boolean(rollWorkspace),
      push: (href) => {
        assignment.cancel();
        setGrAutoDraft(null);
        setCorrectionContext(null);
        router.push(href);
      },
    }
  );
  navigationRef.current = (action) =>
    requestNavigation(() => {
      assignment.cancel();
      setGrAutoDraft(null);
      setCorrectionContext(null);
      action();
    });
  const showAssignmentSelection = Boolean(
    assignmentType && taskScopeReady && !(activeView === 'roll-number' && unassignedSelected)
  );
  const selectableStudents = displayedRows.filter(
    (row) =>
      row.source === 'onboarding-case' &&
      !row.studentEnrollmentId &&
      ![4, 5, 6].includes(row.backendStatus ?? -1) &&
      !['completed', 'cancelled', 'provisioning'].includes(row.status)
  );
  const selectedAssignmentTargets = showAssignmentSelection
    ? displayedRows.filter((row) => selectedStudentIds.includes(row.id))
    : [];
  const manualTargets = assignment.eligible('manual', displayedRows);
  const automaticTargets = assignment.eligible('automatic', selectedAssignmentTargets);
  const divisionBulkTargets =
    assignmentType === 'division' ? assignment.eligible('manual', selectedAssignmentTargets) : [];
  const divisionEditorIds =
    assignmentType === 'division' && taskScopeReady
      ? assignment.eligible('manual', displayedRows).map((student) => student.id)
      : [];
  const divisionChoices =
    assignmentType === 'division'
      ? (filterOptionsQuery.currentData?.divisions ?? []).filter(
          (division) => division.parentId === scopeClass
        )
      : undefined;
  const rollAutomaticTargets = rollScope
    ? getStudentSetupRollAutoTargets(selectedAssignmentTargets, rollScope)
    : [];
  const pendingRollBatches = (rollContext.currentData?.batches ?? []).filter(
    (batch) =>
      (batch.status === 'PendingApproval' || batch.status === 'Approved') &&
      Boolean(batch.caseIds?.length) &&
      batch.caseIds!.every((id) => displayedRows.some((row) => row.id === id))
  );
  const reviewRollBatch =
    pendingRollBatches.find((batch) => batch.canDecide || batch.canApply) ?? pendingRollBatches[0];
  const assignmentScopeLoading = Boolean(
    academicYearId &&
    ((filterOptionsQuery.isFetching && !filterOptionsQuery.currentData) ||
      (!dashboardScope &&
        ((!selectedBoardId && filterOptionsQuery.currentData?.boards.length) ||
          (!selectedMediumId &&
            filterOptionsQuery.currentData?.mediums.some(
              (medium) => medium.parentId === selectedBoardId
            )))))
  );
  const selectedRow = sourceRows.find((student) => student.id === selectedStudentId);
  if (selectedRow) selectedSnapshot.current = selectedRow;
  const focusedCaseQuery = useGetStudentOnboardingCaseQuery(focusedCaseId ?? '', {
    skip: !focusedCaseId || Boolean(sourceRows.find((student) => student.id === focusedCaseId)),
  });
  const selectedStudent =
    selectedRow ||
    (focusedCaseQuery.currentData &&
    focusedCaseQuery.currentData.id === focusedCaseId &&
    focusedCaseId === selectedStudentId
      ? mapOnboardingCaseToItem(focusedCaseQuery.currentData)
      : selectedSnapshot.current?.id === selectedStudentId
        ? selectedSnapshot.current
        : null);
  const assignmentStudents = useMemo(
    () =>
      assignmentRequest
        ? sourceRows.filter((student) => assignmentRequest.studentIds.includes(student.id))
        : [],
    [assignmentRequest, sourceRows]
  );
  const operationalAssignmentStudent =
    assignmentRequest?.studentIds[0] === selectedStudent?.id
      ? selectedStudent
      : assignmentStudents.length === 1 && assignmentStudents[0].source === 'onboarding-case'
        ? assignmentStudents[0]
        : null;
  const allStudentsSelected =
    selectableStudents.length > 0 &&
    selectableStudents.every((student) => selectedStudentIds.includes(student.id));
  const someStudentsSelected =
    selectableStudents.some((student) => selectedStudentIds.includes(student.id)) &&
    !allStudentsSelected;

  useEffect(() => {
    setSelectedStudentIds((current) =>
      current.filter((id) => sourceRows.some((student) => student.id === id))
    );
    // A completed assignment/activation can remove a row from the pending list.
    // Keep its open workspace until staff explicitly closes it or chooses another case.
  }, [sourceRows, focusedCaseId]);

  useEffect(() => {
    reopenSetupDrawer();
    setSelectedStudentIds([]);
    setSelectedStudentId(focusedCaseId);
    setCaseDrawer(null);
    caseDrawerReturnFocus.current = null;
    if (!focusedCaseId) selectedSnapshot.current = null;
  }, [activeView, focusedCaseId, reopenSetupDrawer]);

  const openStudentSetup = (id: string, section: StudentSetupView | null = null) => {
    const opensTaskDrawer =
      (section === 'fees' || section === 'credentials') && activeView === section;
    reopenSetupDrawer();
    if (
      !opensTaskDrawer &&
      hasGrantedPermission(permissions, 'Students.Onboarding.View') &&
      sourceRows.some((student) => student.id === id && student.source === 'onboarding-case')
    )
      preloadStudentSetup(dispatch, id);
    if (!selectedStudentId && document.activeElement instanceof HTMLElement) {
      setupReturnFocus.current = document.activeElement;
    }
    setDrawerTaskView(section);
    setCaseDrawer(null);
    setSelectedStudentId(id);
    const next = new URLSearchParams(searchParams.toString());
    next.set('case', id);
    if (opensTaskDrawer) next.set('setupTask', section);
    else next.delete('setupTask');
    // Keep the worklist, filters and task tab in place while opening the case.
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  const finishCloseStudentSetup = () => {
    setSelectedStudentId(null);
    setCaseDrawer(null);
    selectedSnapshot.current = null;
    const next = new URLSearchParams(searchParams.toString());
    next.delete('case');
    next.delete('setupTask');
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };
  const closeStudentSetup = () => navigate(finishCloseStudentSetup);
  const openCaseDrawer = (view: 'details' | 'fees') => {
    if (interactionBusy) return;
    const opener = document.activeElement;
    caseDrawerReturnFocus.current = opener instanceof HTMLElement ? opener : null;
    reopenSetupDrawer();
    setCaseDrawer(view);
  };
  const closeSetupDrawer = () => {
    if (!caseDrawer) {
      navigate(() => drawerExit.closeAfterExit(finishCloseStudentSetup));
      return;
    }
    drawerExit.closeAfterExit(() => {
      setCaseDrawer(null);
      const target = caseDrawerReturnFocus.current;
      caseDrawerReturnFocus.current = null;
      window.requestAnimationFrame(() => {
        if (target?.isConnected && !target.closest('[inert]')) {
          target.focus({ preventScroll: true });
        }
      });
    });
  };
  const nextSetupStudent = sourceRows.find(
    (row) =>
      row.source === 'onboarding-case' &&
      row.id !== selectedStudentId &&
      ![4, 5].includes(row.backendStatus ?? -1)
  );

  const getViewHref = (view: StudentSetupView) => {
    const next = new URLSearchParams(searchParams.toString());
    if (dashboardQueue && view !== activeView) next.set('dashboard', 'unfinished');
    if (dashboardActivity && view !== activeView) {
      next.delete('dashboardActivity');
      next.delete('activityFrom');
      next.delete('activityTo');
    }
    next.set('view', view);
    next.delete('case');
    next.delete('setupTask');
    next.delete('divisionStudent');
    next.delete('scope');
    if (
      next.get('division') === UNASSIGNED_DIVISION &&
      view !== 'readiness' &&
      view !== 'gr-number' &&
      view !== 'roll-number'
    )
      next.delete('division');
    if (view !== 'readiness') next.delete('stage');
    if (view !== activeView) {
      next.delete('status');
      if (view !== 'readiness' && next.get('sort') === 'statusLabel') {
        next.delete('sort');
        next.delete('direction');
      }
      if (view !== 'roll-number' && view !== 'division') {
        ['rollNumber', 'rollMin', 'rollMax', 'rollOp'].forEach((key) => next.delete(key));
      }
      if (next.get('sort') === 'divisionTask') next.set('sort', 'placement');
      if (view === 'division' && next.get('sort') === 'placement') next.set('sort', 'divisionTask');
      if (next.get('sort') === 'rollNumberTask' && view !== 'roll-number' && view !== 'division') {
        next.delete('sort');
        next.delete('direction');
      }
    }
    const query = next.toString();
    return query ? `${pathname}?${query}` : pathname;
  };

  const goToDivision = (id: string) =>
    navigate(() => {
      const student = displayedRows.find((row) => row.id === id);
      if (!student) return;
      const destination = new URLSearchParams(getViewHref('division').split('?')[1]);
      destination.set('divisionStudent', id);
      destination.set('studentName', student.studentName);
      destination.set('studentNameOp', 'equals');
      setTablePage(1);
      router.push(`${pathname}?${destination.toString()}`, { scroll: false });
    });

  const toggleStudent = (studentId: string) =>
    navigate(() => {
      setSelectedStudentIds((current) =>
        current.includes(studentId)
          ? current.filter((id) => id !== studentId)
          : [...current, studentId]
      );
    });

  const toggleAll = () =>
    navigate(() => {
      const visibleIds = selectableStudents.map((student) => student.id);
      setSelectedStudentIds((current) =>
        allStudentsSelected
          ? current.filter((id) => !visibleIds.includes(id))
          : Array.from(new Set([...current, ...visibleIds]))
      );
    });

  const openAssignment = (type: StudentAssignmentType, studentIds: string[]) => {
    if (!canManageOnboarding) {
      shikshaMitraToast.error({
        message:
          'You can view student setup but cannot make changes. Ask your administrator for access.',
      });
      return;
    }
    if (studentIds.length !== 1) {
      shikshaMitraToast.error({
        message: 'Select one student to update the division, GR number or roll number.',
      });
      return;
    }
    setAssignmentRequest({ type, studentIds });
  };

  const runPrimaryCaseAction = async (
    student: StudentOnboardingItem,
    latestConcurrencyStamp?: string,
    action: 'refresh' | 'activate' = 'refresh',
    siblingParentSelection?: StudentSiblingParentSelection,
    guardianAccessSelection?: StudentGuardianAccessSelection
  ) => {
    if (student.source !== 'onboarding-case') return;
    if (!canManageOnboarding) {
      shikshaMitraToast.error({
        message: 'You cannot update or activate this student. Ask your administrator for access.',
      });
      return;
    }

    try {
      if (action === 'activate' || student.backendStatus === 2) {
        await activateOnboarding({
          id: student.id,
          concurrencyStamp: latestConcurrencyStamp ?? student.concurrencyStamp,
          idempotencyKey: crypto.randomUUID(),
          ...(siblingParentSelection ? { siblingParentSelection } : {}),
          ...(guardianAccessSelection ? { guardianAccessSelection } : {}),
        }).unwrap();
        shikshaMitraToast.success({
          message: `${student.studentName} is now active.`,
        });
        setSelectedStudentId(null);
        return;
      }

      await refreshReadiness({
        id: student.id,
        concurrencyStamp: student.concurrencyStamp,
      }).unwrap();
      shikshaMitraToast.success({
        message: `Setup checks updated for ${student.studentName}.`,
      });
    } catch (error) {
      const divisionWarning = getOnboardingDivisionFullWarning(error);
      if (divisionWarning) {
        shikshaMitraToast.warning({ message: divisionWarning });
        return;
      }
      shikshaMitraToast.error({
        message: getOnboardingErrorMessage(
          error,
          action === 'activate' || student.backendStatus === 2
            ? 'The student could not be activated. Refresh and check the remaining requirements.'
            : 'Setup checks could not be updated. Refresh and try again.'
        ),
      });
    }
  };

  const taskDrawerView =
    (activeView === 'fees' || activeView === 'credentials') &&
    (drawerTaskView === activeView || searchParams.get('setupTask') === activeView)
      ? activeView
      : undefined;
  const openedTaskDrawerView = taskDrawerView ?? (caseDrawer === 'fees' ? 'fees' : undefined);
  const singleStudentMode =
    !taskDrawerView &&
    (selectedStudent?.source === 'onboarding-case' ||
      Boolean(focusedCaseId && selectedStudentId && !selectedStudent));

  const assignmentUnavailable =
    onboardingQuery.isFetching || onboardingQuery.isError || !onboardingQuery.currentData;
  const rollSettingsReady =
    rollContext.currentData && !rollContext.isFetching && !rollContext.isError;
  const automaticCount =
    activeView === 'roll-number'
      ? rollSettingsReady
        ? rollAutomaticTargets.length
        : 0
      : activeView === 'division'
        ? divisionBulkTargets.length
        : automaticTargets.length;
  const getAutomaticDisabledReason = () => {
    if (assignmentType !== 'gr-number' && assignmentType !== 'roll-number') return undefined;
    if (interactionBusy) return 'Wait for the current action to finish.';
    if (onboardingQuery.isError) return 'Reload the student list to use Auto.';
    if (assignmentUnavailable) return 'Wait for the student list to finish loading.';
    if (assignmentType === 'roll-number' && !rollSettingsReady) {
      return rollContext.isError
        ? 'Retry loading roll number settings to use Auto.'
        : 'Wait for roll number settings to finish loading.';
    }
    if (automaticCount) return undefined;

    const label = assignmentType === 'gr-number' ? 'GR number' : 'roll number';
    if (!selectedAssignmentTargets.length) return `Select students without a ${label}.`;
    const unnumberedStudents = selectedAssignmentTargets.filter(
      (student) => getStudentSetupAssignmentValue(student, assignmentType) === null
    );
    if (!unnumberedStudents.length) return `The selected students already have a ${label}.`;
    if (assignmentType === 'gr-number' && settings.grNumber.assignmentMode === 'manual') {
      return 'The school’s GR numbering rule requires manual entry for these students.';
    }
    return `Auto is unavailable for the selected students. Select students eligible for an automatic ${label}.`;
  };
  const correctionOpen =
    correctionContext === assignmentContextKey && assignment.manualEditing && canManageOnboarding;

  const saveAssignment = async () => {
    if (
      !canManageOnboarding ||
      interactionBusy ||
      assignmentUnavailable ||
      assignment.contextChanged
    )
      return;
    if (stagedGr) {
      const completed = await assignment.runAutomatic(stagedGr.students);
      if (!completed.length) return;
      setGrAutoDraft(null);
      const failed = completed.filter((result) => result.status === 'failed').length;
      const saved = completed.filter((result) => result.status === 'saved').length;
      if (!failed && saved) shikshaMitraToast.success({ message: `${saved} GR numbers assigned.` });
      return;
    }
    if (assignment.needsReason) {
      if (await assignment.validateManualValues()) setCorrectionContext(assignmentContextKey);
      return;
    }
    await assignment.form.submitForm();
  };

  const assignmentActions =
    assignmentType && canManageOnboarding ? (
      <StudentSetupAssignmentToolbar
        view={assignmentType}
        title={assignmentViewMeta[assignmentType].title}
        showAssignmentActions={
          canManageOnboarding &&
          taskScopeReady &&
          !(activeView === 'roll-number' && unassignedSelected)
        }
        busy={interactionBusy}
        automaticLoading={assignment.busy || Boolean(rollWorkspace && !rollWorkspace.batchId)}
        unavailable={assignmentUnavailable}
        automaticCount={automaticCount}
        automaticDisabledReason={getAutomaticDisabledReason()}
        manualCount={manualTargets.length}
        manualEditing={assignment.manualEditing}
        autoPending={Boolean(stagedGr)}
        changedCount={
          assignment.contextChanged || !canManageOnboarding ? 0 : assignment.changedCount
        }
        onAuto={() => {
          if (
            !taskScopeReady ||
            interactionBusy ||
            !canManageOnboarding ||
            onboardingQuery.isFetching ||
            onboardingQuery.isError
          )
            return;
          if (
            activeView === 'roll-number' &&
            rollScope &&
            rollAutomaticTargets.length &&
            rollContext.currentData &&
            !rollContext.isFetching &&
            !rollContext.isError
          ) {
            navigate(() => {
              assignment.retainAutomaticPage();
              setRollWorkspace({
                scope: rollScope,
                caseIds: rollAutomaticTargets.map((student) => student.id),
              });
            });
            return;
          }
          if (activeView === 'gr-number' && automaticTargets.length) {
            setGrAutoDraft({ contextKey: assignmentContextKey, students: automaticTargets });
            return;
          }
          if (activeView !== 'division') return;
          if (divisionBulkTargets.length) {
            assignment.clearResults();
            setAutoAssignment({ type: 'division', students: divisionBulkTargets });
          }
        }}
        onManual={() => {
          if (taskScopeReady) assignment.startManual(manualTargets);
        }}
        onSave={saveAssignment}
        onCancel={() => navigate(() => {})}
        locks={
          hasSingleDivision && (activeView === 'gr-number' || activeView === 'roll-number') ? (
            <>
              {activeView === 'roll-number' && reviewRollBatch && (
                <Button
                  size="small"
                  variant="outlined"
                  color="inherit"
                  disabled={!rollScope || interactionBusy || assignment.manualEditing}
                  onClick={() =>
                    rollScope &&
                    navigate(() => {
                      assignment.retainAutomaticPage();
                      setRollWorkspace({
                        scope: rollScope,
                        batchId: reviewRollBatch.id,
                        caseIds: reviewRollBatch.caseIds ?? undefined,
                      });
                    })
                  }
                >
                  {reviewRollBatch.status === 'Approved' ? 'Apply approved' : 'Review approval'}
                </Button>
              )}
              <StudentIdentifierLockControls
                academicYearId={academicYearId}
                divisionId={hasSingleDivision ? rollDivisionIds[0] : undefined}
                identifierType={activeView === 'gr-number' ? 'gr' : 'roll'}
                isLocked={
                  activeView === 'gr-number'
                    ? selectedDivision?.grNumberLocked
                    : selectedDivision?.rollNumberLocked
                }
                canLock={canManageOnboarding}
                canUnlock={
                  canManageOnboarding &&
                  !filterOptionsQuery.isError &&
                  filterOptionsQuery.currentData?.canUnlockIdentifiers === true
                }
                disabled={
                  assignment.manualEditing ||
                  Boolean(stagedGr) ||
                  assignment.busy ||
                  onboardingQuery.isFetching ||
                  filterOptionsQuery.isFetching ||
                  filterOptionsQuery.isError
                }
                onInteractionChange={setLockInteraction}
              />
            </>
          ) : undefined
        }
      />
    ) : null;

  useEffect(() => {
    if (singleStudentMode) {
      setupWasOpen.current = true;
      return undefined;
    }
    if (!setupWasOpen.current) return undefined;
    setupWasOpen.current = false;
    // Commands and background app access can finish while the retained list is hidden.
    if (academicYearId && worklistScopeReady) refetchWorklist();
    // The ?case transition can outlive the page unmount. Restore focus only after
    // the retained worklist is visible again, including returns from deep links.
    const frame = window.requestAnimationFrame(() => {
      const opener = setupReturnFocus.current;
      const target =
        opener?.isConnected && !opener.matches(':disabled') && opener.getClientRects().length
          ? opener
          : document.querySelector<HTMLElement>('input[aria-label="Search table"]');
      target?.focus({ preventScroll: true });
      setupReturnFocus.current = null;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [singleStudentMode, academicYearId, worklistScopeReady, refetchWorklist]);

  return (
    <Stack
      spacing={1}
      sx={{
        minWidth: 0,
        minHeight: 0,
        height: singleStudentMode ? '100%' : { xs: 'auto', md: '100%' },
      }}
    >
      <Box
        component="fieldset"
        disabled={singleStudentMode && interactionBusy}
        inert={singleStudentMode && interactionBusy}
        sx={{ border: 0, p: 0, m: 0, minWidth: 0, flexShrink: 0 }}
      >
        <CustomBreadcrumbs
          heading="Student Enrollment"
          description="Assign class details, confirm fees and prepare app login."
          tooltipProps={
            {
              title: singleStudentMode
                ? 'Complete the student setup, then send credentials manually from App Login.'
                : studentSetupTooltip,
              sx: { textAlign: 'left' },
            } as TooltipProps
          }
          isBack={singleStudentMode}
          onBack={closeStudentSetup}
          links={[
            { name: 'Student', href: studentPaths.dashboard },
            { name: 'Onboarding' },
            { name: 'Student Enrollment' },
          ]}
        />
      </Box>

      {singleStudentMode && !selectedStudent && !focusedCaseQuery.isError && (
        <Stack spacing={1.5} role="status" aria-label="Loading student setup" aria-busy>
          <Skeleton variant="rounded" height={64} />
          <Skeleton variant="rounded" height={220} />
          <Skeleton variant="rounded" height={240} />
        </Stack>
      )}
      {(singleStudentMode || taskDrawerView) &&
        focusedCaseId &&
        !selectedRow &&
        focusedCaseQuery.isError && (
          <StudentFeedback
            notificationKey="STU-0958"
            presentation="toast"
            severity="error"
            toastAction={
              <Button size="small" onClick={() => focusedCaseQuery.refetch()}>
                Retry
              </Button>
            }
          >
            Student setup could not be loaded. Refresh the page.
          </StudentFeedback>
        )}
      <Box
        data-testid="student-setup-worklist"
        sx={{
          display: singleStudentMode ? 'none' : 'flex',
          flexDirection: 'column',
          gap: 1,
          minWidth: 0,
          minHeight: 0,
          flex: 1,
        }}
      >
        <StudentSetupTaskNavigation
          activeView={activeView}
          getViewHref={getViewHref}
          actions={assignmentActions}
          onSelectView={(view) => {
            if (view !== activeView) navigate(() => router.push(getViewHref(view)));
          }}
        />
        <StudentSetupTaskPanel activeView={activeView}>
          {dashboardQueue && (
            <>
              <StudentFeedback notificationKey="STU-0959" presentation="toast" severity="info">
                Dashboard worklist: {dashboardQueue.replaceAll('-', ' ')}. Counts follow the
                selected academic scope.
              </StudentFeedback>
              <Label sx={{ alignSelf: 'flex-start' }}>
                Worklist: {dashboardQueue.replaceAll('-', ' ')}
              </Label>
            </>
          )}
          <StudentSetupFilters
            allowAllScope={dashboardScope}
            taskFilters={taskFilters}
            showAllClasses={!taskFilters}
            showUnassigned={showUnassigned}
            options={filterOptionsQuery.currentData}
            isLoading={filterOptionsQuery.isFetching}
            disabled={!academicYearId || filterOptionsQuery.isError || interactionBusy}
            selectedBoardId={selectedBoardId}
            selectedMediumId={selectedMediumId}
            selectedStandardId={selectedStandardId}
            selectedDivisionId={selectedDivisionId}
            onBoardChange={(value) => changeAcademicFilter('board', value)}
            onMediumChange={(value) => changeAcademicFilter('medium', value)}
            onStandardChange={(value) => changeAcademicFilter('class', value)}
            onDivisionChange={(value) => changeAcademicFilter('division', value)}
            actions={
              activeView === 'readiness' && (
                <StudentSetupMoreFilters
                  values={readinessFilters}
                  disabled={!academicYearId || interactionBusy}
                  onApply={applyReadinessFilters}
                />
              )
            }
          />

          {filterOptionsQuery.isError && (
            <StudentFeedback
              notificationKey="STU-0960"
              presentation="toast"
              severity="error"
              toastAction={
                <Button size="small" onClick={() => filterOptionsQuery.refetch()}>
                  Retry
                </Button>
              }
            >
              Class filters could not be loaded. Refresh the page.
            </StudentFeedback>
          )}

          {!academicYearId && showFilterAlert ? (
            <StudentFeedback
              notificationKey="STU-0961"
              presentation="inline"
              severity="info"
              onClose={() => setShowFilterAlert(false)}
            >
              Select an academic year to view student setup.
            </StudentFeedback>
          ) : null}
          {assignment.contextChanged && (
            <StudentFeedback
              notificationKey="STU-0962"
              presentation="persistent"
              severity="warning"
              action={
                <Button size="small" disabled={interactionBusy} onClick={() => navigate(() => {})}>
                  Cancel editing
                </Button>
              }
            >
              The academic scope or task changed. Your previous edits are kept for review, but
              cannot be saved here. Cancel editing to load the current worklist.
            </StudentFeedback>
          )}

          <Box sx={{ minWidth: 0, minHeight: 0, flex: 1, display: 'flex' }}>
            <Stack spacing={1} sx={{ minWidth: 0, minHeight: 0, flex: 1 }}>
              {activeView === 'roll-number' && rollScope && rollContext.isError && (
                <StudentFeedback
                  notificationKey="STU-0963"
                  presentation="toast"
                  severity="error"
                  toastAction={
                    <Button
                      size="small"
                      disabled={interactionBusy}
                      onClick={() => rollContext.refetch()}
                    >
                      Retry
                    </Button>
                  }
                >
                  Roll number settings could not be loaded. Refresh the page.
                </StudentFeedback>
              )}
              <StudentSetupTable
                rows={displayedRows}
                showSelection={showAssignmentSelection && canManageOnboarding}
                divisionEditorIds={divisionEditorIds}
                divisionChoices={divisionChoices}
                focusedDivisionStudentId={searchParams.get('divisionStudent')}
                feeConfirmationErrors={feeConfirmationErrors}
                feeAssignments={feeAssignments}
                feeAssignmentsLoading={feeAssignmentsQuery.isLoading}
                onAssignDivision={canManageOnboarding ? goToDivision : undefined}
                onChangeEnrolledDivision={
                  canRequestRecordChange && academicYearId
                    ? (studentId) =>
                        navigate(() => setEnrolledDivisionChange({ studentId, academicYearId }))
                    : undefined
                }
                manualEditing={assignment.manualEditing}
                editableIds={assignment.editableIds}
                manualValues={assignment.form.values.values}
                manualErrors={assignment.manualErrors}
                assignmentMessages={assignment.messages}
                assignmentBusy={
                  interactionBusy ||
                  (assignmentType === 'division' &&
                    (onboardingQuery.isFetching || onboardingQuery.isError))
                }
                selectionLocked={Boolean(stagedGr)}
                onManualChange={(id, value) => {
                  if (interactionBusy || assignment.contextChanged || !canManageOnboarding) return;
                  if (
                    assignmentType === 'division' &&
                    (onboardingQuery.isFetching || onboardingQuery.isError)
                  )
                    return;
                  if (assignmentType === 'division' && !assignment.manualEditing) {
                    if (divisionEditorIds.includes(id))
                      assignment.startManual(displayedRows, { id, value });
                  } else {
                    assignment.form.setFieldValue(`values.${id}`, value);
                  }
                }}
                onManualBlur={(id) => assignment.form.setFieldTouched(`values.${id}`)}
                isLoading={
                  assignmentScopeLoading ||
                  onboardingQuery.isLoading ||
                  (onboardingQuery.isFetching && !displayedRows.length && !assignment.manualEditing)
                }
                isError={onboardingQuery.isError}
                isRefreshing={Boolean(onboardingQuery.isFetching && onboardingQuery.currentData)}
                onRetry={() => onboardingQuery.refetch()}
                view={activeView}
                tableId={`student-onboarding-${activeView}-worklist`}
                tableTitle={
                  activeView === 'readiness'
                    ? 'Student setup status'
                    : assignmentViewMeta[activeView].title
                }
                noDataText={
                  !academicYearId
                    ? 'Select an academic year to view onboarding students.'
                    : cancelledOnly
                      ? 'No cancelled cases match the selected filters.'
                      : !worklistScopeReady
                        ? !validTaskClass
                          ? 'No classes are available for the selected board and medium.'
                          : 'No divisions are available for the selected class.'
                        : hasWorklistFilters
                          ? 'No students match the selected filters.'
                          : 'No students are in onboarding for this academic year.'
                }
                noDataDescription={
                  academicYearId &&
                  !hasWorklistFilters &&
                  activeView === 'readiness' &&
                  !cancelledOnly
                    ? 'Students appear here after an admission is accepted.'
                    : undefined
                }
                onClearWorklistFilters={
                  hasWorklistFilters && academicYearId ? clearWorklistFilters : undefined
                }
                toolbarFilters={
                  (today || originalsPending) && (
                    <StudentSetupFilterChips
                      values={readinessFilters}
                      disabled={interactionBusy}
                      onApply={applyReadinessFilters}
                    />
                  )
                }
                onOpen={(id) => navigate(() => openStudentSetup(id))}
                onOpenTask={(id, view) => navigate(() => openStudentSetup(id, view))}
                selectedStudentIds={selectedStudentIds}
                onToggleSelection={toggleStudent}
                allStudentsSelected={allStudentsSelected}
                someStudentsSelected={someStudentsSelected}
                onToggleAll={toggleAll}
                totalCount={
                  assignment.displayedTotalCount ?? onboardingQuery.currentData?.totalCount ?? 0
                }
                page={tablePage}
                rowsPerPage={rowsPerPage}
                searchTerm={searchTerm}
                onPaginationChange={(page, nextRowsPerPage) =>
                  navigate(() => {
                    setTablePage(page);
                    setRowsPerPage(nextRowsPerPage);
                    setSelectedStudentIds([]);
                  })
                }
                onSearchChange={(value) =>
                  navigate(() => {
                    const next = new URLSearchParams(searchParams.toString());
                    if (value.trim()) next.set('search', value.trim());
                    else next.delete('search');
                    setTablePage(1);
                    const query = next.toString();
                    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
                    setSelectedStudentIds([]);
                  })
                }
                columnFilters={columnFilters}
                onColumnFilterChange={handleColumnFilterChange}
                sorts={sorts}
                onSortChange={handleSortChange}
                placementOptions={placementOptions}
                isServerBacked
              />
            </Stack>
          </Box>
        </StudentSetupTaskPanel>
      </Box>

      {selectedStudent?.source === 'onboarding-case' && !taskDrawerView && (
        <Box
          inert={Boolean(caseDrawer)}
          sx={{ display: 'flex', flex: 1, minWidth: 0, minHeight: 0 }}
        >
          <StudentQuickSetupPage
            key={selectedStudent.id}
            student={selectedStudent}
            academicYearId={academicYearId}
            initialSection={drawerTaskView ?? activeView}
            canManage={canManageOnboarding}
            onClose={closeStudentSetup}
            onShowDetails={() => openCaseDrawer('details')}
            onShowFees={() => openCaseDrawer('fees')}
            onNext={
              nextSetupStudent
                ? () => navigate(() => openStudentSetup(nextSetupStudent.id))
                : undefined
            }
            onStateChange={setQuickSetupState}
          />
        </Box>
      )}
      {(selectedStudent?.source !== 'onboarding-case' ||
        caseDrawer ||
        taskDrawerView) && (
        <StudentSetupDrawer
          presentation={openedTaskDrawerView ? 'task' : caseDrawer === 'details' ? 'details' : 'workflow'}
          feeAssignmentLayout={caseDrawer === 'fees'}
          academicYearId={academicYearId}
          initialView={caseDrawer === 'details' ? 'details' : undefined}
          taskView={
            openedTaskDrawerView ?? (caseDrawer === 'details' ? 'readiness' : (drawerTaskView ?? activeView))
          }
          open={Boolean(selectedStudent) && !drawerExit.closing}
          exiting={drawerExit.closing}
          onExited={drawerExit.onExited}
          student={selectedStudent}
          onClose={closeSetupDrawer}
          onFeeConfirmationErrorChange={updateFeeConfirmationError}
          onAssignDivision={() =>
            selectedStudent && openAssignment('division', [selectedStudent.id])
          }
          onAssignGrNumber={() =>
            selectedStudent && openAssignment('gr-number', [selectedStudent.id])
          }
          onAssignRollNumber={() =>
            selectedStudent && openAssignment('roll-number', [selectedStudent.id])
          }
          onPrimaryAction={runPrimaryCaseAction}
          primaryActionLoading={
            refreshReadinessState.isLoading || activateOnboardingState.isLoading
          }
          canManage={canManageOnboarding}
          canCancel={canCancelOnboarding}
        />
      )}
      {operationalAssignmentStudent ? (
        <StudentOnboardingOperationDialog
          assignmentType={assignmentRequest?.type ?? null}
          student={operationalAssignmentStudent}
          onClose={() => setAssignmentRequest(null)}
        />
      ) : null}
      {autoAssignment && (
        <StudentSetupAutoAssignmentDialog
          type={autoAssignment.type}
          students={autoAssignment.students}
          busy={assignment.busy}
          results={assignment.results}
          onAssign={(divisionId) =>
            divisionId
              ? assignment.assignDivisionToSelected(autoAssignment.students, divisionId)
              : Promise.resolve([])
          }
          onClose={() => {
            if (!assignment.busy) setAutoAssignment(null);
          }}
        />
      )}
      {correctionOpen && (
        <CustomDialog
          open
          title="Save number changes"
          maxWidth="xs"
          disableClose={interactionBusy}
          guardUnsavedChanges={false}
          handleClose={() => setCorrectionContext(null)}
          formProps={{
            noValidate: true,
            onSubmit: async (event) => {
              event.preventDefault();
              if (assignmentUnavailable || interactionBusy || !assignment.form.values.reason.trim())
                return;
              await assignment.form.submitForm();
              setCorrectionContext(null);
            },
          }}
        >
          <DialogScrollContent>
            <TextField
              autoFocus
              fullWidth
              required
              label="Correction reason"
              size="small"
              value={assignment.form.values.reason}
              disabled={interactionBusy}
              onChange={(event) => assignment.form.setFieldValue('reason', event.target.value)}
              slotProps={{ htmlInput: { maxLength: 1000 } }}
            />
          </DialogScrollContent>
          <DialogActions>
            <Button
              size="small"
              variant="outlined"
              disabled={interactionBusy}
              onClick={() => setCorrectionContext(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="small"
              variant="contained"
              loading={interactionBusy}
              disabled={assignmentUnavailable || !assignment.form.values.reason.trim()}
            >
              Save
            </Button>
          </DialogActions>
        </CustomDialog>
      )}
      {enrolledDivisionChange && (
        <StudentDivisionChangeDialog
          {...enrolledDivisionChange}
          onClose={() => setEnrolledDivisionChange(null)}
          onSubmitted={() => setEnrolledDivisionChange(null)}
        />
      )}
      {confirmation}
      {rollWorkspace && (
        <StudentRollNumberWorkspace
          key={`${rollWorkspace.scope.academicYearId}:${rollWorkspace.scope.standardId}:${rollWorkspace.scope.divisionId}:${rollWorkspace.batchId ?? 'auto'}`}
          scope={rollWorkspace.scope}
          presentation="quick"
          caseIds={rollWorkspace.caseIds}
          batchId={rollWorkspace.batchId}
          operation={rollWorkspace.batchId ? undefined : 'assign-missing'}
          onClose={() => setRollWorkspace(null)}
          onApplied={assignment.applyRollBatchRows}
          onInteractionChange={setLockInteraction}
        />
      )}
    </Stack>
  );
}
