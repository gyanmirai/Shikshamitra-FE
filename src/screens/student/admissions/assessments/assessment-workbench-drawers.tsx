import type { AssessmentScope } from 'src/redux/student/admissions/admission-assessment-types';
import type {
  AssessmentRoster,
  AssessmentRosterItem,
} from 'src/redux/student/admissions/admission-assessment-roster-api';

import { useId } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionCard } from 'src/components/form-section-card';
import { DetailGrid, DetailField } from 'src/components/detail-view';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import { useStudentDrawerExit } from 'src/screens/student/components/use-student-drawer-exit';
import { useGetApplicationAssessmentQuery } from 'src/redux/student/admissions/admission-assessments-api';
import {
  Box,
  Stack,
  Alert,
  Drawer,
  Button,
  Divider,
  Tooltip,
  Skeleton,
  IconButton,
  Typography,
} from '@mui/material';

import { assessmentGuidance } from './assessment-guidance';
import { AdmissionQueryError } from '../admission-query-error';
import { assessmentQueues } from './assessment-workbench-model';
import { latestAssessmentAttempt } from './assessment-action-model';
import { AssessmentPanelActions } from './assessment-panel-actions';
import { AssessmentWorkbenchAttempt } from './assessment-workbench-attempt';
import {
  assessmentStatusColor,
  getAssessmentRosterDisplay,
  assessmentRosterStatusLabel,
} from './assessment-roster-status';

import type { AssessmentAction } from './assessment-action-model';

const detailSectionSx = { boxShadow: 'none', containerType: 'inline-size', minWidth: 0 } as const;
const detailSectionHeading = { component: 'h3' } as const;
const readOnlyMessage = 'Assessment history is read-only for this stage.';

function WorkbenchDrawer({
  title,
  onClose,
  onExited,
  closing = false,
  children,
  detailView = false,
  recordName,
  status,
  helpText,
}: {
  title: string;
  onClose: () => void;
  onExited?: () => void;
  closing?: boolean;
  children: React.ReactNode;
  detailView?: boolean;
  recordName?: string;
  status?: React.ReactNode;
  helpText?: string;
}) {
  const titleId = useId();
  const recordNameId = useId();
  return (
    <Drawer
      anchor="right"
      open={!closing}
      onClose={onClose}
      onTransitionExited={onExited}
      PaperProps={{
        inert: closing || undefined,
        role: 'dialog',
        'aria-modal': true,
        'aria-labelledby': titleId,
        'aria-describedby': recordName ? recordNameId : undefined,
        sx: {
          width: { xs: 1, sm: detailView ? 720 : 560 },
          maxWidth: 1,
          ...(detailView && {
            height: '100dvh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }),
        },
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        spacing={2}
        sx={detailView ? { px: { xs: 2, sm: 3 }, py: 2, flexShrink: 0 } : { p: 2 }}
      >
        <Stack sx={{ minWidth: 0 }}>
          <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
            <Typography
              id={titleId}
              variant="h6"
              component={detailView ? 'h2' : 'h6'}
              sx={{ minWidth: 0, overflowWrap: 'anywhere' }}
            >
              {title}
            </Typography>
            {status}
            {helpText && <InfoTooltipIcon label={`${title} information`} title={helpText} />}
          </Stack>
          {recordName && (
            <Typography id={recordNameId} variant="body2" sx={{ overflowWrap: 'anywhere' }}>
              {recordName}
            </Typography>
          )}
        </Stack>
        <Tooltip title="Close" describeChild arrow>
          <IconButton
            size="small"
            sx={{ width: 44, height: 44, flexShrink: 0 }}
            aria-label={`Close ${title}`}
            onClick={onClose}
          >
            <Iconify icon={GlobalIcons.cancel} />
          </IconButton>
        </Tooltip>
      </Stack>
      <Divider />
      <Scrollbar sx={{ minHeight: 0, ...(detailView && { flex: 1 }) }}>
        <Box sx={{ p: detailView ? { xs: 2, sm: 3 } : 2 }}>{children}</Box>
      </Scrollbar>
    </Drawer>
  );
}

export function AssessmentInsightsDrawer({
  counts,
  scope,
  sessionName,
  loading,
  error,
  onRetry,
  onClose,
}: {
  counts?: AssessmentRoster['counts'];
  scope?: AssessmentScope;
  sessionName?: string;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  onClose: () => void;
}) {
  return (
    <WorkbenchDrawer title="Assessment Insights" onClose={onClose}>
      <Stack spacing={2}>
        <Typography variant="body2" color="text.secondary">
          {scope
            ? `${scope.offeringName} · ${scope.stageName}`
            : 'All Allowed Offerings and Stages'}
          {sessionName ? ` · ${sessionName}` : ''}. Counts use the current session and applicant
          search.
        </Typography>
        {error ? (
          <AdmissionQueryError onRetry={onRetry} />
        ) : loading && !counts ? (
          <Skeleton variant="rounded" height={200} />
        ) : (
          counts && (
            <Stack divider={<Divider />}>
              {assessmentQueues.map((item) => (
                <Stack
                  key={item.value}
                  direction="row"
                  justifyContent="space-between"
                  sx={{ py: 1 }}
                >
                  <Typography variant="body2">{item.label}</Typography>
                  <Typography variant="subtitle2">{counts[item.value]}</Typography>
                </Stack>
              ))}
            </Stack>
          )
        )}
      </Stack>
    </WorkbenchDrawer>
  );
}

export function AssessmentApplicantDrawer({
  row,
  canViewApplication,
  canAdvance,
  onAction,
  onOpenApplication,
  onClose,
}: {
  row: AssessmentRosterItem;
  canViewApplication: boolean;
  canAdvance: boolean;
  onAction: (row: AssessmentRosterItem, action: AssessmentAction | 'continue') => void;
  onOpenApplication: (applicationId: string) => void;
  onClose: () => void;
}) {
  const { closing, closeAfterExit, onExited } = useStudentDrawerExit();
  const query = useGetApplicationAssessmentQuery(
    { applicationId: row.applicationId, stageInstanceId: row.stageInstanceId },
    { refetchOnMountOrArgChange: true }
  );
  const assessment = query.currentData;
  const { status } = getAssessmentRosterDisplay(row, latestAssessmentAttempt(row.assessment));
  const blockers = assessmentGuidance(
    assessment?.blockers.filter((message) => row.isActive || message !== readOnlyMessage) ?? []
  );
  return (
    <WorkbenchDrawer
      title="Assessment Details"
      onClose={() => closeAfterExit(onClose)}
      onExited={onExited}
      closing={closing}
      detailView
      recordName={row.applicantName}
      status={<Label color={assessmentStatusColor(status)}>{assessmentRosterStatusLabel(status, row)}</Label>}
      helpText="View the student's assessment, available actions and recorded attempts."
    >
      <Stack spacing={2}>
        <FormSectionCard
          title="Student Details"
          aria-label="Student Details"
          icon={GlobalIcons.studentProfile}
          titleTypographyProps={detailSectionHeading}
          descriptionTooltip="The application and assessment stage linked to this student."
          sx={detailSectionSx}
          actionFullWidthOnMobile
          action={
            canViewApplication && (
              <Stack direction="row" justifyContent="flex-end">
                <Button
                  size="small"
                  variant="outlined"
                  color="inherit"
                  onClick={() => closeAfterExit(() => onOpenApplication(row.applicationId))}
                  startIcon={<Iconify icon={GlobalIcons.eye} />}
                >
                  Open application
                </Button>
              </Stack>
            )
          }
        >
          <DetailGrid>
            <DetailField
              label="Application number"
              value={row.applicationNumber}
              labelAppearance="standard"
            />
            <DetailField label="Assessment" value={row.stageName} labelAppearance="standard" />
          </DetailGrid>
        </FormSectionCard>
        {query.isError ? (
          <Alert
            severity="error"
            variant="outlined"
            action={
              <Button
                size="small"
                color="inherit"
                disabled={query.isFetching}
                onClick={query.refetch}
              >
                Retry
              </Button>
            }
          >
            Unable to load assessment details.
          </Alert>
        ) : !assessment ? (
          <Stack role="status" aria-label="Loading Assessment Details" aria-busy spacing={2}>
            <Skeleton variant="rounded" height={100} />
            <Skeleton variant="rounded" height={150} />
          </Stack>
        ) : (
          <>
            {row.isActive && (assessment.policy || blockers.length > 0) && (
              <FormSectionCard
                title="Assessment Actions"
                aria-label="Assessment Actions"
                icon={GlobalIcons.admissionDetails}
                titleTypographyProps={detailSectionHeading}
                sx={detailSectionSx}
                descriptionTooltip="Available actions follow the current assessment rules and your access."
              >
                {assessment.policy && (
                  <AssessmentPanelActions
                    assessment={{ ...assessment, policy: assessment.policy }}
                    canAdvance={canAdvance}
                    disabled={query.isFetching}
                    emptyContent={
                      <Typography variant="body2" color="text.secondary">
                        No actions are available for this assessment.
                      </Typography>
                    }
                    onAction={(action) =>
                      closeAfterExit(() => onAction({ ...row, assessment }, action))
                    }
                    onComplete={() =>
                      closeAfterExit(() => onAction({ ...row, assessment }, 'continue'))
                    }
                  />
                )}
                {!!blockers.length && (
                  <StudentFeedback
                    notificationKey="STU-0285"
                    presentation="inline"
                    severity="info"
                    role="status"
                  >
                    <Stack spacing={0.5}>
                      {blockers.map((message) => (
                        <Typography key={message} variant="body2">
                          {message}
                        </Typography>
                      ))}
                    </Stack>
                  </StudentFeedback>
                )}
              </FormSectionCard>
            )}
            <FormSectionCard
              title="Attempt History"
              aria-label="Attempt History"
              icon={GlobalIcons.history}
              titleTypographyProps={detailSectionHeading}
              sx={detailSectionSx}
              descriptionTooltip="Previous and current attempts, attendance, results and scheduled session details."
            >
              {!row.isActive && (
                <StudentFeedback notificationKey="STU-0285" presentation="inline" severity="info">
                  <Stack spacing={0.5}>
                    <Typography variant="body2">{readOnlyMessage}</Typography>
                    {blockers.map((message) => (
                      <Typography key={message} variant="body2">
                        {message}
                      </Typography>
                    ))}
                  </Stack>
                </StudentFeedback>
              )}
              {assessment.attempts.length ? (
                <Stack spacing={1}>
                  {assessment.attempts.map((attempt) => (
                    <AssessmentWorkbenchAttempt
                      key={attempt.id}
                      attempt={attempt}
                      className={row.className}
                    />
                  ))}
                </Stack>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  No attempts recorded yet.
                </Typography>
              )}
            </FormSectionCard>
          </>
        )}
      </Stack>
    </WorkbenchDrawer>
  );
}
