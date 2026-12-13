import type { LabelColor } from 'src/components/label';
import type { VehicleDocument } from 'src/redux/transport/vehicle-management/vehicle-management-api';

type DocumentStatus = { label: string; color: LabelColor };

export function getVehicleDocumentStatus(
  document: Pick<VehicleDocument, 'status'>,
  hasDraft = false
): DocumentStatus {
  if (hasDraft) return { label: 'Unsaved changes', color: 'info' };
  return document.status === 'Uploaded'
    ? { label: 'Uploaded', color: 'success' }
    : { label: 'Pending', color: 'default' };
}

export function buildVehicleDocumentUpload(requiredDocumentId: string, file: File) {
  const body = new FormData();
  body.append('requiredDocumentId', requiredDocumentId);
  body.append('file', file);
  body.append('fileName', file.name);
  return body;
}
