import type { Dayjs } from 'dayjs';
import type { EmployeeApplication } from 'src/redux/hr/employeeOnboardingApi';

import dayjs from 'dayjs';
import { isNaN } from 'lodash';
import { ReligionType } from 'src/enums/religion';

import type { FinalizeFormState } from './finalize-validation';

export const toDatePickerValue = (value?: string | null): Dayjs | null => {
  const parsed = value ? dayjs(value) : null;
  return parsed?.isValid() ? parsed : null;
};

const parseReligionToValue = (
  value: string | ReligionType | null | undefined
): ReligionType | '' => {
  if (value === null || value === undefined || value === '') return '';
  if (typeof value === 'number') return value;
  if (!isNaN(Number(value))) return Number(value) as ReligionType;
  const enumVal = ReligionType[value as keyof typeof ReligionType];
  return typeof enumVal === 'number' ? enumVal : '';
};

export const buildFinalizeInitialValues = (application: EmployeeApplication): FinalizeFormState => {
  const { personalInfo } = application;
  return {
    firstName: personalInfo?.firstName || application.firstName || '',
    middleName: personalInfo?.middleName || application.middleName || '',
    lastName: personalInfo?.lastName || application.lastName || '',
    dob: toDatePickerValue(personalInfo?.dateOfBirth || application.dateOfBirth),
    gender:
      personalInfo?.gender !== null && personalInfo?.gender !== undefined
        ? String(personalInfo.gender)
        : application.gender
          ? String(application.gender)
          : '',
    religion:
      personalInfo?.religion !== null && personalInfo?.religion !== undefined
        ? parseReligionToValue(personalInfo.religion)
        : application.religion !== null && application.religion !== undefined
          ? parseReligionToValue(application.religion)
          : '',
    casteType:
      personalInfo?.casteType !== null && personalInfo?.casteType !== undefined
        ? String(personalInfo.casteType)
        : application.casteType !== null && application.casteType !== undefined
          ? String(application.casteType)
          : '',
    familyCaste: personalInfo?.familyCaste || application.familyCaste || '',
    maritalStatus:
      personalInfo?.maritalStatus !== null && personalInfo?.maritalStatus !== undefined
        ? String(personalInfo.maritalStatus)
        : application.maritalStatus !== null && application.maritalStatus !== undefined
          ? String(application.maritalStatus)
          : '',
    bloodGroup:
      personalInfo?.bloodGroup !== null && personalInfo?.bloodGroup !== undefined
        ? String(personalInfo.bloodGroup)
        : application.bloodGroup !== null && application.bloodGroup !== undefined
          ? String(application.bloodGroup)
          : '',
    email: personalInfo?.email || application.email || '',
    mobileNo: personalInfo?.mobileNo || application.mobileNo || '',
    secondaryMobileNo: personalInfo?.secondaryMobileNo || application.secondaryMobileNo || '',
    panNo: '',
    adharNo: '',
    doj: dayjs().format('YYYY-MM-DD'),
    isTeaching: personalInfo?.isTeaching ?? true,
    department: personalInfo?.department || '',
    designation: personalInfo?.designation || application.positionAppliedFor || '',
    qualification: personalInfo?.qualification || application.qualificationSummary || '',
    identificationMark1: personalInfo?.identificationMark1 || '',
    roleId: '',
    shiftId: '',
    shiftEffectiveFrom: '',
    academicPermissionStageIds: '',
    address1: personalInfo?.address1 || application.address1 || '',
    address2: personalInfo?.address2 || application.address2 || '',
    address3: personalInfo?.address3 || application.address3 || '',
    countryName: personalInfo?.country?.name || application.country?.name || 'India',
    countryIsoCode: personalInfo?.country?.isoCode || application.country?.isoCode || 'IN',
    stateName: personalInfo?.state?.name || application.state?.name || '',
    stateIsoCode: personalInfo?.state?.isoCode || application.state?.isoCode || '',
    city: personalInfo?.city || application.city || '',
    pinCode: personalInfo?.pincode || application.pinCode || '',
    useSubmittedPhoto: application.hasPhoto,
    attachResumeAsDocument: application.hasResume,
  };
};
