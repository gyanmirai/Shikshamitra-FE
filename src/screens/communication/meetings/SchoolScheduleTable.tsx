'use client';

import type { CommunicationAcademicScope } from 'src/redux/communication/communicationTypes';
import type { IColumn, IParams, TableExportRequest } from 'src/components/customizabaleTable/types';
import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions';
import type {
  ScheduleListItem,
  ScheduleListQuery,
  ScheduleState,
} from 'src/redux/communication/schoolScheduleApi';

import { useEffect, useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { Box, Typography } from '@mui/material';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import CustomizableTable from 'src/components/customizabaleTable';
import { exportTable } from 'src/components/customizabaleTable/table-export';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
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
import { formatScheduleDate } from './SchoolScheduleForm';
import { scheduleStatusColors } from './schedulePresentation';

const statusValues = Object.keys(scheduleStatusColors) as ScheduleState[];
export type ScheduleRowAction = 'edit' | 'cancel' | 'photos';

function canUploadEventPhotos(item: ScheduleListItem) {
  return item.canManage && item.kind === 'Event' && item.state === 'Completed' && Boolean(item.date);
}

function scheduleAudience(item: ScheduleListItem) {
  if (item.groupNames?.length) return item.groupNames.join(', ');
  if (item.invitees == null) return '—';
  return `${item.invitees} invitee${item.invitees === 1 ? '' : 's'}`;
}

function displayDate(item: ScheduleListItem, field: 'start' | 'end') {
  const date = item.date?.[field];
  if (!date) return '—';
  if (item.allDay) {
    const local = new Date(date);
    if (field === 'end') local.setUTCDate(local.getUTCDate() - 1);
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeZone: item.timeZone,
    }).format(local);
  }
  return formatScheduleDate(date, item.timeZone);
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
  loadingAction,
  scope,
  onScopeChange,
}: {
  academicYearId?: string;
  status: ScheduleState;
  initialStatus: ScheduleState;
  onStatusChange: (status: ScheduleState) => void;
  canManage: boolean;
  onCreate: () => void;
  onOpen: (id: string, occurrenceKey?: string) => void;
  onRecordAction: (id: string, action: ScheduleRowAction, occurrenceKey?: string) => void;
  loadingAction?: { id: string; action: ScheduleRowAction };
  scope: CommunicationAcademicScope;
  onScopeChange: (scope: CommunicationAcademicScope) => void;
}) {
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [status]);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<IParams['filters']>([]);
  const [sort, setSort] = useState<{ column: string; direction: 'asc' | 'desc' }>();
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
  const list = useGetSchoolSchedulesQuery(params ?? skipToken, {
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
  const hasActions = visibleRows.some(
    (row) =>
      (row.canManage && (row.state === 'Draft' || row.state === 'Scheduled')) ||
      canUploadEventPhotos(row)
  );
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
        const recordAction = (action: ScheduleRowAction, label: string, icon: string) => ({
          id: action,
          label,
          ariaLabel: `${label} ${item.title}`,
          icon,
          disabled: Boolean(loadingAction),
          loading: loadingAction?.id === item.id && loadingAction.action === action,
          onClick: () =>
            onRecordAction(item.id, action, action === 'photos' ? item.date?.key : undefined),
        });
        const actions: AdaptiveThreeDotsAction[] = [];
        if (item.canManage && (item.state === 'Draft' || item.state === 'Scheduled')) {
          const isDraft = item.state === 'Draft';
          actions.push(recordAction('edit', 'Edit', GlobalIcons.edit), {
            ...recordAction(
              'cancel',
              isDraft ? 'Delete draft' : 'Cancel schedule',
              GlobalIcons.delete
            ),
            color: 'error.main',
          });
        }
        if (canUploadEventPhotos(item)) {
          actions.push(recordAction('photos', 'Upload event photos', GlobalIcons.image));
        }
        return (
          <AdaptiveThreeDotsActions
            actions={actions}
            moreLabel={`More actions for ${item.title}`}
            sx={{ justifyContent: 'flex-end' }}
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
      <CommunicationListFilters label="Meeting and event filters">
        <CommunicationAcademicFilters
          academicYearId={academicYearId}
          scope={scope}
          onChange={(nextScope) => {
            onScopeChange(nextScope);
            setPage(0);
          }}
        />
      </CommunicationListFilters>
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
        refreshIndicator="none"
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
    </Box>
  );
}
