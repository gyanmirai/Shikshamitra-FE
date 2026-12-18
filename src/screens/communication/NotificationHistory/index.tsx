'use client';

import type { RootState } from 'src/redux/store';
import type { LabelColor } from 'src/components/label';
import type { CommunicationDeliveryHistoryQuery } from 'src/redux/communication/communicationTypes';

import dayjs from 'dayjs';
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { skipToken } from '@reduxjs/toolkit/query';
import CustomDialog from 'src/components/customDialog';
import CustomSelect from 'src/components/custom-select';
import { useRouter, useSearchParams } from 'next/navigation';
import ThreeDotsActions from 'src/components/three-dots-actions';
import CustomizableTable from 'src/components/customizabaleTable';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { communicationPaths } from 'src/constants/comminication-menu';
import { Box, Chip, Alert, Stack, Button, Typography } from '@mui/material';
import { channelLabel } from 'src/redux/communication/communicationMappers';
import { useGetNotificationHistoryQuery } from 'src/redux/communication/notification/notificationHistoryApi';
import {
  DeliveryStatus,
  DeliveryStatusColor,
  DeliveryStatusOptions,
} from 'src/enums/notification-delivery-status';
import {
  CommunicationChannelType,
  CommunicationDeliveryStatus,
  CommunicationDeliveryOutcome,
} from 'src/redux/communication/communicationTypes';

import NotificationCard from './NotificationCardHistory';
import { formatDeliveryPeriod } from '../dashboard/delivery-performance-utils';
import { CommunicationListFilters } from '../components/CommunicationListControls';

import type { INotification } from './type';

const outcomeOptions = [
  { value: 'all', label: 'All outcomes' },
  { value: CommunicationDeliveryOutcome.Confirmed, label: 'Confirmed delivered' },
  { value: CommunicationDeliveryOutcome.Exception, label: 'Delivery exceptions' },
  { value: CommunicationDeliveryOutcome.Unconfirmed, label: 'Other / unconfirmed' },
];
const channelOptions = [
  { value: 'all', label: 'All channels' },
  ...Object.values(CommunicationChannelType)
    .filter((value): value is CommunicationChannelType => typeof value === 'number')
    .map((value) => ({ value, label: channelLabel(value) })),
];
const statusOptions = [{ value: 'all', label: 'All statuses' }, ...DeliveryStatusOptions];

function readNumericOption<T extends number>(
  value: string | null,
  values: number[]
): T | undefined {
  if (value === null || value === '') return undefined;
  const numeric = Number(value);
  return values.includes(numeric) ? (numeric as T) : undefined;
}

function readDate(value: string | null): string | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  return dayjs(value).format('YYYY-MM-DD') === value ? value : undefined;
}

function NotificationHistoryWorkspace({ academicYearId }: { academicYearId?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pagination, setPagination] = useState({ page: 0, pageSize: 25 });
  const [search, setSearch] = useState('');
  const [selectedNotification, setSelectedNotification] = useState<INotification | null>(null);

  const fromDate = readDate(searchParams.get('fromDate'));
  const toDate = readDate(searchParams.get('toDate'));
  const hasPeriod = Boolean(fromDate && toDate && fromDate <= toDate);
  const outcome = readNumericOption<CommunicationDeliveryOutcome>(searchParams.get('outcome'), [
    CommunicationDeliveryOutcome.Confirmed,
    CommunicationDeliveryOutcome.Exception,
    CommunicationDeliveryOutcome.Unconfirmed,
  ]);
  const channel = readNumericOption<CommunicationChannelType>(
    searchParams.get('channel'),
    channelOptions.flatMap((item) => (typeof item.value === 'number' ? [item.value] : []))
  );
  const status = readNumericOption<CommunicationDeliveryStatus>(
    searchParams.get('status'),
    DeliveryStatusOptions.map((item) => item.value)
  );
  const query: CommunicationDeliveryHistoryQuery | typeof skipToken = academicYearId
    ? {
        academicYearId,
        search: search || undefined,
        fromDate: hasPeriod ? fromDate : undefined,
        toDate: hasPeriod ? toDate : undefined,
        outcome,
        channel,
        status,
        skipCount: pagination.page * pagination.pageSize,
        maxResultCount: pagination.pageSize,
      }
    : skipToken;
  const { currentData, data, isFetching, isError, error, refetch } =
    useGetNotificationHistoryQuery(query);

  const updateFilter = (key: string, value: string | number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value === 'all') params.delete(key);
    else params.set(key, String(value));
    router.replace(`${communicationPaths.history}?${params.toString()}`, { scroll: false });
  };
  const clearPeriod = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete('fromDate');
    params.delete('toDate');
    router.replace(`${communicationPaths.history}?${params.toString()}`, { scroll: false });
  };

  return (
    <Stack sx={{ height: 1, minHeight: 0, minWidth: 0 }} spacing={1}>
      <CustomBreadcrumbs
        heading="Notification History"
        description="Review delivery attempts, their current status and communication details."
        links={[
          { name: 'Communication', href: communicationPaths.dashboard },
          { name: 'Notification History' },
        ]}
        sx={{ px: 1 }}
      />
      {!academicYearId ? (
        <Alert severity="info">
          Select an academic year in the school header to view notification history.
        </Alert>
      ) : (
        <>
          <CommunicationListFilters label="Delivery history filters">
            <CustomSelect
              label="Outcome"
              multiple={false}
              size="small"
              value={outcome ?? 'all'}
              options={outcomeOptions}
              onChange={(value) => updateFilter('outcome', value as string | number)}
              formControlProps={{ sx: { minWidth: 175 } }}
            />
            <CustomSelect
              label="Channel"
              multiple={false}
              size="small"
              value={channel ?? 'all'}
              options={channelOptions}
              onChange={(value) => updateFilter('channel', value as string | number)}
              formControlProps={{ sx: { minWidth: 150 } }}
            />
            <CustomSelect
              label="Status"
              multiple={false}
              size="small"
              value={status ?? 'all'}
              options={statusOptions}
              onChange={(value) => updateFilter('status', value as string | number)}
              formControlProps={{ sx: { minWidth: 150 } }}
            />
            {hasPeriod && fromDate && toDate && (
              <Chip
                size="small"
                label={`Attempt date ${formatDeliveryPeriod({ fromDate, toDate })}`}
                onDelete={clearPeriod}
                sx={{ alignSelf: 'center', maxWidth: '100%' }}
              />
            )}
          </CommunicationListFilters>

          <CustomizableTable
            tableId="communication-delivery-history"
            tableTitle="Notification History"
            wrapperProps={{ sx: { flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' } }}
            tableContainerProps={{ sx: { height: 1 } }}
            isLoading={isFetching && !currentData}
            isRefreshing={isFetching && Boolean(currentData)}
            error={isError ? error : undefined}
            onRetry={refetch}
            noDataText="No delivery attempts found"
            columns={[
              {
                id: 'dateTime',
                label: 'Attempt created',
                align: 'left',
                isSort: false,
                isFilter: false,
                minWidth: 145,
                render: (value) => (
                  <Typography variant="body2">
                    {value ? dayjs(value).format('DD-MM-YYYY hh:mm A') : 'Unavailable'}
                  </Typography>
                ),
              },
              {
                id: 'title',
                label: 'Campaign',
                align: 'left',
                isSort: false,
                isFilter: false,
                rowHeader: true,
              },
              { id: 'sentBy', label: 'Provider', align: 'left', isSort: false, isFilter: false },
              {
                id: 'channels',
                label: 'Channel',
                align: 'left',
                isSort: false,
                isFilter: false,
                render: (value) => (
                  <Typography variant="body2">
                    {Array.isArray(value) ? value.join(', ') : value}
                  </Typography>
                ),
              },
              {
                id: 'status',
                label: 'Status',
                align: 'left',
                isSort: false,
                isFilter: false,
                sticky: true,
                render: (value) => (
                  <Label
                    variant="soft"
                    color={
                      (DeliveryStatusColor[value as DeliveryStatus] ?? 'default') as LabelColor
                    }
                  >
                    {DeliveryStatusOptions.find((item) => item.value === value)?.label ??
                      'Unavailable'}
                  </Label>
                ),
              },
              {
                id: 'action',
                label: 'Action',
                align: 'center',
                isSort: false,
                sticky: true,
                isFilter: false,
                render: (_, row) => (
                  <ThreeDotsActions
                    showThreeDots={false}
                    placement="right-top"
                    showViewIcon
                    handleViewClick={() => setSelectedNotification(row as INotification)}
                  />
                ),
              },
            ]}
            data={currentData?.items ?? []}
            getRowKey={(row) => row.id}
            serverSidePagination
            totalCount={currentData?.totalCount ?? data?.totalCount ?? 0}
            page={pagination.page}
            rowsPerPage={pagination.pageSize}
            rowsPerPageOptions={[10, 25, 50, 100]}
            onServerPagination={(page, pageSize) => setPagination({ page: page - 1, pageSize })}
            serverSideSearch
            defaultSearchTerm={search}
            searchFieldProps={{
              placeholder: 'Search campaign ID, provider or destination',
              inputProps: { maxLength: 200 },
            }}
            onServerSearch={(value) => {
              const nextSearch = value.trim();
              if (nextSearch === search) return;
              setSearch(nextSearch);
              setPagination((current) => ({ ...current, page: 0 }));
            }}
            isFilter={false}
            showExport={false}
            externalFiltersActive={Boolean(
              hasPeriod ||
              search ||
              outcome !== undefined ||
              channel !== undefined ||
              status !== undefined
            )}
            onClearCriteria={() => {
              setSearch('');
              setPagination((current) => ({ ...current, page: 0 }));
              router.replace(communicationPaths.history, { scroll: false });
            }}
            emptyAction={
              <Button component="a" href={communicationPaths.history} size="small">
                Clear filters
              </Button>
            }
          />
        </>
      )}

      <CustomDialog
        title={selectedNotification?.title ?? 'Delivery attempt'}
        open={Boolean(selectedNotification)}
        handleClose={() => setSelectedNotification(null)}
        maxWidth="md"
      >
        <Box>
          <NotificationCard data={selectedNotification} />
        </Box>
      </CustomDialog>
    </Stack>
  );
}

export default function NotificationHistory() {
  const academicYearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const params = useSearchParams();
  return (
    <NotificationHistoryWorkspace
      key={`${academicYearId}:${params.toString()}`}
      academicYearId={academicYearId}
    />
  );
}
