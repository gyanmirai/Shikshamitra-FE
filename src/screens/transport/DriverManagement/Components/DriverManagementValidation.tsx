import type { Dayjs } from 'dayjs';

import dayjs from 'dayjs';
import * as Yup from 'yup';

export const licenceExpiryPastMessage = 'Select today or a future licence expiry date.';

export const normalizeDriverLicence = (value: string) => value.replace(/[ -]/g, '').toUpperCase();

export const driverConductorValidationSchema = Yup.object().shape({
  employeeId: Yup.string().required('Select an employee.'),
  role: Yup.number().oneOf([0, 1], 'Select a role.').required('Select a role.'),
  licenceNo: Yup.string().when('role', {
    is: 0,
    then: (schema) =>
      schema
        .trim()
        .required('Enter the licence number.')
        .max(50, 'Use 50 characters or fewer.')
        .test('licence-number', 'Enter the licence number.', (value) =>
          Boolean(value && normalizeDriverLicence(value))
        ),
    otherwise: (schema) => schema.nullable(),
  }),
  licenceExpiry: Yup.mixed<Dayjs>()
    .nullable()
    .when('role', {
      is: 0,
      then: (schema) =>
        schema
          .required('Select the licence expiry date.')
          .test(
            'valid-date',
            'Enter a valid licence expiry date.',
            (value) => dayjs.isDayjs(value) && value.isValid()
          ),
      otherwise: (schema) => schema.nullable(),
    }),
  experienceYears: Yup.string().matches(/^\d*$/, 'Enter a whole number of years.').max(7),
  remarks: Yup.string().trim().max(500, 'Use 500 characters or fewer.'),
});

export const assignRouteValidationSchema = Yup.object().shape({
  selectedRoute: Yup.string().required('Route selection is required'),
  selectedVehicle: Yup.string().required('Vehicle selection is required'),
  selectedConductor: Yup.string().nullable(),
});
