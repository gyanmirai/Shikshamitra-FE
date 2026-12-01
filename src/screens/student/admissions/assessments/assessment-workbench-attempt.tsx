import type { AssessmentAttempt } from 'src/redux/student/admissions/admission-assessment-types';

import dayjs from 'dayjs';
import { Label } from 'src/components/label';
import { Box, Stack, Typography } from '@mui/material';
import { DetailGrid, DetailField } from 'src/components/detail-view';

import { formatAssessmentSchedule } from './assessment-date-time';
import { ADMISSION_DATE_TIME_FORMAT } from '../admission-date-formats';
import { AssessmentSubjectScoreHistory } from './assessment-subject-score-history';
import {
  assessmentAttemptStatus,
  assessmentAttendanceColor,
  assessmentAttendanceLabels,
  assessmentAttemptAttendance,
} from './assessment-roster-status';

export function AssessmentWorkbenchAttempt({
  attempt,
  className,
}: {
  attempt: AssessmentAttempt;
  className?: string;
}) {
  const profile = attempt.effectiveProfile;
  const status = assessmentAttemptStatus(attempt);
  const attendance = assessmentAttemptAttendance(attempt);
  const schedule = formatAssessmentSchedule(
    attempt.slotStartsAt ?? attempt.sessionStartsAt,
    attempt.slotStartsAt ? attempt.slotEndsAt : attempt.sessionEndsAt
  );
  return (
    <Stack
      component="article"
      aria-label={`Attempt ${attempt.attemptNumber}`}
      spacing={2}
      sx={{
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
        p: 1.5,
        minWidth: 0,
        containerType: 'inline-size',
        overflowWrap: 'anywhere',
      }}
    >
      <Stack spacing={0.5}>
        <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
          <Typography component="h4" variant="subtitle2">
            Attempt {attempt.attemptNumber}
          </Typography>
          <Label color={status.color}>{status.label}</Label>
        </Stack>
        {className && (
          <Typography variant="body2" color="text.secondary">
            {className}
          </Typography>
        )}
      </Stack>
      <DetailGrid desktopColumns={2} desktopMinWidth={680}>
        <DetailField
          label="Session"
          labelAppearance="standard"
          value={
            attempt.sessionName ||
            (attempt.sessionId ? 'Scheduled session' : 'No scheduled session')
          }
        />
        <DetailField
          label="Attendance"
          labelAppearance="standard"
          value={
            attendance === 'notApplicable' ? (
              'Not applicable'
            ) : (
              <Label color={assessmentAttendanceColor(attendance)}>
                {assessmentAttendanceLabels[attendance]}
              </Label>
            )
          }
        />
        <DetailField
          label="Created"
          labelAppearance="standard"
          value={dayjs(attempt.createdAt).format(ADMISSION_DATE_TIME_FORMAT)}
        />
        {!profile && attempt.marks != null && (
          <DetailField label="Marks" labelAppearance="standard" value={attempt.marks} />
        )}
        {schedule && (
          <DetailField
            label={attempt.slotStartsAt ? 'Booked slot' : 'Scheduled for'}
            labelAppearance="standard"
            fullWidth
            value={[schedule.date, schedule.time, attempt.sessionLocation]
              .filter(Boolean)
              .join(' · ')}
          />
        )}
      </DetailGrid>
      {profile && <AssessmentSubjectScoreHistory attempt={attempt} />}
      {attempt.notes && (
        <DetailField label="Attempt notes" labelAppearance="standard" value={attempt.notes} />
      )}
      {(attempt.reviewNotes || attempt.reviewedAt) && (
        <Box sx={{ p: 1, borderRadius: 1, bgcolor: 'background.neutral' }}>
          {attempt.reviewNotes && (
            <DetailField
              label="Review notes"
              labelAppearance="standard"
              value={attempt.reviewNotes}
            />
          )}
          {attempt.reviewedAt && (
            <Typography variant="caption" color="text.secondary">
              Reviewed {dayjs(attempt.reviewedAt).format(ADMISSION_DATE_TIME_FORMAT)}
            </Typography>
          )}
        </Box>
      )}
    </Stack>
  );
}
