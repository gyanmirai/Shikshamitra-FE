import type { IStopPayload } from './type';

export function hasStopLocation(values: Pick<IStopPayload, 'googlePlaceId' | 'landmark'>): boolean {
  return Boolean(values.googlePlaceId || values.landmark?.trim());
}

export function selectStopGooglePlace(values: IStopPayload, placeId: string | null): IStopPayload {
  if (values.googlePlaceId === placeId) return values;

  // Location fields may refer to the previous stop. Google results stay in the editor preview.
  return {
    ...values,
    googlePlaceId: placeId,
    approxKmFromSchool: null,
    landmark: '',
    addressLine1: null,
    addressLine2: null,
    pincode: null,
    coordinates: { latitude: null, longitude: null },
  };
}
