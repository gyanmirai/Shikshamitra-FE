import type { IColumn } from 'src/components/customizabaleTable/types';
import type { StudentNotificationOwner } from 'src/redux/student/notifications/request-context';
import type { AcademicNotificationCatalogueQueryState } from 'src/redux/academic-notifications/types';
import type { AcademicNotificationRecentDelivery } from 'src/redux/academic-notifications/delivery-types';

import { fDateTime } from 'src/utils/format-time';
import { RouterLink } from 'src/routes/components';
import { Link, Stack, Button } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import { useRouter, useSearchParams } from 'next/navigation';
import CustomizableTable from 'src/components/customizabaleTable';
import { notificationRecordId } from 'src/redux/academic-notifications/delivery-adapters';
import { useStudentNotificationRecentDeliveriesQuery } from 'src/redux/student/notifications/delivery-api';

import { NotificationDeliveryDetails } from './notification-delivery-details';
import { studentNotificationHref, studentNotificationEvent, studentNotificationEventLabel } from './notification-events';

const columns: IColumn[] = [
  { id: 'notification', label: 'Notification', rowHeader: true, minWidth: 175, isSort: false, isFilter: false },
  { id: 'createdAt', label: 'Created', minWidth: 170, isSort: false, isFilter: false },
];

function recentHref(eventKey?: string, cursor?: string) {
  return studentNotificationHref('history', {
    ...(eventKey ? { historyEvent: eventKey } : {}),
    ...(cursor ? { historyCursor: cursor } : {}),
  });
}

function deliveryHref(item: AcademicNotificationRecentDelivery) {
  if (item.canViewSummary) return studentNotificationHref('history', { operation: item.operationId });
  return studentNotificationHref('history', {
    eventKey: item.eventKey, sourceType: item.sourceType, sourceId: item.sourceId,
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

  if (operationId) return <NotificationDeliveryDetails key={operationId} identity={identity} operationId={operationId} />;
  if (historyId && source) return <NotificationDeliveryDetails key={historyId} identity={identity} operationId={historyId} source={source} />;
  return (
    <RecentDeliveries identity={identity} catalogue={catalogue}
      eventKey={studentNotificationEvent(params.get('historyEvent'))?.key}
      cursor={params.get('historyCursor') ?? undefined} />
  );
}

function RecentDeliveries({ identity, catalogue, eventKey, cursor }: {
  identity: StudentNotificationOwner;
  catalogue: AcademicNotificationCatalogueQueryState;
  eventKey?: string;
  cursor?: string;
}) {
  const router = useRouter();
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

  return (
    <>
      <Stack sx={{ px: 1, width: { xs: 1, sm: 260 } }}>
        <CustomSelect label="Notification event" size="small" value={eventKey ?? 'all'}
          options={[{ value: 'all', label: 'All events' }, ...events]}
          disabled={events.length === 0}
          onChange={(value) => router.push(recentHref(value === 'all' ? undefined : String(value)), { scroll: false })} />
      </Stack>
      <CustomizableTable tableId="student-notification-recent-deliveries" tableTitle="Student notification delivery history"
        columns={columns} data={(current?.items ?? []).map((item) => ({
          id: item.operationId,
          notification: <Link component={RouterLink} href={deliveryHref(item)} color="text.primary" underline="always"
            variant="body2" sx={{ overflowWrap: 'anywhere' }}>{studentNotificationEventLabel(item.eventKey)}</Link>,
          createdAt: fDateTime(item.createdAt, 'DD MMM YYYY h:mm:ss a') ?? '—',
        }))}
        isPagination={false} isSearch={false} showExport={false}
        isLoading={!current && query.isFetching} isRefreshing={Boolean(current) && query.isFetching}
        error={query.error} onRetry={query.refetch}
        noDataText="No deliveries to show."
        footerActions={(cursor || next) && (
          <Stack direction="row" gap={1} flexWrap="wrap" justifyContent="flex-end">
            {cursor && <Button size="small" color="inherit" component={RouterLink} href={recentHref(eventKey)}>Newest deliveries</Button>}
            {next && <Button size="small" color="inherit" component={RouterLink} href={recentHref(eventKey, next)}>Older deliveries</Button>}
          </Stack>
        )}
        wrapperProps={{ sx: { flex: 1, minHeight: 0 } }} tableContainerProps={{ sx: { height: 1, minHeight: 0 } }}
      />
    </>
  );
}
