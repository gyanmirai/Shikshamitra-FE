import type { LabelColor } from 'src/components/label';
import type { VehicleDocument } from 'src/redux/transport/vehicle-management/vehicle-management-api';

import {
  parseApiProblemDetail,
  isApiProblemCodeMessage,
  isGenericApiProblemMessage,
} from 'src/utils/api-problem-details';

type DocumentStatus = { label: string; color: LabelColor };

export function getVehicleDocumentStatus(
  document: Pick<VehicleDocument, 'status'>,
  hasDraft = false
): DocumentStatus {
  return document.status === 'Uploaded' && !hasDraft
    ? { label: 'Uploaded', color: 'success' }
    : { label: 'Pending', color: 'default' };
}

export function getVehicleDocumentSaveError(error: unknown) {
  const fallback = 'Could not save this document. Try again.';
  if (
    !error ||
    typeof error !== 'object' ||
    !('status' in error) ||
    typeof error.status !== 'number' ||
    error.status >= 500
  ) {
    return fallback;
  }
  const { detail } = parseApiProblemDetail(error);
  return isGenericApiProblemMessage(detail) || isApiProblemCodeMessage(detail) ? fallback : detail;
}

export function buildVehicleDocumentUpload(requiredDocumentId: string, file: File) {
  const body = new FormData();
  body.append('requiredDocumentId', requiredDocumentId);
  body.append('file', file);
  body.append('fileName', file.name);
  return body;
}

export function showVehicleDocument(file: Blob, fileName: string, view: boolean) {
  const url = URL.createObjectURL(file);
  try {
    if (view && ['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      link.click();
    }
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
}
