import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  ScheduleDeliveryRow,
  ScheduleDeliverySelection,
} from 'src/redux/communication/schoolScheduleApi';

import dayjs from 'dayjs';
import { useEffect, useState } from 'react';
import { Box, Button, DialogActions } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import CustomDialog from 'src/components/customDialog';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import CustomizableTable from 'src/components/customizabaleTable';
import { formatStr } from 'src/utils/format-time';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { channelLabel } from 'src/redux/communication/communicationMappers';
import {
  useGetScheduleDeliveriesQuery,
  useRetryScheduleDeliveriesMutation,
} from 'src/redux/communication/schoolScheduleApi';

export default function ScheduleDeliveryDialog({
  selection,
  academicYearId,
  onClose,
}: {
  selection: ScheduleDeliverySelection;
  academicYearId: string;
  onClose: () => void;
}) {
  const { schedule, status } = selection;
  const occurrenceKey = schedule.deliveryOccurrenceKey ?? schedule.date?.key ?? undefined;
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [confirmAll, setConfirmAll] = useState(false);
  const [retryDeliveries, { isLoading: retrying }] = useRetryScheduleDeliveriesMutation();
  const { currentData, data, isFetching, error, refetch } = useGetScheduleDeliveriesQuery(
    {
      id: schedule.id,
      academicYearId,
      occurrenceKey,
      status,
      search: search || undefined,
      skipCount: page * pageSize,
      maxResultCount: pageSize,
    },
    { pollingInterval: 15_000, skipPollingIfUnfocused: true, refetchOnMountOrArgChange: true }
  );
  const total = currentData?.totalCount;
  useEffect(() => {
    if (total === undefined) return;
    const lastPage = Math.max(0, Math.ceil(total / pageSize) - 1);
    if (page > lastPage) setPage(lastPage);
  }, [total, page, pageSize]);

  const canRetry = schedule.canManage && status === 'Failed';
  const retry = async (attemptId?: string) => {
    if (retrying) return;
    try {
      const count = await retryDeliveries({
        id: schedule.id,
        academicYearId,
        occurrenceKey,
        attemptId,
      }).unwrap();
      if (count)
        shikshaMitraToast.success({
          message: `${count} delivery retr${count === 1 ? 'y' : 'ies'} requested`,
        });
      else shikshaMitraToast.info({ message: 'No eligible failed deliveries to retry.' });
      setPage(0);
    } catch (retryError) {
      shikshaMitraToast.error({
        message: parseApiProblemDetail(retryError).detail || 'Could not retry delivery.',
      });
    }
  };

  const columns: IColumn[] = [
    {
      id: 'recipientName',
      label: 'Recipient name',
      rowHeader: true,
      minWidth: 160,
      sticky: true,
      stickyPosition: 'left',
    },
    { id: 'studentName', label: 'Student name', minWidth: 160, render: (value) => value || '—' },
    { id: 'grNumber', label: 'GR number', minWidth: 100, render: (value) => value || '—' },
    {
      id: 'recipientType',
      label: 'Audience type',
      minWidth: 120,
      render: (value) => (value === 'ParentGuardian' ? 'Parent/Guardian' : value),
    },
    {
      id: 'classDivision',
      label: 'Class / division',
      minWidth: 125,
      render: (_, row) => [row.className, row.divisionName].filter(Boolean).join(' / ') || '—',
    },
    { id: 'channel', label: 'Channel', render: (value) => channelLabel(value), minWidth: 100 },
    {
      id: 'notificationType',
      label: 'Notification type',
      minWidth: 140,
      render: (value) =>
        ({
          Invited: 'Invitation',
          Updated: 'Update',
          Cancelled: 'Cancellation',
          Reminder: 'Reminder',
        })[value as 'Invited' | 'Updated' | 'Cancelled' | 'Reminder'] ?? value,
    },
  ];
  columns.push({
    id: status === 'Sent' ? 'sentAt' : 'lastAttemptAt',
    label: status === 'Sent' ? 'Sent at' : status === 'Sending' ? 'Queued at' : 'Last attempt at',
    minWidth: 150,
    render: (value) =>
      value ? dayjs(value).tz(schedule.timeZone).format(formatStr.split.dateTime) : '—',
  });
  if (status === 'Failed')
    columns.push({
      id: 'failureReason',
      label: 'Failure reason',
      minWidth: 220,
      render: (value) => value || 'Delivery failed',
    });
  if (canRetry)
    columns.push({
      id: 'retry',
      label: 'Actions',
      sticky: true,
      stickyPosition: 'right',
      minWidth: 100,
      isSort: false,
      excludeFromExport: true,
      disableRowAction: true,
      render: (_, row) => {
        const attempt = row as ScheduleDeliveryRow;
        return (
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            startIcon={<Iconify icon="mdi:refresh" />}
            disabled={retrying || !attempt.canRetry}
            aria-label={`Retry delivery to ${attempt.recipientName} via ${channelLabel(attempt.channel)}`}
            onClick={() => retry(attempt.id)}
          >
            Retry
          </Button>
        );
      },
    });
  const initialCount =
    status === 'Sending'
      ? schedule.sendingCount
      : status === 'Sent'
        ? schedule.sentCount
        : schedule.failedCount;
  const titleCount = search ? undefined : (total ?? initialCount);

  return (
    <>
      <CustomDialog
        open
        title={`${status} Audience${titleCount == null ? '' : ` (${titleCount})`}`}
        titleInfo={`Delivery details for ${schedule.title}${occurrenceKey ? ` (${dayjs(occurrenceKey).format(formatStr.split.date)})` : ''}. Each recipient-channel delivery is counted separately.`}
        maxWidth="lg"
        fullWidth
        paperProps={{
          sx: { height: '100%', '& > [data-dialog-body]': { maxHeight: '100% !important' } },
        }}
        hasForm={false}
        guardUnsavedChanges={false}
        disableClose={retrying}
        handleClose={onClose}
        bodyId="schedule-delivery-dialog"
      >
        <Box sx={{ display: 'flex', flex: 1, minHeight: 0, minWidth: 0, p: 2, overflow: 'hidden' }}>
          <CustomizableTable
            tableId={`schedule-deliveries-${status.toLowerCase()}`}
            tableTitle={`${status} Audience`}
            variant="embedded"
            wrapperProps={{ sx: { flex: 1, minHeight: 0 } }}
            tableContainerProps={{ sx: { height: 1 } }}
            columns={columns}
            data={currentData?.items ?? []}
            getRowKey={(row) => row.id}
            isLoading={isFetching && !currentData}
            isRefreshing={isFetching && Boolean(currentData)}
            refreshIndicator="linear"
            error={isFetching ? undefined : error}
            onRetry={refetch}
            isFilter={false}
            showColumns={false}
            showExport={false}
            showFullScreen={false}
            serverSideSearch
            serverSidePagination
            searchFieldProps={{ inputProps: { 'aria-label': 'Search audience' } }}
            defaultSearchTerm={search}
            onServerSearch={(value) => {
              setSearch(value.trim());
              setPage(0);
            }}
            totalCount={total ?? data?.totalCount ?? 0}
            page={page}
            rowsPerPage={pageSize}
            rowsPerPageOptions={[10, 25, 50, 100]}
            onServerPagination={(nextPage, nextSize) => {
              setPage(nextPage - 1);
              setPageSize(nextSize);
            }}
            noDataText={`No ${status.toLowerCase()} deliveries`}
          />
        </Box>
        <DialogActions>
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            disabled={retrying}
            startIcon={<Iconify icon="mdi:close" />}
            onClick={onClose}
          >
            Close
          </Button>
          {canRetry && (
            <Button
              size="small"
              variant="contained"
              color="inherit"
              startIcon={<Iconify icon="mdi:refresh" />}
              disabled={retrying || !currentData?.retryableCount}
              onClick={() => setConfirmAll(true)}
            >
              {retrying ? 'Retrying…' : 'Retry all'}
            </Button>
          )}
        </DialogActions>
      </CustomDialog>
      <ConfirmDialog
        open={confirmAll}
        title="Retry Failed Deliveries"
        icon="warning"
        disableCancel={retrying}
        content={`Retry all eligible failed deliveries for this occurrence of ${schedule.title}, including any outside the current search?`}
        onClose={() => setConfirmAll(false)}
        action={
          <Button
            size="small"
            variant="contained"
            color="inherit"
            startIcon={<Iconify icon="mdi:refresh" />}
            disabled={retrying}
            onClick={async () => {
              await retry();
              setConfirmAll(false);
            }}
          >
            {retrying ? 'Retrying…' : 'Retry all'}
          </Button>
        }
      />
    </>
  );
}
