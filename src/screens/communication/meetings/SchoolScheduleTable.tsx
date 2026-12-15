'use client';

import type { LabelColor } from 'src/components/label';
import type { IColumn, TableExportRequest } from 'src/components/customizabaleTable/types';
import type {
  ScheduleListItem,
  ScheduleListQuery,
  ScheduleState,
} from 'src/redux/communication/schoolScheduleApi';

import { useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { Box, Button, Tab, Tabs, Paper } from '@mui/material';
import { Label } from 'src/components/label';
import CustomizableTable from 'src/components/customizabaleTable';
import { exportTable } from 'src/components/customizabaleTable/table-export';
import {
  useGetSchoolSchedulesQuery,
  useLazyGetSchoolSchedulesQuery,
} from 'src/redux/communication/schoolScheduleApi';

import { scheduleError, formatScheduleDate } from './SchoolScheduleForm';

const statuses: Record<ScheduleState | 'All', LabelColor> = {
  All: 'default',
  Draft: 'default',
  Scheduled: 'warning',
  Ongoing: 'success',
  Completed: 'info',
  Cancelled: 'error',
};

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
  canManage,
  onCreate,
  onOpen,
}: {
  academicYearId?: string;
  canManage: boolean;
  onCreate: () => void;
  onOpen: (id: string) => void;
}) {
  const [status, setStatus] = useState<ScheduleState | 'All'>('All');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<{ column: string; direction: 'asc' | 'desc' }>();
  const params: ScheduleListQuery | undefined = academicYearId
    ? {
        academicYearId,
        skipCount: page * pageSize,
        maxResultCount: pageSize,
        status,
        search: search || undefined,
        sort: sort?.column,
        descending: sort?.direction === 'desc',
      }
    : undefined;
  const list = useGetSchoolSchedulesQuery(params ?? skipToken);
  const [getPage] = useLazyGetSchoolSchedulesQuery();
  const columns: IColumn[] = [
    {
      id: 'title',
      label: 'Meeting or event',
      rowHeader: true,
      isSort: true,
      render: (value, row) => (
        <Box>
          {value}
          {row.recurring && (
            <Label color="info" sx={{ ml: 1 }}>
              Repeats
            </Label>
          )}
        </Box>
      ),
    },
    { id: 'kind', label: 'Type', isSort: true },
    {
      id: 'invitees',
      label: 'Audience',
      isSort: true,
      render: (value) => (value == null ? '—' : `${value} invitee${value === 1 ? '' : 's'}`),
    },
    {
      id: 'start',
      label: 'Start date and time',
      isSort: true,
      render: (_, row) => displayDate(row as ScheduleListItem, 'start'),
      exportValue: (_, row) => displayDate(row as ScheduleListItem, 'start'),
    },
    {
      id: 'end',
      label: 'End date and time',
      isSort: true,
      render: (_, row) => displayDate(row as ScheduleListItem, 'end'),
      exportValue: (_, row) => displayDate(row as ScheduleListItem, 'end'),
    },
    { id: 'location', label: 'Location', isSort: true, render: (value) => value || '—' },
    {
      id: 'state',
      label: 'Status',
      isSort: true,
      render: (value: ScheduleState) => <Label color={statuses[value]}>{value}</Label>,
    },
    {
      id: 'actions',
      label: 'Actions',
      align: 'right',
      disableRowAction: true,
      excludeFromExport: true,
      render: (_, row) => (
        <Button size="small" onClick={() => onOpen(row.id)} aria-label={`View ${row.title}`}>
          View
        </Button>
      ),
    },
  ];
  const exportMatching = async (request: TableExportRequest) => {
    if (!params) return;
    const rows: ScheduleListItem[] = [];
    const sorts = request.sorts[0];
    const query = {
      ...params,
      search: request.searchTerm.trim() || undefined,
      sort: sorts?.column,
      descending: sorts?.direction === 'desc',
      maxResultCount: 100,
    };
    let total = 0;
    do {
      request.signal?.throwIfAborted();
      const current = await getPage({ ...query, skipCount: rows.length }).unwrap();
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
    <>
      <Paper
        sx={{ mt: '4px', display: 'flex', alignItems: 'center', px: 2, minHeight: 50 }}
        elevation={2}
      >
        <Tabs
          value={status}
          variant="scrollable"
          scrollButtons="auto"
          aria-label="Meeting and event status"
          onChange={(_, value: typeof status) => {
            setStatus(value);
            setPage(0);
          }}
          sx={{ '& .MuiTabs-flexContainer': { gap: 2 }, flexGrow: 1, pb: 1 }}
        >
          {Object.entries(statuses).map(([value, color]) => (
            <Tab
              key={value}
              value={value}
              sx={{ fontSize: '12px' }}
              label={
                <Box display="flex" gap={1} alignItems="center">
                  {value}
                  <Label color={color}>
                    {list.data?.counts?.[value as keyof typeof statuses] ?? 0}
                  </Label>
                </Box>
              }
            />
          ))}
        </Tabs>
      </Paper>
      <CustomizableTable
        tableId="school-schedule-table"
        columns={columns}
        data={list.currentData?.items ?? []}
        isLoading={list.isFetching}
        error={list.error}
        errorContent={list.error ? scheduleError(list.error) : undefined}
        onRetry={academicYearId ? () => list.refetch() : undefined}
        noDataText={academicYearId ? 'No meetings or events found' : 'Select an academic year'}
        emptyAction={
          canManage ? <Button onClick={onCreate}>Add meeting or event</Button> : undefined
        }
        externalFiltersActive={status !== 'All'}
        exportScope="all"
        onExport={exportMatching}
        getRowKey={(row) => row.id}
        getRowAction={(row) => ({ label: `View ${row.title}`, onClick: () => onOpen(row.id) })}
        serverSidePagination
        serverSideSearch
        serverSideSort
        serverSideSortMode="single"
        isFilter={false}
        totalCount={list.currentData?.totalCount ?? 0}
        page={page}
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
    </>
  );
}
