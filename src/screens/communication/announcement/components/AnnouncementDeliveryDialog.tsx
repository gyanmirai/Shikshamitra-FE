import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  AnnouncementDeliverySelection,
  AnnouncementDeliveryRow,
} from 'src/redux/communication/announcement/schoolWiseAnnouncement';

import { useEffect, useState } from 'react';
import { Box, Button, DialogActions } from '@mui/material';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import CustomDialog from 'src/components/customDialog';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import CustomizableTable from 'src/components/customizabaleTable';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { channelLabel } from 'src/redux/communication/communicationMappers';
import {
  useGetAnnouncementDeliveriesQuery,
  useRetryAnnouncementDeliveriesMutation,
} from 'src/redux/communication/announcement/schoolWiseAnnouncement';

import { formatAnnouncementDateTime } from '../announcementDateTime';

type Props = {
  selection: AnnouncementDeliverySelection;
  academicYearId: string;
  canPublish: boolean;
  onClose: () => void;
};

export default function AnnouncementDeliveryDialog({
  selection,
  academicYearId,
  canPublish,
  onClose,
}: Props) {
  const { announcement, status } = selection;
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [confirmAll, setConfirmAll] = useState(false);
  const [retryDeliveries, { isLoading: retrying }] = useRetryAnnouncementDeliveriesMutation();
  const { currentData, data, isFetching, error, refetch } = useGetAnnouncementDeliveriesQuery(
    {
      id: announcement.id,
      academicYearId,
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

  const canRetry = canPublish && announcement.canManage !== false && status === 'Failed';
  const retry = async (attemptId?: string) => {
    if (retrying) return;
    try {
      const count = await retryDeliveries({
        id: announcement.id,
        academicYearId,
        attemptId,
      }).unwrap();
      if (count)
        shikshaMitraToast.success({
          message: `${count} delivery retr${count === 1 ? 'y' : 'ies'} requested`,
        });
      else shikshaMitraToast.info({ message: 'No eligible failed deliveries to retry.' });
      if (page !== 0) setPage(0);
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
    { id: 'recipientType', label: 'Audience type', minWidth: 110 },
    {
      id: 'classDivision',
      label: 'Class / division',
      minWidth: 125,
      render: (_, row) => [row.className, row.divisionName].filter(Boolean).join(' / ') || '—',
    },
    { id: 'channel', label: 'Channel', render: (value) => channelLabel(value), minWidth: 100 },
  ];
  if (status === 'Sent') {
    columns.push({
      id: 'sentAt',
      label: 'Sent at',
      minWidth: 150,
      render: (value) => formatAnnouncementDateTime(value ?? null),
    });
  }
  if (status === 'Sending') {
    columns.push({
      id: 'status',
      label: 'Status',
      sticky: true,
      stickyPosition: 'right',
      render: () => <Label color="warning">Sending</Label>,
    });
  }
  if (status === 'Failed') {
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
        minWidth: 85,
        isSort: false,
        excludeFromExport: true,
        render: (_, row) => {
          const attempt = row as AnnouncementDeliveryRow;
          return (
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              startIcon={<Iconify icon={GlobalIcons.refresh} width={18} />}
              disabled={retrying || !attempt.canRetry}
              aria-label={`Retry delivery to ${attempt.recipientName} via ${channelLabel(attempt.channel)}`}
              onClick={() => retry(attempt.id)}
            >
              Retry
            </Button>
          );
        },
      });
  }
  const initialCount =
    status === 'Sending'
      ? announcement.sendingCount
      : status === 'Sent'
        ? announcement.sentCount
        : announcement.failedCount;
  const titleCount = search ? undefined : (total ?? initialCount);

  return (
    <>
      <CustomDialog
        open
        title={`${status} Audience${titleCount === undefined ? '' : ` (${titleCount})`}`}
        titleInfo={`Delivery attempts for ${announcement.title}. Each recipient-channel combination is counted separately.`}
        maxWidth="lg"
        fullWidth
        paperProps={{
          sx: { height: '100%', '& > [data-dialog-body]': { maxHeight: '100% !important' } },
        }}
        hasForm={false}
        guardUnsavedChanges={false}
        disableClose={retrying}
        handleClose={onClose}
        bodyId="announcement-delivery-dialog"
      >
        <Box sx={{ display: 'flex', flex: 1, minHeight: 0, minWidth: 0, p: 2, overflow: 'hidden' }}>
          <CustomizableTable
            tableId={`announcement-deliveries-${status.toLowerCase()}`}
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
            toolbarFilters={
              canRetry && (
                <Button
                  size="small"
                  variant="contained"
                  color="inherit"
                  startIcon={<Iconify icon={GlobalIcons.refresh} width={18} />}
                  disabled={retrying || !currentData?.retryableCount}
                  onClick={() => setConfirmAll(true)}
                  sx={{ ml: 'auto' }}
                >
                  {retrying ? 'Retrying…' : 'Retry all'}
                </Button>
              )
            }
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
            startIcon={<Iconify icon={GlobalIcons.cancel} width={18} />}
            disabled={retrying}
            onClick={onClose}
          >
            Close
          </Button>
        </DialogActions>
      </CustomDialog>
      <ConfirmDialog
        open={confirmAll}
        title="Retry Failed Deliveries"
        content={`Retry all eligible failed deliveries for ${announcement.title}, including any outside the current search?`}
        icon="warning"
        disableCancel={retrying}
        onClose={() => setConfirmAll(false)}
        action={
          <Button
            size="small"
            variant="contained"
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.refresh} width={18} />}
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
