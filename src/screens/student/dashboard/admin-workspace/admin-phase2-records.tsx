import type { IData, IColumn } from 'src/components/customizabaleTable/types';
import type {
  AdminTaskRow,
  AdminActivityRow,
} from 'src/redux/student/dashboard/student-admin-dashboard-api';

import { Label } from 'src/components/label';
import { useState, useCallback } from 'react';
import { Iconify } from 'src/components/iconify';
import { fDateTime } from 'src/utils/format-time';
import { useDebounceEffect } from 'src/hooks/use-debounce';
import CustomizableTable from 'src/components/customizabaleTable';
import { dashboardTaskTableSx } from 'src/components/dashboard/dashboard-task-layout';
import { Box, Stack, Button, TextField, Typography, InputAdornment } from '@mui/material';

import { activityLabels } from './admin-phase2-model';
import { DashboardActionLink } from './admin-dashboard-panel';

export function dashboardSafeHref(href?: string | null) {
  return href?.startsWith('/student/') &&
    !href.startsWith('/student/records/changes') &&
    !href.includes('\\')
    ? href
    : undefined;
}

export function useDashboardRecordsSearch(tableSearch = false) {
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const applyTableSearch = useCallback((value: string) => {
    setSearch(value.trim());
    setPage(0);
  }, []);
  const applySearch = useCallback(() => {
    if (!tableSearch) applyTableSearch(input);
  }, [input, tableSearch, applyTableSearch]);
  useDebounceEffect(applySearch, 300);
  return { input, setInput, search, page, setPage, pageSize, setPageSize, applyTableSearch };
}

export function AdminRecordsSearch({
  value,
  onChange,
  label = 'Search student or reference',
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}) {
  return (
    <TextField
      size="small"
      fullWidth
      label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      slotProps={{
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <Iconify icon="mdi:magnify" />
            </InputAdornment>
          ),
        },
      }}
    />
  );
}

const cell = (value: unknown) =>
  value == null || value === '' || value === '-' ? '—' : String(value);
const dateCell = (value: unknown) =>
  typeof value === 'string' && Number.isFinite(Date.parse(value)) ? fDateTime(value) : '—';
const statusLabel = (value: string) =>
  value.toLowerCase() === 'missing'
    ? 'Not started'
    : value.toLowerCase() === 'review'
      ? 'Needs review'
      : value.replace(/([a-z])([A-Z])/g, '$1 $2');
const classCell = (_: unknown, row: IData) =>
  [row.className, row.divisionName].filter(Boolean).join(' · ') || '—';

const baseColumns: IColumn[] = [
  {
    id: 'name',
    label: 'Student / applicant',
    rowHeader: true,
    minWidth: 145,
    render: (value, row) => (
      <Stack>
        <Typography variant="subtitle2">{cell(value)}</Typography>
        {row.reference && (
          <Typography variant="caption" color="text.secondary">
            {row.reference}
          </Typography>
        )}
      </Stack>
    ),
  },
  { id: 'className', label: 'Class', minWidth: 85, render: classCell },
];

const taskColumns: IColumn[] = [
  { id: 'work', label: 'Pending work', minWidth: 120 },
  { id: 'owner', label: 'Assigned to', minWidth: 115, render: cell },
  { id: 'dueAt', label: 'Due', minWidth: 105, render: dateCell },
  {
    id: 'status',
    label: 'Status',
    minWidth: 100,
    render: (value) =>
      value && value !== '-' ? (
        <Label
          color={value === 'Overdue' ? 'error' : value === 'Due today' ? 'warning' : 'default'}
        >
          {statusLabel(String(value))}
        </Label>
      ) : (
        '—'
      ),
  },
];

const activityColumns: IColumn[] = [
  {
    id: 'metric',
    label: 'Activity',
    minWidth: 140,
    render: (value) => {
      const metric = String(value);
      const label = activityLabels[metric];
      if (!label) return cell(value);
      return (
        <Label
          color={
            metric === 'newInquiries'
              ? 'info'
              : metric === 'applicationsSubmitted'
                ? 'secondary'
                : 'success'
          }
        >
          {label}
        </Label>
      );
    },
  },
  {
    id: 'occurredAt',
    label: 'Time',
    minWidth: 125,
    render: dateCell,
  },
];

export function AdminPhase2Records({
  rows,
  kind,
  total,
  loading,
  error,
  retry,
  refreshing,
  pagination,
  title,
  compact = false,
  registerQueue = false,
  studentSnapshot = false,
  workspaceTable = false,
}: {
  rows: (AdminTaskRow | AdminActivityRow)[];
  kind: 'task' | 'activity';
  total: number;
  loading?: boolean;
  refreshing?: boolean;
  error?: boolean;
  retry?: () => unknown;
  pagination?: ReturnType<typeof useDashboardRecordsSearch>;
  title: string;
  compact?: boolean;
  registerQueue?: boolean;
  studentSnapshot?: boolean;
  workspaceTable?: boolean;
}) {
  const columns: IColumn[] = [
    ...(registerQueue ? [{ ...baseColumns[0], label: 'Class and division' }] : baseColumns),
    ...(kind === 'task'
      ? registerQueue || studentSnapshot
        ? taskColumns.filter((column) => column.id === 'status')
        : taskColumns
      : activityColumns),
    {
      id: 'action',
      label: 'Action',
      align: 'right',
      width: 64,
      minWidth: 64,
      sticky: true,
      stickyPosition: 'right',
      excludeFromExport: true,
      render: (_value: unknown, row: IData) => (
        <DashboardActionLink
          href={dashboardSafeHref(row.href)}
          label={`Open details for ${row.name}`}
          icon="mdi:arrow-top-right"
        />
      ),
    },
  ].map(
    (column) =>
      ({
        ...column,
        isFilter: false,
        isSort: false,
        ...(workspaceTable && column.id === 'status' && { sticky: true, stickyPosition: 'right' }),
      }) as IColumn
  );

  return (
    <CustomizableTable
      variant={compact ? 'compact' : 'embedded'}
      tableId={`student-admin-phase2-${kind}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
      tableTitle={title}
      columns={columns}
      data={rows}
      getRowKey={(row) => (kind === 'activity' ? `${row.metric}:${row.id}` : String(row.id))}
      isLoading={loading}
      isRefreshing={refreshing}
      refreshIndicator="none"
      isFilter={false}
      isSearch={workspaceTable}
      showColumns={workspaceTable}
      showExport={workspaceTable}
      showFullScreen={workspaceTable}
      exportScope="loaded"
      exportLabel="Export page"
      serverSideSearch={workspaceTable && Boolean(pagination)}
      searchTerm={workspaceTable ? pagination?.input : undefined}
      onSearchInputChange={workspaceTable ? pagination?.setInput : undefined}
      onServerSearch={workspaceTable ? pagination?.applyTableSearch : undefined}
      searchFieldProps={{
        placeholder: 'Search student or reference',
        inputProps: { 'aria-label': 'Search student or reference' },
      }}
      isShowedDense={false}
      showToolbar={workspaceTable}
      showCheckbox={false}
      isPagination={Boolean(
        pagination &&
        !compact &&
        (workspaceTable || total > pagination.pageSize || pagination.page > 0)
      )}
      serverSidePagination={Boolean(pagination)}
      totalCount={total}
      page={pagination?.page}
      rowsPerPage={pagination?.pageSize ?? 10}
      rowsPerPageOptions={[10, 20, 25]}
      onServerPagination={(page, size) => {
        pagination?.setPage(page - 1);
        pagination?.setPageSize(size);
      }}
      noDataText="No matching records."
      errorContent={
        error ? (
          <Stack alignItems="center" spacing={1} sx={{ py: 2 }}>
            <Typography variant="body2">Records could not be loaded.</Typography>
            <Button size="small" onClick={() => retry?.()}>
              Retry
            </Button>
          </Stack>
        ) : undefined
      }
      wrapperProps={{
        sx: workspaceTable ? dashboardTaskTableSx : { minWidth: 0, boxShadow: 'none' },
      }}
      tableContainerProps={workspaceTable ? { sx: { height: 1 } } : undefined}
    />
  );
}

export function AdminRecordCount({
  count,
  available = true,
}: {
  count: number;
  available?: boolean;
}) {
  return (
    <Box sx={{ color: 'text.secondary', typography: 'body2' }}>
      {available ? `${count.toLocaleString()} matching records` : 'Records unavailable'}
    </Box>
  );
}
