import type { IColumn } from 'src/components/customizabaleTable/types';
import type { StudentNotificationOwner } from 'src/redux/student/notifications/request-context';
import type { AcademicNotificationSource } from 'src/redux/academic-notifications/delivery-types';

import { useState } from 'react';
import { Label } from 'src/components/label';
import { fDateTime } from 'src/utils/format-time';
import { RouterLink } from 'src/routes/components';
import CustomizableTable from 'src/components/customizabaleTable';
import { Box, Stack, Alert, Button, Skeleton, Typography } from '@mui/material';
import { deliveryReason, dispatchStatusLabels, operationStatusLabels } from 'src/redux/academic-notifications/delivery-adapters';
import { useStudentNotificationHistoryQuery, useStudentNotificationOperationQuery } from 'src/redux/student/notifications/delivery-api';

import { studentNotificationHref, studentNotificationEventLabel, studentNotificationRecipientLabel } from './notification-events';

const columns: IColumn[] = [
  { id: 'recipient', label: 'Recipient', minWidth: 145, rowHeader: true, isFilter: false, isSort: false },
  { id: 'channel', label: 'Channel', minWidth: 100, isFilter: false, isSort: false },
  { id: 'status', label: 'Status', minWidth: 110, isFilter: false, isSort: false, render: (value) => <Label>{value}</Label> },
  { id: 'recordedAt', label: 'Recorded', minWidth: 160, isFilter: false, isSort: false },
  { id: 'deliveredAt', label: 'Delivered', minWidth: 160, isFilter: false, isSort: false },
  { id: 'readAt', label: 'Read', minWidth: 160, isFilter: false, isSort: false },
  { id: 'reason', label: 'Reason', minWidth: 150, isFilter: false, isSort: false },
];

const refresh = { refetchOnMountOrArgChange: true, refetchOnFocus: true };

function displayTime(value?: string | null) {
  return value ? fDateTime(value, 'DD MMM YYYY h:mm:ss a') ?? '—' : '—';
}

export function NotificationDeliveryDetails({ identity, operationId, source }: {
  identity: StudentNotificationOwner;
  operationId: string;
  source?: AcademicNotificationSource;
}) {
  const query = useStudentNotificationOperationQuery({ ...identity, operationId }, { ...refresh, skip: Boolean(source) });
  const operation = query.currentData;
  const details = source ?? operation;

  return (
    <>
      <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center" justifyContent="space-between" sx={{ px: 1 }}>
        <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
          <Typography variant="subtitle1" component="h2">
            {details ? studentNotificationEventLabel(details.eventKey) : 'Delivery Details'}
          </Typography>
          {operation && !query.isError && <Label>{operationStatusLabels[operation.status] ?? 'Unknown'}</Label>}
        </Stack>
        <Button size="small" variant="outlined" color="inherit" component={RouterLink}
          href={studentNotificationHref('history')}>Recent deliveries</Button>
      </Stack>
      {operation && !query.isError && (operation.deliveries?.length > 0 || operation.excludedBeforeDispatch > 0) && (
        <Stack direction="row" gap={1} flexWrap="wrap" aria-label="Delivery totals" sx={{ px: 1 }}>
          {operation.deliveries?.map(({ channel, status, count }) => (
            <Label key={`${channel}:${status}`}>{dispatchStatusLabels[status] ?? 'Unknown'} · {count}</Label>
          ))}
          {operation.excludedBeforeDispatch > 0 && <Label>Excluded before delivery · {operation.excludedBeforeDispatch}</Label>}
        </Stack>
      )}
      {!source && query.isError ? (
        <Alert severity="error" sx={{ mx: 1 }} action={<Button size="small" onClick={query.refetch}>Retry</Button>}>
          This delivery could not be loaded. Check your access to the related record.
        </Alert>
      ) : details ? (
        <DeliveryAttempts identity={identity} operationId={operationId} source={details} />
      ) : (
        <Skeleton role="status" aria-label="Loading delivery details" variant="rounded" height={70} sx={{ mx: 1 }} />
      )}
    </>
  );
}

function DeliveryAttempts({ identity, operationId, source }: {
  identity: StudentNotificationOwner;
  operationId: string;
  source: AcademicNotificationSource;
}) {
  const [pagination, setPagination] = useState({ page: 1, size: 10 });
  const { sourceType, sourceId, eventKey } = source;
  const query = useStudentNotificationHistoryQuery({
    ...identity, operationId, sourceType, sourceId, eventKey,
    skipCount: (pagination.page - 1) * pagination.size, maxResultCount: pagination.size,
  }, refresh);

  return (
    <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
      <CustomizableTable tableId="student-notification-delivery-attempts" tableTitle="Student notification delivery attempts"
        columns={columns} data={(query.currentData?.items ?? []).map((item, index) => ({
          id: item.attemptId ?? item.dispatchId ?? `${item.operationId}-${index}`,
          recipient: studentNotificationRecipientLabel(item.recipientKind),
          channel: item.channel == null ? '—' : 'In-app',
          status: dispatchStatusLabels[item.status] ?? 'Unknown',
          recordedAt: displayTime(item.recordedAt),
          deliveredAt: displayTime(item.deliveredAt),
          readAt: displayTime(item.readAt),
          reason: deliveryReason(item.reasonCode),
        }))}
        isSearch={false} showExport={false}
        isLoading={!query.currentData && query.isFetching} isRefreshing={Boolean(query.currentData) && query.isFetching}
        error={query.error} onRetry={query.refetch} noDataText="No delivery attempts to show."
        serverSidePagination totalCount={query.currentData?.totalCount ?? 0} maxServerRowsPerPage={100}
        page={pagination.page - 1} rowsPerPage={pagination.size}
        onServerPagination={(page, size) => setPagination({ page, size })}
        wrapperProps={{ sx: { height: 1, minHeight: 0 } }} tableContainerProps={{ sx: { height: 1, minHeight: 0 } }}
      />
    </Box>
  );
}
