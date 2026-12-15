import type { Dayjs } from 'dayjs';
import type { TransportServiceTypeOption } from 'src/redux/transport/vehicle-management/vehicleSettingsApi';

type ServiceInterval = Pick<TransportServiceTypeOption, 'name' | 'defaultServiceIntervalDays'>;

export function suggestNextServiceDate(
  serviceDate: Dayjs | null,
  selectedServices: readonly string[],
  serviceTypes: readonly ServiceInterval[]
): Dayjs | null {
  if (!serviceDate?.isValid()) return null;

  const selected = new Set(selectedServices);
  const earliestInterval = serviceTypes.reduce<number | undefined>(
    (shortest, { name, defaultServiceIntervalDays: days }) => {
      if (!selected.has(name) || days == null || !Number.isInteger(days) || days < 1) {
        return shortest;
      }
      return shortest === undefined ? days : Math.min(shortest, days);
    },
    undefined
  );

  if (earliestInterval === undefined) return null;

  const nextDate = serviceDate.add(earliestInterval, 'day');
  return nextDate.isValid() && nextDate.year() <= 9999 ? nextDate : null;
}
