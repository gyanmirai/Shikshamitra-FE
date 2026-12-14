import type { IStopData, IStopPayload } from './type';

export const getStopManagementInitialValues = (
  stopName?: string,
  editData?: IStopData | null
): IStopPayload => ({
  googlePlaceId: editData?.googlePlaceId ?? null,
  stopName: editData?.stopName || stopName || '',
  landmark: editData?.landmark || '',
  addressLine2: editData?.addressLine2 ?? null,
  addressLine1: editData?.addressLine1 ?? null,
  areaLocalityRoadName: editData?.areaLocalityRoadName || '',
  pincode: editData?.pinCode ?? editData?.pincode ?? null,
  zoneId: editData?.zoneId || '',
  zone: editData?.zoneId || editData?.zone || '',
  status: editData?.status || 0,
  description: editData?.description ?? null,
  coordinates: {
    latitude: editData?.latitude ?? null,
    longitude: editData?.longitude ?? null,
  },
  approxKmFromSchool: editData?.approxKmFromSchool ?? null,
});

export const getStopStatusChangeInitialValues = (stopData?: IStopData | null) => ({
  status: stopData?.status || 0,
  date: null,
  reason: '',
});
