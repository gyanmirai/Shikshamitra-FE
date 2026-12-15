import { studentPaths } from 'src/constants/student-menu';
import { studentLifecycleNotifications } from 'src/constants/student-lifecycle-notifications';

export const absenceRecordedEvent = 'Student.Attendance.AbsenceRecorded';
export const absenceUpdatedEvent = 'Student.Attendance.AbsenceUpdated';

const fixedStaffRuleTiming = {
  timing: { delayMinutes: 0, reminderSchoolDaysBefore: 0 },
  quietHours: { enabled: false },
};

const events = {
  [absenceRecordedEvent]: {
    label: 'Absence recorded', sourceType: 'Student.Attendance', recipient: 'Primary guardian',
    category: 'Attendance',
    templateRecipientKind: 'Guardian',
    recipientDetails: 'The primary guardian receives the absence notice.',
  },
  [absenceUpdatedEvent]: {
    label: 'Absence updated', sourceType: 'Student.Attendance', recipient: 'Guardian notified of the absence',
    category: 'Attendance',
    templateRecipientKind: 'Guardian',
    recipientDetails: 'The guardian who received the original absence notice receives the correction.',
  },
  'Student.Attendance.LeaveApproved': {
    label: 'Leave approved', sourceType: 'Student.Leave', recipient: 'Requesting or primary guardian',
    category: 'Attendance',
    templateRecipientKind: 'Guardian',
    recipientDetails: 'The requesting guardian receives the decision. For staff-entered leave, the primary guardian receives it.',
  },
  'Student.Attendance.LeaveRejected': {
    label: 'Leave rejected', sourceType: 'Student.Leave', recipient: 'Requesting or primary guardian',
    category: 'Attendance',
    templateRecipientKind: 'Guardian',
    recipientDetails: 'The requesting guardian receives the decision. For staff-entered leave, the primary guardian receives it.',
  },
  'Student.Attendance.RegisterUnsubmitted': {
    label: 'Register unsubmitted', sourceType: 'Student.AttendanceRegister', recipient: 'Assigned class teachers',
    category: 'Attendance',
    templateRecipientKind: 'AssignedTeacher',
    recipientDetails: 'Assigned class teachers receive an in-app reminder if the register is still unsubmitted at 2:00 PM school time.',
    fixedRuleTiming: fixedStaffRuleTiming,
  },
  'Student.Attendance.LowAttendanceDigest': {
    label: 'Low attendance digest', sourceType: 'Student.AttendanceDigest', recipient: 'Assigned class teachers',
    category: 'Attendance',
    templateRecipientKind: 'AssignedTeacher',
    recipientDetails: 'Assigned class teachers receive an in-app digest on Monday at 9:00 AM school time when at least one student with complete attendance records falls below 75% for the previous Monday through Sunday.',
    fixedRuleTiming: fixedStaffRuleTiming,
  },
  ...studentLifecycleNotifications,
} as const;

type EventKey = keyof typeof events;

export function studentNotificationEvent(key: string | null) {
  return key && Object.hasOwn(events, key) ? { key: key as EventKey, ...events[key as EventKey] } : undefined;
}

export function studentNotificationEventLabel(key: string) {
  return studentNotificationEvent(key)?.label ?? 'Student notification';
}

export function studentNotificationRecipientLabel(kind: string | null) {
  if (kind === 'AssignedTeacher') return 'Class teacher';
  if (kind === 'Guardian') return 'Guardian';
  if (kind === 'AdmissionsStaff') return 'Admissions staff';
  if (kind === 'OnboardingStaff') return 'Onboarding staff';
  return '—';
}

export function studentNotificationHref(view: 'rules' | 'templates' | 'history', params: Record<string, string> = {}) {
  const query = new URLSearchParams(params);
  if (view !== 'rules') query.set('view', view);
  return query.size ? `${studentPaths.notification}?${query}` : studentPaths.notification;
}
