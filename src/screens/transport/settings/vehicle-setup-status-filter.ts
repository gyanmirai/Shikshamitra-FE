import type { IParams } from 'src/components/customizabaleTable/types';

import { useMemo, useState } from 'react';
import { useSearchParams } from 'src/routes/hooks';

export const vehicleSetupStatusOptions = [
  { label: 'Active', value: 'active' },
  { label: 'Inactive', value: 'inactive' },
];

export function updateListUrl(
  updates: Record<string, string>,
  history: 'pushState' | 'replaceState'
) {
  const url = new URL(window.location.href);
  Object.entries(updates).forEach(([key, value]) => {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  });
  if (url.href !== window.location.href) window.history[history](null, '', url);
}

export function useVehicleSetupStatusFilter(column: string) {
  const params = useSearchParams();
  const status = vehicleSetupStatusOptions.find((option) => option.value === params?.get('status'));
  const [otherFilters, setOtherFilters] = useState<IParams['filters']>([]);
  const filters = useMemo<IParams['filters']>(
    () =>
      status
        ? [
            ...otherFilters,
            {
              column,
              type: 'equals',
              value: status.value,
              valueType: 'enum',
              label: 'Status',
              displayValue: status.label,
            },
          ]
        : otherFilters,
    [column, otherFilters, status]
  );

  const onFiltersChange = (nextFilters: IParams['filters']) => {
    const selected = nextFilters.findLast((filter) => filter.column === column);
    const nextStatus = vehicleSetupStatusOptions.find((option) => option.value === selected?.value);
    setOtherFilters(nextFilters.filter((filter) => filter.column !== column));
    updateListUrl({ status: nextStatus?.value ?? '', page: '' }, 'pushState');
  };

  const clearCriteria = () => {
    setOtherFilters([]);
    updateListUrl({ search: '', status: '', page: '' }, 'pushState');
  };

  return { status: status?.value, filters, onFiltersChange, clearCriteria };
}
