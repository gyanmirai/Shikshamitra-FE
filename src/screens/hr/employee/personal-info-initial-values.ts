import dayjs from 'dayjs';
import { parseDateOnly } from 'src/utils/date-only';
import { ReligionType, ReligionTypeArray } from 'src/enums/religion';

import { getPersonalInfoSupplementaryFields } from './personal-info-supplementary-fields';

import type { IPersonalInformationResponse } from './types';

const toReligionValue = (value?: IPersonalInformationResponse['religion']) => {
  if (typeof value === 'number') return value;
  const normalized = String(value || '').trim();
  if (!normalized) return '';
  const enumValue = ReligionType[normalized as keyof typeof ReligionType];
  if (typeof enumValue === 'number') return enumValue;
  const labelValue = ReligionTypeArray.find(
    (option) => option.label.toLowerCase() === normalized.toLowerCase()
  )?.value;
  if (typeof labelValue === 'number') return labelValue;
  return normalized.toLowerCase() === 'hindu' ? ReligionType.Hinduism : '';
};

export const staffAddressInitialValues = (editData?: Partial<IPersonalInformationResponse>) => ({
  addressLine1: editData ? editData.address1 : '',
  addressLine2: editData ? editData.address2 : '',
  addressLine3: editData ? editData.address3 : '',
  country: editData?.country?.name
    ? { name: editData.country.name, isoCode: editData.country.isoCode }
    : { name: 'India', isoCode: 'IN' },

  state: editData?.state?.name
    ? {
        name: editData.state.name,
        isoCode: editData.state.isoCode,
        countryCode: editData.country?.isoCode,
      }
    : { name: '', isoCode: '' },

  city: editData?.city ? { name: editData.city } : { name: '' },

  pincode: editData?.pinCode ?? '',
});

function staffNameFields(staff?: Partial<IPersonalInformationResponse>) {
  if (!staff) return { firstName: '', middleName: '', lastName: '', shortName: '' };
  const { firstName, middleName, lastName, shortName } = staff;
  return { firstName, middleName, lastName, shortName };
}

export const personalInformationInitialValues = (
  editData?: Partial<IPersonalInformationResponse>
) => ({
  photoFile: null as File | null,
  photo: '',
  hasProfilePicture: editData?.hasProfilePicture ?? Boolean(editData?.thumbnailPicture),
  ...staffNameFields(editData),
  dob: parseDateOnly(editData?.dob),
  familyCast: editData ? editData.familyCaste : '',
  castType: editData ? editData.casteType : '',
  gender: editData?.gender ?? '',
  religion: toReligionValue(editData?.religion),
  maritalStatus: typeof editData?.maritalStatus === 'number' ? editData.maritalStatus : '',
  bloodGroup: typeof editData?.bloodGroup === 'number' ? editData.bloodGroup : null,
  mobileNo: editData ? editData.mobileNo : '',
  secondaryMobileNo: editData ? editData?.secondaryMobileNo : null,
  email: editData ? editData.email : '',
  department: editData ? editData.department : '',
  dateOfJoining: editData ? parseDateOnly(editData.doj) : dayjs(),
  employeeGroup: editData ? (editData.isTeaching ? 0 : 1) : '',
  ...getPersonalInfoSupplementaryFields(editData),
  role: editData ? editData?.roleId : '',
  ...staffAddressInitialValues(editData),
  employeeId: editData?.id ?? '',

  shift: editData?.shiftId ?? '',
  shiftEffectiveFrom: '',

  adharNo: editData?.adharNo ?? '',
  panNo: editData?.panNo ?? '',
  initialAdharNo: editData?.adharNo ?? '',
  initialPanNo: editData?.panNo ?? '',
});
