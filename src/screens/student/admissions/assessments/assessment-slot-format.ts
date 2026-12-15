import type { AssessmentSessionType } from 'src/redux/student/admissions/admission-assessment-types';

import dayjs from 'dayjs';

export const assessmentSlotTypeLabels: Record<AssessmentSessionType, string> = {
  exam: 'School Exam',
  individualInterview: 'Individual Interview',
  groupInterview: 'Group Interview',
};

export function assessmentSlotTimeValue(time: string) {
  return dayjs(`2000-01-01T${time}`);
}

export function formatAssessmentSlotTime(time: string) {
  return assessmentSlotTimeValue(time).format('hh:mm A');
}

export function formatAssessmentSlotDuration(startsAt: string, endsAt: string) {
  const totalMinutes = assessmentSlotTimeValue(endsAt).diff(assessmentSlotTimeValue(startsAt), 'minute');
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) return '—';

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return [hours > 0 && `${hours} hr`, minutes > 0 && `${minutes} min`].filter(Boolean).join(' ');
}
