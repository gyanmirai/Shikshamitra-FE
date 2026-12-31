import dayjs from 'dayjs';
import * as Yup from 'yup';
import {
  EmployeeStatusType,
  EmployeeStatusTypeArray,
  EmployeeStatusTypeInformation,
} from 'src/enums/employee-status-type';

import { indiaToday } from '../hr-dashboard/operational-dashboard-state';

export const isTerminalEmployeeStatus = (status: EmployeeStatusType) =>
  status === EmployeeStatusType.Left || status === EmployeeStatusType.Retired;

export const getEmployeeStatusOptions = (currentStatus: EmployeeStatusType) => EmployeeStatusTypeArray.map((item, index) => ({
    label: EmployeeStatusType[index],
    value: index,
    description: EmployeeStatusTypeInformation[item as keyof typeof EmployeeStatusTypeInformation],
  })).filter((option) => !isTerminalEmployeeStatus(currentStatus) || option.value === currentStatus);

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
      .test('valid-date', 'Enter a valid effective date', (value) =>
        dayjs.isDayjs(value) && value.isValid()
      )
      .test(
        'non-future-effective-date',
        'Effective date must be today or earlier',
        (value) => value != null && dayjs(value as dayjs.Dayjs).isValid() && !dayjs(value as dayjs.Dayjs).isAfter(dayjs(indiaToday()), 'day')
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

export function activationBlockerMessage(code: string) {
  if (code === 'ESI_POLICY_REQUIRED')
    return 'Choose an ESIC policy or external management in this staff member’s salary setup.';
  if (code === 'PAYROLL_SETUP_REQUIRED')
    return 'Salary structure is not configured for the required activation month. Complete salary setup, including PF membership review.';
  if (/^ESI_[A-Z0-9_]+$/.test(code))
    return `ESIC setup needs attention: ${code.slice(4).replaceAll('_', ' ').toLowerCase()}. Review statutory registration and salary setup.`;
  if (/^PF_[A-Z0-9_]+$/.test(code))
    return `PF enrollment needs attention: ${code.slice(3).replaceAll('_', ' ').toLowerCase()}. Review PF membership in salary setup.`;
  return 'A configured activation requirement needs review. Review salary and statutory setup or contact your HR administrator.';
}
