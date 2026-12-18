import type { IStopData, IStopPayload } from './type';

const optionalNumber = (value: string | number | null | undefined) =>
  value == null || value === '' ? null : Number(value);

export function buildStopSaveBody(
  values: IStopPayload,
  existing?: IStopData | null,
  fare?: { amount: number; effectiveFrom: string }
) {
  const latitude = optionalNumber(values.coordinates?.latitude);
  const longitude = optionalNumber(values.coordinates?.longitude);
  const coordinatesChanged =
    latitude !== (existing?.latitude ?? null) || longitude !== (existing?.longitude ?? null);
  const googlePlaceId = values.googlePlaceId ?? null;

  return {
    stopName: values.stopName.trim(),
    landmark: values.landmark.trim(),
    zoneId: values.zone || values.zoneId,
    approxKmFromSchool: Number(values.approxKmFromSchool),
    pinCode: values.pincode == null ? null : String(values.pincode),
    addressLine1: values.addressLine1,
    addressLine2: values.addressLine2,
    description: values.description,
    ...(fare && { stopFare: fare.amount, stopFareEffectiveFrom: fare.effectiveFrom }),
    ...(coordinatesChanged ? { latitude, longitude } : {}),
    ...(googlePlaceId !== (existing?.googlePlaceId ?? null) ? { googlePlaceId } : {}),
  };
}
