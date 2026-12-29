'use client';

import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  TransportDashboardTaskQueue,
  TransportDashboardTasksData,
  TransportDashboardTaskRecord,
  TransportDashboardTodayQuery,
} from 'src/redux/transport/dashboard-phase2-api';

import Link from 'next/link';
import { useState } from 'react';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { fNumber } from 'src/utils/format-number';
import { Scrollbar } from 'src/components/scrollbar';
import { formatDateOnly } from 'src/utils/date-only';
import CustomTooltip from 'src/components/custom-tooltip';
import { EmptyContent } from 'src/components/empty-content';
import { transportPaths } from 'src/constants/transport-menu';
import CustomizableTable from 'src/components/customizabaleTable';
import { useGetTransportDashboardTaskRecordsQuery } from 'src/redux/transport/dashboard-phase2-api';
import {
  Box,
  List,
  Paper,
  Stack,
  Button,
  Skeleton,
  Typography,
  ListItemButton,
} from '@mui/material';

import {
  dashboardHref,
  taskCategories,
  taskPriorities,
  targetDestination,
  taskCategoryIcons,
  dashboardLiveOptions,
} from '../dashboard-phase2-model';

import type { DashboardAccess } from '../dashboard-phase2-model';

type TaskFilters = { category: string; priority: string; search: string };

const displayDate = (value: unknown) => (typeof value === 'string' ? formatDateOnly(value) : '—');
const displayText = (value: unknown) => (value == null || value === '' ? '—' : String(value));

export function TaskDetails({
  scope,
  queue,
  access,
  snapshot = false,
}: {
  scope: TransportDashboardTodayQuery;
  queue: TransportDashboardTaskQueue;
  access: DashboardAccess;
  snapshot?: boolean;
}) {
  const [criteria, setCriteria] = useState({ search: '', page: 0, size: 10 });
  const query = useGetTransportDashboardTaskRecordsQuery(
    {
      ...scope,
      queue: queue.id,
      search: criteria.search || undefined,
      skipCount: criteria.page * criteria.size,
      maxResultCount: criteria.size,
    },
    dashboardLiveOptions
  );
  const data = query.isError ? undefined : query.currentData;
  const priority = taskPriorities.find((item) => item.id === queue.priority);
  const isRequest = queue.category === 'requests';
  const isAttendance = queue.category === 'attendance';
  const isSeating = queue.category === 'seating';
  const unmarked = queue.id === 'unmarked-attendance';
  const isPeople = isRequest || isSeating || unmarked;
  const memberSnapshot = snapshot && isRequest;
  const hasRecordDate = isRequest || isAttendance || isSeating || queue.id.startsWith('service-');
  const hasDueDate = queue.id.startsWith('expired-') || queue.id.startsWith('service-');
  const nameLabel = isPeople
    ? 'Member'
    : isAttendance || queue.category === 'routes'
      ? 'Route / service'
      : queue.category === 'vehicles'
        ? 'Vehicle'
        : queue.category === 'staff'
          ? 'Staff'
          : 'Record';
  const columns: IColumn[] = [
    { id: 'name', label: nameLabel, rowHeader: true, minWidth: 145, render: displayText },
    ...(isPeople
      ? [
          {
            id: 'className',
            label: 'Class / role',
            minWidth: 100,
            render: displayText,
          },
        ]
      : []),
    {
      id: 'detail',
      label: memberSnapshot
        ? 'Member type'
        : snapshot
          ? 'Details'
          : isRequest
            ? 'Request'
            : 'Pending work',
      minWidth: 120,
      render: displayText,
    },
    ...(isAttendance || isSeating || queue.category === 'routes' || (snapshot && isRequest)
      ? [{ id: 'direction', label: 'Direction', minWidth: 90, render: displayText }]
      : []),
    ...(unmarked || isSeating || (snapshot && isRequest)
      ? [{ id: 'routeName', label: 'Route', minWidth: 115, render: displayText }]
      : []),
    ...((!snapshot && hasRecordDate) || memberSnapshot
      ? [
          {
            id: 'date',
            label: snapshot && isRequest ? 'Assigned from' : isRequest ? 'Requested on' : 'Date',
            minWidth: 105,
            render: displayDate,
          },
        ]
      : []),
    ...(!snapshot && hasDueDate
      ? [{ id: 'dueDate', label: 'Due', minWidth: 105, render: displayDate }]
      : []),
    {
      id: 'status',
      label: 'Status',
      minWidth: 105,
      render: (value) => {
        if (!value) return '—';
        const status = String(value);
        const color = ['Active', 'Published', 'Completed'].includes(status)
          ? 'success'
          : ['Expired', 'Overdue'].includes(status)
            ? 'error'
            : ['Maintenance', 'Due soon', 'Due today', 'Pending'].includes(status)
              ? 'warning'
              : snapshot
                ? 'default'
                : (priority?.color ?? 'default');
        return <Label color={color}>{displayText(value)}</Label>;
      },
    },
    ...(!memberSnapshot
      ? [
          {
            id: 'action',
            label: 'Action',
            align: 'left',
            minWidth: 130,
            sticky: true,
            stickyPosition: 'right',
            excludeFromExport: true,
            render: (_, row) => {
              const record = row as TransportDashboardTaskRecord;
              const action = targetDestination(record.target, access, queue.id);
              return action ? (
                <CustomTooltip title={action.label} describeChild>
                  <Button
                    component={Link}
                    href={action.href}
                    prefetch={false}
                    aria-label={`${action.label} for ${record.name}`}
                    size="small"
                    color="inherit"
                    endIcon={<Iconify icon="mdi:chevron-right" width={16} />}
                    sx={{ px: 0.5, whiteSpace: 'nowrap' }}
                  >
                    {action.label}
                  </Button>
                </CustomTooltip>
              ) : (
                '—'
              );
            },
          } satisfies IColumn,
        ]
      : []),
  ];
  const pendingRequestsHref =
    access.requests &&
    queue.id === 'pending-requests' &&
    !scope.routeId &&
    (!scope.direction || scope.direction === 'Both')
      ? dashboardHref(transportPaths.applicationManagement, { status: 'Pending' })
      : undefined;

  return (
    <Stack spacing={1.5} sx={{ flex: 1, minWidth: 0, p: 1.5 }}>
      {snapshot ? (
        <Typography variant="body2" color="text.secondary" role="status">
          {data
            ? `${fNumber(data.totalCount)} matching records`
            : query.isError
              ? 'Records unavailable'
              : 'Loading records…'}
        </Typography>
      ) : (
        <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} alignItems={{ sm: 'center' }}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
            <Box sx={{ p: 1, bgcolor: 'action.hover', borderRadius: 1, color: 'text.secondary' }}>
              <Iconify icon={taskCategoryIcons[queue.category]} width={24} />
            </Box>
            <Stack spacing={0.25} sx={{ minWidth: 0 }}>
              <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
                <Typography variant="h6" component="h2">
                  {queue.label}
                </Typography>
                <Label color={priority?.color ?? 'default'}>
                  {fNumber(data?.queue.count ?? queue.count)}{' '}
                  {queue.priority === 'pending' ? 'pending' : priority?.label.toLowerCase()}
                </Label>
              </Stack>
              <Typography variant="body2" color="text.secondary">
                {taskCategories[queue.category]}
              </Typography>
            </Stack>
          </Stack>
          {pendingRequestsHref && (
            <Button
              component={Link}
              href={pendingRequestsHref}
              variant="outlined"
              color="inherit"
              size="small"
              endIcon={<Iconify icon="mdi:chevron-right" />}
            >
              View all {fNumber(queue.count)}
            </Button>
          )}
        </Stack>
      )}
      <CustomizableTable
        tableId={`transport-dashboard-task-${queue.id}`}
        tableTitle={queue.label}
        variant="embedded"
        columns={columns.map((column) => ({ ...column, isFilter: false, isSort: false }))}
        data={data?.items ?? []}
        getRowKey={(row) => String(row.id)}
        isLoading={!data && !query.isError}
        isRefreshing={Boolean(data && query.isFetching)}
        refreshIndicator="none"
        isFilter={false}
        isSearch
        showColumns
        showExport
        showFullScreen
        exportScope="loaded"
        exportLabel="Export page"
        serverSidePagination
        serverSideSearch
        searchFieldProps={{ placeholder: 'Search records...' }}
        onServerSearch={(search) =>
          setCriteria((current) =>
            current.search === search.trim()
              ? current
              : { ...current, search: search.trim(), page: 0 }
          )
        }
        totalCount={data?.totalCount ?? 0}
        page={criteria.page}
        rowsPerPage={criteria.size}
        rowsPerPageOptions={[10, 20, 25, 50]}
        onServerPagination={(page, size) =>
          setCriteria((current) => ({ ...current, page: page - 1, size }))
        }
        noDataText="No matching records."
        error={query.isError ? query.error : undefined}
        onRetry={query.refetch}
        wrapperProps={{
          sx: { flex: 1, minWidth: 0, minHeight: { xs: 340, md: 550 }, boxShadow: 'none' },
        }}
      />
    </Stack>
  );
}

export function TransportDashboardTasks({
  scope,
  tasks,
  isLoading,
  isError,
  retry,
  filters,
  selectedId,
  onSelect,
  access,
}: {
  scope: TransportDashboardTodayQuery;
  tasks?: TransportDashboardTasksData;
  isLoading: boolean;
  isError: boolean;
  retry: () => void;
  filters: TaskFilters;
  selectedId: string | null;
  onSelect: (id: string) => void;
  access: DashboardAccess;
}) {
  const search = filters.search.trim().toLowerCase();
  const queues = (tasks?.queues ?? []).filter(
    (queue) =>
      queue.count > 0 &&
      (filters.category === 'all' || filters.category === queue.category) &&
      (filters.priority === 'all' || filters.priority === queue.priority) &&
      `${queue.label} ${taskCategories[queue.category]}`.toLowerCase().includes(search)
  );
  const selected = queues.find((queue) => queue.id === selectedId) ?? queues[0];

  if (isError && !tasks)
    return (
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography color="text.secondary">Tasks could not be loaded.</Typography>
          <Button size="small" onClick={retry}>
            Retry
          </Button>
        </Stack>
      </Paper>
    );
  if (isLoading && !tasks)
    return <Skeleton variant="rounded" height={520} aria-label="Loading tasks" />;
  if (!selected)
    return (
      <Paper variant="outlined" sx={{ p: 2 }}>
        <EmptyContent title="No matching tasks" sx={{ py: 3 }} />
      </Paper>
    );

  return (
    <Paper
      variant="outlined"
      sx={{
        display: 'flex',
        flexDirection: { xs: 'column', lg: 'row' },
        minWidth: 0,
        overflow: 'hidden',
        borderRadius: 2,
      }}
    >
      <Scrollbar
        ariaLabel="Task queues"
        sx={{
          flex: { lg: '0 0 230px', xl: '0 0 285px' },
          width: { xs: 1, lg: 230, xl: 285 },
          maxHeight: { xs: 300, lg: 'none' },
          borderRight: { lg: 1 },
          borderBottom: { xs: 1, lg: 0 },
          borderColor: 'divider',
          p: 1,
        }}
      >
        <Stack spacing={1}>
          {taskPriorities.map((priority) => {
            const group = queues.filter((queue) => queue.priority === priority.id);
            if (!group.length) return null;
            return (
              <Box key={priority.id}>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ px: 1, py: 0.75 }}>
                  <Box
                    sx={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      bgcolor:
                        priority.color === 'default' ? 'text.secondary' : `${priority.color}.main`,
                    }}
                  />
                  <Typography variant="subtitle2">{priority.label}</Typography>
                </Stack>
                <List disablePadding>
                  {group.map((queue) => (
                    <ListItemButton
                      key={queue.id}
                      selected={selected.id === queue.id}
                      aria-label={`${queue.label}, ${queue.count} ${priority.label.toLowerCase()}`}
                      onClick={() => onSelect(queue.id)}
                      sx={{
                        minHeight: 42,
                        gap: 1,
                        borderRadius: 0.75,
                        '&.Mui-selected': { borderLeft: 3, borderColor: 'primary.main' },
                      }}
                    >
                      <Iconify
                        icon={taskCategoryIcons[queue.category]}
                        width={18}
                        sx={{ flexShrink: 0, color: 'text.secondary' }}
                      />
                      <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }}>
                        {queue.label}
                      </Typography>
                      <Typography variant="subtitle2">{fNumber(queue.count)}</Typography>
                    </ListItemButton>
                  ))}
                </List>
              </Box>
            );
          })}
        </Stack>
      </Scrollbar>
      <TaskDetails
        key={`${scope.identityKey}:${scope.academicYearId}:${scope.date ?? ''}:${scope.routeId ?? ''}:${scope.direction ?? ''}:${selected.id}`}
        scope={scope}
        queue={selected}
        access={access}
      />
    </Paper>
  );
}
