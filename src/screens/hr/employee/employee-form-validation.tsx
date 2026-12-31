import dayjs from 'dayjs';
import * as Yup from 'yup';

import { hasFamilyDetails } from './family-member';
import { indiaToday } from '../hr-dashboard/operational-dashboard-state';
import { birthDate, joiningDate, staffContactFields } from './staff-personal-validation';
import { optionalCitySchema, optionalLocationSchema, requiredLocationSchema } from './staff-location-validation';

import type { FamilyMember } from './family-member';

const MAX_PHOTO_SIZE_BYTES = 3 * 1024 * 1024;

const getBase64SizeInBytes = (value: string) => {
  const base64Data = value.includes(',') ? value.split(',')[1] : value;
  const normalizedBase64 = base64Data.replace(/\s/g, '');
  const padding = normalizedBase64.endsWith('==') ? 2 : normalizedBase64.endsWith('=') ? 1 : 0;

  return Math.floor((normalizedBase64.length * 3) / 4) - padding;
};

const isValidPincode = (value?: string | null) => !value || /^\d{6}$/.test(value);

type PersonalInformationValidationOptions = {
  afterExit?: string;
  requirePhoto?: boolean;
  requireIdentity?: boolean;
};

const profilePhotoValidation = ({
  requirePhoto = true,
}: PersonalInformationValidationOptions = {}) => {
  const schema = Yup.string().test('fileSize', 'Choose a photo of 3 MB or less', (value) => {
    if (!value) return true;
    try {
      return getBase64SizeInBytes(value) <= MAX_PHOTO_SIZE_BYTES;
    } catch {
      return false;
    }
  });

  return requirePhoto ? schema.required('Profile Photo is required') : schema.nullable();
};

const aadhaarValidation = ({ requireIdentity = true }: PersonalInformationValidationOptions = {}) =>
  Yup.string()
    .nullable()
    .test('aadhaar-required', 'Aadhaar number is required', (value) => {
      if (!requireIdentity) return true;
      return !!value;
    })
    .test(
      'aadhaar-format',
      'Aadhaar number must be exactly 12 digits and cannot start with 0 or 1',
      (value) => {
        if (!value) return !requireIdentity;
        return /^[2-9]{1}[0-9]{11}$/.test(value);
      }
    );

const panValidation = ({ requireIdentity = true }: PersonalInformationValidationOptions = {}) =>
  Yup.string()
    .nullable()
    .test('pan-required', 'PAN number is required', (value) => {
      if (!requireIdentity) return true;
      return !!value;
    })
    .test(
      'pan-format',
      'PAN must be in format: AAAAA9999A (5 letters, 4 digits, 1 letter)',
      (value) => {
        if (!value) return !requireIdentity;
        return /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(value);
      }
    );

export const getPersonalInformationValidationSchema = (
  options: PersonalInformationValidationOptions = {}
) =>
  Yup.object({
    photo: profilePhotoValidation(options),
    ...staffContactFields,
    middleName: Yup.string().nullable(),
    shortName: Yup.string(),
    dob: birthDate.required('Date of birth is required'),
    familyCast: Yup.string()
      .trim()
      .required('Family caste is required')
      .max(128, 'Family caste must be 128 characters or fewer'),
    castType: Yup.string().required('Category is required'),
    gender: Yup.string().required('Gender is required'),
    religion: Yup.string().required('Religion is required'),
    maritalStatus: Yup.string().required('Marital Status is required'),
    bloodGroup: Yup.string().nullable(),
    adharNo: aadhaarValidation(options),
    panNo: panValidation(options),
    department: Yup.string(),
    dateOfJoining: options.afterExit
      ? joiningDate.test(
          'rehire-date',
          `Choose a joining date after ${options.afterExit} and no later than today.`,
          (value) => {
            const date = dayjs(value as dayjs.ConfigType).format('YYYY-MM-DD');
            return date > (options.afterExit ?? '') && date <= indiaToday();
          }
        )
      : joiningDate,
    employeeGroup: Yup.string().required('Staff Group is required'),
    role: Yup.string().required('Role is required'),
    addressLine1: Yup.string().required('Building No./Flat/House No. is required'),
    addressLine2: Yup.string().required('Area/Locality/Road Name is required'),
    addressLine3: Yup.string().nullable(),
    country: requiredLocationSchema('Country'),
    city: Yup.object({
      name: Yup.string()
        .trim()
        .required('City is required')
        .max(128, 'City must be at most 128 characters.'),
    }).required('City is required'),
    state: requiredLocationSchema('State'),
    pincode: Yup.string().test('picode', 'Enter a 6-digit PIN code', isValidPincode),
    shiftEffectiveFrom: Yup.string().when('employeeId', { is: (id: string) => !id, then: schema => schema.required('Shift effective date is required') }),
    shift: Yup.string().when('employeeId', { is: (id: string) => !id, then: schema => schema.required('Work shift is required') }),
  });

export const personalInformationValidationSchema = getPersonalInformationValidationSchema({
  requirePhoto: true,
  requireIdentity: true,
});

const memberName = (key: FamilyMember, label: string) =>
  Yup.string()
    .trim()
    .max(256, `${label} name must be at most 256 characters.`)
    .nullable()
    .test('named-contact', `${label} name is required`, (value, context) =>
      Boolean(value) || !hasFamilyDetails(context.parent, key)
    );

const familyFields = (key: FamilyMember) => ({
  [`${key}Occupation`]: Yup.string().nullable().max(256, 'Occupation must be at most 256 characters.'),
  [`${key}Address1`]: Yup.string().nullable().max(512, 'Address must be at most 512 characters.'),
  [`${key}Address2`]: Yup.string().nullable().max(512, 'Address must be at most 512 characters.'),
  [`${key}Address3`]: Yup.string().nullable().max(512, 'Address must be at most 512 characters.'),
  [`${key}Country`]: optionalLocationSchema('Country'),
  [`${key}State`]: optionalLocationSchema('State'),
  [`${key}City`]: optionalCitySchema,
});

const familyInformationValidationSchema = Yup.object({
  ...familyFields('father'),
  ...familyFields('mother'),
  ...familyFields('spouse'),
  fatherName: memberName('father', 'Father'),
  fatherContactNo: Yup.string()
    .nullable()
    .test('valid-indian-mobile', 'Mobile No. is not valid', (value) => {
      if (!value) return true;
      const stripped = value.replace(/\s/g, '');
      const normalized = stripped.includes('+') ? stripped : `+91${stripped}`;
      return /^\+91[6-9][0-9]{9}$/.test(normalized);
    }),

  fatherPinCode: Yup.string()
    .test('pincode', 'Must be exactly 6 numbers', isValidPincode)
    .nullable(),
  motherName: memberName('mother', 'Mother'),
  motherContactNo: Yup.string()
    .nullable()
    .test('valid-indian-mobile', 'Mobile No. is not valid', (value) => {
      if (!value) return true;
      const stripped = value.replace(/\s/g, '');
      const normalized = stripped.includes('+') ? stripped : `+91${stripped}`;
      return /^\+91[6-9][0-9]{9}$/.test(normalized);
    }),
  motherPinCode: Yup.string()
    .test('pincode', 'Must be exactly 6 numbers', isValidPincode)
    .nullable(),
  spouseName: memberName('spouse', 'Spouse')
    .when('maritalStatus', {
      is: 'Married',
      then: (schema) => schema.required('Spouse name is required'),
      otherwise: (schema) => schema.nullable(),
    }),
  spouseContactNo: Yup.string()
    .nullable()
    .test('valid-indian-mobile', 'Mobile No. is not valid', (value) => {
      if (!value) return true;
      const stripped = value.replace(/\s/g, '');
      const normalized = stripped.includes('+') ? stripped : `+91${stripped}`;
      return /^\+91[6-9][0-9]{9}$/.test(normalized);
    }),

  spousePinCode: Yup.string()
    .test('pincode', 'Must be exactly 6 numbers', isValidPincode)
    .nullable(),
});

export const additionalDetailsValidationSchema = Yup.object({
  bplCardNo: Yup.string().nullable().max(50, 'BPL Card No cannot exceed 50 characters'),
  personWithDisability: Yup.string().nullable(),
  secondLanguage: Yup.string().nullable().max(50, 'Second language must be at most 50 characters.'),
  libraryMember: Yup.boolean(),
  transportMember: Yup.boolean(),
});

const workDate = (label: string) =>
  Yup.mixed<dayjs.Dayjs>()
    .nullable()
    .test('work-date', `Enter a valid ${label} date`, (value) => value == null || (dayjs.isDayjs(value) && value.isValid()))
    .test('not-future', `The ${label} date cannot be in the future`, (value) =>
      !dayjs.isDayjs(value) || !value.isValid() || value.format('YYYY-MM-DD') <= indiaToday()
    );

export const workExperienceValidationSchema = Yup.object({
  experiences: Yup.array().of(
    Yup.object({
      mediumStageName: Yup.string().trim().required('Organization Name is required').max(256, 'Organization must be at most 256 characters.'),
      designation: Yup.string().trim().required('Designation is required').max(256, 'Designation must be at most 256 characters.'),
      country: optionalLocationSchema('Country'),
      state: optionalLocationSchema('State'),
      city: optionalCitySchema,
      startDate: workDate('start').required('Start date is required'),
      endDate: workDate('end').test('date-order', 'End date cannot be before start date', (end, context) => {
        const start = context.parent.startDate;
        return !dayjs.isDayjs(start) || !dayjs.isDayjs(end) || !end.isBefore(start, 'day');
      }),
      department: Yup.string().trim().nullable().max(256, 'Department must be at most 256 characters.'),
    })
  ),
});

export const payrollValidationSchema = Yup.object({
  bankName: Yup.string()
    .required('Bank name is required')
    .max(100, 'Bank name must be at most 100 characters'),

  branchName: Yup.string().nullable().max(100, 'Branch name must be at most 100 characters'),

  accountHolderName: Yup.string()
    .required('Account holder name is required')
    .matches(/^[a-zA-Z\s.]+$/, {
      message: 'Only letters and spaces allowed',
      excludeEmptyString: true,
    })
    .max(100, 'Account holder name must be at most 100 characters'),

  accountNumber: Yup.string()
    .required('Account number is required')
    .matches(/^\d+$/, {
      message: 'Account number must contain only digits',
      excludeEmptyString: true,
    })
    .min(9, 'Account number must be at least 9 characters')
    .max(18, 'Account number must be at most 18 digits'),
  ifscCode: Yup.string()
    .required('IFSC code is required')
    .matches(/^[A-Z]{4}0[A-Z0-9]{6}$/, {
      message:
        'IFSC code must follow the format: 4 uppercase letters, a zero, then 6 alphanumeric characters (e.g., SBIN0001234)',
      excludeEmptyString: true,
    }),

  pfType: Yup.string().nullable(),

  epfNumber: Yup.string()
    .nullable()
    .matches(/^[A-Z]{2}\/\d{5}\/\d{7}$/, 'Invalid EPF number format(Ex: AP/12345/1234567)'),

  uanNumber: Yup.string()
    .nullable()
    .matches(/^\d{12}$/, 'UAN must be exactly 12 digits'),

  basicSalary: Yup.number()
    .nullable()
    .typeError('Basic salary must be a number')
    .min(0, 'Basic salary cannot be negative'),

  punchId: Yup.string().nullable().max(50, 'Punch ID must be at most 50 characters'),

  tdsPercentage: Yup.number()
    .nullable()
    .typeError('TDS percentage must be a number')
    .min(0, 'TDS percentage cannot be negative')
    .max(100, 'TDS percentage cannot exceed 100'),

  tdsAmount: Yup.number()
    .nullable()
    .typeError('TDS amount must be a number')
    .min(0, 'TDS amount cannot be negative'),
  policyOverridePayrollPolicyId: Yup.string().when('policyOverrideEnabled', {
    is: true,
    then: (schema) => schema.required('Payroll policy is required'),
    otherwise: (schema) => schema.nullable(),
  }),
  policyOverrideAttendancePolicyId: Yup.string().when('policyOverrideEnabled', {
    is: true,
    then: (schema) => schema.required('Attendance policy is required'),
    otherwise: (schema) => schema.nullable(),
  }),
  policyOverrideLeavePolicyId: Yup.string().when('policyOverrideEnabled', {
    is: true,
    then: (schema) => schema.required('Leave policy is required'),
    otherwise: (schema) => schema.nullable(),
  }),
  policyOverrideEffectiveFrom: Yup.string().when('policyOverrideEnabled', {
    is: true,
    then: (schema) => schema.required('Effective from date is required'),
    otherwise: (schema) => schema.nullable(),
  }),
  // earningComponents: Yup.array().of(
  //   Yup.object({
  //     name: Yup.string().required('Name is required'),
  //     type: Yup.string().required('Type is required'),
  //     // eslint-disable-next-line func-names
  //     amount: Yup.string().test('amount', 'Amount is required', function () {
  //       if (this.parent.type === 'Fixed') {
  //         return false;
  //       }
  //       return true;
  //     }),
  //   })
  // ),
  // deductionComponents: Yup.array().of(
  //   Yup.object({
  //     name: Yup.string().required('Name is required'),
  //     type: Yup.string().required('Type is required'),
  //     // eslint-disable-next-line func-names
  //     amount: Yup.string().test('amount', 'Amount is required', function () {
  //       if (this.parent.type === 'Fixed') {
  //         return false;
  //       }
  //       return true;
  //     }),
  //   })
  // ),
});

export const reportingManagerValidationSchema = Yup.object({
  reportingManager: Yup.string().required('Reporting manager is required'),
});

export const validations = [
  personalInformationValidationSchema,
  familyInformationValidationSchema,
  additionalDetailsValidationSchema,
  Yup.object({}),
  workExperienceValidationSchema,
  Yup.object({}),
  reportingManagerValidationSchema,
  Yup.object({}),
];
export const infoValidations = [
  getPersonalInformationValidationSchema({
    requirePhoto: false,
    requireIdentity: false,
  }),
  familyInformationValidationSchema,
  additionalDetailsValidationSchema,
  workExperienceValidationSchema,
  Yup.object({}),
  reportingManagerValidationSchema,
];
