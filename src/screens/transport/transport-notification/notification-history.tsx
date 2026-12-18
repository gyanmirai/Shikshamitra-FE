import type { Dayjs } from 'dayjs';
import type { RootState } from 'src/redux/store';
import type { IColumn, IParams } from 'src/components/customizabaleTable/types';
import type { TransportNotificationIdentity } from 'src/redux/transport/notifications-api';

import dayjs from 'dayjs';
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Alert, Button } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import { fDateTime } from 'src/utils/format-time';
import CustomSelect from 'src/components/custom-select';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import CustomizableTable from 'src/components/customizabaleTable';
import { deliveryReason } from 'src/redux/academic-notifications/delivery-adapters';
import { useTransportNotificationHistoryQuery } from 'src/redux/transport/notifications-api';

import NotificationFilterRow from './notification-filter-row';
import { notificationColumnFilter, notificationColumnFilterValue } from './notification-column-filters';
import { transportNotificationHref, transportNotificationEventLabel, transportNotificationFilterFieldSx } from './notification-workspace';

import type { transportNotificationEventOptions } from './notification-workspace';

const dateField = {
  size: 'small',
  fullWidth: true,
  InputLabelProps: { shrink: true },
  InputProps: { notched: true },
  sx: transportNotificationFilterFieldSx,
} as const;

const states = ['Queued', 'Processing', 'Provider accepted', 'Delivered', 'Read', 'Failed', 'Skipped', 'Provider outcome unknown'];
const deliveryOptions = states.map((label, index) => ({ label, value: String(index) }));
const intentStates = ['Scheduled', 'Queued', 'Processing', 'Completed', 'Partially failed', 'Cancelled', 'Expired', 'Needs review', 'Awaiting delivery'];
const columns: IColumn[] = [
  { id: 'event', label: 'Event', rowHeader: true, minWidth: 200, isFilter: true, filterType: 'enum',
    isSort: false },
  { id: 'occurredAt', label: 'Occurred', minWidth: 160, isFilter: true, filterType: 'date',
    filterOperators: ['equals'], isSort: false },
  { id: 'channel', label: 'Channel', minWidth: 100, isFilter: false, isSort: false },
  { id: 'attempt', label: 'Attempt', minWidth: 80, isFilter: false, isSort: false },
  { id: 'reason', label: 'Reason', minWidth: 180, isFilter: false, isSort: false },
  { id: 'status', label: 'Delivery status', minWidth: 175, isFilter: true, filterType: 'enum', enumOptions: deliveryOptions,
    isSort: false, sticky: true, stickyPosition: 'right',
    render: (value, row) => <Label color={row.statusColor} title={value}>{value}</Label> },
];

export function TransportNotificationHistory({ identity, eventKey, eventOptions }: {
  identity: TransportNotificationIdentity; eventKey: string; eventOptions: ReturnType<typeof transportNotificationEventOptions>;
}) {
  const year = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const router = useRouter();
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState<Dayjs | null>(null);
  const [to, setTo] = useState<Dayjs | null>(null);
  const [fromInvalid, setFromInvalid] = useState(false);
  const [toInvalid, setToInvalid] = useState(false);
  const [page, setPage] = useState(0);
  const reversedDates = Boolean(from && to?.isBefore(from, 'day'));
  const invalidRange = fromInvalid || toInvalid || reversedDates;
  const filtersActive = Boolean(eventKey || status || from || to || invalidRange);
  const exactDate = !invalidRange && from && to?.isSame(from, 'day') ? from.format('DD-MM-YYYY') : '';
  const query = useTransportNotificationHistoryQuery({
    ...identity, academicYearId: year ?? '', eventKey: eventKey || undefined,
    status: status === '' ? undefined : Number(status), skipCount: page * 20,
    from: from?.isValid() ? from.startOf('day').toISOString() : undefined,
    to: to?.isValid() ? to.add(1, 'day').startOf('day').toISOString() : undefined,
  }, { skip: !year || invalidRange, refetchOnMountOrArgChange: true, refetchOnFocus: true });
  if (!year) return <Alert severity="info">Select an academic year to view Transport delivery history.</Alert>;

  function clearFilters() {
    setStatus('');
    setFrom(null);
    setTo(null);
    setFromInvalid(false);
    setToInvalid(false);
    setPage(0);
    if (eventKey) router.replace(transportNotificationHref('history'));
  }

  function applyColumnFilters(filters: IParams['filters']) {
    const nextEvent = notificationColumnFilterValue(filters, 'event');
    const nextDate = notificationColumnFilterValue(filters, 'occurredAt');
    setStatus(notificationColumnFilterValue(filters, 'status'));
    if (nextDate !== exactDate) {
      const date = nextDate ? dayjs(nextDate.split('-').reverse().join('-')) : null;
      setFrom(date);
      setTo(date);
      setFromInvalid(false);
      setToInvalid(false);
    }
    setPage(0);
    if (nextEvent !== eventKey) router.replace(transportNotificationHref('history', nextEvent));
  }

  const rows = (query.currentData?.items ?? []).map((item, index) => {
    const deliveryStatus = (item.deliveryStatus == null ? intentStates[item.intentStatus] : states[item.deliveryStatus]) ?? 'Unknown';
    const statusColor = ['Delivered', 'Read', 'Completed'].includes(deliveryStatus) ? 'success'
      : deliveryStatus === 'Failed' ? 'error'
        : ['Partially failed', 'Needs review', 'Provider outcome unknown'].includes(deliveryStatus) ? 'warning' : 'default';
    return {
      id: `${item.operationId}:${index}`,
      event: transportNotificationEventLabel(item.eventKey),
      occurredAt: fDateTime(item.occurredAt),
      channel: 'In-app',
      status: deliveryStatus,
      statusColor,
      attempt: item.attempt ?? '—',
      reason: deliveryReason(item.reason),
    };
  });
  return (
    <>
      <NotificationFilterRow aria-label="Delivery history filters" sx={{ mb: 0 }}
        action={filtersActive && <Button size="small" variant="outlined" color="inherit"
          onClick={() => clearFilters()} startIcon={<Iconify icon={GlobalIcons.clearFilters} />}>Clear filters</Button>}>
        <CustomSelect label="Event" size="small" fullWidth value={eventKey || 'all'}
          formControlProps={{ sx: transportNotificationFilterFieldSx }}
          options={[{ value: 'all', label: 'All events' }, ...eventOptions]}
          onChange={(value) => { setPage(0); router.replace(transportNotificationHref('history', value === 'all' ? '' : String(value))); }} />
        <CustomSelect label="Delivery status" size="small" fullWidth value={status || 'all'}
          formControlProps={{ sx: transportNotificationFilterFieldSx }}
          options={[{ value: 'all', label: 'All statuses' }, ...deliveryOptions]}
          onChange={(value) => { setStatus(value === 'all' ? '' : String(value)); setPage(0); }} />
        <DatePicker label="From date" format="DD/MM/YYYY" value={from}
          onChange={(value, context) => { setFrom(value); setFromInvalid(Boolean(context.validationError)); setPage(0); }}
          slotProps={{ field: { clearable: true }, textField: { ...dateField, error: fromInvalid,
            helperText: fromInvalid ? 'Enter a valid date.' : undefined } }} />
        <DatePicker label="To date" format="DD/MM/YYYY" value={to}
          onChange={(value, context) => { setTo(value); setToInvalid(Boolean(context.validationError)); setPage(0); }}
          slotProps={{ field: { clearable: true }, textField: { ...dateField, error: toInvalid || reversedDates,
            helperText: toInvalid ? 'Enter a valid date.' : reversedDates ? 'Choose a date on or after the from date.' : undefined } }} />
      </NotificationFilterRow>
      <CustomizableTable tableId="transport-notification-history" tableTitle="Transport delivery history"
        columns={columns.map((column) => column.id === 'event' ? { ...column, enumOptions: eventOptions } : column)}
        data={invalidRange ? [] : rows}
        isLoading={query.isFetching && !query.currentData} isRefreshing={query.isFetching && Boolean(query.currentData)}
        error={invalidRange ? undefined : query.error} onRetry={query.refetch}
        isSearch={false} showExport={false} serverSidePagination page={page} rowsPerPage={20} rowsPerPageOptions={[20]}
        filters={[
          ...notificationColumnFilter('event', 'Event', eventKey, transportNotificationEventLabel(eventKey)),
          ...notificationColumnFilter('status', 'Delivery status', status, states[Number(status)]),
          ...notificationColumnFilter('occurredAt', 'Occurred', exactDate, exactDate.replaceAll('-', '/'), 'date'),
        ]}
        onServerFilter={(filters) => applyColumnFilters(filters)}
        onClearCriteria={() => clearFilters()}
        isPagination={!invalidRange && Boolean(query.data?.totalCount)}
        totalCount={invalidRange ? 0 : query.data?.totalCount ?? 0} paginationDisabled={invalidRange || query.isFetching}
        onServerPagination={(next) => setPage(next - 1)}
        noDataText={invalidRange ? 'Correct the date filters to view delivery history.'
          : filtersActive ? 'No delivery history matches these filters.' : 'No Transport notifications have been recorded for this academic year.'}
        wrapperProps={{ sx: { flex: 1, minHeight: 0, overflow: 'hidden' } }} tableContainerProps={{ sx: { height: 1 } }} />
    </>
  );
}
