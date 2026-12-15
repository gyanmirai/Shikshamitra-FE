import type { Dayjs } from 'dayjs';
import type { TransportServiceTypeOption } from 'src/redux/transport/vehicle-management/vehicleSettingsApi';

import dayjs from 'dayjs';

import { suggestNextServiceDate } from './maintenance-service-date';

export type MaintenanceFormValues = {
  serviceType: string[];
  serviceDate: Dayjs | null;
  serviceNotes: string;
  serviceCost: string;
  serviceProvider: string;
  nextServiceDate: Dayjs | null | undefined;
  documents: File[];
};

export const maintenanceInitialValues: MaintenanceFormValues = {
  serviceType: [],
  serviceDate: null,
  serviceNotes: '',
  serviceCost: '',
  serviceProvider: '',
  nextServiceDate: undefined,
  documents: [],
};

export function hasMaintenanceDraft(values?: MaintenanceFormValues) {
  return Boolean(
    values &&
    (values.serviceType?.length ||
      values.serviceDate ||
      values.nextServiceDate ||
      values.serviceCost ||
      values.serviceNotes?.trim() ||
      values.serviceProvider?.trim() ||
      values.documents?.length)
  );
}

export function getNextServiceDate(
  values: MaintenanceFormValues,
  serviceTypes: readonly TransportServiceTypeOption[] = []
) {
  return values.nextServiceDate === undefined
    ? suggestNextServiceDate(values.serviceDate, values.serviceType, serviceTypes)
    : values.nextServiceDate;
}

export function validateMaintenanceSelection(
  values: MaintenanceFormValues,
  serviceTypes?: readonly TransportServiceTypeOption[]
) {
  const errors: { serviceType?: string; nextServiceDate?: string } = {};
  if (
    serviceTypes &&
    values.serviceType.some((name) => !serviceTypes.some((row) => row.name === name))
  ) {
    errors.serviceType = 'Select an active service type.';
  }
  if (
    values.nextServiceDate === undefined &&
    getNextServiceDate(values, serviceTypes)?.isBefore(dayjs(), 'day')
  ) {
    errors.nextServiceDate = 'The suggested date has passed. Choose a new date or clear it.';
  }
  return errors;
}

export function buildMaintenanceRecord(
  values: MaintenanceFormValues,
  serviceTypes: readonly TransportServiceTypeOption[]
) {
  const body = new FormData();
  body.append('serviceType', values.serviceType.join(', '));
  body.append('serviceDate', values.serviceDate?.format('YYYY-MM-DD') || '');
  const nextServiceDate = getNextServiceDate(values, serviceTypes);
  if (nextServiceDate) body.append('nextServiceDate', nextServiceDate.format('YYYY-MM-DD'));
  if (values.serviceCost) body.append('cost', values.serviceCost);
  if (values.serviceProvider.trim()) body.append('provider', values.serviceProvider.trim());
  if (values.serviceNotes.trim()) body.append('notes', values.serviceNotes.trim());
  values.documents.forEach((file) => body.append('photos', file));
  return body;
}
