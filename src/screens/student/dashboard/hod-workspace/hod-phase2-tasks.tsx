'use client';

import type { IData, IColumn } from 'src/components/customizabaleTable/types';
import type {
  HodDashboardRow,
  HodStudentDashboard,
  HodDashboardRegister,
} from 'src/redux/student/dashboard/student-module-dashboard-types';

import { useState } from 'react';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { fNumber } from 'src/utils/format-number';
import { formatDateOnly } from 'src/utils/date-only';
import { EmptyContent } from 'src/components/empty-content';
import CustomizableTable from 'src/components/customizabaleTable';
import { Box, List, Paper, Stack, Button, Typography, ListItemButton } from '@mui/material';
import {
  DashboardTaskLayout,
  dashboardTaskPanelSx,
  dashboardTaskTableSx,
} from 'src/components/dashboard/dashboard-task-layout';

import { HodRegisterStatus } from './hod-dashboard-attendance';
import { hodRowKey, hodClasses, hodClassKey } from './hod-dashboard-data';
import { dashboardSafeHref } from '../admin-workspace/admin-phase2-records';
import {
  DashboardActionLink,
  DashboardActionButton,
} from '../admin-workspace/admin-dashboard-panel';
import {
  registerStatuses,
  registerNeedsSubmission,
} from '../teacher-workspace/teacher-dashboard-attendance';

type QueueId = 'registers' | 'syllabus' | 'evaluations';
type Priority = 'all' | 'attention' | 'pending';

type TaskRecord = {
  id: string;
  title: string;
  className: string;
  subject?: string;
  teachers?: string;
  dueDate?: string | null;
  kind?: string;
  pendingCount?: number;
  status?: HodDashboardRegister['status'];
  schoolDate?: string;
  href?: string | null;
  scopeRow: HodDashboardRow;
};

type Queue = {
  id: QueueId;
  label: string;
  title: string;
  icon: string;
  priority: Exclude<Priority, 'all'>;
  count: number;
  records: TaskRecord[];
};

const groups = [
  { id: 'attention', label: 'Needs attention', color: 'warning.main' },
  { id: 'pending', label: 'Other pending', color: 'text.secondary' },
] as const;

function queueUnits(id: QueueId, records: TaskRecord[]) {
  return id === 'evaluations'
    ? records.reduce((total, record) => total + (record.pendingCount ?? 0), 0)
    : records.length;
}

function taskQueues(data: HodStudentDashboard): Queue[] {
  const classLabels = new Map(hodClasses(data.rows).map(({ id, label }) => [id, label]));
  const scopeRows = new Map(data.rows.map((row) => [hodClassKey(row), row]));
  const registers = new Map(
    data.registers
      .filter(
        (register) => scopeRows.has(hodClassKey(register)) && registerNeedsSubmission(register)
      )
      .map((register) => [hodClassKey(register), register])
  );
  const registerRecords = Array.from(registers, ([id, register]) => ({
    id,
    title: classLabels.get(id) ?? '',
    className: classLabels.get(id) ?? '',
    status: register.status,
    schoolDate: data.date,
    href: register.href,
    scopeRow: scopeRows.get(id)!,
  }));

  function assignmentFields(row: HodDashboardRow) {
    return {
      className: classLabels.get(hodClassKey(row)) ?? '',
      subject: row.subjectName,
      teachers: row.teachers?.map(({ name }) => name).join(', '),
      scopeRow: row,
    };
  }

  const chapterRecords = data.rows.flatMap((row) =>
    (row.behindChapterItems ?? []).map((chapter) => ({
      ...assignmentFields(row),
      id: `${hodRowKey(row)}:${chapter.id}`,
      title: chapter.title,
      dueDate: chapter.dueDate,
    }))
  );
  const evaluationRecords = data.rows.flatMap((row) =>
    (row.pendingTasks ?? [])
      .filter((task) => task.pendingCount > 0)
      .map((task) => ({
        ...assignmentFields(row),
        id: `${hodRowKey(row)}:${task.kind}:${task.id}`,
        title: task.title,
        kind: task.kind.toLowerCase() === 'homework' ? 'Homework' : 'Assignment',
        pendingCount: task.pendingCount,
      }))
  );

  const queues: Queue[] = [
    ...(data.canViewAttendance && data.attendanceAvailability === 'available'
      ? [
          {
            id: 'registers' as const,
            title: 'Registers to submit',
            label: 'Registers to submit',
            icon: 'mdi:calendar-check-outline',
            priority: 'attention' as const,
            count: registerRecords.length,
            records: registerRecords,
          },
        ]
      : []),
    ...(data.canViewProgress
      ? [
          {
            id: 'syllabus' as const,
            title: 'Chapters behind schedule',
            label: 'Chapters behind schedule',
            icon: 'mdi:book-open-page-variant-outline',
            priority: 'attention' as const,
            count: data.rows.reduce((total, row) => total + (row.behindChapters ?? 0), 0),
            records: chapterRecords,
          },
        ]
      : []),
    ...(data.canViewEvaluations
      ? [
          {
            id: 'evaluations' as const,
            title: 'Pending evaluations',
            label: 'Evaluations pending',
            icon: 'mdi:clipboard-text-outline',
            priority: 'pending' as const,
            count: data.rows.reduce((total, row) => total + (row.pendingEvaluations ?? 0), 0),
            records: evaluationRecords,
          },
        ]
      : []),
  ];
  return queues;
}

const missingValue = () => (
  <Box component="span" aria-label="Unavailable">
    —
  </Box>
);
const dateCell = (value?: string | null) =>
  value ? formatDateOnly(value, 'D MMM YYYY') : missingValue();

function taskColumns(queue: Queue, onOpenClass: (row: HodDashboardRow) => void): IColumn[] {
  const columns: IColumn[] =
    queue.id === 'registers'
      ? [
          { id: 'className', label: 'Class / Division', rowHeader: true, minWidth: 145 },
          { id: 'schoolDate', label: 'School date', minWidth: 115, render: dateCell },
          {
            id: 'status',
            label: 'Status',
            minWidth: 115,
            render: (value: HodDashboardRegister['status']) => <HodRegisterStatus status={value} />,
            exportValue: (value) =>
              registerStatuses[value as HodDashboardRegister['status']]?.label ?? '—',
          },
        ]
      : [
          {
            id: 'title',
            label: queue.id === 'evaluations' ? 'Task' : 'Chapter',
            rowHeader: true,
            minWidth: 150,
            render: (value: string, row: IData) => (
              <Stack>
                <Typography variant="body2">{value}</Typography>
                {row.kind && (
                  <Typography variant="caption" color="text.secondary">
                    {row.kind}
                  </Typography>
                )}
              </Stack>
            ),
          },
          { id: 'className', label: 'Class / Division', minWidth: 120 },
          { id: 'subject', label: 'Subject', minWidth: 100 },
          {
            id: 'teachers',
            label: 'Teacher',
            minWidth: 120,
            render: (value?: string) => value || missingValue(),
          },
        ];

  if (queue.id === 'syllabus' && queue.records.some((row) => Boolean(row.dueDate)))
    columns.push({ id: 'dueDate', label: 'Due', minWidth: 105, render: dateCell });
  if (queue.id === 'evaluations')
    columns.push({
      id: 'pendingCount',
      label: 'Pending evaluations',
      align: 'right',
      minWidth: 105,
      render: (value: number) => fNumber(value),
    });

  return [
    ...columns,
    {
      id: 'action',
      label: 'Action',
      align: 'right',
      minWidth: 64,
      width: 64,
      sticky: true,
      stickyPosition: 'right',
      excludeFromExport: true,
      render: (_, record) => {
        const row = record as TaskRecord;
        const href = dashboardSafeHref(row.href);
        return queue.id === 'registers' && href ? (
          <DashboardActionLink
            href={href}
            label={`Open attendance register for ${row.className}`}
            icon="mdi:arrow-top-right"
          />
        ) : (
          <DashboardActionButton
            label={
              queue.id === 'registers'
                ? `View register status for ${row.className}`
                : `View details for ${row.title}, ${row.className}, ${row.subject}`
            }
            onClick={() => onOpenClass(row.scopeRow)}
            icon="mdi:arrow-right"
          />
        );
      },
    } satisfies IColumn,
  ].map((column) => ({
    ...column,
    isSort: false,
    isFilter: false,
    ...(column.id === 'status' && { sticky: true, stickyPosition: 'right' as const }),
  }));
}

function unitLabel(id: QueueId, count: number) {
  if (id === 'evaluations') return count === 1 ? 'student evaluation' : 'student evaluations';
  if (id === 'syllabus') return count === 1 ? 'chapter' : 'chapters';
  return count === 1 ? 'register' : 'registers';
}

export function HodPhase2Tasks({
  data,
  refreshing,
  queue,
  onQueueChange,
  search,
  priority,
  onOpenClass,
  onOpenRegisters,
}: {
  data: HodStudentDashboard;
  refreshing: boolean;
  queue?: string;
  onQueueChange: (queue: string) => void;
  search: string;
  priority: Priority;
  onOpenClass: (row: HodDashboardRow) => void;
  onOpenRegisters: () => void;
}) {
  const [tableSearch, setTableSearch] = useState<{ queue: QueueId; value: string }>();
  const queues = taskQueues(data).filter(
    (item) => priority === 'all' || item.priority === priority
  );
  const selected =
    queues.find((item) => item.id === queue) ?? queues.find((item) => item.count > 0) ?? queues[0];
  if (!selected)
    return (
      <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
        <EmptyContent title="No matching tasks" sx={{ py: 2 }} />
      </Paper>
    );

  const query = search.trim().toLowerCase();
  const records = selected.records.filter(
    (record) =>
      !query ||
      selected.label.toLowerCase().includes(query) ||
      selected.title.toLowerCase().includes(query) ||
      [
        record.title,
        record.className,
        record.subject,
        record.teachers,
        record.kind,
        record.status && registerStatuses[record.status].label,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(query)
  );
  const searchValue = tableSearch?.queue === selected.id ? tableSearch.value : '';
  const searchableRows = records.map((record) => ({
    ...record,
    searchText: [
      record.title,
      record.className,
      record.subject,
      record.teachers,
      record.kind,
      record.status && registerStatuses[record.status].label,
    ]
      .filter(Boolean)
      .join(' '),
  }));
  const visibleRecords = searchableRows.filter((record) =>
    record.searchText.toLowerCase().includes(searchValue.toLowerCase())
  );
  const visibleUnits = queueUnits(selected.id, visibleRecords);
  const detailCount = queueUnits(selected.id, selected.records);
  const incomplete = detailCount < selected.count;

  return (
    <DashboardTaskLayout
      queueLabel="HOD task queues"
      queues={
        <Box component="nav" aria-label="HOD task queues">
          <Stack spacing={1}>
            {groups.map((group) => {
              const items = queues.filter((item) => item.priority === group.id);
              if (!items.length) return null;
              return (
                <Box key={group.id}>
                  <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 1, py: 0.75 }}>
                    <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: group.color }} />
                    <Typography variant="subtitle2">{group.label}</Typography>
                  </Stack>
                  <List disablePadding>
                    {items.map((item) => (
                      <ListItemButton
                        key={item.id}
                        selected={selected.id === item.id}
                        aria-pressed={selected.id === item.id}
                        aria-label={`${item.label}, ${fNumber(item.count)}`}
                        onClick={() => {
                          setTableSearch(undefined);
                          onQueueChange(item.id);
                        }}
                        sx={{
                          borderRadius: 0.75,
                          minHeight: 44,
                          gap: 1,
                          '&.Mui-selected': { borderLeft: 3, borderColor: 'primary.main' },
                        }}
                      >
                        <Iconify
                          icon={item.icon}
                          width={18}
                          sx={{ color: 'text.secondary', flexShrink: 0 }}
                        />
                        <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }}>
                          {item.label}
                        </Typography>
                        <Typography variant="subtitle2">{fNumber(item.count)}</Typography>
                      </ListItemButton>
                    ))}
                  </List>
                </Box>
              );
            })}
          </Stack>
        </Box>
      }
    >
      <Stack spacing={1.5} sx={{ ...dashboardTaskPanelSx, p: 1.5 }} aria-busy={refreshing}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ sm: 'center' }}
          gap={1}
        >
          <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
            <Typography component="h2" variant="h6">
              {selected.title}
            </Typography>
            <Label color="default">
              {fNumber(selected.count)} {unitLabel(selected.id, selected.count)}
            </Label>
          </Stack>
          {selected.id === 'registers' && (
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              onClick={onOpenRegisters}
              endIcon={<Iconify icon="mdi:arrow-right" width={16} />}
            >
              View registers
            </Button>
          )}
        </Stack>
        {incomplete && !selected.records.length ? (
          <EmptyContent title="Details are unavailable" sx={{ py: 2 }} />
        ) : (
          <CustomizableTable
            key={selected.id}
            variant="embedded"
            tableId={`hod-dashboard-tasks-${selected.id}`}
            tableTitle={selected.title}
            columns={taskColumns(selected, onOpenClass)}
            data={searchableRows}
            getRowKey={(row) => row.id}
            isRefreshing={refreshing}
            refreshIndicator="none"
            isSearch
            searchTerm={searchValue}
            onSearchInputChange={(value) => setTableSearch({ queue: selected.id, value })}
            searchableFields={['searchText']}
            searchFieldProps={{
              placeholder: 'Search task records',
              inputProps: { 'aria-label': 'Search task records' },
            }}
            isFilter={false}
            isShowedDense={false}
            isPagination
            showColumns
            showExport
            showFullScreen
            exportScope="all"
            exportLabel={incomplete ? 'Export visible records' : 'Export'}
            showCheckbox={false}
            noDataText="No matching records."
            wrapperProps={{ sx: dashboardTaskTableSx }}
            tableContainerProps={{ sx: { height: 1 } }}
          />
        )}
        <Typography variant="body2" color="text.secondary" role="status">
          {selected.id === 'evaluations'
            ? `${fNumber(visibleRecords.length)} ${visibleRecords.length === 1 ? 'task' : 'tasks'} · ${fNumber(visibleUnits)} pending ${visibleUnits === 1 ? 'evaluation' : 'evaluations'}`
            : `${fNumber(visibleUnits)} matching ${unitLabel(selected.id, visibleUnits)}`}
          {incomplete &&
            ` · Details provided for ${fNumber(detailCount)} of ${fNumber(selected.count)} ${unitLabel(selected.id, selected.count)}`}
        </Typography>
      </Stack>
    </DashboardTaskLayout>
  );
}
