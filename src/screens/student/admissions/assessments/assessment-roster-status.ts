import type { LabelColor } from 'src/components/label/types';
import type { AssessmentRosterItem } from 'src/redux/student/admissions/admission-assessment-roster-api';
import type {
  AssessmentAttempt,
  AssessmentDisplayStatus,
  AssessmentDisplayAttendance,
} from 'src/redux/student/admissions/admission-assessment-types';

export const assessmentStatusLabels = {
  notBooked: 'Not Booked',
  scheduled: 'Scheduled',
  attendancePending: 'Attendance Pending',
  resultPending: 'Result Pending',
  reviewPending: 'Review Pending',
  ongoing: 'In Progress',
  passed: 'Pass',
  failed: 'Failed',
  absent: 'Absent',
  waived: 'Waived',
  retakeRequired: 'Retake Required',
  unavailable: 'Unavailable',
};
export const assessmentAttendanceLabels = {
  pending: 'Pending',
  present: 'Present',
  absent: 'Absent',
  notMarked: 'Not Marked',
  notRequired: 'Not Required',
  notApplicable: '—',
};

export const assessmentStatusFilterLabels = {
  ...assessmentStatusLabels,
  notBooked: 'Not started / Not booked',
};

export function assessmentRosterStatusLabel(status: AssessmentDisplayStatus, row: AssessmentRosterItem) {
  return status === 'notBooked' && row.assessment.policy?.schedulingEnabled === false
    ? 'Not started'
    : assessmentStatusLabels[status];
}

export function assessmentStatusColor(status: AssessmentDisplayStatus): LabelColor {
  if (status === 'passed') return 'success';
  if (status === 'failed' || status === 'absent') return 'error';
  if (['attendancePending', 'resultPending', 'reviewPending', 'retakeRequired'].includes(status))
    return 'warning';
  return ['scheduled', 'ongoing', 'waived'].includes(status) ? 'info' : 'default';
}

export function assessmentAttendanceColor(attendance: AssessmentDisplayAttendance): LabelColor {
  if (attendance === 'present') return 'success';
  if (attendance === 'absent') return 'error';
  return attendance === 'pending' ? 'warning' : 'default';
}

export function assessmentAttemptStatus(attempt: AssessmentAttempt) {
  if (attempt.status === 'cancelled') return { label: 'Cancelled', color: 'default' } as const;
  const status =
    attempt.status === 'pendingReview'
      ? 'reviewPending'
      : attempt.outcome === 'pending'
        ? 'resultPending'
        : attempt.outcome === 'retake'
          ? 'retakeRequired'
          : attempt.outcome;
  return { label: assessmentStatusLabels[status], color: assessmentStatusColor(status) };
}

export function assessmentAttemptAttendance(
  attempt: AssessmentAttempt
): AssessmentDisplayAttendance {
  if (attempt.attendance !== 'pending') return attempt.attendance;
  if (attempt.status === 'cancelled') return 'notApplicable';
  return attempt.outcome === 'waived' ? 'notRequired' : 'pending';
}

// Prefer the server projection used by filters/counts. Evidence-based fallback supports older hosts.
export function getAssessmentRosterDisplay(row: AssessmentRosterItem, attempt?: AssessmentAttempt) {
  const required = row.assessment.policy?.attendanceRequired !== false;
  const future =
    !!(attempt?.slotStartsAt ?? attempt?.sessionStartsAt) &&
    Date.parse((attempt?.slotStartsAt ?? attempt?.sessionStartsAt)!) > Date.now();
  let status: AssessmentDisplayStatus;
  if (!attempt || attempt.status === 'cancelled') status = 'notBooked';
  else if (attempt.outcome === 'waived') status = 'waived';
  else if (attempt.outcome === 'retake') status = 'retakeRequired';
  else if (future) status = 'scheduled';
  else if (attempt.status === 'pendingReview') status = 'reviewPending';
  else if (required && attempt.attendance === 'pending') status = 'attendancePending';
  else if (row.status === 'complete' && ['passed', 'failed', 'absent'].includes(attempt.outcome))
    status = attempt.outcome as AssessmentDisplayStatus;
  else if (attempt.status === 'completed') status = 'ongoing';
  else status = 'resultPending';
  const attendance: AssessmentDisplayAttendance =
    attempt?.attendance === 'present' || attempt?.attendance === 'absent'
      ? attempt.attendance
      : !attempt || attempt.status === 'cancelled'
        ? 'notApplicable'
        : attempt.outcome === 'waived' || !required
          ? 'notRequired'
          : future
            ? 'notMarked'
            : 'pending';
  return {
    status:
      row.displayStatus && Object.hasOwn(assessmentStatusLabels, row.displayStatus)
        ? row.displayStatus
        : status,
    attendance:
      row.displayAttendance && Object.hasOwn(assessmentAttendanceLabels, row.displayAttendance)
        ? row.displayAttendance
        : attendance,
  };
}
