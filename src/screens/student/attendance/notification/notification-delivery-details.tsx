import type { IColumn } from 'src/components/customizabaleTable/types';
import type { StudentNotificationOwner } from 'src/redux/student/notifications/request-context';
import type { AcademicNotificationSource } from 'src/redux/academic-notifications/delivery-types';

import { useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { fDateTime } from 'src/utils/format-time';
import { RouterLink } from 'src/routes/components';
import { DetailSection } from 'src/components/detail-view';
import CustomizableTable from 'src/components/customizabaleTable';
import { Box, Stack, Alert, Button, Skeleton, Typography } from '@mui/material';
import { AcademicDispatchStatus } from 'src/redux/academic-notifications/delivery-types';
import { CommunicationCampaignStatus } from 'src/redux/communication/communicationTypes';
import { deliveryReason, dispatchStatusLabels, operationStatusLabels } from 'src/redux/academic-notifications/delivery-adapters';
import { useStudentNotificationHistoryQuery, useStudentNotificationOperationQuery } from 'src/redux/student/notifications/delivery-api';

import { studentNotificationEventLabel, studentNotificationRecipientLabel } from './notification-events';

const dispatchTones = {
  [AcademicDispatchStatus.Pending]: 'default',
  [AcademicDispatchStatus.Processing]: 'info',
  [AcademicDispatchStatus.ProviderAccepted]: 'info',
  [AcademicDispatchStatus.Delivered]: 'success',
  [AcademicDispatchStatus.Read]: 'success',
  [AcademicDispatchStatus.Failed]: 'error',
  [AcademicDispatchStatus.Skipped]: 'default',
  [AcademicDispatchStatus.UnknownAcceptance]: 'warning',
} as const;

function operationTone(status: CommunicationCampaignStatus) {
  if (status === CommunicationCampaignStatus.Failed) return 'error';
  if (status === CommunicationCampaignStatus.PartiallyFailed) return 'warning';
  if (status === CommunicationCampaignStatus.Sent) return 'success';
  if (status === CommunicationCampaignStatus.Sending) return 'info';
  return 'default';
}

const columns: IColumn[] = [
  { id: 'recipient', label: 'Recipient', minWidth: 145, rowHeader: true, isFilter: false, isSort: false },
  { id: 'channel', label: 'Channel', minWidth: 100, isFilter: false, isSort: false },
  { id: 'status', label: 'Delivery status', minWidth: 126, isFilter: false, isSort: false,
    render: (value, row) => <Label color={dispatchTones[row.statusCode as AcademicDispatchStatus] ?? 'default'}>{value}</Label> },
  { id: 'recordedAt', label: 'Recorded', minWidth: 160, isFilter: false, isSort: false },
  { id: 'deliveredAt', label: 'Delivered', minWidth: 160, isFilter: false, isSort: false },
  { id: 'readAt', label: 'Read', minWidth: 160, isFilter: false, isSort: false },
  { id: 'reason', label: 'Reason', minWidth: 150, isFilter: false, isSort: false },
];

const refresh = { refetchOnMountOrArgChange: true, refetchOnFocus: true };

function displayTime(value?: string | null) {
  return value ? fDateTime(value, 'DD MMM YYYY h:mm:ss a') ?? '—' : '—';
}

export function NotificationDeliveryDetails({ identity, operationId, source, backHref }: {
  identity: StudentNotificationOwner;
  operationId: string;
  source?: AcademicNotificationSource;
  backHref: string;
}) {
  const query = useStudentNotificationOperationQuery({ ...identity, operationId }, { ...refresh, skip: Boolean(source) });
  const operation = query.currentData;
  const details = source ?? operation;

  return (
    <>
      <DetailSection title={details ? studentNotificationEventLabel(details.eventKey) : 'Delivery Details'}
        icon={GlobalIcons.history} helpText="Review the recorded status and delivery attempts for this notification."
        contentSpacing={1} sx={{ flexShrink: 0 }}
        action={<Button size="small" variant="outlined" color="inherit" component={RouterLink} href={backHref}
          startIcon={<Iconify icon={GlobalIcons.back} width={16} />}>Back to delivery history</Button>}>
        {operation && !query.isError && (
          <Stack gap={1}>
            <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
              <Label color={operationTone(operation.status)}>{operationStatusLabels[operation.status] ?? 'Unknown'}</Label>
              <Typography variant="body2" color="text.secondary">Created {displayTime(operation.createdAt)}</Typography>
            </Stack>
            {(operation.deliveries?.length > 0 || operation.excludedBeforeDispatch > 0) && (
              <Stack direction="row" gap={1} flexWrap="wrap" aria-label="Delivery totals">
                {operation.deliveries?.map(({ channel, status, count }) => (
                  <Label color={dispatchTones[status]} key={`${channel}:${status}`}>{dispatchStatusLabels[status] ?? 'Unknown'} · {count}</Label>
                ))}
                {operation.excludedBeforeDispatch > 0 && <Label>Excluded before delivery · {operation.excludedBeforeDispatch}</Label>}
              </Stack>
            )}
          </Stack>
        )}
      </DetailSection>
      {!source && query.isError ? (
        <Alert severity="error" action={<Button size="small" variant="outlined" color="inherit" onClick={query.refetch}>Retry</Button>}>
          This delivery could not be loaded. Check your access to the related record.
        </Alert>
      ) : details ? (
        <DeliveryAttempts identity={identity} operationId={operationId} source={details} />
      ) : (
        <Skeleton role="status" aria-label="Loading delivery details" variant="rounded" sx={{ flex: 1, minHeight: 160 }} />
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
          statusCode: item.status,
          recordedAt: displayTime(item.recordedAt),
          deliveredAt: displayTime(item.deliveredAt),
          readAt: displayTime(item.readAt),
          reason: deliveryReason(item.reasonCode),
        }))}
        isSearch={false} showExport={false}
        isLoading={!query.currentData && query.isFetching} isRefreshing={Boolean(query.currentData) && query.isFetching}
        error={query.error} onRetry={query.refetch} noDataText="No delivery attempts to show."
        isPagination={query.currentData?.totalCount !== 0} serverSidePagination totalCount={query.currentData?.totalCount} maxServerRowsPerPage={100}
        page={pagination.page - 1} rowsPerPage={pagination.size}
        onServerPagination={(page, size) => setPagination({ page, size })}
        wrapperProps={{ sx: { height: 1, minHeight: 0 } }} tableContainerProps={{ sx: { height: 1, minHeight: 0 } }}
      />
    </Box>
  );
}
