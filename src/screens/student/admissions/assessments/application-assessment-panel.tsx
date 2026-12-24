import type { AdmissionApplicationStage } from 'src/redux/student/admissions/admission-applications-api';
import type { ManagedApplicationAssessment } from 'src/redux/student/admissions/admission-assessment-types';

import { createPortal } from 'react-dom';
import { GlobalIcons } from 'src/utils/icons';
import { useRef, useState, useCallback } from 'react';
import { EmptyContent } from 'src/components/empty-content';
import { StudentFeedback } from 'src/components/student-feedback';
import { skeletonReducedMotionSx } from 'src/theme/styles/skeleton';
import { Box, Card, Stack, Button, Typography, CircularProgress } from '@mui/material';
import { useGetApplicationAssessmentQuery } from 'src/redux/student/admissions/admission-assessments-api';

import { useStartAssessment } from './use-start-assessment';
import { AdmissionQueryError } from '../admission-query-error';
import { canWaiveAssessment } from './assessment-action-model';
import { AssessmentActionDialog } from './assessment-action-dialog';
import { AssessmentPanelActions } from './assessment-panel-actions';
import { AssessmentAttemptHistory } from './assessment-attempt-history';
import { useAssessmentPermissions } from './use-assessment-permissions';
import { assessmentPassRuleLabels } from './assessment-subject-results';
import { AssessmentAttemptWorkspace } from './assessment-attempt-workspace';
import { AdmissionFormToolbarIcon } from '../form-print/admission-form-toolbar-icon';
import { AssessmentPipelineBookingDialog } from './assessment-pipeline-booking-dialog';
import { useApplicationStageReadiness } from '../application-detail/application-stage-readiness';
import { ApplicationAssessmentSkeleton } from '../application-detail/application-workspace-skeleton';

import type { AssessmentAction } from './assessment-action-model';
import type { ApplicationStageReadinessHandler } from '../application-detail/application-stage-readiness';

type Props = {
  applicationId: string;
  admissionOfferingId: string;
  stage: AdmissionApplicationStage;
  canAdvance: boolean;
  advancing: boolean;
  onComplete: () => void;
  compact?: boolean;
  showStageTitle?: boolean;
  showCompletionAction?: boolean;
  onReadinessChange?: ApplicationStageReadinessHandler;
  refreshHeaderActions?: HTMLElement | null;
};

export function ApplicationAssessmentPanel({
  applicationId,
  admissionOfferingId,
  stage,
  canAdvance,
  advancing,
  onComplete,
  compact = false,
  showStageTitle = true,
  showCompletionAction = true,
  onReadinessChange,
  refreshHeaderActions,
}: Props) {
  const permissions = useAssessmentPermissions();
  const query = useGetApplicationAssessmentQuery(
    { applicationId, stageInstanceId: stage.id },
    { skip: !permissions.view }
  );
  const [action, setAction] = useState<AssessmentAction | null>(null);
  const [startedAssessment, setStartedAssessment] = useState<ManagedApplicationAssessment | null>(
    null
  );
  const { start, startingStageId } = useStartAssessment(
    `${applicationId}:${stage.id}:${stage.status}`,
    permissions
  );
  const refreshPending = useRef(false);
  const [quickState, setQuickState] = useState({ dirty: false, busy: false });
  const onQuickStateChange = useCallback((next: typeof quickState) => {
    setQuickState((previous) =>
      previous.dirty === next.dirty && previous.busy === next.busy ? previous : next
    );
  }, []);
  const assessment = query.currentData;
  const fillEmpty = compact && assessment?.attempts.length === 0;
  const emptyAttempts = (
    <EmptyContent
      title="No Assessment Attempt Yet"
      sx={{ py: 3, height: 'auto' }}
      slotProps={{ img: { maxWidth: { xs: 128, sm: 160 } } }}
    />
  );
  const initialLoading = !assessment && (query.isLoading || query.isFetching);
  const controlsBusy =
    query.isFetching || advancing || Boolean(action) || quickState.busy || !!startingStageId;
  const assessmentActionsDisabled = controlsBusy || query.isError || quickState.dirty;
  const openAction = (next: AssessmentAction) => {
    if (next === 'book' && assessment?.policy?.schedulingEnabled === false) {
      if (stage.status !== 1 || assessmentActionsDisabled) return;
      start(assessment, (nextAction, updated) => {
        setStartedAssessment(updated);
        setAction(nextAction);
      });
    } else {
      setAction(next);
    }
  };
  const canWaive = Boolean(assessment && permissions.waive && canWaiveAssessment(assessment));
  const showCompactActions =
    compact && assessment?.assessmentEnabled && assessment.policy && stage.status === 1;
  const showWaiveAction = showCompactActions && !assessment.attempts.length && canWaive;
  const showBookAction = showCompactActions && assessment.canBook && permissions.book;
  const inlineRefresh = refreshHeaderActions === undefined;
  const showInlineActions =
    permissions.view && (inlineRefresh || showWaiveAction || showBookAction);
  const refresh = async () => {
    if (controlsBusy || refreshPending.current) return;
    refreshPending.current = true;
    try {
      await query.refetch();
    } finally {
      refreshPending.current = false;
    }
  };
  const refreshButton = permissions.view && (
    <AdmissionFormToolbarIcon
      label="Refresh"
      tooltip="Refresh assessment"
      icon={GlobalIcons.refresh}
      loading={Boolean(assessment) && query.isFetching}
      loadingIndicator={
        <CircularProgress size={16} color="inherit" aria-label="Refreshing Assessment" />
      }
      disabled={controlsBusy}
      onClick={refresh}
    />
  );
  // The summary and controls provide routine guidance; retain actionable blockers.
  const blockers =
    assessment?.blockers.filter(
      (blocker) =>
        ![
          'Create an assessment attempt or record an authorized waiver.',
          'Record the required assessment attendance and result.',
          'Attendance and results become available when the session starts.',
        ].includes(blocker)
    ) ?? [];
  useApplicationStageReadiness(onReadinessChange, {
    stageId: stage.id,
    canComplete: Boolean(
      permissions.view && assessment?.canComplete && !query.isError && !quickState.dirty
    ),
    busy: query.isFetching || advancing || Boolean(action) || quickState.busy,
    dirty: quickState.dirty,
    concurrencyStamp: assessment?.concurrencyStamp,
  });
  const policy = assessment?.policy;
  const showPassMarkInAttempt = Boolean(
    compact &&
    policy?.scoringEnabled &&
    !assessment?.effectiveProfile &&
    assessment?.attempts.some((attempt) => !attempt.effectiveProfile)
  );
  const summary = permissions.view &&
    !initialLoading &&
    assessment?.assessmentEnabled &&
    policy &&
    (!compact || (policy.scoringEnabled && !showPassMarkInAttempt)) && (
      <Box
        component="dl"
        sx={
          compact
            ? { m: 0, minWidth: 0, display: 'flex', flexWrap: 'wrap', gap: 2 }
            : {
                m: 0,
                p: 1.5,
                border: 1,
                borderColor: 'divider',
                borderRadius: 1.5,
                display: 'grid',
                gridTemplateColumns: {
                  xs: 'repeat(2, minmax(0, 1fr))',
                  md: 'repeat(4, minmax(0, 1fr))',
                },
                gap: 1.5,
              }
        }
      >
        {[
          ...(compact
            ? []
            : [
                ['Session booking', policy.schedulingEnabled ? 'Required' : 'Not required'],
                ['Attendance', policy.attendanceRequired ? 'Required' : 'Not required'],
              ]),
          ...(showPassMarkInAttempt
            ? []
            : [
                [
                  policy.scoringEnabled ? 'Pass mark' : 'Result',
                  assessment.effectiveProfile
                    ? assessmentPassRuleLabels[assessment.effectiveProfile.passRule]
                    : policy.scoringEnabled
                      ? `${policy.passingMarks} / ${policy.totalMarks}`
                      : 'Pass or fail',
                ],
              ]),
          ...(compact
            ? []
            : [['Attempts', `${assessment.attempts.length} of ${policy.maxAttempts}`]]),
        ].map(([label, value]) => (
          <Box
            key={label}
            sx={
              compact
                ? { minWidth: 0, display: 'flex', gap: 0.5, alignItems: 'baseline' }
                : { minWidth: 0 }
            }
          >
            <Typography
              component="dt"
              variant={compact ? 'body2' : 'caption'}
              color="text.secondary"
            >
              {label}
            </Typography>
            <Typography component="dd" variant="body2" fontWeight={600} sx={{ m: 0 }}>
              {value}
            </Typography>
          </Box>
        ))}
      </Box>
    );
  return (
    <Card
      aria-busy={query.isFetching}
      sx={{
        ...(compact ? { p: 0, boxShadow: 'none', borderRadius: 0 } : { p: 2 }),
        ...(fillEmpty && { flex: '1 0 auto', display: 'flex', flexDirection: 'column' }),
        ...skeletonReducedMotionSx,
      }}
    >
      {refreshHeaderActions && createPortal(refreshButton, refreshHeaderActions)}
      <Stack spacing={1.5} sx={fillEmpty ? { flexGrow: 1 } : undefined}>
        {(showStageTitle || (compact && summary) || showInlineActions) && (
          <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap" useFlexGap>
            {showStageTitle && (
              <Typography variant={compact ? 'subtitle1' : 'h6'} sx={{ overflowWrap: 'anywhere' }}>
                {stage.name}
              </Typography>
            )}
            {compact && summary}
            {showInlineActions && (
              <Stack
                role="group"
                aria-label="Assessment Actions"
                direction="row"
                spacing={1}
                useFlexGap
                flexWrap="wrap"
                alignItems="center"
                justifyContent="flex-end"
                sx={{ marginInlineStart: 'auto', minWidth: 0, maxWidth: 1 }}
              >
                {inlineRefresh && refreshButton}
                {showWaiveAction && (
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={assessmentActionsDisabled}
                    onClick={() => setAction('waive')}
                  >
                    Waive Assessment
                  </Button>
                )}
                {showBookAction && (
                  <Button
                    size="small"
                    variant="contained"
                    disabled={assessmentActionsDisabled}
                    loading={!!startingStageId}
                    onClick={() => openAction('book')}
                  >
                    {assessment.policy?.schedulingEnabled ? 'Book slot' : 'Start Assessment'}
                  </Button>
                )}
              </Stack>
            )}
          </Stack>
        )}
        {!permissions.view ? (
          <StudentFeedback notificationKey="STU-0231" presentation="inline" severity="info">
            Assessment access is required to view bookings and results. Contact an admissions
            administrator.
          </StudentFeedback>
        ) : initialLoading ? (
          <ApplicationAssessmentSkeleton showHeading={false} />
        ) : !assessment ? (
          <AdmissionQueryError onRetry={refresh} />
        ) : !assessment.assessmentEnabled || !assessment.policy ? (
          <StudentFeedback notificationKey="STU-0232" presentation="inline" severity="info">
            Assessment management is not enabled for this stage. Refresh the application to load its
            current workflow.
          </StudentFeedback>
        ) : (
          <>
            {query.isError && <AdmissionQueryError onRetry={refresh} />}
            {!compact && summary}
            {blockers.length > 0 && (
              <Stack spacing={0.5} role="status">
                {blockers.map((blocker) => (
                  <Typography key={blocker} variant="body2">
                    {blocker}
                  </Typography>
                ))}
              </Stack>
            )}
            {!compact && assessment.canComplete && (
              <StudentFeedback notificationKey="STU-0234" presentation="inline" severity="success">
                Assessment requirements are complete. Continue to apply the configured workflow
                route.
              </StudentFeedback>
            )}
            <Box
              component="section"
              aria-label="Assessment Attempts"
              sx={
                compact
                  ? {
                      minWidth: 0,
                      ...(fillEmpty && { flexGrow: 1, display: 'flex', flexDirection: 'column' }),
                    }
                  : { p: { xs: 1.5, sm: 2 }, border: 1, borderColor: 'divider', borderRadius: 1.5 }
              }
            >
              {!compact && (
                <Typography
                  variant="subtitle2"
                  sx={{ pb: 1, mb: 1.5, borderBottom: 1, borderColor: 'divider' }}
                >
                  Assessment Attempts
                </Typography>
              )}
              {query.isFetching && !assessment.attempts.length && !action ? (
                <ApplicationAssessmentSkeleton showHeading={false} />
              ) : compact ? (
                <AssessmentAttemptWorkspace
                  assessment={{ ...assessment, policy: assessment.policy }}
                  emptyContent={emptyAttempts}
                  disabled={
                    query.isError ||
                    query.isFetching ||
                    advancing ||
                    Boolean(action) ||
                    !!startingStageId
                  }
                  readOnly={stage.status !== 1}
                  onAction={openAction}
                  onStateChange={onQuickStateChange}
                />
              ) : assessment.attempts.length ? (
                <AssessmentAttemptHistory attempts={assessment.attempts} />
              ) : (
                emptyAttempts
              )}
              {compact ? (
                <>
                  {canAdvance && showCompletionAction && (
                    <Button
                      size="small"
                      variant="contained"
                      sx={{ mt: 1.5 }}
                      disabled={
                        query.isFetching ||
                        advancing ||
                        Boolean(action) ||
                        quickState.busy ||
                        quickState.dirty ||
                        query.isError ||
                        !assessment.canComplete
                      }
                      onClick={() => onComplete()}
                    >
                      Complete Assessment Step
                    </Button>
                  )}
                </>
              ) : (
                <>
                  <AssessmentPanelActions
                    assessment={{ ...assessment, policy: assessment.policy }}
                    disabled={query.isError || query.isFetching || advancing || !!startingStageId}
                    onAction={openAction}
                    onComplete={canAdvance && showCompletionAction ? onComplete : undefined}
                    compact={compact}
                  />
                  {canWaive && (
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ display: 'block', mt: 1 }}
                    >
                      Waiving requires permission and a reason.
                    </Typography>
                  )}
                </>
              )}
            </Box>
            {action === 'book' && assessment.policy.schedulingEnabled ? (
              <AssessmentPipelineBookingDialog
                preferSavedSlots={compact}
                assessment={{ ...assessment, policy: assessment.policy }}
                admissionOfferingId={admissionOfferingId}
                stage={stage}
                disabled={query.isError || query.isFetching || advancing || stage.status !== 1}
                onClose={() => setAction(null)}
              />
            ) : (
              action && (
                <AssessmentActionDialog
                  action={action}
                  assessment={startedAssessment ?? { ...assessment, policy: assessment.policy }}
                  admissionOfferingId={admissionOfferingId}
                  workflowStageDefinitionId={stage.definitionStageId}
                  onClose={() => {
                    setAction(null);
                    setStartedAssessment(null);
                  }}
                />
              )
            )}
          </>
        )}
      </Stack>
    </Card>
  );
}
