import * as Yup from 'yup';
import dayjs from 'dayjs';
import {
  EmployeeStatusType,
  EmployeeStatusTypeArray,
  EmployeeStatusTypeInformation,
} from 'src/enums/employee-status-type';

export const getEmployeeStatusOptions = (currentStatus: EmployeeStatusType) => {
  const isTerminal =
    currentStatus === EmployeeStatusType.Left || currentStatus === EmployeeStatusType.Retired;

  return EmployeeStatusTypeArray.map((item, index) => ({
    label: EmployeeStatusType[index],
    value: index,
    description: EmployeeStatusTypeInformation[item as keyof typeof EmployeeStatusTypeInformation],
  })).filter((option) => !(isTerminal && option.value === EmployeeStatusType.Active));
};

export const isNonActiveEmployeeStatus = (status?: EmployeeStatusType | number | null) =>
  status === EmployeeStatusType.Inactive ||
  status === EmployeeStatusType.Left ||
  status === EmployeeStatusType.Retired;

export const createChangeStatusValidationSchema = (joiningDate?: string) => Yup.object({
  status: Yup.object({
    value: Yup.number().required('Status is required'),
  }).required('Status is required'),
  effectiveDate: Yup.mixed().when('status', {
    is: (statusValue: { value: EmployeeStatusType } | null) =>
      statusValue?.value !== EmployeeStatusType.Active,
    then: (schema) => schema.required('Effective date is required')
      .test(
        'non-future-effective-date',
        'Effective date must be today or earlier',
        (value) => value != null && dayjs(value as dayjs.Dayjs).isValid() && !dayjs(value as dayjs.Dayjs).isAfter(dayjs(), 'day')
      )
      .test(
        'effective-date-after-joining',
        'Effective date cannot be before the staff member’s date of joining.',
        (value) => !joiningDate || !value || !dayjs(value as dayjs.Dayjs).isBefore(dayjs(joiningDate.slice(0, 10)), 'day')
      ),
    otherwise: (schema) => schema.nullable(),
  }),
  remarks: Yup.string()
    .max(2000, 'Remarks must be at most 2000 characters')
    .when('status', {
      is: (statusValue: { value: EmployeeStatusType } | null) =>
        statusValue?.value === EmployeeStatusType.Left ||
        statusValue?.value === EmployeeStatusType.Retired,
      then: (schema) => schema.trim().required('Remarks are required for Left or Retired status'),
      otherwise: (schema) => schema.nullable(),
    }),
});

export const changeStatusValidationSchema = createChangeStatusValidationSchema();
