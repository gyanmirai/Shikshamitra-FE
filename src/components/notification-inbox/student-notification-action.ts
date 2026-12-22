import type { NotificationInboxItem } from 'src/redux/communication/notification-self-api';

import { studentPaths } from 'src/constants/student-menu';
import { notificationRecordId } from 'src/redux/academic-notifications/delivery-adapters';
import { attendanceRegisterConfigurationHref } from 'src/constants/attendance-report-links';
import { studentLifecycleNotifications } from 'src/constants/student-lifecycle-notifications';

const recordLabels = {
  'Student.Attendance.AbsenceRecorded': 'View absence',
  'Student.Attendance.AbsenceUpdated': 'View corrected attendance',
  'Student.Attendance.LeaveApproved': 'View approved request',
  'Student.Attendance.LeaveRejected': 'View decision',
} as const;

type LifecycleEvent = (typeof studentLifecycleNotifications)[keyof typeof studentLifecycleNotifications];

function lifecycleNotificationHref(safeLink: string | null, destination: LifecycleEvent['destination']) {
  if (!safeLink) return null;
  if (destination === 'application') {
    const id = notificationRecordId(safeLink.split('/').at(-1) ?? null);
    return id && safeLink === studentPaths.enrollment.decisionWorkspace(id) ? safeLink : null;
  }

  const [pathname] = safeLink.split('?');
  if (pathname !== studentPaths.onboarding.setup) return null;
  const url = new URL(safeLink, 'https://notifications.invalid');
  const caseId = notificationRecordId(url.searchParams.get('case'));
  const view = destination === 'credentials' ? 'credentials' : null;
  if (!caseId || url.hash || url.searchParams.size !== (view ? 2 : 1) || url.searchParams.get('view') !== view) {
    return null;
  }

  return `${pathname}?case=${caseId}${view ? `&view=${view}` : ''}`;
}

export function studentNotificationAction(item: NotificationInboxItem, safeLink: string | null) {
  const { eventKey, sourceType } = item;
  if (eventKey && Object.hasOwn(recordLabels, eventKey)) {
    return { kind: 'record', label: recordLabels[eventKey as keyof typeof recordLabels] } as const;
  }
  if (eventKey && Object.hasOwn(studentLifecycleNotifications, eventKey)) {
    const event = studentLifecycleNotifications[eventKey as keyof typeof studentLifecycleNotifications];
    const href = !sourceType || sourceType === event.sourceType
      ? lifecycleNotificationHref(safeLink, event.destination)
      : null;
    return { kind: 'link', label: event.actionLabel, href } as const;
  }
  if (eventKey !== 'Student.Attendance.LowAttendanceDigest' && sourceType !== 'Student.AttendanceDigest') {
    return null;
  }

  const url = safeLink ? new URL(safeLink, 'https://notifications.invalid') : null;
  const label = 'Review below-target students';
  if (url?.pathname !== studentPaths.attendance.reports) {
    return { kind: 'link', label, href: null } as const;
  }
  url.searchParams.set('belowTarget', '1');
  return {
    kind: 'link',
    label,
    href: attendanceRegisterConfigurationHref(`${url.pathname}${url.search}${url.hash}`),
  } as const;
}
