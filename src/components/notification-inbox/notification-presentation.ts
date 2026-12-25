import type { NotificationInboxItem } from 'src/redux/communication/notification-self-api';

import dayjs from 'dayjs';
import { GlobalIcons } from 'src/utils/icons';
import { fDate } from 'src/utils/format-time';
import { announcementPriorityOptions } from 'src/screens/communication/announcement/announcementPriority';

import { notificationLink } from './notification-link';

const defaultLessonPlanTitles: Readonly<Record<string, string>> = {
  'LessonPlan: Submitted': 'Lesson plan submitted',
  'LessonPlan: Approved': 'Lesson plan approved',
  'LessonPlan: Changes Requested': 'Changes requested',
  'LessonPlan: Rejected': 'Lesson plan rejected',
};

const moduleIcons: Readonly<Record<string, string>> = {
  Academic: GlobalIcons.admissionInterest,
  Student: GlobalIcons.studentProfile,
  Communication: GlobalIcons.bell,
  Finance: GlobalIcons.paymentSummary,
  HR: GlobalIcons.family,
  Library: GlobalIcons.libraryBooks,
  Transport: GlobalIcons.transportVehicle,
  Hostel: GlobalIcons.hostelRoom,
  Examination: GlobalIcons.admissionDetails,
  Calendar: GlobalIcons.calendar,
};

const featureLabels: Readonly<Record<string, string>> = {
  'Academic.Student360': 'Student Academic 360',
  'Student.AttendanceRegister': 'Attendance',
  'Student.AttendanceDigest': 'Attendance',
  'Finance.Payment': 'Payments',
  'Finance.Fee': 'Fees',
  'HR.LeaveReminder': 'Leave',
  'HR.PayrollSubmission': 'Payroll',
  'HR.OnboardingApplication': 'Staff applications',
};

export function announcementPriority(item: NotificationInboxItem) {
  return announcementPriorityOptions.find((option) => option.label === item.announcementPriority);
}

// Preserve the timeline positions of other notifications and sort only announcements
// within the date or attention section that already contains them.
export function orderAnnouncementPriorities(items: NotificationInboxItem[]) {
  const announced = items.filter((item) => announcementPriority(item) !== undefined);
  announced.sort((a, b) => (announcementPriority(b)?.value ?? -1) - (announcementPriority(a)?.value ?? -1));
  let next = 0;
  return items.map((item) => {
    if (!announcementPriority(item)) return item;
    const ranked = announced[next];
    next += 1;
    return ranked ?? item;
  });
}

export function notificationOrigin(item: NotificationInboxItem, isLessonPlan: boolean) {
  const keys = [item.sourceType, item.category, item.eventKey];
  if (item.hasAnnouncementDocuments || announcementPriority(item) || keys.includes('Communication.Announcement')) {
    return { label: 'Communication · Announcement', icon: GlobalIcons.announcement };
  }
  if (keys.includes('Academic.SchoolSchedule')) {
    return { label: 'Communication · Meetings & Events', icon: GlobalIcons.meetings };
  }
  if (isLessonPlan) {
    return { label: 'Academic · Lesson plan', icon: GlobalIcons.admissionDetails };
  }

  // Prefer the safe record source where available, then the registered category.
  // Event prefixes cover existing notifications returned by older API versions.
  const category = keys.find((key) => key && Object.hasOwn(moduleIcons, key.split('.')[0]));
  const [module, feature] = category?.split('.') ?? [];
  if (module && Object.hasOwn(moduleIcons, module)) {
    const key = `${module}.${feature}`;
    const label = feature && (Object.hasOwn(featureLabels, key)
      ? featureLabels[key]
      : feature.replace(/([a-z])([A-Z])/g, '$1 $2'));
    return { label: label ? `${module} · ${label}` : module, icon: moduleIcons[module] };
  }
  if (notificationLink(item.relativeLink)?.startsWith('/api/academic-reports/')) {
    return { label: 'Academic · Reports', icon: GlobalIcons.scheduledReport };
  }
  return { label: 'School notification', icon: GlobalIcons.bell };
}

export function notificationDay(creationTime: string, now: dayjs.Dayjs) {
  const date = dayjs(creationTime);
  if (!date.isValid()) return 'Earlier';
  if (date.isSame(now, 'day')) return 'Today';
  if (date.isSame(now.subtract(1, 'day'), 'day')) return 'Yesterday';
  return fDate(date) ?? 'Earlier';
}

export function needsNotificationAttention(item: NotificationInboxItem) {
  return item.requiresReview === true || (item.requiresAcknowledgement === true && !item.acknowledgedAt);
}

export function presentNotification(item: NotificationInboxItem) {
  const originalTitle = item.title.trim();
  const lessonPlanTitle = Object.hasOwn(defaultLessonPlanTitles, originalTitle)
    ? defaultLessonPlanTitles[originalTitle]
    : undefined;
  const link = notificationLink(item.relativeLink);
  const body = item.body.trim();
  const envelope = /^Hello [^\r\n]+,\r?\n([\s\S]+)\r?\nView details: (\S+)\r?\n[^\r\n]+$/.exec(body);
  let message = body;
  if (envelope && link) {
    try {
      const target = new URL(envelope[2], 'https://notifications.invalid');
      if (`${target.pathname}${target.search}${target.hash}` === link) message = envelope[1].trim();
    } catch {
      // Keep the stored message when the generated envelope cannot be verified.
    }
  }
  return {
    title: lessonPlanTitle ?? (originalTitle || 'School notification'),
    message,
    isLessonPlan: Boolean(lessonPlanTitle || item.requiresReview),
    link: link === '/dashboard?openNotifications=1' ? null : link,
  };
}
