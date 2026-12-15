'use client';

import type { RootState } from 'src/redux/store';
import type { IParams } from 'src/components/customizabaleTable/types';
import type { AssessmentRosterItem } from 'src/redux/student/admissions/admission-assessment-roster-api';

import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useMemo, useState, useEffect } from 'react';
import { studentPaths } from 'src/constants/student-menu';
import CustomTooltip from 'src/components/custom-tooltip';
import { hasGrantedPermission } from 'src/utils/permissions';
import { StudentFeedback } from 'src/components/student-feedback';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { Box, Paper, Stack, Button, Typography } from '@mui/material';

import { AdmissionQueryError } from './admission-query-error';
import { useStartAssessment } from './assessments/use-start-assessment';
import AdmissionApplicationDetailScreen from './admission-application-detail';
import { AssessmentBatchDialog } from './assessments/assessment-batch-dialog';
import { AssessmentActionDialog } from './assessments/assessment-action-dialog';
import { AssessmentApplicantTable } from './assessments/assessment-applicant-table';
import { AssessmentContinueDialog } from './assessments/assessment-continue-dialog';
import { hasPendingRequiredAttendance } from './assessments/assessment-action-model';
import { studentBookingReason } from './assessments/assessment-student-booking-model';
import { AssessmentApplicantDrawer } from './assessments/assessment-workbench-drawers';
import { ADMISSION_APPLICATION_PERMISSIONS } from './admission-application-permissions';
import { useAssessmentWorkspaceData } from './assessments/use-assessment-workspace-data';
import { AssessmentScheduledSlotDialog } from './assessments/assessment-scheduled-slot-dialog';
import { AssessmentSlotAssignmentDialog } from './assessments/assessment-slot-assignment-dialog';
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

type AssessmentRecordingAction = Exclude<AssessmentBatchAction, 'continue'>;

export default function AdmissionAssessmentsScreen() {
  const permissions = useAssessmentPermissions();
  const granted = useSelector((state: RootState) => state.auth.permissions);
  const canViewApplication = hasGrantedPermission(granted, ADMISSION_APPLICATION_PERMISSIONS.view);
  const canAdvance = canAdvanceAssessmentApplications(granted);
  const [batch, setBatch] = useState<{
    action: AssessmentRecordingAction;
    rows: AssessmentRosterItem[];
  } | null>(null);
  const [assigning, setAssigning] = useState<AssessmentRosterItem[] | null>(null);
  const workbench = useAssessmentWorkspaceData(permissions.view, !!batch);
  const { academic, scopes, state, applicants, updateWorkbench } = workbench;
  const canAssignSlots = permissions.book && permissions.manageSessions;
  const tableFilters = useMemo<IParams['filters']>(
    () => readAssessmentColumnFilters(state.columnFilters),
    [state.columnFilters]
  );
  const hasSafeRows = Boolean(applicants.currentData?.items.length);
  const listError = scopes.isError || applicants.isError;
  const retryList = scopes.isError ? scopes.refetch : applicants.refetch;
  const [details, setDetails] = useState<AssessmentRosterItem | null>(null);
  const [selectedApplicationId, setApplicationId] = useState<string | null>(null);
  const applicationId = workbench.linkedApplicationId || selectedApplicationId;
  const [viewingSlotId, setViewingSlotId] = useState<string | null>(null);
  const [action, setAction] = useState<{
    row: AssessmentRosterItem;
    action: AssessmentAction | 'continue';
  } | null>(null);
  const [selection, setSelection] = useState<AssessmentRosterItem[]>([]);
  const selectedIds = new Set(selection.map((row) => row.stageInstanceId));
  const contextKey = JSON.stringify([
    workbench.context,
    workbench.scopeKey,
    state.sessionId,
    state.status,
    state.search,
    state.columnFilters,
    state.page,
    state.size,
  ]);
  const { start, startingStageId } = useStartAssessment(contextKey, permissions);
  const openAction = (row: AssessmentRosterItem, next: AssessmentAction | 'continue') => {
    if (startingStageId) return;
    setDetails(null);
    if (next === 'book' && row.assessment.policy?.schedulingEnabled === false) {
      if (!row.isActive) return;
      start(row.assessment, (nextAction, assessment) =>
        setAction({ row: { ...row, assessment }, action: nextAction })
      );
    } else if (next === 'book' && row.assessment.policy?.schedulingEnabled && canAssignSlots) {
      setAssigning([row]);
    } else {
      setAction({ row, action: next });
    }
  };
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
  const attendanceRows = selection.filter(
    (row) =>
      row.isActive &&
      row.assessment.canRecordAttendance &&
      hasPendingRequiredAttendance(row.assessment)
  );
  const resultRows = selection.filter((row) => row.isActive && row.assessment.canRecordResult);
  const showAttendance = selection.length > 0 && permissions.attendance;
  const showResults = selection.length > 0 && permissions.results;
  const bookableSelection = selection.filter((row) => !studentBookingReason(row));
  const bookingDisabled =
    !!startingStageId ||
    !bookableSelection.length ||
    !academic.boardId ||
    !academic.mediumId ||
    scopes.isFetching ||
    scopes.isError;
  const bookingReasons = [...new Set(selection.map((row) => studentBookingReason(row)))];
  const bookingDisabledReason = startingStageId
    ? 'Wait for the assessment to start.'
    : !selection.length
      ? 'Select students to assign a slot.'
      : !bookableSelection.length
        ? bookingReasons.length === 1
          ? bookingReasons[0]
          : 'No selected students are eligible for slot assignment.'
        : !academic.boardId || !academic.mediumId
          ? 'Select Board and Medium before assigning a slot.'
          : scopes.isError
            ? 'Refresh assessment settings before assigning a slot.'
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
        description="Assign slots, record assessments and continue admission journeys."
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
        <Box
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
          <Paper
            variant="outlined"
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              columnGap: 1,
              px: 1,
              borderRadius: 2,
              flexShrink: 0,
              minWidth: 0,
            }}
          >
            <AssessmentStatusFilter data={workbench} />
            {(canAssignSlots || showAttendance || showResults) && (
              <Stack
                direction="row"
                role="group"
                aria-label="Student assessment actions"
                sx={{
                  ml: 'auto',
                  py: 0.5,
                  maxWidth: '100%',
                  gap: 1,
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                }}
              >
                {showAttendance && (
                  <CustomTooltip
                    title={
                      attendanceRows.length
                        ? 'Mark pending attendance'
                        : 'No selected applicants have attendance ready to mark.'
                    }
                    describeChild
                  >
                    <Box
                      component="span"
                      tabIndex={attendanceRows.length ? undefined : 0}
                      aria-label={
                        attendanceRows.length ? undefined : 'Why Attendance Is Unavailable'
                      }
                      sx={{ display: 'inline-flex' }}
                    >
                      <Button
                        size="small"
                        variant="outlined"
                        color="inherit"
                        startIcon={<Iconify icon="mdi:calendar-check-outline" />}
                        disabled={!attendanceRows.length || !!startingStageId}
                        onClick={() => setBatch({ action: 'attendance', rows: attendanceRows })}
                      >
                        Attendance ({attendanceRows.length})
                      </Button>
                    </Box>
                  </CustomTooltip>
                )}
                {showResults && (
                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    startIcon={<Iconify icon={GlobalIcons.prerequisites} />}
                    disabled={!resultRows.length || !!startingStageId}
                    onClick={() => setBatch({ action: 'result', rows: resultRows })}
                  >
                    Results ({resultRows.length})
                  </Button>
                )}
                {canAssignSlots && (
                  <CustomTooltip title={bookingDisabled ? bookingDisabledReason : ''} describeChild>
                    <Box
                      component="span"
                      tabIndex={bookingDisabled ? 0 : undefined}
                      aria-label={
                        bookingDisabled ? 'Why Slot Assignment Is Unavailable' : undefined
                      }
                      sx={{ display: 'inline-flex' }}
                    >
                      <Button
                        size="small"
                        variant="contained"
                        color="inherit"
                        startIcon={<Iconify icon="mdi:calendar-plus-outline" />}
                        disabled={bookingDisabled}
                        onClick={() => {
                          if (!bookingDisabled) setAssigning(bookableSelection);
                        }}
                      >
                        Assign Slot ({bookableSelection.length})
                      </Button>
                    </Box>
                  </CustomTooltip>
                )}
              </Stack>
            )}
          </Paper>

          {listError && hasSafeRows && <AdmissionQueryError onRetry={retryList} />}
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
                canAssignSlots || permissions.attendance || permissions.results
                  ? onSelection
                  : undefined
              }
              canAdvance={canAdvance}
              onAction={openAction}
              startingStageId={startingStageId}
              onDetails={(row) => {
                if (!startingStageId) setDetails(row);
              }}
              onOpenSlot={(id) => {
                if (!startingStageId) setViewingSlotId(id);
              }}
              isLoading={
                scopes.isLoading ||
                (scopes.isFetching && !scopes.currentData) ||
                (workbench.sessionLookupUnavailable && !workbench.invalidSession) ||
                (applicants.isFetching && !applicants.currentData)
              }
              errorContent={
                listError && !hasSafeRows ? <AdmissionQueryError onRetry={retryList} /> : undefined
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
                        ? 'Clear the Unavailable Slot Filter to View Applicants.'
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
      {details && (
        <AssessmentApplicantDrawer
          row={details}
          canViewApplication={canViewApplication}
          onAction={openAction}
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
          returnTo={workbench.href({ application: undefined })}
          onClose={() => {
            setApplicationId(null);
            if (workbench.linkedApplicationId) updateWorkbench({ application: undefined }, true);
          }}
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
      {assigning && (
        <AssessmentSlotAssignmentDialog
          rows={assigning}
          onClose={() => setAssigning(null)}
          onSaved={() => {
            setAssigning(null);
            setSelection([]);
          }}
        />
      )}
      {viewingSlotId && (
        <AssessmentScheduledSlotDialog id={viewingSlotId} onClose={() => setViewingSlotId(null)} />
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
