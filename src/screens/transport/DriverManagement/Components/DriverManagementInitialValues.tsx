import type { Dayjs } from 'dayjs';

import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';

import type { IDriverConductor } from './type';

dayjs.extend(customParseFormat);

export type DriverConductorValues = {
  employeeId: string;
  role: 0 | 1;
  licenceNo: string;
  licenceExpiry: Dayjs | null;
  experienceYears: string;
  remarks: string;
  files: Record<string, File | undefined>;
};

function parseLicenceExpiry(editData?: IDriverConductor | null) {
  const canonical = editData?.licenceExpiryDate?.split('T')[0];
  if (canonical) {
    const value = dayjs(canonical, 'YYYY-MM-DD', true);
    if (value.isValid()) return value;
  }
  const legacy = editData?.licenceExpiry;
  if (!legacy) return null;
  const value = dayjs(legacy.split('T')[0], ['DD-MM-YYYY', 'YYYY-MM-DD'], true);
  return value.isValid() ? value : null;
}

export const getDriverConductorInitialValues = (
  editData?: IDriverConductor | null
): DriverConductorValues => ({
  employeeId: editData?.employeeGuid || '',
  role: editData?.roleId === 1 || editData?.role === 'Conductor' ? 1 : 0,
  licenceNo: editData?.licenceNo || '',
  licenceExpiry: parseLicenceExpiry(editData),
  experienceYears: editData?.experienceYears?.toString() ?? '',
  remarks: editData?.remarks || '',
  files: {},
});

export const getAssignRouteInitialValues = (driverData?: IDriverConductor | null) => ({
  driverId: driverData?.employeeId || '',
  driverName: driverData?.name || '',
  currentRoute: driverData?.assignedRoute || '',
  selectedRoute: '',
  selectedVehicle: '',
  selectedConductor: '',
});
