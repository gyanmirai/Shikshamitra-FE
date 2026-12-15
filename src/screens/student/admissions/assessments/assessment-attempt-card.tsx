import type { ReactNode } from 'react';
import type {
  AssessmentAttempt,
  ApplicationAssessment,
  ManagedApplicationAssessment,
} from 'src/redux/student/admissions/admission-assessment-types';

import { useRef, useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { fDateTime } from 'src/utils/format-time';
import ThreeDotsActions from 'src/components/three-dots-actions';
import { FormSectionCard } from 'src/components/form-section-card';
import { DetailGrid, DetailField } from 'src/components/detail-view';
import { Box, Stack, Button, MenuItem, Typography } from '@mui/material';

import { AssessmentResultEntry } from './assessment-result-entry';
import { formatAssessmentSchedule } from './assessment-date-time';
import { ADMISSION_DATE_TIME_FORMAT } from '../admission-date-formats';
import { useAssessmentPermissions } from './use-assessment-permissions';
import { AssessmentSubjectScoreHistory } from './assessment-subject-score-history';
import { canWaiveAssessment, assessmentActionLabels } from './assessment-action-model';

import type { AssessmentAction } from './assessment-action-model';
import type { useAssessmentQuickActions } from './use-assessment-quick-actions';

const outcomeLabels = {
  pending: 'Result Pending',
  passed: 'Passed',
  failed: 'Failed',
  absent: 'Absent',
  retake: 'Retake Allowed',
  waived: 'Waived',
};
const attendanceLabels = { pending: 'Pending', present: 'Present', absent: 'Absent' };

type Props = { attempt: AssessmentAttempt } & (
  | {
      assessment: ManagedApplicationAssessment;
      quick: ReturnType<typeof useAssessmentQuickActions>;
      disabled: boolean;
      readOnly: boolean;
      onAction: (action: AssessmentAction) => void;
    }
  | {
      assessment: ApplicationAssessment;
      readOnly: true;
      disabled?: boolean;
      quick?: never;
      onAction?: never;
    }
);

export function AssessmentAttemptCard({
  assessment,
  attempt,
  quick,
  disabled = false,
  readOnly,
  onAction,
}: Props) {
  const permissions = useAssessmentPermissions();
  const menuAnchor = useRef<HTMLButtonElement>(null);
  const [opensAbove, setOpensAbove] = useState(false);
  const latest = attempt.id === quick?.attempt?.id;
  const editable = !readOnly && latest && Boolean(quick);
  const canAttend = editable && quick?.canRecordAttendance;
  const pendingResult = editable && attempt.status === 'pending';
  const lastNumber = Math.max(...assessment.attempts.map((item) => item.attemptNumber));
  const actions: { action: AssessmentAction; icon: string }[] = [];
  if (editable) {
    if (assessment.canRecordAttendance && permissions.attendance)
      actions.push({ action: 'attendance', icon: GlobalIcons.family });
    if (assessment.canRecordResult && permissions.results)
      actions.push({ action: 'result', icon: GlobalIcons.notebook });
    if (assessment.canRetake && permissions.book)
      actions.push({ action: 'retake', icon: GlobalIcons.refresh });
    if (assessment.canCancel && permissions.book)
      actions.push({ action: 'cancel', icon: GlobalIcons.cancel });
  }
  if (
    !readOnly &&
    attempt.attemptNumber === lastNumber &&
    permissions.waive &&
    canWaiveAssessment(assessment)
  )
    actions.push({ action: 'waive', icon: GlobalIcons.skipIcon });
  const status =
    attempt.status === 'cancelled'
      ? 'Cancelled'
      : attempt.status === 'pendingReview'
        ? 'Awaiting Review'
        : outcomeLabels[attempt.outcome];
  const schedule = formatAssessmentSchedule(
    attempt.slotStartsAt ?? attempt.sessionStartsAt,
    attempt.slotEndsAt ?? attempt.sessionEndsAt
  );
  const resultFormId = `assessment-result-${assessment.applicationId}-${assessment.stageInstanceId}`;
  return (
    <Stack
      component="article"
      aria-label={`Assessment Attempt ${attempt.attemptNumber}`}
      spacing={2}
      sx={{
        minWidth: 0,
        containerType: 'inline-size',
        overflowWrap: 'anywhere',
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        gap={1}
      >
        <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
          <Iconify icon={GlobalIcons.admissionDetails} width={20} color="text.secondary" aria-hidden />
          <Typography component="h3" variant="subtitle1">
            Attempt {attempt.attemptNumber}
          </Typography>
          <Label
            color={
              attempt.status === 'cancelled'
                ? 'default'
                : attempt.status === 'pendingReview' || attempt.outcome === 'pending'
                  ? 'warning'
                  : attempt.outcome === 'passed'
                    ? 'success'
                    : attempt.outcome === 'failed' || attempt.outcome === 'absent'
                      ? 'error'
                      : 'default'
            }
          >
            {status}
          </Label>
        </Stack>
        {actions.length > 0 && (
          <ThreeDotsActions
            moreLabel={`More Actions for Attempt ${attempt.attemptNumber}`}
            placement={opensAbove ? 'bottom-right' : 'top-right'}
            onClickThreeDots={(event) => {
              menuAnchor.current = event.currentTarget;
              setOpensAbove(false);
            }}
            popoverSlotProps={{
              paper: { sx: { mt: opensAbove ? -1 : 1 } },
              transition: {
                onEntering: (paper: HTMLElement) => {
                  const trigger = menuAnchor.current;
                  const viewport = trigger?.ownerDocument.defaultView;
                  if (!trigger || !viewport) return;
                  const anchor = trigger.getBoundingClientRect();
                  const drawer = trigger.closest('[role="dialog"]')?.getBoundingClientRect();
                  const below =
                    Math.min(viewport.innerHeight, drawer?.bottom ?? Infinity) - anchor.bottom;
                  const above = anchor.top - Math.max(0, drawer?.top ?? 0);
                  const gap =
                    Math.abs(Number.parseFloat(viewport.getComputedStyle(paper).marginTop)) || 0;
                  setOpensAbove(below < paper.offsetHeight + gap + 16 && above > below);
                },
              },
            }}
            actions={({ popover }) =>
              actions.map(({ action, icon }) => (
                <MenuItem
                  key={action}
                  disabled={disabled || quick?.formik.dirty}
                  onClick={() => {
                    popover.onClose();
                    onAction?.(action);
                  }}
                >
                  <Iconify icon={icon} width={16} aria-hidden sx={{ mr: 1, flexShrink: 0 }} />
                  {action === 'attendance'
                    ? 'Record Attendance with Notes'
                    : action === 'result'
                      ? 'Record Result with Notes'
                      : assessmentActionLabels[action]}
                </MenuItem>
              ))
            }
          />
        )}
      </Stack>
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: 'minmax(0, 1fr)',
          '@container (min-width: 760px)': {
            gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 1fr)',
          },
        }}
      >
        <FormSectionCard
          aria-label="Exam Details"
          title="Exam Details"
          titleTypographyProps={{ component: 'h4', fontWeight: 600 }}
          icon={GlobalIcons.calendar}
          descriptionTooltip="See the scheduled slot, room, and attendance for this attempt."
          sx={{ minWidth: 0, containerType: 'inline-size' }}
        >
          <Typography variant="body2" fontWeight={600}>
            {attempt.sessionName ||
              (attempt.sessionId ? 'Scheduled Session' : 'No Session Required')}
          </Typography>
          <DetailGrid desktopColumns={2} desktopMinWidth={360}>
            {schedule && (
              <>
                <AttemptFact label="Date" icon="mdi:calendar-outline" value={schedule.date} />
                <AttemptFact label="Time" icon="mdi:clock-outline" value={schedule.time} />
              </>
            )}
            {attempt.sessionLocation && (
              <AttemptFact
                label="Room"
                icon="mdi:map-marker-outline"
                value={attempt.sessionLocation}
              />
            )}
            <AttemptFact
              label="Attendance"
              icon="mdi:account-group-outline"
              value={
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                  {canAttend && attempt.attendance === 'pending' ? (
                    <Stack
                      direction="row"
                      spacing={0.5}
                      flexWrap="wrap"
                      useFlexGap
                      alignItems="center"
                    >
                      <Label color="warning">Pending</Label>
                      {(['present', 'absent'] as const).map((value) => (
                        <Button
                          key={value}
                          size="small"
                          variant="outlined"
                          aria-label={`Mark Attempt ${attempt.attemptNumber} ${attendanceLabels[value]}`}
                          disabled={disabled || quick?.formik.dirty}
                          onClick={() => quick?.recordAttendance(value)}
                        >
                          {attendanceLabels[value]}
                        </Button>
                      ))}
                    </Stack>
                  ) : (
                    <Label
                      color={
                        attempt.attendance === 'present'
                          ? 'success'
                          : attempt.attendance === 'absent'
                            ? 'error'
                            : 'warning'
                      }
                    >
                      {assessment.policy?.attendanceRequired === false &&
                      attempt.attendance === 'pending'
                        ? 'Not Required'
                        : attendanceLabels[attempt.attendance]}
                    </Label>
                  )}
                  {canAttend && attempt.attendance !== 'pending' && (
                    <Button
                      size="small"
                      variant="outlined"
                      aria-label={`Change Attendance for Attempt ${attempt.attemptNumber}`}
                      disabled={disabled || quick?.formik.dirty}
                      onClick={() => onAction?.('attendance')}
                    >
                      Change
                    </Button>
                  )}
                </Stack>
              }
            />
          </DetailGrid>
        </FormSectionCard>
        <FormSectionCard
          aria-label="Result"
          title="Result"
          titleTypographyProps={{ component: 'h4', fontWeight: 600 }}
          icon={GlobalIcons.prerequisites}
          descriptionTooltip="See the pass mark and the saved result for this attempt when available."
          sx={{ minWidth: 0 }}
        >
          {!attempt.effectiveProfile && assessment.policy?.scoringEnabled && (
            <Stack component="dl" direction="row" gap={0.75} alignItems="baseline" sx={{ m: 0 }}>
              <Typography component="dt" variant="body2" color="text.secondary">
                Pass mark
              </Typography>
              <Typography component="dd" variant="body2" fontWeight={600} sx={{ m: 0 }}>
                {assessment.policy.passingMarks} / {assessment.policy.totalMarks}
              </Typography>
            </Stack>
          )}
          {pendingResult && quick && assessment.policy ? (
            <AssessmentResultEntry
              assessment={{ ...assessment, policy: assessment.policy }}
              quick={quick}
              disabled={disabled}
              formId={resultFormId}
              inlineSave
              showProfileName={false}
            />
          ) : attempt.effectiveProfile ? (
            <AssessmentSubjectScoreHistory attempt={attempt} showProfileName={false} />
          ) : (
            <Typography variant="body2">
              {(assessment.policy?.scoringEnabled ?? attempt.marks != null) && attempt.marks != null
                ? assessment.policy?.totalMarks != null
                  ? `${attempt.marks} / ${assessment.policy.totalMarks}`
                  : attempt.marks
                : outcomeLabels[attempt.outcome]}
            </Typography>
          )}
        </FormSectionCard>
      </Box>
      {(attempt.notes || attempt.reviewNotes || attempt.reviewedAt) && (
        <FormSectionCard
          title="Notes"
          titleTypographyProps={{ component: 'h4', fontWeight: 600 }}
          icon={GlobalIcons.feedback}
          descriptionTooltip="See any notes and review history for this attempt."
          sx={{ minWidth: 0 }}
        >
          {attempt.notes && (
            <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
              {attempt.notes}
            </Typography>
          )}
          {attempt.reviewNotes && (
            <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
              Review: {attempt.reviewNotes}
            </Typography>
          )}
          {attempt.reviewedAt && (
            <Typography variant="caption" color="text.secondary">
              Reviewed {fDateTime(attempt.reviewedAt, ADMISSION_DATE_TIME_FORMAT)}
            </Typography>
          )}
        </FormSectionCard>
      )}
    </Stack>
  );
}

function AttemptFact({ label, icon, value }: { label: string; icon: string; value: ReactNode }) {
  return (
    <Stack direction="row" gap={1} alignItems="flex-start" sx={{ minWidth: 0 }}>
      <Iconify icon={icon} width={18} sx={{ flexShrink: 0, color: 'text.secondary' }} />
      <DetailField label={label} labelAppearance="standard" value={value} />
    </Stack>
  );
}
