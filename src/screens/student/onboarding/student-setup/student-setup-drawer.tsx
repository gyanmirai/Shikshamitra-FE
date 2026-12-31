'use client';

import type { RootState } from 'src/redux/store';
import type {
  StudentSiblingParentSelection,
  StudentGuardianAccessSelection,
} from 'src/redux/student/onboarding/student-onboarding-types';

import Link from 'next/link';
import { useSelector } from 'react-redux';
import { useTabs } from 'src/hooks/use-tabs';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { CustomTabs } from 'src/components/custom-tabs';
import { studentPaths } from 'src/constants/student-menu';
import { fDateTime, formatStr } from 'src/utils/format-time';
import { hasGrantedPermission } from 'src/utils/permissions';
import { LoadingButton } from 'src/components/loading-button';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionCard } from 'src/components/form-section-card';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { financePaths, financePermissions } from 'src/constants/finance-menu';
import { useId, useRef, useMemo, useState, useEffect, type ReactNode } from 'react';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import { FormPrerequisiteNavigationContext } from 'src/components/form-prerequisites';
import { renderUnsavedConfirmation } from 'src/components/confirm-dialog/render-unsaved-confirmation';
import FinancePolicyDrawerHeader from 'src/screens/finance/policies/components/FinancePolicyDrawerHeader';
import {
  useGetStudentOnboardingCaseQuery,
  usePreviewStudentOnboardingActivationQuery,
} from 'src/redux/student/onboarding/student-onboarding-api';
import {
  Box,
  Tab,
  Alert,
  Stack,
  Button,
  Drawer,
  Divider,
  Skeleton,
  Accordion,
  IconButton,
  Typography,
  DialogActions,
  AccordionDetails,
  AccordionSummary,
} from '@mui/material';

import StudentOnboardingFees from './student-onboarding-fees';
import { studentSetupStatusMeta } from './student-setup-summary';
import { StudentSetupLoadingFields } from './student-setup-loading';
import StudentPhotoAvatar from '../../components/student-photo-avatar';
import OnboardingFinanceAssignment from './onboarding-finance-assignment';
import { hasAssignedDivision, type StudentSetupView } from './student-setup-view';
import StudentOnboardingPortalAccounts from './student-onboarding-portal-accounts';
import StudentOnboardingCaseOperations from './student-onboarding-case-operations';
import StudentFeeStructureSettingsDrawer from './student-fee-structure-settings-drawer';
import StudentOnboardingStepWaiverDialog from './student-onboarding-step-waiver-dialog';
import StudentOnboardingWorkflowDocuments from './student-onboarding-workflow-documents';
import { ApplicationJourneyHistory } from '../../admissions/application-detail/application-journey-history';
import {
  ActivityHistorySkeleton,
  ActivityHistoryTimeline,
} from '../../components/activity-history-timeline';
import {
  onboardingCheckMeta,
  getReadinessSummary,
  mapOnboardingEventToActivity,
} from './student-onboarding-model';

import type { StudentOnboardingFeesState } from './student-onboarding-fees';
import type { StudentParentSiblingActivationState } from './student-parent-sibling-state';
import type { StudentOnboardingItem, OnboardingChecklistItem } from './student-onboarding-model';

type StudentSetupDrawerProps = {
  open: boolean;
  student: StudentOnboardingItem | null;
  onClose: () => void;
  onFeeConfirmationErrorChange?: (caseId: string, hasError: boolean) => void;
  exiting?: boolean;
  onExited?: () => void;
  onAssignDivision?: () => void;
  onAssignGrNumber?: () => void;
  onAssignRollNumber?: () => void;
  onPrimaryAction?: (
    student: StudentOnboardingItem,
    concurrencyStamp?: string,
    action?: 'refresh' | 'activate',
    siblingParentSelection?: StudentSiblingParentSelection,
    guardianAccessSelection?: StudentGuardianAccessSelection
  ) => void | Promise<void>;
  primaryActionLoading?: boolean;
  canManage?: boolean;
  canCancel?: boolean;
  academicYearId?: string;
  taskView?: StudentSetupView;
  initialView?: DrawerView;
  presentation?: 'workflow' | 'details' | 'task';
  feeAssignmentLayout?: boolean;
};

const displayValue = (value?: string | number | null) =>
  value === undefined || value === null || value === '' ? '—' : value;

const primaryActions = {
  'to-prepare': { label: 'Refresh Readiness', icon: 'mdi:clipboard-check-outline' },
  'awaiting-approval': { label: 'Refresh Readiness', icon: 'mdi:refresh' },
  'ready-to-activate': { label: 'Activate Student', icon: 'mdi:account-arrow-right-outline' },
  'action-required': { label: 'Refresh Readiness', icon: 'mdi:refresh' },
  provisioning: { label: 'Check completion', icon: 'mdi:clipboard-check-outline' },
  completed: { label: 'Completed', icon: 'mdi:check-decagram-outline' },
  cancelled: { label: 'Cancelled', icon: 'mdi:cancel' },
} as const;

const DRAWER_TABS = [
  { value: 'tasks', label: 'Tasks' },
  { value: 'details', label: 'Details & Checks' },
  { value: 'history', label: 'History' },
] as const;

type DrawerView = (typeof DRAWER_TABS)[number]['value'];

const onboardingHistoryIcons: Record<string, string> = {
  ReadinessRefreshed: 'mdi:clipboard-check-outline',
  StepChanged: 'mdi:clipboard-edit-outline',
  IdentifiersPrepared: 'mdi:card-account-details-outline',
  Activated: 'mdi:check-circle-outline',
  ActivationFailed: 'mdi:alert-circle-outline',
  Cancelled: 'mdi:cancel',
};

function SectionCard({
  icon,
  title,
  description,
  children,
}: {
  icon: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <FormSectionCard
      icon={icon}
      title={title}
      titleTypographyProps={{ component: 'h3' }}
      descriptionTooltip={description}
    >
      {children}
    </FormSectionCard>
  );
}

function KeyValueGrid({ items }: { items: Array<[string, ReactNode]> }) {
  return (
    <Box
      component="dl"
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
        columnGap: 2,
        rowGap: 0.5,
        m: 0,
      }}
    >
      {items.map(([label, value]) => (
        <Box
          key={label}
          sx={{
            minWidth: 0,
            py: 1,
            borderBottom: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Typography variant="caption" color="text.secondary" component="dt">
            {label}
          </Typography>
          <Typography
            variant="body2"
            fontWeight={600}
            component="dd"
            sx={{ m: 0, mt: 0.25, overflowWrap: 'anywhere' }}
          >
            {value}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

export default function StudentSetupDrawer({
  open,
  student,
  onClose,
  exiting = false,
  onExited,
  onAssignDivision,
  onAssignGrNumber,
  onAssignRollNumber,
  onFeeConfirmationErrorChange,
  onPrimaryAction,
  primaryActionLoading = false,
  canManage = false,
  canCancel = false,
  academicYearId,
  taskView = 'readiness',
  initialView,
  presentation = 'workflow',
  feeAssignmentLayout = false,
}: StudentSetupDrawerProps) {
  const detailsOnly = presentation === 'details';
  const isFeesTask = presentation === 'task' && taskView === 'fees';
  const isAppLoginTask = presentation === 'task' && taskView === 'credentials';
  const taskTitle = isFeesTask ? 'Fees' : isAppLoginTask ? 'App Login' : undefined;
  const feesFormId = useId();
  const lastStudentRef = useRef(student);
  const scrollRef = useRef<HTMLDivElement>(null);
  if (student) {
    lastStudentRef.current = student;
  }
  const activeStudent = student || lastStudentRef.current;
  const [confirmActivation, setConfirmActivation] = useState(false);
  const [waiverCheck, setWaiverCheck] = useState<OnboardingChecklistItem | null>(null);
  const [showPassedChecks, setShowPassedChecks] = useState(false);
  const [credentialsBusy, setCredentialsBusy] = useState(false);
  const [feesState, setFeesState] = useState<StudentOnboardingFeesState>();
  const [feeSettingsOpen, setFeeSettingsOpen] = useState(false);
  const [parentState, setParentState] = useState<StudentParentSiblingActivationState>();
  const [parentValidationAttempt, setParentValidationAttempt] = useState(0);
  const drawerBusy =
    primaryActionLoading || credentialsBusy || Boolean(isFeesTask && feesState?.busy);
  const permissions = useSelector((state: RootState) => state.auth?.permissions);
  const currentYearId = useSelector((state: RootState) => state.globalState?.currentYear?.id);
  const canViewAdmissions = hasGrantedPermission(
    permissions,
    'Students.Admissions.Applications.View'
  );
  const defaultView: DrawerView = detailsOnly
    ? 'details'
    : (initialView ??
      (student?.source === 'onboarding-case' &&
      student.backendStatus !== 4 &&
      student.backendStatus !== 5
        ? 'tasks'
        : 'details'));
  const { value: view, setValue: setView, onChange: onViewChange } = useTabs(defaultView);
  const capturedFieldsQuery = useGetStudentOnboardingCaseQuery(activeStudent?.id ?? '', {
    skip:
      (!open && !exiting) ||
      (taskTitle
        ? !academicYearId
        : !detailsOnly && taskView === 'credentials' && view !== 'history') ||
      activeStudent?.source !== 'onboarding-case',
  });
  const exactCase =
    capturedFieldsQuery.currentData?.id === activeStudent?.id
      ? capturedFieldsQuery.currentData
      : undefined;
  const historyCase = capturedFieldsQuery.isError ? undefined : exactCase;
  const taskCase = taskTitle ? exactCase : undefined;
  const taskScopeReady = Boolean(academicYearId && taskCase?.academicYearId === academicYearId);
  const financeFeeCase =
    isFeesTask && taskScopeReady && taskCase?.studentEnrollmentId && taskCase.studentId
      ? taskCase
      : undefined;
  const canEditFeeTask =
    isFeesTask &&
    taskScopeReady &&
    canManage &&
    !taskCase?.studentEnrollmentId &&
    ![4, 5, 6].includes(taskCase?.status ?? -1);
  const useFeeAssignmentLayout =
    feeAssignmentLayout && isFeesTask && !financeFeeCase && !activeStudent?.studentEnrollmentId;
  const settingPermissions = financePermissions.fees.settings.feeStructureActions;
  const canSetUpFeeStructure =
    useFeeAssignmentLayout &&
    taskScopeReady &&
    currentYearId === academicYearId &&
    hasGrantedPermission(permissions, settingPermissions.view) &&
    hasGrantedPermission(permissions, settingPermissions.create);
  const prerequisiteNavigation = useMemo(
    () =>
      useFeeAssignmentLayout
        ? {
            href: financePaths.fees.settings.feeStructure,
            open: () => {
              if (canSetUpFeeStructure && !drawerBusy) setFeeSettingsOpen(true);
            },
            disabled: !canSetUpFeeStructure || drawerBusy,
          }
        : null,
    [useFeeAssignmentLayout, canSetUpFeeStructure, drawerBusy]
  );
  const { requestNavigation, confirmation } = useUnsavedNavigation(
    Boolean(open && taskScopeReady && isFeesTask && feesState?.dirty),
    {
      guardContextChanges: Boolean(open && taskTitle),
      renderConfirmation: renderUnsavedConfirmation,
      blockNavigation: Boolean(open && taskTitle && drawerBusy),
    }
  );
  const close = () => {
    if (drawerBusy || feeSettingsOpen) return;
    if (taskTitle) requestNavigation(onClose);
    else onClose();
  };
  const admissionDetails = detailsOnly ? historyCase : capturedFieldsQuery.data;
  const handlingEvents = historyCase
    ? historyCase.events.map(mapOnboardingEventToActivity)
    : (activeStudent?.activity ?? []);
  const historyLoading = capturedFieldsQuery.isFetching && (!historyCase || !handlingEvents.length);
  const activationPreviewQuery = usePreviewStudentOnboardingActivationQuery(
    activeStudent?.id ?? '',
    {
      skip:
        !confirmActivation ||
        !activeStudent ||
        activeStudent.source !== 'onboarding-case' ||
        activeStudent.backendStatus === 4 ||
        activeStudent.backendStatus === 5,
      refetchOnMountOrArgChange: true,
    }
  );

  useEffect(() => {
    if (student) {
      setConfirmActivation(false);
      setWaiverCheck(null);
      setShowPassedChecks(false);
    }
  }, [student]);

  useEffect(() => {
    if (open) setView(defaultView);
  }, [student?.id, defaultView, open, setView]);

  useEffect(() => {
    if (
      view === 'history' &&
      activeStudent?.source !== 'onboarding-case' &&
      !activeStudent?.activity.length
    )
      setView('details');
  }, [view, activeStudent?.source, activeStudent?.activity.length, setView]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [view]);

  useEffect(() => {
    if (!taskScopeReady) {
      setFeesState(undefined);
    }
  }, [taskScopeReady]);

  useEffect(() => {
    if (!open || !canSetUpFeeStructure) setFeeSettingsOpen(false);
  }, [open, canSetUpFeeStructure]);

  if (!activeStudent) return null;

  const status = studentSetupStatusMeta[activeStudent.status];
  const readiness = getReadinessSummary(activeStudent);
  const canOpenActivation =
    activeStudent.source === 'onboarding-case' &&
    !activeStudent.studentEnrollmentId &&
    (activeStudent.backendStatus === 2 || readiness.blockingCount === 0);
  const primaryAction =
    activeStudent.studentEnrollmentId && activeStudent.backendStatus !== 4
      ? primaryActions.provisioning
      : canOpenActivation
        ? { label: 'Activate Student', icon: 'mdi:account-arrow-right-outline' }
        : primaryActions[activeStudent.status];
  const activationPreview = activationPreviewQuery.data;
  const activationPreviewReady =
    activationPreview?.status === 2 &&
    !activationPreview.lastError?.trim() &&
    !activationPreview.studentEnrollmentId;
  const canRunPrimaryAction =
    activeStudent.source === 'onboarding-case' &&
    activeStudent.backendStatus !== 4 &&
    activeStudent.backendStatus !== 5 &&
    canManage &&
    Boolean(onPrimaryAction);
  const firstBlocker = activeStudent.readinessItems.find(
    (check) => check.blocking && check.status !== 'passed'
  );
  const readinessChecks = activeStudent.readinessItems.filter(
    (check) => check.status !== 'not-required'
  );
  const passedChecks = readinessChecks.filter((check) => check.status === 'passed');
  const checksNeedingAttention = readinessChecks.filter((check) => check.status !== 'passed');
  const taskUnavailable = Boolean(taskTitle && !taskScopeReady);
  let taskNotice: ReactNode;
  if (taskUnavailable) {
    if (!academicYearId) {
      taskNotice = <Alert severity="info">Select an academic year to open this task.</Alert>;
    } else if (activeStudent.source !== 'onboarding-case') {
      taskNotice = <Alert severity="info">This student has no onboarding case.</Alert>;
    } else if (taskCase) {
      const year = taskCase.academicYearName || 'the student’s academic year';
      taskNotice = <Alert severity="info">Switch to {year} to continue.</Alert>;
    } else if (capturedFieldsQuery.isLoading || capturedFieldsQuery.isFetching) {
      taskNotice = <StudentSetupLoadingFields label={`Loading ${taskTitle}`} />;
    } else {
      taskNotice = (
        <Alert
          severity="error"
          action={
            <Button size="small" color="inherit" onClick={() => capturedFieldsQuery.refetch()}>
              Retry
            </Button>
          }
        >
          The student’s onboarding case could not be loaded.
        </Alert>
      );
    }
  }

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={close}
      onTransitionExited={() => {
        setFeesState(undefined);
        onExited?.();
      }}
      PaperProps={{
        inert: !open || feeSettingsOpen || undefined,
        role: detailsOnly || taskTitle ? 'dialog' : undefined,
        'aria-modal': detailsOnly || taskTitle ? true : undefined,
        'aria-labelledby': 'student-setup-drawer-title',
        sx: {
          width: useFeeAssignmentLayout
            ? { xs: '100%', sm: 'min(900px, 95vw)' }
            : { xs: '100%', sm: 'min(800px, 96vw)' },
          maxWidth: '100%',
          display: 'flex',
          flexDirection: 'column',
          overscrollBehavior: 'contain',
        },
      }}
    >
      {useFeeAssignmentLayout ? (
        <FinancePolicyDrawerHeader
          title={`Assign Fee Structure for ${activeStudent.studentName}`}
          titleId="student-setup-drawer-title"
          helpText="Choose the published fee structure and included fee heads for this student's admission."
          onClose={close}
          disabled={drawerBusy || feeSettingsOpen}
        />
      ) : (
        <Stack
          component="header"
          direction="row"
          alignItems="flex-start"
          spacing={1}
          sx={{
            px: { xs: 1.5, sm: 2 },
            py: 1.5,
            flexShrink: 0,
            bgcolor: 'background.paper',
            borderBottom: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0, flex: 1 }}>
            <StudentPhotoAvatar
              studentId={open || exiting ? activeStudent.studentId : undefined}
              alt={activeStudent.studentName}
              sx={{ bgcolor: 'action.selected', color: 'text.secondary', width: 44, height: 44 }}
            >
              {activeStudent.studentName.charAt(0).toUpperCase()}
            </StudentPhotoAvatar>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Stack direction="row" alignItems="center" flexWrap="wrap" columnGap={0.5}>
                <Typography
                  id="student-setup-drawer-title"
                  component="h2"
                  variant="h6"
                  sx={{ minWidth: 0, overflowWrap: 'anywhere' }}
                >
                  {taskTitle ?? activeStudent.studentName}
                </Typography>
                {!taskTitle && (
                  <Label color={status.color} variant="outlined">
                    {status.label}
                  </Label>
                )}
                <InfoTooltipIcon
                  title={
                    isFeesTask
                      ? 'Review this student’s optional fee structure and collections.'
                      : isAppLoginTask
                        ? 'Review the saved login emails for this student and their parent or guardian.'
                        : detailsOnly
                          ? 'Saved admission details, academic placement and assigned student numbers.'
                          : activeStudent.source === 'onboarding-case'
                            ? 'This live case saves readiness and activation changes to the onboarding service. Actions require the appropriate permission.'
                            : 'This Student Records view cannot change admission readiness, approvals, or account state.'
                  }
                  label={
                    taskTitle ? `${taskTitle} information` : 'Student onboarding case information'
                  }
                />
              </Stack>
              {!taskTitle && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  noWrap
                  sx={{ display: 'block', overflowWrap: 'anywhere' }}
                >
                  {activeStudent.applicationNumber} · {activeStudent.standardName} /{' '}
                  {activeStudent.divisionName}
                </Typography>
              )}
            </Box>
          </Stack>
          <IconButton
            aria-label={`Close ${taskTitle ?? 'Student Enrollment'}`}
            onClick={close}
            disabled={drawerBusy}
            sx={{ width: 44, height: 44, flexShrink: 0 }}
          >
            <Iconify icon={GlobalIcons.cancel} width={20} />
          </IconButton>
        </Stack>
      )}

      {!detailsOnly && taskView === 'readiness' && (
        <CustomTabs
          value={view}
          onChange={onViewChange}
          guardUnsavedChanges={false}
          variant="scrollable"
          scrollButtons="auto"
          allowScrollButtonsMobile
          aria-label="Student onboarding case sections"
          sx={{ px: { xs: 0.5, sm: 1 }, borderBottom: '1px solid', borderColor: 'divider' }}
        >
          {DRAWER_TABS.filter(
            (tab) =>
              (tab.value !== 'tasks' || activeStudent.source === 'onboarding-case') &&
              (tab.value !== 'history' ||
                activeStudent.source === 'onboarding-case' ||
                handlingEvents.length > 0)
          ).map((tab) => (
            <Tab
              key={tab.value}
              id={`student-case-${tab.value}-tab`}
              aria-controls={`student-case-${tab.value}-panel`}
              value={tab.value}
              label={tab.label}
              disabled={drawerBusy}
            />
          ))}
        </CustomTabs>
      )}

      <Scrollbar
        ref={scrollRef}
        sx={
          useFeeAssignmentLayout
            ? { px: { xs: 2, sm: 3 }, py: 2, flex: 1, minHeight: 0 }
            : { p: { xs: 1.5, sm: 2 }, flex: 1, minHeight: 0, bgcolor: 'background.neutral' }
        }
      >
        {taskUnavailable ? (
          taskNotice
        ) : !detailsOnly && taskView !== 'readiness' ? (
          <Stack spacing={1.5}>
            {isFeesTask ? (
              <>
                {financeFeeCase && (
                  <OnboardingFinanceAssignment
                    key={`${financeFeeCase.academicYearId}:${financeFeeCase.studentId}`}
                    student={financeFeeCase}
                    disabled={drawerBusy}
                    variant="section"
                  />
                )}
                <FormPrerequisiteNavigationContext.Provider value={prerequisiteNavigation}>
                  <StudentOnboardingFees
                    key={activeStudent.id}
                    caseId={activeStudent.id}
                    canManage={canManage}
                    compact
                    showInlineHelp={false}
                    formId={feesFormId}
                    financeDrawerLayout={useFeeAssignmentLayout}
                    showAdmissionFeesOnly={Boolean(financeFeeCase)}
                    onStateChange={setFeesState}
                    onConfirmationErrorChange={onFeeConfirmationErrorChange}
                  />
                </FormPrerequisiteNavigationContext.Provider>
              </>
            ) : taskView === 'fees' ? (
              <SectionCard
                icon="mdi:receipt-text-outline"
                title="Fee structure"
                description="Fee assignment and payment are optional and do not block activation."
              >
                <StudentOnboardingFees caseId={activeStudent.id} canManage={canManage} />
              </SectionCard>
            ) : taskView === 'credentials' ? (
              <SectionCard
                icon="mdi:account-key-outline"
                title={isAppLoginTask ? 'Recipients' : 'Credentials'}
                description="Create or link app access and send login details after activation."
              >
                <StudentOnboardingPortalAccounts
                  key={activeStudent.id}
                  student={activeStudent}
                  canManage={canManage}
                  taskDrawer={isAppLoginTask}
                  onBusyChange={setCredentialsBusy}
                  onParentStateChange={setParentState}
                  parentValidationAttempt={parentValidationAttempt}
                />
              </SectionCard>
            ) : (
              <SectionCard
                icon={
                  taskView === 'gr-number'
                    ? 'mdi:identifier'
                    : taskView === 'roll-number'
                      ? 'mdi:format-list-numbered'
                      : 'mdi:google-classroom'
                }
                title={
                  taskView === 'gr-number'
                    ? 'GR number'
                    : taskView === 'roll-number'
                      ? 'Roll number'
                      : 'Division'
                }
                description="Review and complete this student's selected assignment task."
              >
                {activeStudent.studentEnrollmentId && (
                  <StudentFeedback
                    notificationKey="STU-1047"
                    presentation="inline"
                    severity="info"
                    action={
                      <Button size="small" component={Link} href={studentPaths.records.directory}>
                        Open Student Records
                      </Button>
                    }
                  >
                    This student is active. Review identifier corrections in Student Records.
                  </StudentFeedback>
                )}
                <KeyValueGrid
                  items={[
                    [
                      taskView === 'gr-number'
                        ? 'GR number'
                        : taskView === 'roll-number'
                          ? 'Roll number'
                          : 'Division',
                      displayValue(
                        taskView === 'gr-number'
                          ? activeStudent.grNo
                          : taskView === 'roll-number'
                            ? activeStudent.rollNo
                            : activeStudent.divisionName
                      ),
                    ],
                  ]}
                />
                <Button
                  size="small"
                  variant="contained"
                  disabled={
                    !canManage ||
                    Boolean(activeStudent.studentEnrollmentId) ||
                    activeStudent.backendStatus === 5 ||
                    (taskView === 'gr-number'
                      ? Boolean(activeStudent.grNumberLocked && activeStudent.grNo)
                      : taskView === 'roll-number'
                        ? Boolean(activeStudent.rollNumberLocked && activeStudent.rollNo)
                        : false)
                  }
                  onClick={
                    taskView === 'gr-number'
                      ? onAssignGrNumber
                      : taskView === 'roll-number'
                        ? onAssignRollNumber
                        : onAssignDivision
                  }
                  sx={{ alignSelf: 'flex-end' }}
                >
                  {taskView === 'gr-number'
                    ? 'Assign / Change GR'
                    : taskView === 'roll-number'
                      ? 'Assign / Change Roll'
                      : 'Assign / Change Division'}
                </Button>
              </SectionCard>
            )}
          </Stack>
        ) : (
          <>
            {!detailsOnly && (
              <Box
                id="student-case-tasks-panel"
                role="tabpanel"
                aria-labelledby="student-case-tasks-tab"
                hidden={view !== 'tasks'}
                sx={{ display: view === 'tasks' ? 'block' : 'none' }}
              >
                <Stack spacing={1.5}>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    alignItems={{ sm: 'center' }}
                    justifyContent="space-between"
                    gap={1}
                    sx={{ px: 0.5 }}
                  >
                    <Box>
                      <Typography variant="subtitle2">
                        {firstBlocker
                          ? `Next: ${firstBlocker.label}`
                          : activeStudent.status === 'action-required'
                            ? 'Complete service handoffs'
                            : canOpenActivation
                              ? 'Ready to activate'
                              : activeStudent.studentEnrollmentId
                                ? 'Complete enrollment handoffs'
                                : 'No open tasks'}
                      </Typography>
                      {firstBlocker && (
                        <Typography variant="caption" color="text.secondary">
                          {firstBlocker.detail}
                        </Typography>
                      )}
                    </Box>
                    {readiness.requiredCount > 0 && (
                      <Button
                        size="small"
                        variant="text"
                        disabled={primaryActionLoading}
                        onClick={() => setView('details')}
                      >
                        {readiness.passedCount} of {readiness.requiredCount} checks passed
                      </Button>
                    )}
                  </Stack>

                  {activeStudent.source === 'onboarding-case' &&
                  activeStudent.backendStatus !== 4 &&
                  activeStudent.backendStatus !== 5 ? (
                    <SectionCard
                      icon="mdi:account-cog-outline"
                      title="Case Actions"
                      description="Review service handoffs and, while the case is open, update its admission route."
                    >
                      <StudentOnboardingCaseOperations
                        student={activeStudent}
                        canManage={canManage}
                        canCancel={canCancel}
                        onCancelled={onClose}
                      />
                    </SectionCard>
                  ) : null}

                  {view === 'tasks' && activeStudent.source === 'onboarding-case' && (
                    <SectionCard
                      icon="mdi:file-document-check-outline"
                      title="Required documents"
                      description="Complete the Offering's required evidence before activation."
                    >
                      <StudentOnboardingWorkflowDocuments
                        caseId={activeStudent.id}
                        canManage={canManage}
                        presentation="workspace"
                        hasDocumentRequirementsSnapshot={
                          capturedFieldsQuery.data?.hasDocumentRequirementsSnapshot ??
                          activeStudent.hasDocumentRequirementsSnapshot
                        }
                      />
                    </SectionCard>
                  )}
                  {activeStudent.source === 'onboarding-case' && (
                    <SectionCard
                      icon="mdi:receipt-text-outline"
                      title="Fee structure"
                      description="Confirm the existing published fee structure required for activation."
                    >
                      <StudentOnboardingFees caseId={activeStudent.id} canManage={canManage} />
                    </SectionCard>
                  )}

                  {activeStudent.source === 'onboarding-case' &&
                    activeStudent.studentEnrollmentId && (
                      <Accordion
                        variant="outlined"
                        disableGutters
                        sx={{ borderRadius: 2, boxShadow: 'none', '&:before': { display: 'none' } }}
                      >
                        <AccordionSummary
                          expandIcon={<Iconify icon="mdi:chevron-down" width={20} />}
                        >
                          <Stack direction="row" spacing={1} alignItems="center">
                            <Iconify
                              icon="mdi:account-key-outline"
                              width={20}
                              sx={{ color: 'text.secondary' }}
                            />
                            <Typography variant="subtitle2">Portal & Emails</Typography>
                          </Stack>
                        </AccordionSummary>
                        <AccordionDetails>
                          <StudentOnboardingPortalAccounts
                            key={activeStudent.id}
                            student={activeStudent}
                            canManage={canManage}
                            onBusyChange={setCredentialsBusy}
                            onParentStateChange={setParentState}
                            parentValidationAttempt={parentValidationAttempt}
                          />
                        </AccordionDetails>
                      </Accordion>
                    )}
                </Stack>
              </Box>
            )}

            <Box
              id="student-case-details-panel"
              role={detailsOnly ? undefined : 'tabpanel'}
              aria-labelledby={detailsOnly ? undefined : 'student-case-details-tab'}
              hidden={!detailsOnly && view !== 'details'}
              sx={{ display: detailsOnly || view === 'details' ? 'block' : 'none' }}
            >
              <Stack spacing={1.5}>
                <SectionCard
                  icon="mdi:file-check-outline"
                  title="Admission"
                  description="Admission details supplied by Enrollment and captured from the application."
                >
                  <KeyValueGrid
                    items={[
                      ['Admission reference', displayValue(activeStudent.admissionReference)],
                      ['Admission route', activeStudent.admissionRoute],
                      [
                        'Admission date',
                        activeStudent.admissionDate
                          ? fDateTime(activeStudent.admissionDate, formatStr.split.dateTime)
                          : '—',
                      ],
                      ...(activeStudent.source === 'onboarding-case'
                        ? (admissionDetails?.capturedStudentFields ?? []).map(
                            (field): [string, ReactNode] => [field.label, field.value]
                          )
                        : []),
                    ]}
                  />
                  {activeStudent.source === 'onboarding-case' &&
                    capturedFieldsQuery.isFetching &&
                    !capturedFieldsQuery.isError &&
                    !admissionDetails && (
                      <StudentSetupLoadingFields label="Loading additional admission details" />
                    )}
                  {activeStudent.source === 'onboarding-case' &&
                    capturedFieldsQuery.isError &&
                    !admissionDetails && (
                      <StudentFeedback
                        notificationKey="STU-1048"
                        presentation="toast"
                        severity="error"
                        toastAction={
                          <Button size="small" onClick={() => capturedFieldsQuery.refetch()}>
                            Retry
                          </Button>
                        }
                      >
                        Additional admission details could not be loaded.
                      </StudentFeedback>
                    )}
                </SectionCard>

                <SectionCard
                  icon="mdi:account-school-outline"
                  title="Placement & Identifiers"
                  description="Academic placement and assigned GR and roll numbers."
                >
                  <KeyValueGrid
                    items={[
                      ['Board', activeStudent.boardName],
                      ['Medium', activeStudent.mediumName],
                      ['Class', activeStudent.standardName],
                      ['Division', activeStudent.divisionName],
                      ['GR number', displayValue(activeStudent.grNo)],
                      ['Roll number', activeStudent.rollNo ?? 0],
                    ]}
                  />
                  {!detailsOnly && canManage && !activeStudent.studentEnrollmentId && (
                    <Stack
                      direction={{ xs: 'column', sm: 'row' }}
                      justifyContent="flex-end"
                      spacing={1}
                    >
                      <Button
                        variant="outlined"
                        size="small"
                        startIcon={<Iconify icon="mdi:google-classroom" width={18} />}
                        onClick={onAssignDivision}
                        disabled={primaryActionLoading}
                      >
                        {hasAssignedDivision(activeStudent) ? 'Change Division' : 'Assign Division'}
                      </Button>
                      <Button
                        variant="outlined"
                        size="small"
                        startIcon={<Iconify icon="mdi:identifier" width={18} />}
                        onClick={onAssignGrNumber}
                        disabled={primaryActionLoading}
                      >
                        {activeStudent.grNo ? 'Change GR No.' : 'Assign GR No.'}
                      </Button>
                      <Button
                        variant="outlined"
                        size="small"
                        startIcon={<Iconify icon="mdi:format-list-numbered" width={18} />}
                        onClick={onAssignRollNumber}
                        disabled={primaryActionLoading}
                      >
                        {activeStudent.rollNo !== undefined && activeStudent.rollNo !== null
                          ? 'Change Roll No.'
                          : 'Assign Roll No.'}
                      </Button>
                    </Stack>
                  )}
                </SectionCard>

                {!detailsOnly && (
                  <>
                    <Accordion
                      key={`documents-${activeStudent.id}`}
                      variant="outlined"
                      disableGutters
                      defaultExpanded={Boolean(activeStudent.documentsRequired)}
                      sx={{ borderRadius: 2, boxShadow: 'none', '&:before': { display: 'none' } }}
                    >
                      <AccordionSummary expandIcon={<Iconify icon="mdi:chevron-down" width={20} />}>
                        <Stack
                          direction="row"
                          alignItems="center"
                          spacing={1}
                          sx={{ width: 1, pr: 1 }}
                        >
                          <Iconify
                            icon="mdi:file-document-check-outline"
                            width={20}
                            sx={{ color: 'text.secondary' }}
                          />
                          <Typography component="span" variant="subtitle2" sx={{ flex: 1 }}>
                            Documents
                          </Typography>
                          {!activeStudent.documentsRequired && (
                            <Label color="default">None required</Label>
                          )}
                        </Stack>
                      </AccordionSummary>
                      <AccordionDetails>
                        {activeStudent.source === 'onboarding-case' ? (
                          view === 'details' ? (
                            <StudentOnboardingWorkflowDocuments
                              caseId={activeStudent.id}
                              canManage={canManage}
                              presentation="workspace"
                              hasDocumentRequirementsSnapshot={
                                capturedFieldsQuery.data?.hasDocumentRequirementsSnapshot ??
                                activeStudent.hasDocumentRequirementsSnapshot
                              }
                            />
                          ) : null
                        ) : (
                          <Stack
                            direction="row"
                            justifyContent="space-between"
                            alignItems="center"
                            gap={1}
                          >
                            <Box>
                              <Typography variant="body2" fontWeight={600}>
                                {activeStudent.documentsRequired
                                  ? `${activeStudent.documentsPassed} of ${activeStudent.documentsRequired} verified`
                                  : 'Document summary unavailable'}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                Corrections and uploads require a live onboarding case.
                              </Typography>
                            </Box>
                            <Label
                              color={
                                activeStudent.documentsRequired &&
                                activeStudent.documentsPassed === activeStudent.documentsRequired
                                  ? 'success'
                                  : activeStudent.documentsRequired
                                    ? 'warning'
                                    : 'default'
                              }
                            >
                              {activeStudent.documentsRequired &&
                              activeStudent.documentsPassed === activeStudent.documentsRequired
                                ? 'Verified'
                                : activeStudent.documentsRequired
                                  ? 'Pending'
                                  : 'Not connected'}
                            </Label>
                          </Stack>
                        )}
                      </AccordionDetails>
                    </Accordion>
                    <SectionCard
                      icon="mdi:clipboard-check-outline"
                      title="Readiness & Activation"
                      description="Blocking checks must pass before the activation action becomes available."
                    >
                      <Stack spacing={1}>
                        {checksNeedingAttention.length === 0 && (
                          <Typography variant="body2" color="text.secondary">
                            No readiness checks need attention.
                          </Typography>
                        )}
                        {[...checksNeedingAttention, ...(showPassedChecks ? passedChecks : [])].map(
                          (check) => {
                            const meta = onboardingCheckMeta[check.status];
                            return (
                              <Stack
                                key={check.key}
                                direction={{ xs: 'column', sm: 'row' }}
                                justifyContent="space-between"
                                alignItems={{ sm: 'center' }}
                                gap={1}
                                sx={{
                                  py: 1.25,
                                  borderBottom: '1px solid',
                                  borderColor: 'divider',
                                  '&:last-child': { borderBottom: 0 },
                                }}
                              >
                                <Stack
                                  direction="row"
                                  spacing={1}
                                  alignItems="flex-start"
                                  sx={{ minWidth: 0 }}
                                >
                                  <Iconify
                                    icon={meta.icon}
                                    width={18}
                                    sx={{ mt: 0.25, color: 'text.secondary' }}
                                  />
                                  <Box sx={{ minWidth: 0 }}>
                                    <Typography variant="body2" fontWeight={600}>
                                      {check.label}
                                    </Typography>
                                    {check.status === 'passed' && (
                                      <Typography variant="caption" color="text.secondary">
                                        Handled by: {check.handledByName || 'Name not recorded'}
                                      </Typography>
                                    )}
                                    {check.detail && (
                                      <Typography variant="caption" color="text.secondary">
                                        {check.detail}
                                      </Typography>
                                    )}
                                  </Box>
                                </Stack>
                                <Stack
                                  direction={{ xs: 'row', sm: 'column' }}
                                  alignItems={{ xs: 'center', sm: 'flex-end' }}
                                  spacing={0.5}
                                  sx={{ flexShrink: 0 }}
                                >
                                  <Label color={meta.color}>{meta.label}</Label>
                                  {activeStudent.source === 'onboarding-case' &&
                                  activeStudent.studentId &&
                                  canManage &&
                                  check.key === 'communication' &&
                                  check.status === 'failed' ? (
                                    <Button
                                      component={Link}
                                      href={`/student/profile?student=${encodeURIComponent(activeStudent.studentId)}&tab=general`}
                                      variant="text"
                                      size="small"
                                      disabled={primaryActionLoading}
                                    >
                                      Open student record
                                    </Button>
                                  ) : activeStudent.source === 'onboarding-case' &&
                                    canManage &&
                                    check.key === 'approval_review' &&
                                    check.status === 'pending' ? (
                                    <Button
                                      variant="text"
                                      color="primary"
                                      size="small"
                                      aria-label={`Record approval for ${check.label}`}
                                      disabled={primaryActionLoading}
                                      onClick={() => setWaiverCheck(check)}
                                    >
                                      Record approval
                                    </Button>
                                  ) : activeStudent.source === 'onboarding-case' &&
                                    canManage &&
                                    check.blocking &&
                                    check.status === 'failed' &&
                                    check.key !== 'final_readiness' ? (
                                    <Button
                                      variant="text"
                                      color="warning"
                                      size="small"
                                      aria-label={`Review exception for ${check.label}`}
                                      disabled={primaryActionLoading}
                                      onClick={() => setWaiverCheck(check)}
                                    >
                                      Review exception
                                    </Button>
                                  ) : null}
                                </Stack>
                              </Stack>
                            );
                          }
                        )}
                        {passedChecks.length > 0 && (
                          <Button
                            variant="text"
                            size="small"
                            disabled={primaryActionLoading}
                            onClick={() => setShowPassedChecks((current) => !current)}
                            sx={{ alignSelf: 'flex-start' }}
                          >
                            {showPassedChecks ? 'Hide' : 'Show'} {passedChecks.length} passed check
                            {passedChecks.length === 1 ? '' : 's'}
                          </Button>
                        )}
                      </Stack>
                    </SectionCard>
                  </>
                )}
              </Stack>
            </Box>

            {!detailsOnly && (
              <Box
                id="student-case-history-panel"
                role="tabpanel"
                aria-labelledby="student-case-history-tab"
                hidden={view !== 'history'}
                sx={{ display: view === 'history' ? 'block' : 'none' }}
              >
                <Stack spacing={1.5}>
                  {view === 'history' && canViewAdmissions && historyCase?.applicantId && (
                    <ApplicationJourneyHistory applicantId={historyCase.applicantId} />
                  )}
                  {capturedFieldsQuery.isError && !historyLoading ? (
                    <StudentFeedback
                      notificationKey="STU-1049"
                      presentation="toast"
                      severity="error"
                      toastAction={
                        <Button size="small" onClick={() => capturedFieldsQuery.refetch()}>
                          Retry
                        </Button>
                      }
                    >
                      Handling history could not be loaded.
                    </StudentFeedback>
                  ) : (
                    <FormSectionCard
                      icon="mdi:history"
                      title="Activity & Audit"
                      titleTypographyProps={{ component: 'h3' }}
                      descriptionTooltip="Preparation, approval and activation events for this onboarding case."
                      action={
                        !historyLoading &&
                        handlingEvents.length > 0 && (
                          <Typography variant="caption" color="text.secondary">
                            Newest first
                          </Typography>
                        )
                      }
                    >
                      {historyLoading ? (
                        <ActivityHistorySkeleton ariaLabel="Loading handling history" />
                      ) : handlingEvents.length > 0 ? (
                        <ActivityHistoryTimeline
                          ariaLabel="Onboarding activity and audit"
                          items={handlingEvents.map((event) => ({
                            id: event.id,
                            title: event.title.replace(
                              /(?<=[a-z\d])([A-Z][a-z]+)/g,
                              (word) => ` ${word.toLowerCase()}`
                            ),
                            icon: onboardingHistoryIcons[event.title] ?? 'mdi:history',
                            actor: `Handled by: ${event.actorName?.trim() || 'Name not recorded'}`,
                            description: event.detail,
                            occurredAt: event.occurredAt,
                          }))}
                        />
                      ) : (
                        <StudentFeedback
                          notificationKey="STU-1050"
                          presentation="inline"
                          severity="info"
                        >
                          No onboarding activity recorded yet.
                        </StudentFeedback>
                      )}
                    </FormSectionCard>
                  )}
                </Stack>
              </Box>
            )}
          </>
        )}
      </Scrollbar>

      {!detailsOnly && !isAppLoginTask && (
        <>
          <Divider />
          <Stack
            component="footer"
            direction={{ xs: 'column', sm: 'row' }}
            alignItems={{ sm: 'center' }}
            justifyContent="space-between"
            gap={1}
            sx={{
              px: useFeeAssignmentLayout ? { xs: 2, sm: 3 } : taskTitle ? { xs: 1.5, sm: 2 } : 2,
              py: useFeeAssignmentLayout ? 1.75 : 1.5,
              flexShrink: 0,
              bgcolor: 'background.paper',
            }}
          >
            {activeStudent.source !== 'onboarding-case' && (
              <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>
                This record has no onboarding case, so activation is unavailable.
              </Typography>
            )}
            <Stack
              direction="row"
              justifyContent={useFeeAssignmentLayout ? 'space-between' : 'flex-end'}
              gap={1}
              sx={{
                flexShrink: 0,
                ml: useFeeAssignmentLayout ? 0 : 'auto',
                width: useFeeAssignmentLayout ? '100%' : undefined,
              }}
            >
              <Button
                type="button"
                variant="outlined"
                size="small"
                color={taskTitle ? 'inherit' : undefined}
                startIcon={
                  <Iconify icon={taskTitle ? GlobalIcons.cancel : 'basil:cross-solid'} width={18} />
                }
                onClick={close}
                disabled={drawerBusy}
              >
                {canEditFeeTask ? 'Cancel' : 'Close'}
              </Button>
              {canEditFeeTask && feesState?.hasMatchingStructures !== false && (
                <Button
                  type="submit"
                  form={feesFormId}
                  variant="contained"
                  size="small"
                  color="inherit"
                  startIcon={<Iconify icon={GlobalIcons.submit} width={18} />}
                  loading={feesState?.busy}
                  disabled={drawerBusy || !feesState?.canSave || feesState.confirmed}
                >
                  Confirm fee structure
                </Button>
              )}
              {taskView === 'readiness' &&
                activeStudent.backendStatus !== 4 &&
                activeStudent.backendStatus !== 5 && (
                  <LoadingButton
                    variant="contained"
                    size="small"
                    startIcon={<Iconify icon={primaryAction.icon} width={18} />}
                    loading={primaryActionLoading}
                    disabled={credentialsBusy || !canRunPrimaryAction}
                    onClick={() => {
                      if (canOpenActivation) {
                        setConfirmActivation(true);
                        return;
                      }
                      onPrimaryAction?.(activeStudent, undefined, 'refresh');
                    }}
                  >
                    {primaryAction.label}
                  </LoadingButton>
                )}
            </Stack>
          </Stack>
        </>
      )}

      <CustomDialog
        open={confirmActivation && canManage}
        handleClose={() => setConfirmActivation(false)}
        title="Activate Student"
        maxWidth="sm"
        disableClose={primaryActionLoading}
        hasForm={false}
      >
        <DialogScrollContent dividers>
          <Stack spacing={1.5}>
            <Typography variant="body2" color="text.secondary">
              Activation commits placement and identifiers and creates enrollment for{' '}
              {activeStudent.studentName}.
            </Typography>
            {activationPreviewQuery.isFetching && !activationPreviewQuery.isError && (
              <Box role="status" aria-label="Checking activation readiness" aria-busy>
                <Skeleton variant="text" width="65%" height={24} />
              </Box>
            )}
            {activationPreviewQuery.isError ? (
              <StudentFeedback
                notificationKey="STU-1051"
                presentation="toast"
                severity="error"
                variant="outlined"
              >
                The latest activation preview could not be loaded. Close this dialog, refresh the
                case, and retry.
              </StudentFeedback>
            ) : null}
            {activationPreview &&
            !activationPreviewQuery.isFetching &&
            !activationPreviewQuery.isError &&
            !activationPreviewReady ? (
              <StudentFeedback
                notificationKey="STU-1052"
                presentation="persistent"
                severity="error"
                variant="outlined"
              >
                {activationPreview.lastError?.trim() ||
                  activationPreview.primaryBlocker?.trim() ||
                  'This case is no longer ready to activate. Refresh the case before continuing.'}
              </StudentFeedback>
            ) : null}
          </Stack>
        </DialogScrollContent>
        <DialogActions sx={{ px: 2, pb: 2 }}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<Iconify icon="mdi:close" width={16} />}
            onClick={() => setConfirmActivation(false)}
            disabled={primaryActionLoading}
          >
            Cancel
          </Button>
          <Button
            size="small"
            variant="contained"
            startIcon={<Iconify icon="mdi:check" width={16} />}
            disabled={
              primaryActionLoading ||
              activationPreviewQuery.isFetching ||
              activationPreviewQuery.isError ||
              (parentState?.caseId === activeStudent.id && !parentState.loaded) ||
              !activationPreviewReady
            }
            onClick={async () => {
              if (!canManage) return;
              const currentParentState =
                parentState?.caseId === activeStudent.id ? parentState : undefined;
              if (currentParentState?.blockedReason) {
                setParentValidationAttempt((attempt) => attempt + 1);
                setConfirmActivation(false);
                window.requestAnimationFrame(() =>
                  scrollRef.current
                    ?.querySelector<HTMLElement>(
                      '[data-parent-sibling-selection] [role="combobox"], [data-parent-sibling-selection] select'
                    )
                    ?.focus()
                );
                return;
              }
              if (currentParentState?.guardianAccessSelection)
                await onPrimaryAction?.(
                  activeStudent,
                  activationPreview?.concurrencyStamp,
                  'activate',
                  currentParentState.selection,
                  currentParentState.guardianAccessSelection
                );
              else if (currentParentState?.selection)
                await onPrimaryAction?.(
                  activeStudent,
                  activationPreview?.concurrencyStamp,
                  'activate',
                  currentParentState.selection
                );
              else
                await onPrimaryAction?.(
                  activeStudent,
                  activationPreview?.concurrencyStamp,
                  'activate'
                );
              setConfirmActivation(false);
            }}
          >
            {primaryActionLoading ? 'Activating...' : 'Activate student'}
          </Button>
        </DialogActions>
      </CustomDialog>

      {waiverCheck && canManage ? (
        <StudentOnboardingStepWaiverDialog
          check={waiverCheck}
          student={activeStudent}
          onClose={() => setWaiverCheck(null)}
        />
      ) : null}
      {confirmation}
      {open && feeSettingsOpen && canSetUpFeeStructure && (
        <StudentFeeStructureSettingsDrawer onClose={() => setFeeSettingsOpen(false)} />
      )}
    </Drawer>
  );
}
