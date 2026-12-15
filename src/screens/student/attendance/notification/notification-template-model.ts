import type { AcademicNotificationTemplate } from 'src/redux/academic-notifications/template-types';

import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';

export const templateChannel = CommunicationChannelType.InApp;

export function revisionStatus(template: AcademicNotificationTemplate) {
  if (template.isRetired) return 'Retired';
  if (template.isPublished) return 'Published';
  return template.isCurrent ? 'Draft' : 'Previous draft';
}

export function revisionTone(template: AcademicNotificationTemplate) {
  if (template.isRetired) return 'default';
  if (template.isPublished) return 'success';
  return template.isCurrent ? 'warning' : 'default';
}

export function templateFailure(error: unknown) {
  if (error && typeof error === 'object' && 'status' in error && error.status === 409) {
    return 'This template changed in another session. Reopen it to load the latest version.';
  }
  return parseApiProblemDetail(error).detail;
}
