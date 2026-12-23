import type { AccessSelection } from 'src/utils/academicHierarchyUtils';

import dayjs from 'dayjs';
import { parseDateOnly } from 'src/utils/date-only';

import { personalInformationInitialValues } from './personal-info-initial-values';

import type {
  EmployeeEditRecord,
  IPayrollInformation,
  IWorkExperienceResponse,
  IFamilyInformationResponse,
  IReportingInformationResponse,
  IAdditionalInformationResponse,
} from './types';

export const familyInformationInitialValues = (
  editData?: IFamilyInformationResponse & { revision?: string }
) => ({
  familyRevision: editData?.revision ?? '"empty"',
  sameAsFatherAddressForMother: false,
  sameAsFatherAddressForSpouse: false,
  sameAsEmployeeAddressForFather: false,

  fatherName: editData?.fatherDetails?.name ?? '',
  fatherOccupation: editData?.fatherDetails?.occupation ?? '',
  fatherContactNo: editData?.fatherDetails?.mobileNo ?? null,
  fatherAddress1: editData?.fatherDetails?.address1 ?? '',
  fatherAddress2: editData?.fatherDetails?.address2 ?? '',
  fatherAddress3: editData?.fatherDetails?.address3 ?? '',

  fatherCountry: editData?.fatherDetails?.country
    ? {
        name: editData?.fatherDetails?.country.name,
        isoCode: editData?.fatherDetails?.country.isoCode,
      }
    : editData?.fatherDetails
      ? { name: '', isoCode: '' }
      : { name: 'India', isoCode: 'IN' },

  fatherState: editData?.fatherDetails?.state
    ? {
        name: editData?.fatherDetails?.state.name,
        isoCode: editData?.fatherDetails?.state.isoCode,
        countryCode: editData?.fatherDetails?.country?.isoCode,
      }
    : { name: '', isoCode: '' },

  fatherCity: editData?.fatherDetails?.city ? { name: editData.fatherDetails.city } : { name: '' },

  fatherPinCode: editData?.fatherDetails?.pincode ?? '',

  motherName: editData?.motherDetails?.name ?? '',
  motherOccupation: editData?.motherDetails?.occupation ?? '',
  motherContactNo: editData?.motherDetails?.mobileNo ?? '',
  motherAddress1: editData?.motherDetails?.address1 ?? '',
  motherAddress2: editData?.motherDetails?.address2 ?? '',
  motherAddress3: editData?.motherDetails?.address3 ?? '',

  motherCountry: editData?.motherDetails?.country
    ? {
        name: editData?.motherDetails?.country.name,
        isoCode: editData?.motherDetails?.country.isoCode,
      }
    : editData?.motherDetails
      ? { name: '', isoCode: '' }
      : { name: 'India', isoCode: 'IN' },

  motherState: editData?.motherDetails?.state
    ? {
        name: editData?.motherDetails?.state.name,
        isoCode: editData?.motherDetails?.state.isoCode,
        countryCode: editData?.motherDetails?.country?.isoCode,
      }
    : { name: '', isoCode: '' },

  motherCity: editData?.motherDetails?.city ? { name: editData.motherDetails.city } : { name: '' },

  motherPinCode: editData?.motherDetails?.pincode ?? '',

  spouseName: editData?.spouseDetails?.name ?? '',
  spouseOccupation: editData?.spouseDetails?.occupation ?? '',
  spouseContactNo: editData?.spouseDetails?.mobileNo ?? '',
  spouseAddress1: editData?.spouseDetails?.address1 ?? '',
  spouseAddress2: editData?.spouseDetails?.address2 ?? '',
  spouseAddress3: editData?.spouseDetails?.address3 ?? '',

  spouseCountry: editData?.spouseDetails?.country
    ? {
        name: editData?.spouseDetails?.country.name,
        isoCode: editData?.spouseDetails?.country.isoCode,
      }
    : editData?.spouseDetails
      ? { name: '', isoCode: '' }
      : { name: 'India', isoCode: 'IN' },

  spouseState: editData?.spouseDetails?.state
    ? {
        name: editData?.spouseDetails?.state.name,
        isoCode: editData?.spouseDetails?.state.isoCode,
        countryCode: editData?.spouseDetails?.country?.isoCode,
      }
    : { name: '', isoCode: '' },

  spouseCity: editData?.spouseDetails?.city ? { name: editData.spouseDetails.city } : { name: '' },

  spousePinCode: editData?.spouseDetails?.pincode ?? '',
});

export const additionalDetailsInitialValues = (editData?: IAdditionalInformationResponse) => ({
  bplCardNo: editData?.bplCardNo ?? '',
  personWithDisability:
    editData?.personWithDisability != null ? (editData.personWithDisability ? 'Yes' : 'No') : 'No',

  secondLanguage: editData?.secondLanguage ?? '',

  libraryMember: editData?.isLibraryMember ?? false,
  transportMember: editData?.isTransportMember ?? false,
});

export const documentsInitialValues = () => ({ documents: new FormData() });

type WorkHistoryRead = { items: IWorkExperienceResponse[]; revision: string };

export const workExperienceInitialValues = (
  editData?: IWorkExperienceResponse[] | WorkHistoryRead
) => ({
  experienceRevision: Array.isArray(editData) ? '"empty"' : (editData?.revision ?? '"empty"'),
  experiences: (Array.isArray(editData) ? editData : (editData?.items ?? [])).map((i) => ({
    ...i,
    mediumStageName: i.mediumStageName || i.organizationName || '',
    startDate: parseDateOnly(i?.startDate),
    endDate: parseDateOnly(i?.endDate),
    city: i?.city ? { name: i.city } : { name: '' },
  })),
});

export const payrollInitialValues = (editData?: IPayrollInformation) => ({
  bankName: editData?.bankDetails?.bankName ?? '',
  branchName: editData?.bankDetails?.branchName ?? '',
  accountHolderName: editData?.bankDetails?.accountHolderName ?? '',
  accountNumber: editData?.bankDetails?.accountNumber ?? '',
  ifscCode: editData?.bankDetails?.ifscCode ?? '',

  pfRule: editData?.salaryDetails?.pfRuleId != null ? String(editData.salaryDetails.pfRuleId) : '',

  epfNumber: editData?.salaryDetails?.epfNumber ?? '',
  uanNumber: editData?.salaryDetails?.uanNumber ?? '',

  punchId: editData?.salaryDetails?.punchId ?? '',

  totalWorkingHourPerMonth:
    editData?.salaryDetails?.totalWorkingHourPerMonth != null
      ? editData.salaryDetails.totalWorkingHourPerMonth
      : 0,
  quotedSalaryBasis: editData?.salaryDetails?.quotedSalaryBasis ?? '',
  quotedMonthlyAmount: editData?.salaryDetails?.quotedMonthlyAmount ?? null,
  sourceSalaryTemplateId: editData?.salaryDetails?.sourceSalaryTemplateId ?? null,
  sourceSalaryTemplateVersionId: editData?.salaryDetails?.sourceSalaryTemplateVersionId ?? null,
  sourceSalaryTemplateVersion: editData?.salaryDetails?.sourceSalaryTemplateVersion ?? null,
  salaryGeneratedAt: editData?.salaryDetails?.salaryGeneratedAt ?? null,
  wasModifiedAfterGeneration: editData?.salaryDetails?.wasModifiedAfterGeneration ?? false,

  earningComponents: editData?.earningComponents ?? [],
  deductionComponents: editData?.deductionComponents ?? [],
  policyOverrideEnabled: false,
  policyOverrideWasEnabled: false,
  policyOverrideAssignmentId: '',
  policyOverridePayrollPolicyId: '',
  policyOverrideAttendancePolicyId: '',
  policyOverrideLeavePolicyId: '',
  policyOverrideEffectiveFrom: dayjs().format('YYYY-MM-DD'),
  policyOverrideAssignmentReason: '',
});

export const assignReportingManagerInitialValues = (editData?: IReportingInformationResponse) => ({
  reportingManager: editData?.reportingManager?.id ?? '',
  reportingManagerName: editData?.reportingManager?.fullName ?? '',
  reportingManagerKind: editData?.reportingManager?.kind ?? 'Employee',
  reportingManagerStatus: editData?.reportingManager?.status ?? null,
  reportingManagerEmail: editData?.reportingManager?.email ?? '',
});

export const academicPermissionInitialValues = (editData?: AccessSelection) => ({
  academicPermission: editData || {
    boards: [],
    mediums: [],
    organizations: [],
    standards: [],
    divisions: [],
  },
  academicPermissionSelectedData: editData || {
    boards: [],
    mediums: [],
    organizations: [],
    standards: [],
    divisions: [],
  },
});

export const employeeFormInitialValues = (editData?: EmployeeEditRecord | null) => ({
  ...personalInformationInitialValues(editData ?? undefined),
  userId: editData?.userId ?? null,
  employeeId: editData?.id ?? '',
  ...familyInformationInitialValues(),
  ...additionalDetailsInitialValues(),
  ...documentsInitialValues(),
  ...workExperienceInitialValues(),
  ...payrollInitialValues(),
  ...assignReportingManagerInitialValues(),
  ...academicPermissionInitialValues(),
});

export type EmployeeFormValues = ReturnType<typeof employeeFormInitialValues>;
