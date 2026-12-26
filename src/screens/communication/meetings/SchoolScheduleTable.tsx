'use client';

import type { CommunicationAcademicScope } from 'src/redux/communication/communicationTypes';
import type { IColumn, IParams, TableExportRequest } from 'src/components/customizabaleTable/types';
import type {
  ScheduleListItem,
  ScheduleListQuery,
  ScheduleState,
  ScheduleDeliveryStatus,
  ScheduleDeliverySelection,
} from 'src/redux/communication/schoolScheduleApi';

import dayjs from 'dayjs';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { Box, Tab, Button, Skeleton, Typography } from '@mui/material';
import { formatStr } from 'src/utils/format-time';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { CustomTabs } from 'src/components/custom-tabs';
import CustomizableTable from 'src/components/customizabaleTable';
import { exportTable } from 'src/components/customizabaleTable/table-export';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { TableRefreshIndicatorContext } from 'src/components/customizabaleTable/refresh-indicator-context';
import {
  useGetSchoolSchedulesQuery,
  useLazyGetSchoolSchedulesQuery,
} from 'src/redux/communication/schoolScheduleApi';

import {
  CommunicationAcademicFilters,
  CommunicationCreateButton,
  CommunicationListFilters,
  CommunicationStatusTabs,
} from '../components/CommunicationListControls';
import { ANNOUNCEMENT_TIME_ZONE } from '../announcement/announcementDateTime';
import { scheduleStatusColors } from './schedulePresentation';
import { scheduleActions, canEditSchedule, canUploadEventPhotos } from './scheduleActions';
import ScheduleDeliveryDialog from './ScheduleDeliveryDialog';

import type { ScheduleActionHandler } from './scheduleActions';
import type { ScheduleCalendarNavigation } from './SchoolScheduleCalendar';

const statusValues = Object.keys(scheduleStatusColors) as ScheduleState[];
export type ScheduleViewMode = 'list' | 'calendar';

const SchoolScheduleCalendar = dynamic(() => import('./SchoolScheduleCalendar'), {
  ssr: false,
  loading: () => <Skeleton variant="rounded" sx={{ flex: 1, minHeight: 240 }} />,
});

function scheduleAudience(item: ScheduleListItem) {
  if (item.groupNames?.length) return item.groupNames.join(', ');
  if (item.invitees == null) return '—';
  return `${item.invitees} invitee${item.invitees === 1 ? '' : 's'}`;
}

function displayDate(item: ScheduleListItem, field: 'start' | 'end') {
  const date = item.date?.[field];
  if (!date) return '—';
  const instant = dayjs(date);
  const displayInstant =
    item.allDay && field === 'end' ? instant.subtract(1, 'millisecond') : instant;
  return displayInstant
    .tz(item.timeZone || ANNOUNCEMENT_TIME_ZONE)
    .format(item.allDay ? formatStr.split.date : formatStr.split.dateTime);
}

export default function SchoolScheduleTable({
  academicYearId,
  status,
  initialStatus,
  onStatusChange,
  canManage,
  onCreate,
  onOpen,
  onRecordAction,
  loadingPhotoId,
  scope,
  onScopeChange,
  viewMode,
  onViewChange,
  calendarInitialDate,
}: {
  academicYearId?: string;
  status: ScheduleState;
  initialStatus: ScheduleState;
  onStatusChange: (status: ScheduleState) => void;
  canManage: boolean;
  onCreate: () => void;
  onOpen: (id: string, occurrenceKey?: string) => void;
  onRecordAction: ScheduleActionHandler;
  loadingPhotoId?: string;
  scope: CommunicationAcademicScope;
  onScopeChange: (scope: CommunicationAcademicScope) => void;
  viewMode: ScheduleViewMode;
  onViewChange: (view: ScheduleViewMode) => void;
  calendarInitialDate?: string;
}) {
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [status]);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<IParams['filters']>([]);
  const [sort, setSort] = useState<{ column: string; direction: 'asc' | 'desc' }>();
  const [calendarStatus, setCalendarStatus] = useState<ScheduleState | 'All'>('All');
  const [deliverySelection, setDeliverySelection] = useState<ScheduleDeliverySelection>();
  useEffect(() => setDeliverySelection(undefined), [academicYearId, status]);
  const [calendarNavigation, setCalendarNavigation] = useState<ScheduleCalendarNavigation>();
  const params: ScheduleListQuery | undefined = academicYearId
    ? {
        academicYearId,
        skipCount: page * pageSize,
        maxResultCount: pageSize,
        status,
        scope,
        columnFilters: filters,
        search: search || undefined,
        sort: sort?.column,
        descending: sort?.direction === 'desc',
      }
    : undefined;
  const list = useGetSchoolSchedulesQuery(viewMode === 'list' ? (params ?? skipToken) : skipToken, {
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
    refetchOnReconnect: true,
    pollingInterval: 30_000,
    skipPollingIfUnfocused: true,
  });
  const countCriteria = JSON.stringify([academicYearId, scope, search, filters]);
  const { currentData, fulfilledTimeStamp, isFetching } = list;
  const [countSnapshot, setCountSnapshot] = useState<{
    criteria: string;
    fulfilledAt: number;
    counts: NonNullable<typeof currentData>['counts'];
  }>();
  const recentCounts = countSnapshot?.criteria === countCriteria ? countSnapshot : undefined;
  useEffect(() => {
    if (!currentData || !fulfilledTimeStamp || isFetching) return;
    setCountSnapshot((previous) =>
      previous?.criteria === countCriteria && previous.fulfilledAt > fulfilledTimeStamp
        ? previous
        : { criteria: countCriteria, fulfilledAt: fulfilledTimeStamp, counts: currentData.counts }
    );
  }, [countCriteria, currentData, fulfilledTimeStamp, isFetching]);
  const olderPage = Boolean(recentCounts && (fulfilledTimeStamp ?? 0) < recentCounts.fulfilledAt);
  const activeData = isFetching && olderPage ? undefined : currentData;
  const counts = olderPage ? recentCounts?.counts : (currentData?.counts ?? recentCounts?.counts);
  const visibleRows = activeData?.items ?? [];
  const showDeliveryColumns = status !== 'Draft' && canManage;
  const showSending =
    status !== 'Completed' ||
    Boolean(activeData?.hasSendingDeliveries) ||
    visibleRows.some((row) => (row.sendingCount ?? 0) > 0);
  const deliveryColumns: {
    id: 'sendingCount' | 'sentCount' | 'failedCount';
    label: ScheduleDeliveryStatus;
    color: 'warning' | 'success' | 'error';
  }[] = [
    ...(showSending
      ? [{ id: 'sendingCount' as const, label: 'Sending' as const, color: 'warning' as const }]
      : []),
    { id: 'sentCount', label: 'Sent', color: 'success' },
    { id: 'failedCount', label: 'Failed', color: 'error' },
  ];
  const hasActions = visibleRows.some((row) => canEditSchedule(row) || canUploadEventPhotos(row));
  const [getPage] = useLazyGetSchoolSchedulesQuery();
  const totalCount = activeData?.totalCount;
  const lastPage = Math.max(0, Math.ceil((totalCount ?? 0) / pageSize) - 1);
  useEffect(() => {
    if (totalCount !== undefined && page > lastPage) setPage(lastPage);
  }, [totalCount, page, lastPage]);

  const columns: IColumn[] = [
    {
      id: 'title',
      label: 'Meeting or event',
      rowHeader: true,
      sticky: true,
      stickyPosition: 'left',
      stickyOnMobile: false,
      isFilter: true,
      filterType: 'string',
      isSort: true,
      render: (value, row) => (
        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
            {value}
          </Typography>
          {row.recurring && <Label color="info">Repeats</Label>}
        </Box>
      ),
    },
    {
      id: 'kind',
      label: 'Type',
      isSort: true,
      isFilter: true,
      filterType: 'enum',
      enumOptions: ['Meeting', 'Event'].map((value) => ({ label: value, value })),
    },
    {
      id: 'audience',
      label: 'Audience',
      isFilter: true,
      filterType: 'string',
      isSort: true,
      render: (_, row) => scheduleAudience(row as ScheduleListItem),
      exportValue: (_, row) => scheduleAudience(row as ScheduleListItem),
    },
    {
      id: 'start',
      isFilter: true,
      filterType: 'dateTime',
      label: 'Start date and time',
      isSort: true,
      render: (_, row) => displayDate(row as ScheduleListItem, 'start'),
      exportValue: (_, row) => displayDate(row as ScheduleListItem, 'start'),
    },
    {
      id: 'end',
      isFilter: true,
      filterType: 'dateTime',
      label: 'End date and time',
      isSort: true,
      render: (_, row) => displayDate(row as ScheduleListItem, 'end'),
      exportValue: (_, row) => displayDate(row as ScheduleListItem, 'end'),
    },
    {
      id: 'location',
      label: 'Location',
      isSort: true,
      isFilter: true,
      filterType: 'string',
      render: (value) => value || '—',
    },
    ...(showDeliveryColumns
      ? deliveryColumns.map(({ id, label, color }): IColumn => ({
          id,
          label,
          align: 'right',
          valueType: 'number',
          minWidth: 85,
          isFilter: false,
          isSort: false,
          disableRowAction: true,
          render: (value, row) =>
            value == null ? (
              '—'
            ) : (
              <Button
                type="button"
                size="small"
                color={color}
                disabled={!value || !row.canManage}
                aria-label={`View ${value} ${label.toLowerCase()} deliveries for ${row.title}`}
                onClick={(event) => {
                  event.stopPropagation();
                  setDeliverySelection({ schedule: row as ScheduleListItem, status: label });
                }}
                sx={{ minWidth: 32, px: 0.5, fontWeight: 600 }}
              >
                {value}
              </Button>
            ),
        }))
      : []),
    {
      id: 'state',
      isFilter: true,
      filterType: 'enum',
      enumOptions: statusValues.map((value) => ({ label: value, value })),
      label: 'Status',
      isSort: true,
      align: 'left',
      sticky: true,
      stickyPosition: 'right',
      render: (value: ScheduleState) => <Label color={scheduleStatusColors[value]}>{value}</Label>,
    },
    {
      id: 'actions',
      label: 'Actions',
      align: 'left',
      minWidth: 112,
      isSort: false,
      isFilter: false,
      sticky: true,
      stickyPosition: 'right',
      disableRowAction: true,
      excludeFromExport: true,
      render: (_, row) => {
        const item = row as ScheduleListItem;
        return (
          <AdaptiveThreeDotsActions
            actions={scheduleActions(item, onRecordAction, loadingPhotoId)}
            moreLabel={`More actions for ${item.title}`}
          />
        );
      },
    },
  ];
  const exportMatching = async (request: TableExportRequest) => {
    if (!params) return;
    const rows: ScheduleListItem[] = [];
    const sorts = request.sorts[0];
    const query = {
      ...params,
      search: request.searchTerm.trim() || undefined,
      columnFilters: request.filters,
      sort: sorts?.column,
      descending: sorts?.direction === 'desc',
      maxResultCount: 100,
    };
    let total = 0;
    do {
      request.signal?.throwIfAborted();
      const pageRequest = getPage({ ...query, skipCount: rows.length });
      const cancelPage = () => pageRequest.abort();
      request.signal?.addEventListener('abort', cancelPage, { once: true });
      // Each offset depends on the rows returned by the preceding request.
      // eslint-disable-next-line no-await-in-loop
      const current = await pageRequest.unwrap().finally(() => {
        request.signal?.removeEventListener('abort', cancelPage);
      });
      if (current.items.length === 0) break;
      rows.push(...current.items);
      total = current.totalCount;
    } while (rows.length < total);
    request.signal?.throwIfAborted();
    await exportTable({
      format: request.format,
      columns: request.columns,
      columnVisibility: {},
      rows,
      tableTitle: 'Meetings and events',
    });
  };
  return (
    <Box
      sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, minWidth: 0, gap: 1 }}
    >
      <CommunicationListFilters
        label="Meeting and event filters"
        action={
          <CustomTabs
            aria-label="Meetings and events view"
            value={viewMode}
            onChange={(_, value: ScheduleViewMode) => onViewChange(value)}
            variant="scrollable"
            scrollButtons="auto"
            slotProps={{ scroller: { p: 0 } }}
            sx={{ minWidth: 0, maxWidth: '100%' }}
          >
            <Tab
              value="list"
              label="List View"
              icon={<Iconify icon="mdi:format-list-bulleted" width={18} />}
            />
            <Tab
              value="calendar"
              label="Calendar View"
              icon={<Iconify icon="mdi:calendar-today-outline" width={18} />}
            />
          </CustomTabs>
        }
      >
        <CommunicationAcademicFilters
          academicYearId={academicYearId}
          scope={scope}
          onChange={(nextScope) => {
            onScopeChange(nextScope);
            setPage(0);
          }}
        />
      </CommunicationListFilters>
      {viewMode === 'calendar' && (
        <SchoolScheduleCalendar
          academicYearId={academicYearId}
          initialDate={calendarInitialDate}
          navigation={calendarNavigation}
          onNavigation={setCalendarNavigation}
          scope={scope}
          status={calendarStatus}
          onStatusChange={setCalendarStatus}
          onClearFilters={() => {
            onScopeChange({});
            setCalendarStatus('All');
            setPage(0);
          }}
          canManage={canManage}
          onCreate={onCreate}
          onOpen={onOpen}
          onRecordAction={onRecordAction}
          loadingPhotoId={loadingPhotoId}
        />
      )}
      <Box
        sx={{
          display: viewMode === 'list' ? 'flex' : 'none',
          flex: 1,
          flexDirection: 'column',
          gap: 1,
          minHeight: 0,
          minWidth: 0,
        }}
      >
        <CommunicationStatusTabs
          label="Meeting and event status"
          loadingCounts={isFetching && !counts}
          value={status}
          onChange={(value) => {
            onStatusChange(value);
            setPage(0);
          }}
          options={statusValues.map((value) => ({
            value,
            label: value,
            color: scheduleStatusColors[value],
            count: counts ? (counts[value] ?? 0) : undefined,
          }))}
        />
        {/* Keep same-scope rows interactive when focus or polling refreshes the schedule list. */}
        <TableRefreshIndicatorContext.Provider value="none">
          <CustomizableTable
            tableId="school-schedule-table"
            tableTitle="Meetings and events"
            wrapperProps={{ sx: { flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' } }}
            tableContainerProps={{ sx: { height: 1 } }}
            searchFieldProps={{
              placeholder: 'Search',
              inputProps: { 'aria-label': 'Search meetings and events', maxLength: 120 },
            }}
            columns={hasActions ? columns : columns.filter((column) => column.id !== 'actions')}
            data={visibleRows}
            isLoading={isFetching && !activeData}
            isRefreshing={isFetching && Boolean(activeData)}
            error={list.error}
            onRetry={academicYearId ? () => list.refetch() : undefined}
            noDataText={academicYearId ? 'No meetings or events found' : 'Select an academic year'}
            emptyAction={
              canManage ? (
                <CommunicationCreateButton label="Meeting/Event" onClick={onCreate} />
              ) : undefined
            }
            externalFiltersActive={status !== initialStatus || Boolean(scope.boardId)}
            onClearCriteria={() => {
              onScopeChange({});
              onStatusChange(initialStatus);
              setSearch('');
              setPage(0);
            }}
            exportScope="all"
            onExport={exportMatching}
            getRowKey={(row) => row.id}
            getRowAction={(row) => ({
              label: `View ${row.title}`,
              onClick: () => onOpen(row.id, row.state === 'Completed' ? row.date?.key : undefined),
            })}
            serverSidePagination
            serverSideFilter
            filters={filters}
            onServerFilter={(next) => {
              setFilters(next);
              setPage(0);
            }}
            serverSideSearch
            serverSideSort
            serverSideSortMode="single"
            totalCount={totalCount ?? 0}
            page={totalCount === undefined ? page : Math.min(page, lastPage)}
            rowsPerPage={pageSize}
            rowsPerPageOptions={[10, 25, 50, 100]}
            onServerPagination={(nextPage, nextSize) => {
              setPage(nextPage - 1);
              setPageSize(nextSize);
            }}
            onServerSearch={(value) => {
              setSearch(value.trim());
              setPage(0);
            }}
            onServerSort={(_, sorting) => {
              setSort(sorting[0]);
              setPage(0);
            }}
          />
        </TableRefreshIndicatorContext.Provider>
      </Box>
      {deliverySelection && academicYearId && (
        <ScheduleDeliveryDialog
          key={`${deliverySelection.schedule.id}-${deliverySelection.status}`}
          selection={deliverySelection}
          academicYearId={academicYearId}
          onClose={() => setDeliverySelection(undefined)}
        />
      )}
    </Box>
  );
}
