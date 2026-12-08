import type { IColumn } from 'src/components/customizabaleTable/types';
import type { StudentNotificationOwner } from 'src/redux/student/notifications/request-context';
import type { AcademicNotificationCatalogueQueryState } from 'src/redux/academic-notifications/types';
import type { AcademicNotificationRecentDelivery } from 'src/redux/academic-notifications/delivery-types';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { fDateTime } from 'src/utils/format-time';
import { RouterLink } from 'src/routes/components';
import { Box, Stack, Button } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import { useRouter, useSearchParams } from 'next/navigation';
import CustomizableTable from 'src/components/customizabaleTable';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { notificationRecordId } from 'src/redux/academic-notifications/delivery-adapters';
import { useStudentNotificationRecentDeliveriesQuery } from 'src/redux/student/notifications/delivery-api';

import { NotificationDeliveryDetails } from './notification-delivery-details';
import { notificationFilterFieldSx, StudentNotificationFilters } from './notification-filters';
import { studentNotificationHref, studentNotificationEvent, studentNotificationEventLabel } from './notification-events';

const columns: IColumn[] = [
  { id: 'notification', label: 'Notification', rowHeader: true, minWidth: 175, isSort: false, isFilter: false },
  { id: 'createdAt', label: 'Created', minWidth: 170, isSort: false, isFilter: false },
  { id: 'actions', label: 'Actions', width: 92, sticky: true, stickyPosition: 'right', isSort: false, isFilter: false,
    render: (_, row) => <AdaptiveThreeDotsActions sx={{ justifyContent: 'flex-end' }} actions={[
      { id: 'view', label: `View delivery details for ${row.notification}`, icon: GlobalIcons.eye, href: row.href },
    ]} /> },
];

function recentParams(params: URLSearchParams, eventKey?: string, cursor?: string) {
  const next = new URLSearchParams(params);
  ['operation', 'eventKey', 'sourceType', 'sourceId', 'deliveryOperation', 'historyEvent', 'historyCursor']
    .forEach((key) => next.delete(key));
  if (eventKey) next.set('historyEvent', eventKey);
  if (cursor) next.set('historyCursor', cursor);
  return Object.fromEntries(next);
}

function deliveryHref(item: AcademicNotificationRecentDelivery, filters: Record<string, string>) {
  if (item.canViewSummary) return studentNotificationHref('history', { ...filters, operation: item.operationId });
  return studentNotificationHref('history', {
    ...filters, eventKey: item.eventKey, sourceType: item.sourceType, sourceId: item.sourceId,
    deliveryOperation: item.operationId,
  });
}

export function StudentNotificationHistory({ identity, catalogue }: {
  identity: StudentNotificationOwner;
  catalogue: AcademicNotificationCatalogueQueryState;
}) {
  const params = useSearchParams();
  const operationId = notificationRecordId(params.get('operation'));
  const historyId = notificationRecordId(params.get('deliveryOperation'));
  const event = studentNotificationEvent(params.get('eventKey'));
  const sourceId = notificationRecordId(params.get('sourceId'));
  const source = event && sourceId && event.sourceType === params.get('sourceType')
    ? { eventKey: event.key, sourceType: event.sourceType, sourceId }
    : undefined;

  const eventKey = studentNotificationEvent(params.get('historyEvent'))?.key;
  const cursor = params.get('historyCursor') ?? undefined;
  const backHref = studentNotificationHref('history', recentParams(params, eventKey, cursor));
  if (operationId) return <NotificationDeliveryDetails key={operationId} identity={identity} operationId={operationId} backHref={backHref} />;
  if (historyId && source) return <NotificationDeliveryDetails key={historyId} identity={identity} operationId={historyId} source={source} backHref={backHref} />;
  return (
    <RecentDeliveries identity={identity} catalogue={catalogue} eventKey={eventKey} cursor={cursor} />
  );
}

function RecentDeliveries({ identity, catalogue, eventKey, cursor }: {
  identity: StudentNotificationOwner;
  catalogue: AcademicNotificationCatalogueQueryState;
  eventKey?: string;
  cursor?: string;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const query = useStudentNotificationRecentDeliveriesQuery({ ...identity, eventKey, cursor }, {
    refetchOnMountOrArgChange: true, refetchOnFocus: true,
  });
  const events = (catalogue.currentData?.events ?? [])
    .flatMap(({ definition }) => {
      const event = studentNotificationEvent(definition.eventKey);
      return event ? [{ value: event.key, label: event.label }] : [];
    });
  if (eventKey && !events.some(({ value }) => value === eventKey)) {
    const event = studentNotificationEvent(eventKey);
    if (event) events.push({ value: event.key, label: event.label });
  }
  const current = query.currentData;
  const next = current?.nextCursor;
  const filters = recentParams(params, eventKey, cursor);
  const recentHref = (event?: string, page?: string) => studentNotificationHref('history', recentParams(params, event, page));
  const changeEvent = (value?: string) => router.push(recentHref(value), { scroll: false });

  return (
    <>
      <StudentNotificationFilters label="Delivery history filters">
        <Box sx={notificationFilterFieldSx}>
          <CustomSelect label="Notification event" size="small" fullWidth value={eventKey ?? 'all'}
            options={[{ value: 'all', label: 'All events' }, ...events]}
            isLoading={!catalogue.currentData && catalogue.isFetching} disabled={events.length === 0}
            onChange={(value) => changeEvent(value === 'all' ? undefined : String(value))} />
        </Box>
        {catalogue.isError && <Button size="small" variant="outlined" color="inherit" onClick={catalogue.refetch}
          startIcon={<Iconify icon={GlobalIcons.refresh} width={16} />}>Retry loading events</Button>}
      </StudentNotificationFilters>
      <CustomizableTable tableId="student-notification-recent-deliveries" tableTitle="Student notification delivery history"
        columns={columns} data={(current?.items ?? []).map((item) => ({
          id: item.operationId,
          notification: studentNotificationEventLabel(item.eventKey),
          href: deliveryHref(item, filters),
          createdAt: fDateTime(item.createdAt, 'DD MMM YYYY h:mm:ss a') ?? '—',
        }))}
        isPagination={false} isSearch={false} showExport={false}
        isLoading={!current && query.isFetching} isRefreshing={Boolean(current) && query.isFetching}
        error={query.error} onRetry={query.refetch}
        noDataText="No deliveries to show."
        externalFiltersActive={Boolean(eventKey)}
        onClearCriteria={() => changeEvent()}
        footerActions={(cursor || next) && (
          <Stack direction="row" gap={1} flexWrap="wrap" justifyContent="flex-end">
            {cursor && <Button size="small" variant="outlined" color="inherit" component={RouterLink} href={recentHref(eventKey)}>Newest deliveries</Button>}
            {next && <Button size="small" variant="outlined" color="inherit" component={RouterLink} href={recentHref(eventKey, next)}>Older deliveries</Button>}
          </Stack>
        )}
        wrapperProps={{ sx: { flex: 1, minHeight: 0 } }} tableContainerProps={{ sx: { height: 1, minHeight: 0 } }}
      />
    </>
  );
}
