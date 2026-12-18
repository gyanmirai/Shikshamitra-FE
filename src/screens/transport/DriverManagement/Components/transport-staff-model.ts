import { fDate } from 'src/utils/format-time';

import type { IDriverConductor } from './type';

export const staffStatuses: Record<number, IDriverConductor['status']> = {
  0: 'Active',
  1: 'On Leave',
  2: 'Inactive',
};

export const documentStatusLabels = {
  OnFile: 'Uploaded',
  Pending: 'Pending',
  NotConfigured: 'No checklist',
};

export const licenceStatusLabels = {
  Expired: 'Expired',
  ExpiringSoon: 'Expiring soon',
  Current: 'Current',
  NoExpiry: 'No expiry date',
};

export function staffLicenceDisplay(staff: IDriverConductor) {
  return staff.licenceExpiryDate
    ? fDate(staff.licenceExpiryDate.slice(0, 10))
    : staff.licenceExpiry || '—';
}

export function normalizeStaffRow(row: any): IDriverConductor {
  const statusId = typeof row.status === 'number' ? row.status : row.statusId;
  const roleId = typeof row.roleId === 'number' ? row.roleId : row.role === 'Conductor' ? 1 : 0;
  const employeeCode = row.employeeCode || row.employeeIdentifier;
  return {
    ...row,
    staffId: row.isDirectoryOnly ? undefined : row.id,
    employeeGuid: row.employeeId,
    employeeId: employeeCode || row.employeeId,
    employeeCode,
    role: roleId === 1 ? 'Conductor' : 'Driver',
    roleId,
    licenceNo: row.licenceNo || row.licenseNo,
    licenceExpiry: row.licenceExpiry || '',
    licenceExpiryDate: row.licenceExpiryDate || row.licenseExpiryDate,
    experience:
      row.experience || (row.experienceYears != null ? `${row.experienceYears} years` : ''),
    phoneNo: row.phoneNo || row.mobileNo || '',
    status: row.statusName || staffStatuses[statusId] || 'Inactive',
    statusId,
  };
}
