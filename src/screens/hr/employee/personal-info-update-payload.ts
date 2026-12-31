import { toDateOnly } from 'src/utils/date-only';
import { ReligionType } from 'src/enums/religion';

import { normalizeLocationOption } from './staff-location';
import { hasFamilyDetails, type FamilyMember } from './family-member';
import { getPersonalInfoSupplementaryFields } from './personal-info-supplementary-fields';

const toRawMobile = (value: string | null | undefined) => {
  if (!value) return '';
  return value.replace(/\s/g, '').replace(/^\+91/, '');
};

const religionValues: Record<string, string | number> = ReligionType;
const normalizeText = (value: unknown) => String(value ?? '').trim();
const normalizePan = (value: unknown) => normalizeText(value).toUpperCase();
const normalizeEnumLabel = <TEnum extends Record<string, string | number>>(
  enumType: TEnum,
  value: unknown
) => (typeof value === 'number' ? enumType[value as keyof TEnum] : value);

const shouldIncludeIdentity = (
  currentValue: unknown,
  originalValue: unknown,
  normalize: (value: unknown) => string
) => {
  const current = normalize(currentValue);
  if (!current) return false;
  if (originalValue === undefined || originalValue === null) return true;
  return current !== normalize(originalValue);
};

type LocationValue = Parameters<typeof normalizeLocationOption>[0];
type PersonalValues = Record<string, unknown> & {
  dob?: Parameters<typeof toDateOnly>[0];
  dateOfJoining?: Parameters<typeof toDateOnly>[0];
  mobileNo?: string | null;
  secondaryMobileNo?: string | null;
  country?: LocationValue;
  state?: LocationValue;
  city?: LocationValue;
  panNo?: string | null;
  designation?: string | null;
  qualification?: string | null;
  identificationMark1?: string | null;
};
type FamilyValues = Record<string, unknown> &
  Partial<Record<`${FamilyMember}${'Country' | 'State' | 'City'}`, LocationValue>> &
  Partial<Record<`${FamilyMember}${'Name' | 'ContactNo'}`, string | null>>;

type PersonalInfoUpdatePayloadOptions = {
  initialValues?: Record<string, unknown>;
};

function personalInfo(values: PersonalValues, religion: unknown) {
  const body: Record<string, unknown> = {
    lastName: values.lastName,
    firstName: values.firstName,
    middleName: values.middleName || '',
    shortName: values.shortName || '',
    dob: toDateOnly(values.dob) || null,
    familyCaste: values.familyCast,
    casteType: values.castType,
    gender: values.gender,
    religion,
    maritalStatus: values.maritalStatus,
    bloodGroup: values.bloodGroup,
    mobileNo: toRawMobile(values.mobileNo),
    email: values.email,
    department: values.department,
    doj: toDateOnly(values.dateOfJoining),
    isTeaching: values.employeeGroup === 0,
    roleId: values.role,
    address1: values.addressLine1,
    address2: values.addressLine2,
    country: normalizeLocationOption(values.country),
    state: normalizeLocationOption(values.state),
    city: values?.city?.name?.trim(),
    pinCode: String(values.pincode),
  };

  if (values.secondaryMobileNo) {
    body.secondaryMobileNo = toRawMobile(values.secondaryMobileNo);
  }
  if (values.addressLine3) {
    body.address3 = values.addressLine3;
  }
  return body;
}

export function buildPersonalInfoCreatePayload(
  values: PersonalValues & { religion: number | string },
  previousEmploymentId?: string
) {
  return {
    ...(previousEmploymentId ? { previousEmploymentId } : {}),
    ...personalInfo(values, religionValues[values.religion]),
    initialWorkShiftAssignment: {
      workShiftId: values.shift,
      effectiveFrom: values.shiftEffectiveFrom,
    },
    adharNo: values.adharNo || '',
    panNo: (values.panNo || '').toUpperCase(),
  };
}

export function buildFamilyInfoRequest(values: FamilyValues, employeeId: string) {
  function member(key: 'father' | 'mother' | 'spouse') {
    const name = values[`${key}Name`]?.trim();
    if (!name && !hasFamilyDetails(values, key)) return null;
    return {
      name,
      occupation: values[`${key}Occupation`],
      mobileNo: toRawMobile(values[`${key}ContactNo`]) || null,
      address1: values[`${key}Address1`],
      address2: values[`${key}Address2`],
      address3: values[`${key}Address3`],
      country: normalizeLocationOption(values[`${key}Country`]),
      state: normalizeLocationOption(values[`${key}State`]),
      city: values[`${key}City`]?.name?.trim(),
      pincode: String(values[`${key}PinCode`] ?? ''),
    };
  }
  return {
    employeeId,
    body: {
      id: employeeId,
      fatherDetails: member('father'),
      motherDetails: member('mother'),
      spouseDetails: member('spouse'),
    },
  };
}

export function buildProfilePersonalInfoUpdatePayload(
  values: PersonalValues,
  options: PersonalInfoUpdatePayloadOptions = {}
): Record<string, unknown> {
  const body: Record<string, unknown> = {
    ...personalInfo(values, normalizeEnumLabel(ReligionType, values.religion)),
    ...getPersonalInfoSupplementaryFields(values),
  };
  const initialValues = options.initialValues ?? values;
  const originalPanNo = initialValues.initialPanNo ?? initialValues.panNo;
  const originalAdharNo = initialValues.initialAdharNo ?? initialValues.adharNo;

  if (shouldIncludeIdentity(values.panNo, originalPanNo, normalizePan)) {
    body.panNo = normalizePan(values.panNo);
  }
  if (shouldIncludeIdentity(values.adharNo, originalAdharNo, normalizeText)) {
    body.adharNo = normalizeText(values.adharNo);
  }

  return body;
}

export function personalInfoRequestBody(
  data: Record<string, unknown>,
  file: unknown,
  savedFile?: File | null
) {
  if (!(file instanceof File) || file === savedFile) return data;
  const form = new FormData();
  form.append('Data', JSON.stringify(data));
  form.append('ProfilePicture', file);
  return form;
}
