import type { RequiredVehicleDocumentBody } from 'src/redux/transport/vehicle-management/vehicleSettingsApi';

import type { IVehicleDocument } from './type';

export const getVehicleDocumentInitialValues = (editData?: IVehicleDocument | null) => ({
  documentName: editData?.name || editData?.documentName || '',
  documentSize: String(editData?.maxSizeMb ?? editData?.documentSize ?? 5),
  acceptedFormat: editData?.acceptedFormats ?? editData?.acceptedFormat ?? [],
  isRequired: editData?.isRequired ?? editData?.required ?? false,
});

export type VehicleDocumentDraft = ReturnType<typeof getVehicleDocumentInitialValues>;

export const buildDocumentSettingsBody = (
  values: VehicleDocumentDraft,
  record?: IVehicleDocument | null
): RequiredVehicleDocumentBody => ({
  name: values.documentName.trim(),
  maxSizeMb: Number(values.documentSize),
  acceptedFormats: values.acceptedFormat,
  isRequired: values.isRequired,
  isActive: record?.isActive ?? true,
});
