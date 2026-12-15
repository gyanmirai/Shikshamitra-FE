import * as yup from 'yup';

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
  .omit(['landmark', 'pincode', 'description', 'coordinates'])
  .shape({
    googlePlaceId: yup
      .string()
      .nullable()
      .test('stop-location', 'Select a location from Google Maps.', function (placeId) {
        return Boolean(placeId || this.parent.landmark?.trim());
      }),
  });

export const stopStatusChangeValidationSchema = yup.object({
  status: yup.string().required('Status is required'),
});
