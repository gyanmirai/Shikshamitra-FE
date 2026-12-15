import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  HodDashboardRow,
  HodStudentDashboard,
  HodDashboardRegister,
} from 'src/redux/student/dashboard/student-module-dashboard-types';

import { fNumber } from 'src/utils/format-number';
import CustomizableTable from 'src/components/customizabaleTable';
import { Box, Stack, Button, Typography, LinearProgress } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';

import { HodRegisterStatus, dashboardProgressSx } from './hod-dashboard-attendance';
import { hodRowKey, hodClasses, hodClassKey, hodClassName } from './hod-dashboard-data';
import {
  AdminDashboardPanel,
  DashboardWorkspaceLink,
} from '../admin-workspace/admin-dashboard-panel';

import type { ProgressFilter } from './hod-dashboard-data';

function MissingValue() {
  return (
    <Box component="span" aria-label="Unavailable">
      —
    </Box>
  );
}

function SyllabusProgress({ row }: { row: HodDashboardRow }) {
  const { completedChapters, totalChapters } = row;
  if (completedChapters == null || totalChapters == null) return <MissingValue />;
  if (!totalChapters)
    return (
      <Typography variant="body2" color="text.secondary">
        No chapters
      </Typography>
    );
  const percentage = Math.round((100 * completedChapters) / totalChapters);
  return (
    <Stack direction="row" spacing={1} alignItems="center">
      <LinearProgress
        variant="determinate"
        value={percentage}
        aria-label={`Syllabus progress for ${hodClassName(row)}, ${row.subjectName}`}
        aria-valuetext={`${completedChapters} of ${totalChapters} chapters complete`}
        sx={{ ...dashboardProgressSx, flex: 1 }}
      />
      <Typography variant="body2">{percentage}%</Typography>
    </Stack>
  );
}

const classColumns: IColumn[] = [
  { id: 'label', label: 'Class', rowHeader: true, isSort: false, isFilter: false },
  {
    id: 'subjects',
    label: 'Subjects',
    isSort: false,
    isFilter: false,
    render: (subjects: string[]) => subjects.join(', '),
  },
];

export function HodClassesDialog({
  data,
  onClose,
}: {
  data: HodStudentDashboard;
  onClose: () => void;
}) {
  return (
    <CustomDialog
      open
      handleClose={onClose}
      title="Classes in Scope"
      maxWidth="sm"
      hasForm={false}
      guardUnsavedChanges={false}
    >
      <DialogScrollContent>
        <CustomizableTable
          variant="embedded"
          tableId="hod-dashboard-classes"
          tableTitle="Classes in scope"
          columns={classColumns}
          data={hodClasses(data.rows)}
          getRowKey={(row) => row.id}
          isShowedDense={false}
          isSearch={false}
          isFilter={false}
          isPagination={false}
          showToolbar={false}
          showCheckbox={false}
          noDataText="No classes match these filters."
          wrapperProps={{ sx: { boxShadow: 'none' } }}
        />
      </DialogScrollContent>
    </CustomDialog>
  );
}

export function HodClassDetails({
  row,
  register,
  onClose,
}: {
  row?: HodDashboardRow;
  register?: HodDashboardRegister;
  onClose: () => void;
}) {
  return (
    <CustomDialog
      open={Boolean(row)}
      handleClose={onClose}
      title={row ? `${hodClassName(row)} · ${row.subjectName}` : 'Class Details'}
      maxWidth="sm"
      hasForm={false}
      guardUnsavedChanges={false}
    >
      {row && (
        <DialogScrollContent>
          <Stack spacing={2}>
            {register && (
              <Stack direction="row" useFlexGap spacing={1} alignItems="center" flexWrap="wrap">
                <Typography variant="subtitle2">Register status</Typography>
                <HodRegisterStatus status={register.status} />
                <DashboardWorkspaceLink
                  href={register.href ?? undefined}
                  label={`Open attendance register for ${hodClassName(row)}`}
                  text="Open register"
                  icon="mdi:calendar-check-outline"
                />
              </Stack>
            )}
            {row.totalChapters != null && (
              <Stack spacing={0.75}>
                <Typography variant="subtitle2">Syllabus Progress</Typography>
                <SyllabusProgress row={row} />
                {(row.behindChapters ?? 0) > 0 && (
                  <Typography variant="body2" color="text.secondary">
                    {fNumber(row.behindChapters!)}{' '}
                    {row.behindChapters === 1 ? 'overdue chapter' : 'overdue chapters'}
                  </Typography>
                )}
              </Stack>
            )}
            {row.pendingEvaluations != null && (
              <Stack spacing={0.75}>
                <Typography variant="subtitle2">
                  Pending Evaluations ({fNumber(row.pendingEvaluations)})
                </Typography>
                {row.pendingTasks?.length ? (
                  <Stack divider={<Box sx={{ borderBottom: 1, borderColor: 'divider' }} />}>
                    {row.pendingTasks.map((task) => (
                      <Stack
                        key={`${task.kind}:${task.id}`}
                        direction="row"
                        gap={1}
                        alignItems="center"
                        justifyContent="space-between"
                        sx={{ py: 0.75 }}
                      >
                        <Box>
                          <Typography variant="body2">{task.title}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            {task.kind.toLowerCase() === 'homework' ? 'Homework' : 'Assignment'}
                          </Typography>
                        </Box>
                        <Typography variant="subtitle2">{fNumber(task.pendingCount)}</Typography>
                      </Stack>
                    ))}
                  </Stack>
                ) : (
                  row.pendingEvaluations === 0 && (
                    <Typography variant="body2" color="text.secondary">
                      No evaluations pending.
                    </Typography>
                  )
                )}
              </Stack>
            )}
          </Stack>
        </DialogScrollContent>
      )}
    </CustomDialog>
  );
}

export function HodDashboardProgress({
  data,
  loading,
  refreshing,
  filter,
  onClear,
  onOpenClass,
}: {
  data?: HodStudentDashboard;
  loading: boolean;
  refreshing: boolean;
  filter: ProgressFilter;
  onClear: () => void;
  onOpenClass: (row: HodDashboardRow) => void;
}) {
  const rows = (data?.rows ?? []).filter((row) => {
    if (filter === 'syllabus') return (row.behindChapters ?? 0) > 0;
    if (filter === 'evaluations') return (row.pendingEvaluations ?? 0) > 0;
    return true;
  });
  const registers = new Map(data?.registers.map((register) => [hodClassKey(register), register]));
  const classLabels = new Map(hodClasses(data?.rows ?? []).map(({ id, label }) => [id, label]));
  const columns: IColumn[] = (
    [
      {
        id: 'standardName',
        label: 'Class',
        rowHeader: true,
        minWidth: 100,
        render: (_value, row) => classLabels.get(hodClassKey(row as HodDashboardRow)),
      },
      { id: 'subjectName', label: 'Subject', minWidth: 95 },
      {
        id: 'register',
        label: 'Register status',
        minWidth: 130,
        render: (_value, row) => {
          const register = registers.get(hodClassKey(row as HodDashboardRow));
          return register ? <HodRegisterStatus status={register.status} /> : <MissingValue />;
        },
      },
      {
        id: 'progress',
        label: 'Syllabus progress',
        minWidth: 160,
        render: (_value, row) => <SyllabusProgress row={row as HodDashboardRow} />,
      },
      ...(filter === 'syllabus'
        ? [
            {
              id: 'behindChapters',
              label: 'Overdue chapters',
              minWidth: 90,
              align: 'right' as const,
              render: (value: number) => fNumber(value),
            },
          ]
        : []),
      {
        id: 'pendingEvaluations',
        label: 'Pending evaluations',
        minWidth: 100,
        align: 'right',
        render: (value: number | null) => (value == null ? <MissingValue /> : fNumber(value)),
      },
      {
        id: 'action',
        label: 'Action',
        align: 'right',
        minWidth: 108,
        sticky: true,
        stickyPosition: 'right',
        excludeFromExport: true,
        render: (_value, dataRow) => {
          const row = dataRow as HodDashboardRow;
          if (
            row.totalChapters == null &&
            row.pendingEvaluations == null &&
            !registers.has(hodClassKey(row))
          )
            return null;
          return (
            <Button
              variant="outlined"
              size="small"
              color="inherit"
              onClick={() => onOpenClass(row)}
              aria-label={`Open class details for ${hodClassName(row)}, ${row.subjectName}`}
              sx={{ whiteSpace: 'nowrap' }}
            >
              Open class
            </Button>
          );
        },
      },
    ] satisfies IColumn[]
  ).map((column) => ({ ...column, isSort: false, isFilter: false }));
  const filterLabel = filter === 'syllabus' ? 'Syllabus progress to review' : 'Evaluations pending';
  const emptyText = {
    all: 'No class and subject assignments match these filters.',
    syllabus: 'No overdue chapters match these filters.',
    evaluations: 'No pending evaluations match these filters.',
  }[filter];

  return (
    <AdminDashboardPanel
      title="Class & Subject Progress"
      icon="mdi:layers-outline"
      action={
        filter !== 'all' && (
          <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
            <Typography variant="body2">{filterLabel}</Typography>
            <Button size="small" variant="outlined" color="inherit" onClick={onClear}>
              Show all
            </Button>
          </Stack>
        )
      }
    >
      <CustomizableTable
        variant="embedded"
        tableId="hod-dashboard-progress"
        tableTitle={filter === 'all' ? 'Class and subject progress' : filterLabel}
        columns={columns}
        data={rows}
        getRowKey={(row) => hodRowKey(row as HodDashboardRow)}
        isLoading={loading}
        isRefreshing={refreshing}
        isShowedDense={false}
        isSearch={false}
        isFilter={false}
        isPagination={false}
        showToolbar={false}
        showCheckbox={false}
        noDataText={emptyText}
        wrapperProps={{ sx: { boxShadow: 'none' } }}
        tableContainerProps={{ sx: { overflowX: 'auto' } }}
      />
    </AdminDashboardPanel>
  );
}
