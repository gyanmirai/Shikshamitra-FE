import type { IStopPayload } from './type';

export function selectStopGooglePlace(values: IStopPayload, placeId: string): IStopPayload {
  if (values.googlePlaceId === placeId) return values;

  // Location fields may refer to the previous stop. Google results stay in the editor preview.
  return {
    ...values,
    googlePlaceId: placeId,
    landmark: '',
    addressLine1: null,
    addressLine2: null,
    pincode: null,
    coordinates: { latitude: null, longitude: null },
  };
}
