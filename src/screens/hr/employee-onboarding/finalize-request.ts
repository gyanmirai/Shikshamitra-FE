import type { EmployeeApplication } from 'src/redux/hr/employeeOnboardingApi';
import type { StaffStatutoryProfile } from 'src/redux/hr/statutory-profile-api';
import type { SaveEmployeeCompensation } from 'src/redux/hr/compensation-revision-api';
import type { BulkUserScopeAssignmentScope } from 'src/utils/userScopeBulkAssignPayload';

import { ReligionType } from 'src/enums/religion';

import { workAssignmentRequest } from './work-assignment';

import type { FinalizeFormState } from './finalize-validation';
import type { EmployeeWorkAssignment } from './work-assignment';

const toNullableNumber = (value: string) => (value === '' ? null : Number(value));

export function buildFinalizeRequest({
  application,
  form,
  workAssignment,
  workAssignmentConfirmed,
  academicYearId,
  academicScopes,
  salary,
  statutoryProfile,
}: {
  application: EmployeeApplication;
  form: FinalizeFormState;
  workAssignment: EmployeeWorkAssignment;
  workAssignmentConfirmed: boolean;
  academicYearId: string | undefined;
  academicScopes: BulkUserScopeAssignmentScope[];
  salary: SaveEmployeeCompensation;
  statutoryProfile: StaffStatutoryProfile;
}) {
  return {
    workAssignment: workAssignmentRequest(workAssignment),
    workAssignmentConfirmed,
    personalInfo: {
      firstName: form.firstName,
      middleName: form.middleName,
      lastName: form.lastName,
      dob: form.dob?.isValid() ? form.dob.format('YYYY-MM-DD') : null,
      gender: toNullableNumber(form.gender),
      religion:
        form.religion !== '' && form.religion !== null && form.religion !== undefined
          ? ReligionType[Number(form.religion) as ReligionType]
          : undefined,
      casteType: toNullableNumber(form.casteType),
      familyCaste: form.familyCaste || null,
      maritalStatus: toNullableNumber(form.maritalStatus),
      bloodGroup: toNullableNumber(form.bloodGroup),
      email: form.email,
      mobileNo: form.mobileNo,
      secondaryMobileNo: form.secondaryMobileNo || null,
      panNo: form.panNo,
      adharNo: form.adharNo,
      doj: form.doj,
      isTeaching: form.isTeaching,
      department: form.department || null,
      designation: form.designation || null,
      qualification: form.qualification || null,
      identificationMark1: form.identificationMark1 || null,
      roleId: form.roleId,
      initialWorkShiftAssignment: {
        workShiftId: form.shiftId,
        effectiveFrom: form.shiftEffectiveFrom,
      },
      address1: form.address1,
      address2: form.address2,
      address3: form.address3 || null,
      country: { name: form.countryName, isoCode: form.countryIsoCode || 'IN' },
      state: { name: form.stateName, isoCode: form.stateIsoCode },
      city: form.city,
      pinCode: form.pinCode || null,
    },
    ...(form.isTeaching
      ? {
          academicYearId,
          academicScopes,
        }
      : {}),
    salary,
    statutoryProfile,
    familyInfo: application.familyInfo || null,
    additionalInfo: application.additionalInfo || null,
    workExperiences: application.workExperiences || [],
    useSubmittedPhoto: form.useSubmittedPhoto,
    attachResumeAsDocument: form.attachResumeAsDocument,
  };
}
