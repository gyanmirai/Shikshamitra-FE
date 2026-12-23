import type { FormikErrors } from 'formik';
import type {
  VehicleSeatLayout,
  VehicleSeatLayoutSelection,
} from 'src/redux/transport/seat-layout-api';

import * as yup from 'yup';
import {
  parseApiProblemDetail,
  isApiProblemCodeMessage,
  isGenericApiProblemMessage,
} from 'src/utils/api-problem-details';

import { seatLayoutCapacity, validateSeatLayout } from '../../seat-layouts/seat-layout-model';

export type VehicleSeatLayoutDraft = VehicleSeatLayoutSelection & {
  vehicleTypeId: string;
  templateName: string;
};

export type VehicleSeatLayoutCreationState = 'closed' | 'editing' | 'saving';

export const savedSeatLayoutDraft = (saved: VehicleSeatLayout): VehicleSeatLayoutDraft => ({
  templateId: saved.templateId,
  templateName: saved.templateName,
  vehicleTypeId: saved.vehicleTypeId,
  expectedVersion: saved.version,
  definition: saved.definition,
});

export type VehicleRegistrationValues = {
  registrationNo: string;
  vehicleNo: string;
  vehicleTypeId: string;
  fuelTypeId: string;
  seatingCapacity: string;
  seatLayout?: VehicleSeatLayoutDraft;
  ownershipType: '' | 'SchoolOwned' | 'ThirdParty';
  transportProviderName: string;
  schoolAssignedNo: string;
  vehicleCompany: string;
  model: string;
  yearOfManufacture: string;
  vehicleColor: string;
  airConditioning: 'AC' | 'Non-AC';
  registeredOwnerName: string;
  description: string;
};

export const registrationInitialValues: VehicleRegistrationValues = {
  registrationNo: '',
  vehicleNo: '',
  vehicleTypeId: '',
  fuelTypeId: '',
  seatingCapacity: '',
  seatLayout: undefined,
  ownershipType: '',
  transportProviderName: '',
  schoolAssignedNo: '',
  vehicleCompany: '',
  model: '',
  yearOfManufacture: '',
  vehicleColor: '',
  airConditioning: 'Non-AC',
  registeredOwnerName: '',
  description: '',
};

export const additionalVehicleFields = [
  'schoolAssignedNo',
  'vehicleCompany',
  'model',
  'yearOfManufacture',
  'vehicleColor',
  'airConditioning',
  'registeredOwnerName',
  'description',
] as const satisfies (keyof VehicleRegistrationValues)[];

const boundedText = (label: string, max: number) =>
  yup.string().trim().max(max, `${label} cannot exceed ${max} characters.`);

export const registrationSchema = yup.object({
  registrationNo: boundedText('Registration No.', 20).required('Registration No. is required.'),
  vehicleNo: boundedText('Vehicle No.', 20).required('Vehicle No. is required.'),
  vehicleTypeId: yup.string().required('Vehicle type is required.'),
  fuelTypeId: yup.string().required('Fuel type is required.'),
  seatingCapacity: yup
    .number()
    .typeError('Enter a whole number from 1 to 100.')
    .required('Seating capacity is required.')
    .integer('Enter a whole number from 1 to 100.')
    .min(1, 'Enter a whole number from 1 to 100.')
    .max(100, 'Enter a whole number from 1 to 100.'),
  seatLayout: yup
    .mixed<VehicleSeatLayoutDraft>()
    .optional()
    .test('seat-layout', function checkLayout(selection) {
      if (!selection) return true;
      const error = validateSeatLayout(selection.definition);
      if (error) return this.createError({ message: error });
      if (selection.vehicleTypeId !== this.parent.vehicleTypeId)
        return this.createError({ message: 'Select a layout matching the vehicle type.' });
      return (
        seatLayoutCapacity(selection.definition).physical === Number(this.parent.seatingCapacity) ||
        this.createError({ message: 'The layout must match the registered seating capacity.' })
      );
    }),
  ownershipType: yup
    .string()
    .required('Ownership type is required.')
    .oneOf(['SchoolOwned', 'ThirdParty'], 'Choose an ownership type.'),
  transportProviderName: yup.string().when('ownershipType', {
    is: 'ThirdParty',
    then: () => boundedText('Transport provider', 100).required('Transport provider is required.'),
  }),
  schoolAssignedNo: boundedText('School Assigned No.', 20),
  vehicleCompany: boundedText('Make', 50),
  model: boundedText('Model', 50),
  yearOfManufacture: yup
    .string()
    .trim()
    .matches(/^\d{4}$/, {
      message: 'Enter a four-digit year.',
      excludeEmptyString: true,
    }),
  vehicleColor: boundedText('Vehicle colour', 30),
  registeredOwnerName: boundedText('Registered owner name', 100),
  description: boundedText('Description', 500),
});

export function buildVehicleRegistration(values: VehicleRegistrationValues) {
  return {
    registrationNo: values.registrationNo.trim().toUpperCase(),
    vehicleNo: values.vehicleNo.trim().toUpperCase(),
    vehicleTypeId: values.vehicleTypeId,
    fuelTypeId: values.fuelTypeId,
    seatingCapacity: Number(values.seatingCapacity),
    ...(values.seatLayout && {
      seatLayout: {
        templateId: values.seatLayout.templateId,
        templateConcurrencyStamp: values.seatLayout.templateConcurrencyStamp,
        expectedVersion: values.seatLayout.expectedVersion,
        definition: values.seatLayout.definition,
      },
    }),
    ownershipType: values.ownershipType,
    transportProviderName:
      values.ownershipType === 'ThirdParty' ? values.transportProviderName.trim() : undefined,
    schoolAssignedNo: values.schoolAssignedNo.trim() || undefined,
    vehicleCompany: values.vehicleCompany.trim() || undefined,
    model: values.model.trim() || undefined,
    yearOfManufacture: values.yearOfManufacture.trim() || undefined,
    vehicleColor: values.vehicleColor.trim() || undefined,
    isAc: values.airConditioning === 'AC',
    registeredOwnerName: values.registeredOwnerName.trim() || undefined,
    description: values.description.trim() || undefined,
  };
}

type FieldErrors = FormikErrors<VehicleRegistrationValues>;

const knownFieldErrors: Record<string, FieldErrors> = {
  'TR:Vehicle:040001': { registrationNo: 'This registration number is already in use.' },
  'TR:Vehicle:040005': { vehicleTypeId: 'This vehicle type is unavailable. Choose another type.' },
  'TR:Vehicle:040006': { fuelTypeId: 'This fuel type is unavailable. Choose another type.' },
  'TR:Vehicle:040007': {
    seatingCapacity:
      'The selected layout must match the vehicle type and registered seating capacity.',
  },
};

const fieldNames = Object.keys(registrationInitialValues) as (keyof VehicleRegistrationValues)[];

const readRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' ? (value as Record<string, unknown>) : {};

export function getVehicleRegistrationError(failure: unknown) {
  const { detail, errorCode } = parseApiProblemDetail(failure);
  const response = readRecord(failure);
  const data = readRecord(response.data ?? response);
  const problem = readRecord(data.error);
  const fields: FieldErrors = { ...knownFieldErrors[errorCode ?? ''] };

  const addFieldError = (fieldPath: unknown, message: unknown) => {
    if (typeof fieldPath !== 'string' || typeof message !== 'string') return;
    const name = fieldPath.split('.').at(-1)?.toLowerCase();
    const field = fieldNames.find((candidate) => candidate.toLowerCase() === name);
    if (field && !fields[field]) fields[field] = message;
  };

  Object.entries(readRecord(data.errors)).forEach(([field, messages]) =>
    addFieldError(field, Array.isArray(messages) ? messages[0] : messages)
  );
  const validationErrors = problem.validationErrors ?? data.validationErrors;
  if (Array.isArray(validationErrors)) {
    validationErrors.forEach((item) => {
      const { members, message } = readRecord(item);
      if (Array.isArray(members)) members.forEach((member) => addFieldError(member, message));
    });
  }

  const general =
    !Number.isFinite(Number(response.status)) ||
    Number(response.status) >= 500 ||
    isGenericApiProblemMessage(detail) ||
    isApiProblemCodeMessage(detail)
      ? 'Could not register the vehicle. Try again.'
      : detail;

  return { fields, general: Object.keys(fields).length ? '' : general };
}
