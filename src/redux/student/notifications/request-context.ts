import type { AcademicNotificationCacheIdentity } from 'src/redux/academic-notifications/types';

import { academicNotificationCacheOwner } from 'src/redux/academic-notifications/request-context';

export type StudentNotificationOwner = AcademicNotificationCacheIdentity;

export const studentNotificationsRoot = '/student/notifications';
export const studentNotificationTemplateTag = 'StudentNotificationTemplate' as const;

export function studentNotificationRequest(identity: StudentNotificationOwner) {
  return { expectedSessionOwner: academicNotificationCacheOwner(identity), cache: 'no-store' as const };
}

export function studentOwnerTag<Tag extends string>(type: Tag, identity: StudentNotificationOwner) {
  return { type, id: academicNotificationCacheOwner(identity) };
}
