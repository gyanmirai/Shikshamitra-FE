'use client';

import type { RootState } from 'src/redux/store';
import type { IParams } from 'src/components/customizabaleTable/types';
import type { AssessmentRosterItem } from 'src/redux/student/admissions/admission-assessment-roster-api';
import type {
  AssessmentScope,
  AssessmentSession,
  AssessmentSelectedBooking,
  AssessmentSharedSessionInput,
} from 'src/redux/student/admissions/admission-assessment-types';

import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { CustomTabs } from 'src/components/custom-tabs';
import { shikshaMitraToast } from 'src/components/toast';
import { studentPaths } from 'src/constants/student-menu';
import CustomTooltip from 'src/components/custom-tooltip';
import { useRef, useMemo, useState, useEffect } from 'react';
import { hasGrantedPermission } from 'src/utils/permissions';
import { StudentFeedback } from 'src/components/student-feedback';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { Box, Tab, Paper, Stack, Button, Typography } from '@mui/material';
import {
  usePreviewAssessmentSessionMutation,
  useConfirmAssessmentSessionMutation,
  useGetAssessmentSessionResourcesQuery,
  useGetAssessmentSessionWorkbenchQuery,
  useLazyGetAssessmentInterviewersQuery,
  useUpdateSharedAssessmentSessionMutation,
  useCancelSharedAssessmentSessionMutation,
} from 'src/redux/student/admissions/admission-assessment-planning-api';

import { AdmissionQueryError } from './admission-query-error';
import { AdmissionAcademicFilters } from './admission-academic-filters';
import AdmissionApplicationDetailScreen from './admission-application-detail';
import { AssessmentBatchDialog } from './assessments/assessment-batch-dialog';
import { AssessmentActionDialog } from './assessments/assessment-action-dialog';
import { AssessmentSessionsPanel } from './assessments/assessment-sessions-panel';
import { AssessmentApplicantTable } from './assessments/assessment-applicant-table';
import { AssessmentContinueDialog } from './assessments/assessment-continue-dialog';
import { studentBookingReason } from './assessments/assessment-student-booking-model';
import { AssessmentApplicantDrawer } from './assessments/assessment-workbench-drawers';
import { ADMISSION_APPLICATION_PERMISSIONS } from './admission-application-permissions';
import { useAssessmentWorkspaceData } from './assessments/use-assessment-workspace-data';
import { AssessmentSessionSetupDrawer } from './assessments/assessment-session-setup-drawer';
import { AssessmentSessionDetailsDrawer } from './assessments/assessment-session-details-drawer';
import { AssessmentStudentBookingDrawer } from './assessments/assessment-student-booking-drawer';
import {
  AssessmentStatusFilter,
  AssessmentWorkspaceControls,
} from './assessments/assessment-workspace-controls';
import {
  useAssessmentPermissions,
  canAdvanceAssessmentApplications,
} from './assessments/use-assessment-permissions';
import {
  readAssessmentColumnFilters,
  serializeAssessmentColumnFilters,
} from './assessments/assessment-column-filters';

import type { AssessmentAction } from './assessments/assessment-action-model';
import type { AssessmentBatchAction } from './assessments/assessment-batch-model';

export default function AdmissionAssessmentsScreen() {
  const permissions = useAssessmentPermissions();
  const granted = useSelector((state: RootState) => state.auth.permissions);
  const canViewApplication = hasGrantedPermission(granted, ADMISSION_APPLICATION_PERMISSIONS.view);
  const canAdvance = canAdvanceAssessmentApplications(granted);
  const [batch, setBatch] = useState<{
    action: AssessmentBatchAction;
    rows: AssessmentRosterItem[];
  } | null>(null);
  const [booking, setBooking] = useState<{
    rows: AssessmentRosterItem[];
    scopes: AssessmentScope[];
    createdSession?: AssessmentSession;
  } | null>(null);
  const workbench = useAssessmentWorkspaceData(permissions.view, !!batch);
  const { academic, scopes, state, applicants, updateWorkbench } = workbench;
  const setupScopes = useMemo(
    () =>
      academic.academicYearId && academic.boardId && academic.mediumId
        ? (scopes.currentData ?? []).filter(
            (scope) =>
              scope.academicYearId === academic.academicYearId &&
              scope.boardId === academic.boardId &&
              scope.mediumId === academic.mediumId &&
              scope.schedulingEnabled
          )
        : [],
    [scopes.currentData, academic.academicYearId, academic.boardId, academic.mediumId]
  );
  const canCreateSession =
    permissions.view &&
    permissions.manageSessions &&
    !scopes.isFetching &&
    !scopes.isError &&
    setupScopes.length > 0;
  const openStudentBooking = (rows: AssessmentRosterItem[]) =>
    setBooking({ rows, scopes: scopes.currentData ?? [] });
  const tableFilters = useMemo<IParams['filters']>(
    () => readAssessmentColumnFilters(state.columnFilters),
    [state.columnFilters]
  );
  const hasSafeRows = Boolean(applicants.currentData?.items.length);
  const listError = scopes.isError || applicants.isError;
  const retryList = scopes.isError ? scopes.refetch : applicants.refetch;
  const sessionPanel = state.tab === 'sessions';
  const [details, setDetails] = useState<AssessmentRosterItem | null>(null);
  const [applicationId, setApplicationId] = useState<string | null>(null);
  const [viewingSession, setViewingSession] = useState<AssessmentSession | null>(null);
  const [action, setAction] = useState<{
    row: AssessmentRosterItem;
    action: AssessmentAction | 'continue';
  } | null>(null);
  const [editing, setEditing] = useState<{
    session: AssessmentSession | null;
    mode: 'create' | 'edit';
  } | null>(null);
  const [selection, setSelection] = useState<AssessmentRosterItem[]>([]);
  const selectedIds = new Set(selection.map((row) => row.stageInstanceId));
  const contextKey = JSON.stringify([
    workbench.context,
    workbench.scopeKey,
    state.tab,
    state.sessionId,
    state.status,
    state.search,
    state.columnFilters,
    state.page,
    state.size,
  ]);
  useEffect(() => {
    setSelection([]);
  }, [contextKey]);
  useEffect(() => {
    if (applicants.isFetching || applicants.isError || !applicants.currentData) return;
    const currentRows = applicants.currentData.items;
    setSelection((current) => {
      const next = current.flatMap((selected) => {
        const fresh = currentRows.find(
          (row) =>
            row.stageInstanceId === selected.stageInstanceId &&
            row.applicationId === selected.applicationId
        );
        return fresh?.isActive && fresh.assessment.policy ? [fresh] : [];
      });
      return next.length === current.length && next.every((row, index) => row === current[index])
        ? current
        : next;
    });
  }, [applicants.currentData, applicants.isFetching, applicants.isError]);
  const resources = useGetAssessmentSessionResourcesQuery(undefined, {
    skip: !editing || !permissions.view || !permissions.manageSessions,
  });
  const managedSessions = useGetAssessmentSessionWorkbenchQuery(
    {
      ...workbench.context,
      skipCount: state.sessionPage * state.sessionSize,
      maxResultCount: state.sessionSize,
      search: state.sessionSearch || undefined,
      includeCancelled: true,
    },
    {
      skip:
        !sessionPanel ||
        !permissions.view ||
        !academic.academicYearId ||
        !academic.boardId ||
        !academic.mediumId,
      refetchOnMountOrArgChange: true,
    }
  );
  useEffect(() => {
    if (
      !sessionPanel ||
      managedSessions.isFetching ||
      managedSessions.isError ||
      !managedSessions.currentData
    )
      return;
    const lastPage = Math.max(
      0,
      Math.ceil(managedSessions.currentData.totalCount / state.sessionSize) - 1
    );
    if (state.sessionPage > lastPage) updateWorkbench({ assessmentSessionPage: lastPage }, true);
  }, [
    sessionPanel,
    managedSessions.currentData,
    managedSessions.isFetching,
    managedSessions.isError,
    state.sessionPage,
    state.sessionSize,
    updateWorkbench,
  ]);
  const [preview] = usePreviewAssessmentSessionMutation();
  const [confirm] = useConfirmAssessmentSessionMutation();
  const [update] = useUpdateSharedAssessmentSessionMutation();
  const [cancel] = useCancelSharedAssessmentSessionMutation();
  const [searchInterviewers] = useLazyGetAssessmentInterviewersQuery();
  const confirmationKey = useRef<{ payload: string; key: string } | null>(null);
  const openSetup = (session: AssessmentSession | null, mode: 'create' | 'edit') => {
    confirmationKey.current = null;
    setEditing({ session, mode });
  };
  const submitSession = async (
    session: AssessmentSharedSessionInput,
    previewFingerprint: string,
    bookings: AssessmentSelectedBooking[]
  ) => {
    if (!permissions.view || !permissions.manageSessions)
      throw new Error('You do not have permission to create sessions.');
    if (bookings.length)
      throw new Error('Create the session first, then book students from Student.');
    const body = {
      session,
      previewFingerprint,
      bookings: [],
    };
    const payload = JSON.stringify(body);
    if (confirmationKey.current?.payload !== payload)
      confirmationKey.current = { payload, key: crypto.randomUUID() };
    const result = await confirm({ ...body, idempotencyKey: confirmationKey.current.key }).unwrap();
    setBooking((current) => current && { ...current, createdSession: result.session });
    shikshaMitraToast.success({
      message: `Assessment session created${
        result.session.roomReservationStatus === 2 ? '. Room approval is pending' : ''
      }`,
    });
  };
  const onSelection = (rows: AssessmentRosterItem[], checked: boolean) =>
    setSelection((current) => {
      const ids = new Set(rows.map((row) => row.stageInstanceId));
      if (!checked) return current.filter((row) => !ids.has(row.stageInstanceId));
      const next = [
        ...current.filter((row) => !ids.has(row.stageInstanceId)),
        ...rows.filter((row) => row.isActive && row.assessment.policy),
      ];
      return next.slice(0, 100);
    });
  const batchRows = (kind: AssessmentBatchAction) =>
    selection.filter(
      (row) =>
        row.isActive &&
        (kind === 'attendance'
          ? row.assessment.canRecordAttendance
          : kind === 'result'
            ? row.assessment.canRecordResult
            : row.assessment.canComplete)
    );
  const bookableSelection = selection.filter((row) => !studentBookingReason(row));
  const bookingDisabled =
    !bookableSelection.length ||
    !academic.boardId ||
    !academic.mediumId ||
    scopes.isFetching ||
    scopes.isError;
  const bookingReasons = [...new Set(selection.map((row) => studentBookingReason(row)))];
  const bookingDisabledReason = !selection.length
    ? 'Select students to book a session.'
    : !bookableSelection.length
      ? bookingReasons.length === 1
        ? bookingReasons[0]
        : 'No selected students are eligible for session booking.'
      : !academic.boardId || !academic.mediumId
        ? 'Select Board and Medium before booking a session.'
        : scopes.isError
          ? 'Refresh assessment settings before booking a session.'
          : 'Wait for assessment settings to finish loading.';
  const hasIndependentFilters =
    tableFilters.length > 0 ||
    state.search ||
    state.sessionId ||
    workbench.scopeKey ||
    academic.standardId;
  const filtered = hasIndependentFilters || state.status !== 'all';
  const clearFilters = () =>
    updateWorkbench({
      assessmentSearch: undefined,
      assessmentFilters: undefined,
      assessmentSession: undefined,
      assessmentScope: undefined,
      assessmentPage: 0,
      board: undefined,
      medium: undefined,
      class: undefined,
      division: undefined,
    });
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
        height: { xs: 'auto', sm: 1 },
        minHeight: 0,
        minWidth: 0,
      }}
    >
      <CustomBreadcrumbs
        heading="Assessments"
        description="Schedule shared sessions, assess applicants and continue their admission journeys."
        links={[
          { name: 'Student', href: studentPaths.dashboard },
          { name: 'Admissions', href: studentPaths.enrollment.root },
          { name: 'Assessments' },
        ]}
        slotProps={{
          action: { alignSelf: { xs: 'flex-end', md: 'center' }, maxWidth: '100%' },
          heading: {},
          moreLink: {},
          breadcrumbs: {},
        }}
      />
      {!permissions.view ? (
        <StudentFeedback notificationKey="STU-0023" presentation="inline" severity="info">
          You do not have permission to view assessments.
        </StudentFeedback>
      ) : (
        <>
          <Paper
            variant="outlined"
            sx={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              flexShrink: 0,
              minWidth: 0,
              borderRadius: 2,
            }}
          >
            <CustomTabs
              value={state.tab}
              aria-label="Assessment Workspace"
              sx={{ minWidth: 0, bgcolor: 'transparent' }}
              slotProps={{ flexContainer: { gap: 1 } }}
            >
              <Tab
                component={RouterLink}
                href={workbench.href({ assessmentTab: 'students', assessmentManage: undefined })}
                value="applicants"
                label="Student"
                icon={<Iconify icon="mdi:account-group-outline" width={20} />}
                iconPosition="start"
                id="assessment-student-tab"
                aria-controls="assessment-student-panel"
              />
              <Tab
                component={RouterLink}
                href={workbench.href({ assessmentTab: 'sessions', assessmentManage: undefined })}
                value="sessions"
                label="Session"
                icon={<Iconify icon="mdi:calendar-outline" width={20} />}
                iconPosition="start"
                id="assessment-session-tab"
                aria-controls="assessment-session-panel"
              />
            </CustomTabs>
            {!sessionPanel && <AssessmentStatusFilter data={workbench} />}
            <Stack direction="row" spacing={1} sx={{ ml: 'auto', px: 1, py: 0.5 }}>
              {sessionPanel
                ? permissions.manageSessions && (
                    <Button
                      size="small"
                      variant="contained"
                      color="inherit"
                      startIcon={<Iconify icon={GlobalIcons.addIcon} />}
                      disabled={!canCreateSession}
                      onClick={() => openSetup(null, 'create')}
                    >
                      Create session
                    </Button>
                  )
                : permissions.book && (
                    <CustomTooltip
                      title={bookingDisabled ? bookingDisabledReason : ''}
                      describeChild
                    >
                      <Box
                        component="span"
                        tabIndex={bookingDisabled ? 0 : undefined}
                        aria-label={
                          bookingDisabled ? 'Why Session Booking Is Unavailable' : undefined
                        }
                        sx={{ display: 'inline-flex' }}
                      >
                        <Button
                          size="small"
                          variant="contained"
                          color="inherit"
                          startIcon={<Iconify icon="mdi:calendar-check-outline" />}
                          disabled={bookingDisabled}
                          onClick={() => {
                            if (!bookingDisabled) openStudentBooking(bookableSelection);
                          }}
                        >
                          Book session ({bookableSelection.length})
                        </Button>
                      </Box>
                    </CustomTooltip>
                  )}
            </Stack>
          </Paper>
          {sessionPanel ? (
            <Box
              role="tabpanel"
              id="assessment-session-panel"
              aria-labelledby="assessment-session-tab"
              sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: 1,
                flex: 1,
                minHeight: { xs: 400, sm: 0 },
                minWidth: 0,
              }}
            >
              <AdmissionAcademicFilters
                matchSelectHeights
                boardId={academic.boardId}
                mediumId={academic.mediumId}
                standardId={academic.standardId}
                onChange={academic.update}
              />
              {scopes.isError && <AdmissionQueryError onRetry={scopes.refetch} />}
              <AssessmentSessionsPanel
                sessions={managedSessions.currentData?.items ?? []}
                totalCount={managedSessions.currentData?.totalCount ?? 0}
                page={state.sessionPage}
                pageSize={state.sessionSize}
                search={state.sessionSearch}
                isLoading={
                  !managedSessions.currentData && (scopes.isLoading || managedSessions.isFetching)
                }
                isFetching={managedSessions.isFetching}
                error={managedSessions.isError ? 'Unable to load assessment sessions.' : undefined}
                canManage={permissions.view && permissions.manageSessions}
                selectedSessionId={viewingSession?.id}
                onRetry={managedSessions.refetch}
                onSelect={setViewingSession}
                onEdit={(session) => openSetup(session, 'edit')}
                onCancel={async (session, notes) => {
                  await cancel({
                    id: session.id,
                    concurrencyStamp: session.concurrencyStamp,
                    cancelPendingBookings: true,
                    notes,
                  }).unwrap();
                  shikshaMitraToast.success({ message: 'Session cancelled and room released' });
                }}
                onPage={(page, size) =>
                  updateWorkbench({ assessmentSessionPage: page, assessmentSessionSize: size })
                }
                onSearch={(value) =>
                  updateWorkbench(
                    { assessmentSessionSearch: value || undefined, assessmentSessionPage: 0 },
                    true
                  )
                }
              />
            </Box>
          ) : (
            <Box
              role="tabpanel"
              id="assessment-student-panel"
              aria-labelledby="assessment-student-tab"
              sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: 1,
                flex: 1,
                minHeight: { xs: 400, sm: 0 },
                minWidth: 0,
              }}
            >
              <AssessmentWorkspaceControls data={workbench} />

              {listError && hasSafeRows && <AdmissionQueryError onRetry={retryList} />}
              {!!selection.length && (
                <Stack
                  direction="row"
                  alignItems="center"
                  flexWrap="wrap"
                  spacing={1}
                  sx={{ px: 1, flexShrink: 0 }}
                >
                  <Typography variant="body2">{selection.length} Selected</Typography>
                  {permissions.attendance && (
                    <Button
                      size="small"
                      variant="outlined"
                      disabled={!batchRows('attendance').length}
                      onClick={() =>
                        setBatch({ action: 'attendance', rows: batchRows('attendance') })
                      }
                    >
                      Record Attendance ({batchRows('attendance').length})
                    </Button>
                  )}
                  {permissions.results && (
                    <Button
                      size="small"
                      variant="outlined"
                      disabled={!batchRows('result').length}
                      onClick={() => setBatch({ action: 'result', rows: batchRows('result') })}
                    >
                      Record Results ({batchRows('result').length})
                    </Button>
                  )}
                  {canAdvance && (
                    <Button
                      size="small"
                      variant="outlined"
                      disabled={!batchRows('continue').length}
                      onClick={() => setBatch({ action: 'continue', rows: batchRows('continue') })}
                    >
                      Continue ({batchRows('continue').length})
                    </Button>
                  )}
                  <Button size="small" onClick={() => setSelection([])}>
                    Clear Selection
                  </Button>
                </Stack>
              )}
              <Box
                sx={{
                  flex: 1,
                  minHeight: { xs: 400, sm: 0 },
                  minWidth: 0,
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <AssessmentApplicantTable
                  items={
                    !workbench.invalidSession && !workbench.invalidScope
                      ? (applicants.currentData?.items ?? [])
                      : []
                  }
                  selectedSessionId={state.sessionId}
                  selectedIds={selectedIds}
                  onSelectionChange={
                    permissions.book || permissions.attendance || permissions.results || canAdvance
                      ? onSelection
                      : undefined
                  }
                  canAdvance={canAdvance}
                  onAction={(row, nextAction) => {
                    if (nextAction === 'book' && row.assessment.policy?.schedulingEnabled)
                      openStudentBooking([row]);
                    else setAction({ row, action: nextAction });
                  }}
                  onDetails={setDetails}
                  isLoading={
                    scopes.isLoading ||
                    (scopes.isFetching && !scopes.currentData) ||
                    (workbench.sessionLookupUnavailable && !workbench.invalidSession) ||
                    (applicants.isFetching && !applicants.currentData)
                  }
                  errorContent={
                    listError && !hasSafeRows ? (
                      <AdmissionQueryError onRetry={retryList} />
                    ) : undefined
                  }
                  refreshIndicator="none"
                  isRefreshing={applicants.isFetching && !!applicants.currentData}
                  filters={tableFilters}
                  onServerFilter={(next) =>
                    updateWorkbench({
                      assessmentFilters: serializeAssessmentColumnFilters(next),
                      assessmentPage: 0,
                    })
                  }
                  onClearCriteria={() =>
                    updateWorkbench({
                      assessmentSearch: undefined,
                      assessmentFilters: undefined,
                      assessmentPage: 0,
                    })
                  }
                  page={state.page}
                  rowsPerPage={state.size}
                  defaultRowsPerPage={25}
                  totalCount={applicants.currentData?.totalCount ?? 0}
                  searchTerm={state.search}
                  sorts={[{ column: state.sort, direction: state.direction }]}
                  onServerSearch={workbench.updateSearch}
                  onServerPagination={(page, size) =>
                    updateWorkbench({ assessmentPage: Math.max(0, page - 1), assessmentSize: size })
                  }
                  onServerSort={(_, sorts) =>
                    updateWorkbench({
                      assessmentSort: sorts[0]?.column ?? 'enteredAt',
                      assessmentDirection: sorts[0]?.direction ?? 'desc',
                      assessmentPage: 0,
                    })
                  }
                  noDataText={
                    <Stack component="span" alignItems="center" spacing={1}>
                      <Typography component="span" variant="inherit" color="text.secondary">
                        {!academic.academicYearId
                          ? 'Choose an Academic Year to View Assessments.'
                          : workbench.invalidSession
                            ? 'Clear the Unavailable Session Filter to View Applicants.'
                            : workbench.invalidScope
                              ? 'Clear the Unavailable Offering Filter to View Applicants.'
                              : !academic.boardId || !academic.mediumId
                                ? 'Choose a Board and Medium to View Assessments.'
                                : !workbench.visibleScopes.length
                                  ? 'No Assessment Stages Are Configured for This Academic Context.'
                                  : filtered
                                    ? 'No Applicants Match These Filters.'
                                    : 'No Applicants Have Reached an Assessment Stage Yet.'}
                      </Typography>
                      {!!hasIndependentFilters && (
                        <Button size="small" variant="outlined" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      )}
                    </Stack>
                  }
                />
              </Box>
            </Box>
          )}
        </>
      )}
      {details && (
        <AssessmentApplicantDrawer
          row={details}
          canViewApplication={canViewApplication}
          canAdvance={canAdvance}
          onAction={(row, next) => {
            setDetails(null);
            if (next === 'book' && row.assessment.policy?.schedulingEnabled)
              openStudentBooking([row]);
            else setAction({ row, action: next });
          }}
          onOpenApplication={(id) => {
            setDetails(null);
            setApplicationId(id);
          }}
          onClose={() => setDetails(null)}
        />
      )}
      {applicationId && canViewApplication && (
        <AdmissionApplicationDetailScreen
          key={applicationId}
          applicationId={applicationId}
          presentation="drawer"
          returnTo={workbench.href({})}
          onClose={() => setApplicationId(null)}
        />
      )}
      {action?.action === 'continue' && (
        <AssessmentContinueDialog row={action.row} onClose={() => setAction(null)} />
      )}
      {action && action.action !== 'continue' && action.row.assessment.policy && (
        <AssessmentActionDialog
          action={action.action}
          assessment={{ ...action.row.assessment, policy: action.row.assessment.policy }}
          admissionOfferingId={
            action.row.admissionOfferingId ?? workbench.visibleScope?.admissionOfferingId ?? ''
          }
          workflowStageDefinitionId={
            action.row.workflowStageDefinitionId ??
            workbench.visibleScope?.workflowStageDefinitionId ??
            ''
          }
          initialSessionId={state.sessionId}
          onClose={() => setAction(null)}
        />
      )}
      {booking && (
        <AssessmentStudentBookingDrawer
          rows={booking.rows}
          scopes={booking.scopes}
          academicYearId={academic.academicYearId}
          canBook={permissions.view && permissions.book}
          createdSession={booking.createdSession}
          onCreateSession={canCreateSession ? () => openSetup(null, 'create') : undefined}
          onClose={() => setBooking(null)}
          onViewBooking={(row) => {
            if (!permissions.view) return;
            setBooking(null);
            setDetails(row);
          }}
          onBooked={() => {
            setBooking(null);
            setSelection([]);
          }}
        />
      )}
      {editing && (
        <AssessmentSessionSetupDrawer
          key={`${editing.mode}:${editing.session?.id ?? 'new'}`}
          open
          mode={editing.mode}
          readOnly={!permissions.view || !permissions.manageSessions}
          scopes={setupScopes}
          rooms={resources.currentData?.rooms ?? []}
          interviewers={resources.currentData?.interviewers ?? []}
          onSearchInterviewers={(query) => searchInterviewers(query, false).unwrap()}
          session={editing.session}
          resourcesLoading={resources.isFetching}
          resourcesError={
            resources.isError ? 'Unable to load Institute rooms and interviewers.' : undefined
          }
          onRetryResources={resources.refetch}
          onClose={() => setEditing(null)}
          onPreview={(session, query) =>
            preview({
              session,
              ...query,
            }).unwrap()
          }
          onSubmit={submitSession}
          onSave={async (body) => {
            if (!editing.session) return;
            await update({ id: editing.session.id, body }).unwrap();
            shikshaMitraToast.success({ message: 'Assessment session updated' });
          }}
        />
      )}
      {viewingSession && (
        <AssessmentSessionDetailsDrawer
          session={viewingSession}
          onClose={() => setViewingSession(null)}
        />
      )}
      {batch && (
        <AssessmentBatchDialog
          action={batch.action}
          rows={batch.rows}
          onClose={() => {
            setBatch(null);
            setSelection([]);
          }}
        />
      )}
    </Box>
  );
}
