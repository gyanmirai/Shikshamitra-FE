import type { Dayjs } from 'dayjs';
import type { GetGroupedAttendanceRegisterParams } from 'src/redux/hr/attendanceApi';

import dayjs from 'dayjs';

import { statusMeta, STATUS_OPTIONS } from './attendance-register-model';

export type PayrollState = 'All' | 'Editable' | 'Locked';
export type ExceptionFilter =
  'All' | 'NeedsAttention' | 'Absent' | 'HalfDay' | 'MissingPunch' | 'Locked';

export const PAYROLL_STATES: Array<{ label: string; value: PayrollState }> = [
  { label: 'All payroll states', value: 'All' },
  { label: 'Editable only', value: 'Editable' },
  { label: 'Locked only', value: 'Locked' },
];

export const EXCEPTION_FILTERS: Array<{ label: string; value: ExceptionFilter }> = [
  { label: 'All', value: 'All' },
  { label: 'Needs attention', value: 'NeedsAttention' },
  { label: 'Absent', value: 'Absent' },
  { label: 'Half day', value: 'HalfDay' },
  { label: 'Missing punch', value: 'MissingPunch' },
  { label: 'Locked', value: 'Locked' },
];

export const getDefaultFilters = () => ({
  startDate: dayjs().startOf('month') as Dayjs | null,
  endDate: dayjs() as Dayjs | null,
  educationMediumStageIds: [] as string[],
  employeeId: '',
  employeeGroup: 'all' as 'all' | 'Teaching' | 'NonTeaching',
  department: '',
  status: 'all' as 'all' | (typeof STATUS_OPTIONS)[number]['value'],
  payrollState: 'All' as PayrollState,
  exceptionFilter: 'All' as ExceptionFilter,
  search: '',
});

export const MAX_REGISTER_DATE_SPAN = 366;

export const REGISTER_PAGE_SIZE = 50;

export const registerParamsFor = (
  filters: ReturnType<typeof getDefaultFilters>,
  academicYearId: string | undefined,
  page: number,
  pageSize: number
): GetGroupedAttendanceRegisterParams => ({
  startDate: filters.startDate ? filters.startDate.format('YYYY-MM-DD') : '',
  endDate: filters.endDate ? filters.endDate.format('YYYY-MM-DD') : '',
  academicYearId,
  educationMediumStageIds: filters.educationMediumStageIds,
  employeeId: filters.employeeId,
  employeeGroup: filters.employeeGroup === 'all' ? undefined : filters.employeeGroup,
  department: filters.department,
  status: filters.status === 'all' ? undefined : filters.status,
  payrollState: filters.payrollState,
  exceptionFilter: filters.exceptionFilter,
  search: filters.search,
  skipCount: (page - 1) * pageSize,
  maxResultCount: pageSize,
});

export function getDashboardFilters(
  start: string | null,
  end: string | null,
  employeeId: string | null
) {
  const startDate = dayjs(start);
  const endDate = dayjs(end);
  if (
    !startDate.isValid() ||
    !endDate.isValid() ||
    startDate.format('YYYY-MM-DD') !== start ||
    endDate.format('YYYY-MM-DD') !== end ||
    endDate.isBefore(startDate, 'day') ||
    endDate.diff(startDate, 'day') > MAX_REGISTER_DATE_SPAN
  )
    return null;

  return {
    startDate,
    endDate,
    employeeId:
      employeeId && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(employeeId)
        ? employeeId
        : '',
  };
}

export const registerFilterLabels = {
  employeeGroup: 'Group',
  department: 'Department contains',
  status: 'Attendance status',
  payrollState: 'Payroll state',
  exceptionFilter: 'Exceptions',
  search: 'Search',
};
export type RegisterFilterKey = keyof typeof registerFilterLabels;
export function appliedRegisterFilterLabel(
  key: RegisterFilterKey,
  filters: ReturnType<typeof getDefaultFilters>
) {
  const label = registerFilterLabels[key];
  if (key === 'status') return `${label}: ${statusMeta(filters.status).label}`;
  if (key === 'exceptionFilter')
    return `${label}: ${EXCEPTION_FILTERS.find((option) => option.value === filters.exceptionFilter)?.label}`;
  if (key === 'employeeGroup' && filters.employeeGroup === 'NonTeaching')
    return `${label}: Non teaching`;
  return `${label}: ${filters[key]}`;
}
