export const getEmployeeUserId = (values: any, editData?: any) =>
  values?.userId || editData?.userId || null;
export const getSavedEmployeeId = (values: any, editData?: any) =>
  values?.employeeId || editData?.id || '';
export const getResolvedEmployeeIdentity = (values: any, editData?: any) => ({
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
