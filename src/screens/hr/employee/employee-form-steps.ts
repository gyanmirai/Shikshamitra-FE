import type {
  EmployeeIdentityFormValues,
  EmployeeCreateResponseForForm,
} from './employee-form-state';

export const getEmployeeUserId = (
  values: EmployeeIdentityFormValues,
  editData?: EmployeeCreateResponseForForm | null
) => values?.userId || editData?.userId || null;
export const getSavedEmployeeId = (
  values: EmployeeIdentityFormValues,
  editData?: EmployeeCreateResponseForForm | null
) => values?.employeeId || editData?.id || '';
export const getResolvedEmployeeIdentity = (
  values: EmployeeIdentityFormValues,
  editData?: EmployeeCreateResponseForForm | null
) => ({
  employeeId: getSavedEmployeeId(values, editData),
  userId: getEmployeeUserId(values, editData),
});

export const steps = [
  'Personal Information',
  'Family Information',
  'Additional Details',
  'Documents',
  'Work Experience',
  'Payroll',
  'Assign Reporting Manager',
  'Academic Permission',
];
