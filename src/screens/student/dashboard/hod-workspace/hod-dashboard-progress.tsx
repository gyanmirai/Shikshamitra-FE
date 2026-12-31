import type { IData, IColumn } from 'src/components/customizabaleTable/types';
import type {
  HodDashboardRow,
  HodStudentDashboard,
  HodDashboardRegister,
} from 'src/redux/student/dashboard/student-module-dashboard-types';

import { fNumber } from 'src/utils/format-number';
import { fDate } from 'src/utils/format-time';
import CustomizableTable from 'src/components/customizabaleTable';
import { Box, Stack, Button, Typography, LinearProgress } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';

import { HodRegisterStatus, dashboardProgressSx } from './hod-dashboard-attendance';
import {
  hodRowKey,
  hodClasses,
  hodClassKey,
  hodClassName,
  hodTeacherNames,
} from './hod-dashboard-data';
import {
  AdminDashboardPanel,
  DashboardActionButton,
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
      <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>
        {fNumber(completedChapters)}/{fNumber(totalChapters)}
      </Typography>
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

export function HodTeachersDialog({
  data,
  onClose,
}: {
  data: HodStudentDashboard;
  onClose: () => void;
}) {
  const rows = (data.reportingTeachers ?? []).map((teacher) => {
    const assignments = data.rows.filter((row) =>
      row.teachers?.some(({ id }) => id === teacher.id)
    );
    return {
      ...teacher,
      classes: hodClasses(assignments)
        .map(({ label }) => label)
        .join(', '),
      subjects: [...new Set(assignments.map(({ subjectName }) => subjectName))].join(', '),
    };
  });
  const columns: IColumn[] = [
    {
      id: 'name',
      label: 'Teacher',
      rowHeader: true,
      minWidth: 130,
      isSort: false,
      isFilter: false,
    },
    { id: 'classes', label: 'Classes', minWidth: 120, isSort: false, isFilter: false },
    { id: 'subjects', label: 'Subjects', minWidth: 100, isSort: false, isFilter: false },
  ];
  return (
    <CustomDialog
      open
      handleClose={onClose}
      title="Reporting Teachers"
      maxWidth="md"
      hasForm={false}
      guardUnsavedChanges={false}
    >
      <DialogScrollContent>
        <CustomizableTable
          variant="embedded"
          tableId="hod-dashboard-teachers"
          tableTitle="Reporting teachers"
          columns={columns}
          data={rows}
          getRowKey={(row) => row.id}
          isShowedDense={false}
          isSearch={false}
          isFilter={false}
          isPagination={false}
          showToolbar={false}
          showCheckbox={false}
          noDataText="No reporting teachers match these filters."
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
            {Boolean(row.teachers?.length) && (
              <Stack spacing={0.5}>
                <Typography variant="subtitle2">Reporting teachers</Typography>
                <Typography variant="body2">{hodTeacherNames(row)}</Typography>
              </Stack>
            )}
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
                  <Stack spacing={0.5}>
                    <Typography variant="body2" color="text.secondary">
                      {fNumber(row.behindChapters!)}{' '}
                      {row.behindChapters === 1 ? 'overdue chapter' : 'overdue chapters'}
                    </Typography>
                    {row.behindChapterItems?.map((chapter) => (
                      <Stack
                        key={chapter.id}
                        direction="row"
                        alignItems="center"
                        justifyContent="space-between"
                        gap={1}
                      >
                        <Typography variant="body2">{chapter.title}</Typography>
                        {chapter.dueDate && (
                          <Typography variant="caption" color="text.secondary">
                            {fDate(chapter.dueDate)}
                          </Typography>
                        )}
                      </Stack>
                    ))}
                  </Stack>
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
  search = '',
}: {
  data?: HodStudentDashboard;
  loading: boolean;
  refreshing: boolean;
  filter: ProgressFilter;
  onClear: () => void;
  onOpenClass: (row: HodDashboardRow) => void;
  search?: string;
}) {
  const searchTerm = search.trim().toLocaleLowerCase();
  const rows = (data?.rows ?? []).filter((row) => {
    if (
      searchTerm &&
      ![
        hodClassName(row),
        row.subjectName,
        hodTeacherNames(row),
        row.boardName,
        row.mediumName,
      ].some((value) => value?.toLocaleLowerCase().includes(searchTerm))
    )
      return false;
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
        label: 'Class / Division',
        rowHeader: true,
        minWidth: 100,
        render: (_value, row) => classLabels.get(hodClassKey(row as HodDashboardRow)),
      },
      { id: 'subjectName', label: 'Subject', minWidth: 95 },
      {
        id: 'teachers',
        label: 'Teacher',
        minWidth: 120,
        render: (_value, row) => hodTeacherNames(row as HodDashboardRow),
      },
      ...(data?.canViewProgress
        ? [
            {
              id: 'progress',
              label: 'Syllabus progress',
              minWidth: 160,
              render: (_value: unknown, row: IData) => (
                <SyllabusProgress row={row as HodDashboardRow} />
              ),
            },
            {
              id: 'behindChapters',
              label: 'Behind schedule',
              minWidth: 90,
              align: 'right' as const,
              render: (value: number | null) => (value == null ? <MissingValue /> : fNumber(value)),
            },
          ]
        : []),
      ...(data?.canViewEvaluations
        ? [
            {
              id: 'pendingEvaluations',
              label: 'Pending evaluations',
              minWidth: 100,
              align: 'right' as const,
              render: (value: number | null) => (value == null ? <MissingValue /> : fNumber(value)),
            },
          ]
        : []),
      {
        id: 'action',
        label: 'Action',
        align: 'right',
        minWidth: 64,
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
            <DashboardActionButton
              label={`Open class details for ${hodClassName(row)}, ${row.subjectName}`}
              onClick={() => onOpenClass(row)}
            />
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
