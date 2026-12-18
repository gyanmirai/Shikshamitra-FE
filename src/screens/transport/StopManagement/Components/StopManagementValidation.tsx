import * as yup from 'yup';

import { hasStopLocation } from './stop-google-place-draft';

const coordinate = () =>
  yup
    .number()
    .transform((value, originalValue) => (originalValue === '' ? null : value))
    .nullable()
    .typeError('Enter a number');

export const stopManagementValidationSchema = yup.object({
  stopName: yup
    .string()
    .trim()
    .required('Enter a stop name')
    .min(2, 'Stop name must be at least 2 characters.')
    .max(100, 'Use 100 characters or fewer for the stop name.'),
  landmark: yup
    .string()
    .trim()
    .test(
      'landmark-length',
      'Landmark must be at least 2 characters.',
      (value) => !value || value.length >= 2
    )
    .max(100, 'Use 100 characters or fewer for the landmark.')
    .when('googlePlaceId', {
      is: (placeId?: string | null) => !placeId,
      then: (schema) => schema.required('Enter a landmark'),
    }),
  zone: yup.string().required('Select a zone'),
  approxKmFromSchool: yup
    .number()
    .typeError('Enter the distance from school')
    .min(0, 'Enter a distance of 0 km or more.')
    .required('Enter the distance from school'),
  pincode: yup
    .string()
    .nullable()
    .matches(/^\d{6}$/, { message: 'Enter a six-digit PIN code', excludeEmptyString: true }),
  description: yup.string().nullable().max(500, 'Use 500 characters or fewer'),
  coordinates: yup
    .object({
      latitude: coordinate()
        .min(-90, 'Enter a latitude between -90 and 90')
        .max(90, 'Enter a latitude between -90 and 90'),
      longitude: coordinate()
        .min(-180, 'Enter a longitude between -180 and 180')
        .max(180, 'Enter a longitude between -180 and 180'),
    })
    .test('coordinate-pair', function (value) {
      if ((value?.latitude == null) === (value?.longitude == null)) return true;

      return this.createError({
        path: value?.latitude == null ? 'coordinates.latitude' : 'coordinates.longitude',
        message: 'Enter both latitude and longitude',
      });
    }),
});

export const googleStopManagementValidationSchema = stopManagementValidationSchema
  .omit(['landmark', 'pincode', 'coordinates'])
  .shape({
    googlePlaceId: yup
      .string()
      .nullable()
      .test('stop-location', 'Select a location from Google Maps.', function () {
        return hasStopLocation(this.parent);
      }),
    approxKmFromSchool: yup
      .number()
      .nullable()
      .min(0)
      .when(['googlePlaceId', 'landmark'], {
        is: (googlePlaceId: string | null, landmark: string) =>
          hasStopLocation({ googlePlaceId, landmark }),
        then: (schema) => schema.required('The road distance is required.'),
      }),
  });

export function stopEditorValidationSchema(googleSearch: boolean, savedFare?: number | null) {
  const schema = googleSearch
    ? googleStopManagementValidationSchema
    : stopManagementValidationSchema;
  if (savedFare === undefined) return schema;

  return schema.shape({
    stopFare: yup
      .string()
      .nullable()
      .test('stop-fare', function (value) {
        if (!hasStopLocation(this.parent)) return true;
        if (value === undefined && savedFare !== null) return true;
        if (!value) return this.createError({ message: 'Enter the stop fare.' });
        return (
          /^\d{1,8}(\.\d{1,2})?$/.test(value) ||
          this.createError({ message: 'Enter an amount from ₹0 to ₹99,999,999.99.' })
        );
      }),
  });
}

export const stopStatusChangeValidationSchema = yup.object({
  status: yup.string().required('Status is required'),
});
