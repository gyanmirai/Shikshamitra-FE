import type { AssessmentAttempt } from 'src/redux/student/admissions/admission-assessment-types';

import dayjs from 'dayjs';
import { Label } from 'src/components/label';
import { Box, Stack, Divider, Typography } from '@mui/material';
import { DetailGrid, DetailField } from 'src/components/detail-view';

import { formatAssessmentSlotName } from './assessment-slot-name';
import { ADMISSION_DATE_TIME_FORMAT } from '../admission-date-formats';
import { formatAssessmentScheduleParts } from './assessment-date-time';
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
  const schedule = formatAssessmentScheduleParts(
    attempt.slotStartsAt ?? attempt.sessionStartsAt,
    attempt.slotStartsAt ? attempt.slotEndsAt : attempt.sessionEndsAt
  );
  return (
    <Stack
      component="article"
      aria-label={`Attempt ${attempt.attemptNumber}`}
      spacing={1.5}
      divider={<Divider />}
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
      <DetailGrid desktopColumns={2} desktopMinWidth={440}>
        <DetailField
          label="Slot name"
          labelAppearance="standard"
          value={
            (attempt.slotName ?? formatAssessmentSlotName(attempt.sessionName)) ||
            (attempt.sessionId ? 'Scheduled slot' : 'No scheduled slot')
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
      </DetailGrid>
      {schedule && (
        <DetailGrid desktopMinWidth={440}>
          <DetailField label="Date" labelAppearance="standard" value={schedule.date} />
          <DetailField
            label="Starts at"
            labelAppearance="standard"
            value={`${schedule.startTime} IST`}
          />
          <DetailField
            label="Ends at"
            labelAppearance="standard"
            value={schedule.endTime ? `${schedule.endTime} IST` : undefined}
          />
          {attempt.sessionLocation && (
            <DetailField label="Room" labelAppearance="standard" value={attempt.sessionLocation} />
          )}
        </DetailGrid>
      )}
      <DetailGrid desktopColumns={2} desktopMinWidth={440}>
        <DetailField
          label="Created"
          labelAppearance="standard"
          value={dayjs(attempt.createdAt).format(ADMISSION_DATE_TIME_FORMAT)}
        />
        {!profile && attempt.marks != null && (
          <DetailField label="Marks" labelAppearance="standard" value={attempt.marks} />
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
