import type { LabelColor } from 'src/components/label';
import type { Status, DeliveryFilters } from 'src/redux/hr/hr-delivery-api';

import { Box, Button } from '@mui/material';
import { useSearchParams } from 'next/navigation';
import CustomSelect from 'src/components/custom-select';
import { historyPageSize } from 'src/redux/hr/history-page';

export const statusLabel: Record<Status, { label: string; color: LabelColor }> = {
  pending: { label: 'Pending', color: 'default' },
  processing: { label: 'Processing', color: 'info' },
  failed: { label: 'Failed', color: 'error' },
  uncertain: { label: 'Uncertain', color: 'warning' },
  accepted: { label: 'Accepted by provider', color: 'success' },
  delivered: { label: 'Delivered', color: 'success' },
  read: { label: 'Read', color: 'success' },
  cancelled: { label: 'Cancelled', color: 'default' },
};

const choices: { [K in keyof DeliveryFilters]: Record<DeliveryFilters[K], string> } = {
  source: { all: 'All sources', events: 'HR events', attendance: 'Attendance' },
  channel: { all: 'All channels', inApp: 'In app', email: 'Email' },
  status: {
    all: 'All statuses',
    attention: 'Failed or uncertain',
    ...Object.fromEntries(Object.entries(statusLabel).map(([k, v]) => [k, v.label])),
  } as Record<DeliveryFilters['status'], string>,
};

const fields = [
  { key: 'status', param: 'historyStatus', label: 'Delivery status' },
  { key: 'source', param: 'historySource', label: 'Source' },
  { key: 'channel', param: 'historyChannel', label: 'Channel' },
] as const;

export const allDeliveries: DeliveryFilters = { status: 'all', source: 'all', channel: 'all' };

export function useDeliveryFilters() {
  const params = useSearchParams();
  const requested = Number(params.get('historyPage'));
  const page =
    Number.isInteger(requested) && requested > 0 && requested * historyPageSize <= 2147483647
      ? requested
      : 1;
  const filters = { ...allDeliveries };
  fields.forEach(({ key, param }) => {
    const value = params.get(param);
    if (value && Object.hasOwn(choices[key], value)) Object.assign(filters, { [key]: value });
  });

  function show(next: DeliveryFilters, nextPage = 1) {
    const url = new URL(window.location.href);
    fields.forEach(({ key, param }) => {
      if (next[key] === 'all') url.searchParams.delete(param);
      else url.searchParams.set(param, next[key]);
    });
    if (nextPage > 1) url.searchParams.set('historyPage', String(nextPage));
    else url.searchParams.delete('historyPage');
    window.history.pushState(null, '', url);
  }

  return {
    filters,
    page,
    show,
    clear: fields.some(({ key }) => filters[key] !== 'all') ? () => show(allDeliveries) : undefined,
  };
}

export function DeliveryControls({ filters, show, clear }: ReturnType<typeof useDeliveryFilters>) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: '1.4fr 1fr 1fr auto' },
        alignItems: 'center',
        gap: 1.5,
      }}
    >
      {fields.map(({ key, label }) => (
        <CustomSelect
          key={key}
          size="small"
          label={label}
          options={Object.entries(choices[key]).map(([value, text]) => ({ value, label: text }))}
          value={filters[key]}
          onChange={(value) => show({ ...filters, [key]: value })}
          formControlProps={{
            sx: {
              minWidth: 0,
              gridColumn: { xs: key === 'status' ? '1 / -1' : 'auto', sm: 'auto' },
            },
          }}
        />
      ))}
      {clear && (
        <Button size="small" color="inherit" onClick={clear}>
          Clear filters
        </Button>
      )}
    </Box>
  );
}
