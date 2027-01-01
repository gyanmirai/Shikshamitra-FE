import type { AdmissionDocumentRequirement } from 'src/redux/student/admissions/admission-document-types';

import type { DocumentAction } from './document-action-model';
import type { useDocumentPermissions } from './use-document-permissions';

export const documentReviewActionIcons: Record<DocumentAction, string> = {
  upload: 'mdi:upload',
  accept: 'mdi:check',
  reject: 'mdi:undo-variant',
};

export function getDocumentReviewActions(
  requirement: AdmissionDocumentRequirement,
  permissions: ReturnType<typeof useDocumentPermissions>,
  readOnly: boolean
): DocumentAction[] {
  if (readOnly) return [];
  const actions: DocumentAction[] = [];
  if (requirement.canUpload && permissions.upload) actions.push('upload');
  if ((requirement.canAccept ?? requirement.canReview) && permissions.review)
    actions.push('accept');
  if (requirement.canReview && permissions.review) actions.push('reject');
  return actions;
}
