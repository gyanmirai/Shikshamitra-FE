import dayjs from 'dayjs';
import { formatDateOnly } from 'src/utils/date-only';

import { getEmployeeStatusDisplayValue } from './employee-status-display';

import type { EmployeeDirectoryRecord } from './types';

export function toStaffDirectoryRow(item: EmployeeDirectoryRecord) {
  const shiftTime =
    item?.shift?.startTime && item?.shift?.endTime
      ? ` (${dayjs(item.shift.startTime, 'HH:mm:ss').format('hh:mm A')} - ${dayjs(item.shift.endTime, 'HH:mm:ss').format('hh:mm A')})`
      : '';

  return {
    ...item,
    dob: formatDateOnly(item?.dob),
    genderValue: item?.gender,
    doi: formatDateOnly(item?.doj),
    roleValue: item?.roleName || 'Not Assigned',
    statusValue: getEmployeeStatusDisplayValue(item?.status, item?.doj),
    shiftName: item?.shift?.name ? `${item.shift.name}${shiftTime}` : 'Not Assigned',
    organization:
      item?.organizationNames?.join(', ') ||
      item?.organizations?.map((org) => org.name).join(', ') ||
      '',
  };
}
