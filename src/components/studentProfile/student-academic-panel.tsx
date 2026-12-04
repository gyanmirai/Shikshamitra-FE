import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  StudentAcademicContext,
  StudentAcademicSection,
} from 'src/redux/student/records/student-profile-academic-api';

import dynamic from 'next/dynamic';
import { useMemo, useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { Box, Stack, Button } from '@mui/material';
import { fPercent } from 'src/utils/format-number';
import { RouterLink } from 'src/routes/components';
import CustomSelect from 'src/components/custom-select';
import { fDate, formatStr } from 'src/utils/format-time';
import CustomizableTable from 'src/components/customizabaleTable';
import { FormSectionCard } from 'src/components/form-section-card';
import { formatLearningTaskDateTime } from 'src/utils/learning-task-date-time';
import { useGetStudentProfileAcademicSectionQuery } from 'src/redux/student/records/student-profile-academic-api';

import { StudentAcademicDetail } from './student-academic-detail';
import { AcademicStatusLabel } from './academic-record-presenters';
import {
  examStatuses,
  taskStatuses,
  isAcademicAccessDenied,
  matchesAcademicContext,
} from './academic-panel-model';
import {
  AcademicLoading,
  AcademicLoadError,
  AcademicAccessNotice,
  AcademicAvailabilityNotice,
} from './academic-panel-feedback';

import type { AcademicDetailSelection } from './student-academic-detail';

const StudentAcademicTimetable = dynamic(
  () => import('./student-academic-timetable').then((module) => module.StudentAcademicTimetable),
  { loading: () => <AcademicLoading label="Loading timetable" /> }
);

const subjectColumns: IColumn[] = [
  { id: 'subjectName', label: 'Subject', minWidth: 135, rowHeader: true },
  { id: 'averagePercentage', label: 'Average', minWidth: 95, render: (value) => fPercent(value) },
  { id: 'examCount', label: 'Exams counted', minWidth: 120 },
];

const taskColumns = (
  [
    { id: 'title', label: 'Task', minWidth: 150, rowHeader: true },
    {
      id: 'type',
      label: 'Type',
      minWidth: 95,
      render: (value) => (value === 'homework' ? 'Homework' : 'Assignment'),
    },
    { id: 'subjectName', label: 'Subject', minWidth: 125 },
    {
      id: 'dueDate',
      label: 'Due date',
      minWidth: 140,
      render: (value) =>
        value ? formatLearningTaskDateTime(value, formatStr.split.dateTime) : '—',
    },
    {
      id: 'status',
      label: 'Submission status',
      minWidth: 145,
      render: (value) => <AcademicStatusLabel status={value} type="task" />,
    },
  ] satisfies IColumn[]
).map((column) => ({ ...column, isSort: false }));

const examColumns = (
  [
    { id: 'title', label: 'Exam', minWidth: 150, rowHeader: true },
    {
      id: 'examDate',
      label: 'Date',
      minWidth: 110,
      render: (value) => (value ? fDate(value, formatStr.split.date) : '—'),
    },
    {
      id: 'status',
      label: 'Exam status',
      minWidth: 110,
      render: (value) => <AcademicStatusLabel status={value} type="exam" />,
    },
    {
      id: 'resultStatus',
      label: 'Result status',
      minWidth: 110,
      render: (value) => <AcademicStatusLabel status={value} type="result" />,
    },
  ] satisfies IColumn[]
).map((column) => ({ ...column, isSort: false }));

const emptyText = {
  'subject-performance': 'No released subject marks for this academic year.',
  'learning-tasks': 'No published homework or assignments for this student.',
  exams: 'No eligible exams for this student.',
};

export function StudentAcademicPanel({
  context,
  section,
  title,
  icon,
  descriptionTooltip,
  canRead,
  canViewResults,
  examSubject,
  examHref,
  clearExamSubject,
}: {
  context: StudentAcademicContext;
  section: StudentAcademicSection;
  title: string;
  icon: string;
  descriptionTooltip: string;
  canRead: boolean;
  canViewResults: boolean;
  examSubject?: string;
  examHref?: (subjectId: string) => string;
  clearExamSubject: () => void;
}) {
  const isExam = section === 'exams';
  const isLearning = section === 'learning-tasks';
  const paginated = isExam || isLearning;
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(isLearning ? 20 : 10);
  const [status, setStatus] = useState('all');
  const [taskSubject, setTaskSubject] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [selection, setSelection] = useState<AcademicDetailSelection | null>(null);
  const args = {
    ...context,
    section,
    ...(paginated && { pageNumber: page + 1, pageSize }),
    ...(status !== 'all' && { status }),
    ...(isLearning && taskSubject !== 'all' && { subjectId: taskSubject }),
    ...(isExam && examSubject && { subjectId: examSubject }),
    ...(isExam && search && { search }),
  };
  const query = useGetStudentProfileAcademicSectionQuery(
    canRead && context.studentId && context.academicYearId ? args : skipToken,
    { refetchOnMountOrArgChange: 30 }
  );
  const current = query.currentData;
  const data = matchesAcademicContext(current, context) ? current : undefined;
  // Subject choices are independent of filters and pages. Keep them in place while
  // the next page loads without retaining task rows from the previous request.
  const subjects = matchesAcademicContext(query.data, context) ? (query.data?.subjects ?? []) : [];
  const loading = query.isLoading || (query.isFetching && !data);
  const setSearchInputAndResetPage = (value: string) => {
    setSearchInput(value);
    if (!value) {
      setSearch('');
      setPage(0);
    }
  };
  const clearCriteria = () => {
    setStatus('all');
    setTaskSubject('all');
    setSearchInputAndResetPage('');
    if (examSubject) clearExamSubject();
  };

  const columns = useMemo(() => {
    if (isLearning) return taskColumns;
    if (isExam) return examColumns;
    if (!examHref) return subjectColumns;
    return [
      ...subjectColumns,
      {
        id: 'examBreakdown',
        label: 'Details',
        minWidth: 115,
        render: (_, row) => (
          <Button
            component={RouterLink}
            href={examHref(row.subjectId)}
            prefetch={false}
            scroll={false}
            variant="text"
            color="inherit"
            size="small"
            aria-label={`View exam marks for ${row.subjectName}`}
          >
            View marks
          </Button>
        ),
      },
    ] satisfies IColumn[];
  }, [examHref, isExam, isLearning]);

  const accessDenied = !canRead || (query.isError && isAcademicAccessDenied(query.error));
  const availability =
    !context.studentId || !context.academicYearId
      ? 'noEnrollment'
      : !query.isError
        ? data?.availability
        : undefined;
  const unavailable = availability && availability !== 'available';
  const statusFilter = (
    <CustomSelect
      label="Status"
      size="small"
      options={[{ value: 'all', label: 'All statuses' }, ...(isExam ? examStatuses : taskStatuses)]}
      value={status}
      onChange={(value) => {
        setStatus(String(value));
        setPage(0);
      }}
      formControlProps={{ sx: { minWidth: isExam ? 150 : 0 } }}
    />
  );
  const homeworkFilters = isLearning && !accessDenied && !unavailable && (
    <Box
      role="group"
      aria-label="Homework filters"
      sx={{
        display: 'grid',
        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
        gap: 1,
        width: { xs: 1, md: 304 },
      }}
    >
      <CustomSelect
        label="Subject"
        size="small"
        options={[
          { value: 'all', label: 'All subjects' },
          ...subjects.map(({ id, name }) => ({ value: id, label: name })),
        ]}
        isLoading={loading && subjects.length === 0}
        value={taskSubject}
        onChange={(value) => {
          setTaskSubject(String(value));
          setPage(0);
        }}
        formControlProps={{ sx: { minWidth: 0 } }}
      />
      {statusFilter}
    </Box>
  );

  const renderContent = () => {
    if (accessDenied) return <AcademicAccessNotice />;
    if (unavailable) return <AcademicAvailabilityNotice availability={availability} />;
    if (section === 'timetable') {
      if (loading) return <AcademicLoading label="Loading timetable" />;
      if (query.isError || !data) return <AcademicLoadError onRetry={query.refetch} />;
      return <StudentAcademicTimetable periods={data.periods} />;
    }

    const failed = !loading && (query.isError || !data);
    return (
      <>
        <CustomizableTable
          tableId={`student-profile-academic-${section}`}
          tableTitle={title}
          variant="embedded"
          columns={columns}
          data={failed ? [] : (data?.items ?? [])}
          getRowKey={(row) => row.id ?? row.subjectId}
          getRowAction={
            isLearning || isExam
              ? (row) => ({
                  label: `View ${row.title}`,
                  onClick: () => setSelection({ id: row.id, title: row.title, section }),
                })
              : undefined
          }
          isLoading={loading}
          isRefreshing={query.isFetching && !!data && !failed}
          noDataText={emptyText[section]}
          errorContent={failed ? <AcademicLoadError onRetry={query.refetch} /> : undefined}
          showToolbar={isExam}
          showColumns={false}
          showExport={false}
          showFullScreen={false}
          isFilter={false}
          isSearch={isExam}
          isShowedDense={false}
          serverSidePagination={paginated}
          isPagination={paginated}
          page={page}
          totalCount={data?.totalCount ?? 0}
          rowsPerPage={pageSize}
          rowsPerPageOptions={[10, 20, 50]}
          paginationDisabled={loading || failed}
          onServerPagination={(next, size) => {
            setPage(size === pageSize ? next - 1 : 0);
            setPageSize(size);
          }}
          serverSideSearch={isExam}
          searchTerm={searchInput}
          searchFieldProps={{ placeholder: 'Search exams', inputProps: { maxLength: 120 } }}
          onSearchInputChange={setSearchInputAndResetPage}
          onServerSearch={(value) => {
            const next = value.trim();
            if (next !== search) {
              setSearch(next);
              setPage(0);
            }
          }}
          externalFiltersActive={status !== 'all' || taskSubject !== 'all' || !!examSubject}
          onClearCriteria={clearCriteria}
          toolbarFilters={
            isExam && (
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                {statusFilter}
                {examSubject && (
                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    onClick={clearExamSubject}
                  >
                    Clear subject filter
                  </Button>
                )}
              </Stack>
            )
          }
          wrapperProps={{ sx: { minHeight: { xs: 224, lg: 0 }, minWidth: 0 } }}
        />
        {selection && (
          <Box>
            <StudentAcademicDetail
              context={context}
              selection={selection}
              canViewResults={canViewResults}
              onClose={() => setSelection(null)}
            />
          </Box>
        )}
      </>
    );
  };

  return (
    <FormSectionCard
      title={title}
      icon={icon}
      descriptionTooltip={descriptionTooltip}
      action={homeworkFilters}
      actionFullWidthOnMobile
      sx={{ flex: 1, minHeight: { xs: 280, lg: 0 }, minWidth: 0 }}
      contentSx={{ height: { lg: 1 }, minHeight: 0 }}
    >
      {renderContent()}
    </FormSectionCard>
  );
}
