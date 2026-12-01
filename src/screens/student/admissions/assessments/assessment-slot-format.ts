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
