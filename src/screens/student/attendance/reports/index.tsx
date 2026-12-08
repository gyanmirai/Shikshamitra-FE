'use client';

import dayjs from 'dayjs';
import { Label } from 'src/components/label';
import { Box, Typography, LinearProgress } from '@mui/material';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomizableTable from 'src/components/customizabaleTable';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useGetAttendanceRegisterQuery } from 'src/redux/student/attendance-management/api';
import {
  attendanceError,
  isAttendanceRange,
  attendancePercentage,
} from 'src/redux/student/attendance-management/types';

import { useAttendanceReportYear } from './use-attendance-report-year';
import { useAttendanceReportRange } from './use-attendance-report-range';
import { AttendanceReportFilters } from './components/AttendanceReportFilters';
import { AttendanceAiReportButton } from './components/AttendanceAiReportButton';
import { useAttendanceContext, AttendanceClassFilters } from '../setting/attendance-context';

export default function AttendanceReportScreen() {
  const reportYear = useAttendanceReportYear();
  const context = useAttendanceContext(reportYear.override, {
    completeYearHierarchy: reportYear.isLinked,
  });
  const range = useAttendanceReportRange(
    context.params.get('from') || dayjs().startOf('month').format('YYYY-MM-DD'),
    context.params.get('to') || dayjs().format('YYYY-MM-DD'),
    context.update
  );
  const { startDate, endDate } = range;
  const belowTargetOnly = context.params.get('belowTarget') === '1';
  const assignedClassesOnly = context.params.get('assignedOnly') === '1';
  const requestedBoard = context.params.get('board') || undefined;
  const requestedMedium = context.params.get('medium') || undefined;
  const requestedClass = context.params.get('class') || undefined;
  const requestedDivision = context.params.get('division') || undefined;
  const page = Math.max(0, Number(context.params.get('page')) || 0);
  const valid = isAttendanceRange(startDate, endDate);
  const hasLinkedYear = reportYear.isLinked;
  const invalidLinkedPlacement = Boolean(
    hasLinkedYear && context.currentMedium?.id &&
    ((context.params.get('class') && !context.standardId) ||
      (context.params.get('division') && !context.divisionId))
  );
  const assignedFiltersResolved =
    (!requestedBoard || requestedBoard === context.currentBoard?.id) &&
    (!requestedMedium || requestedMedium === context.currentMedium?.id) &&
    (!requestedClass || requestedClass === context.standardId) &&
    (!requestedDivision || requestedDivision === context.divisionId);
  const hasScope = Boolean(context.currentYear?.id && (assignedClassesOnly
    ? assignedFiltersResolved
    : context.currentBoard?.id && context.currentMedium?.id && !invalidLinkedPlacement));
  const loadingScope = reportYear.isLoading || context.isScopeLoading;
  const assignedClassLabel = assignedClassesOnly && requestedClass
    ? context.standards.find(({ id }) => id === context.standardId)?.name
    : undefined;
  const assignedDivisionLabel = assignedClassesOnly && requestedDivision
    ? context.divisions.find(({ id }) => id === context.divisionId)?.name
    : undefined;
  const linkedAiScope = hasLinkedYear && hasScope && !assignedClassesOnly ? {
    currentYear: context.currentYear,
    currentBoard: context.currentBoard,
    currentMedium: context.currentMedium,
  } : undefined;
  const query = useGetAttendanceRegisterQuery(
    {
      academicYearId: context.currentYear?.id ?? '',
      boardId: assignedClassesOnly ? requestedBoard : context.currentBoard?.id,
      educationMediumId: assignedClassesOnly ? requestedMedium : context.currentMedium?.id,
      standardId: context.standardId || undefined,
      divisionId: context.divisionId || undefined,
      startDate,
      endDate,
      belowTargetOnly,
      ...(assignedClassesOnly ? { assignedClassesOnly: true } : {}),
      skipCount: page * 50,
      maxResultCount: 50,
    },
    { skip: !hasScope || !valid }
  );
  const rows = (query.currentData?.rows ?? []).map((row) => ({
    ...row,
    percentageLabel: attendancePercentage(row.percentage),
    completion: `${row.recordedDays}/${row.expectedDays}`,
    calculationState: row.isProvisional
      ? 'Provisional'
      : row.expectedDays === 0
        ? 'Not expected'
        : 'Complete',
    targetState:
      row.isBelowThreshold === true
        ? 'Below school target'
        : row.isBelowThreshold === false && row.percentage != null
          ? 'Meets school target'
          : '—',
  }));
  return (
    <Box sx={{ height: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
      <CustomBreadcrumbs
        heading="Attendance Reports"
        description="Review attendance credit and recording completeness for eligible school days. Provisional percentages exclude unmarked days."
        links={[
          { name: 'Student', href: '/student/dashboard' },
          { name: 'Attendance', href: '/student/attendance/take-attendance' },
          { name: 'Reports' },
        ]}
        action={!assignedClassesOnly && (!hasLinkedYear || linkedAiScope) && (
          <AttendanceAiReportButton
            key={linkedAiScope && [context.currentYear?.id, context.currentBoard?.id, context.currentMedium?.id].join('/')}
            academicContext={linkedAiScope}
          />
        )}
      />
      {reportYear.override && context.currentYear && (
        <Typography variant="body2">Academic year {context.currentYear.name}</Typography>
      )}
      {assignedClassesOnly ? (
        <Typography variant="body2">
          {[assignedClassLabel || 'My assigned classes', assignedDivisionLabel].filter(Boolean).join(' · ')}
        </Typography>
      ) : <AttendanceClassFilters context={context} />}
      <AttendanceReportFilters
        range={range}
        belowTargetOnly={belowTargetOnly}
        onBelowTargetChange={(checked) => context.update({ belowTarget: checked ? '1' : undefined, page: undefined })}
      />
      {loadingScope && <LinearProgress aria-label="Loading attendance report scope" />}
      {!loadingScope && !context.currentYear?.id && (
        <StudentFeedback notificationKey="STU-0630" presentation="inline" severity="info">
          {hasLinkedYear
            ? 'The academic year in this link is unavailable.'
            : 'Select an academic year to view attendance.'}
        </StudentFeedback>
      )}
      {!loadingScope && context.currentYear?.id && !hasScope && (
        <StudentFeedback
          notificationKey="attendance-report-scope"
          presentation="inline"
          severity="info"
        >
          {invalidLinkedPlacement || assignedClassesOnly
            ? 'The class or division in this link is unavailable.'
            : 'Select a board and medium to view attendance.'}
        </StudentFeedback>
      )}
      {!valid && (
        <StudentFeedback notificationKey="STU-0631" presentation="inline" severity="warning">
          Select a valid date range with From before To.
        </StudentFeedback>
      )}
      {query.isError && (
        <StudentFeedback notificationKey="STU-0632" presentation="toast" severity="error">
          {attendanceError(query.error, 'Attendance report could not be loaded.')}
        </StudentFeedback>
      )}
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <CustomizableTable
          tableId="attendance-canonical-register"
          tableTitle="Eligible attendance register"
          exportLabel="Export"
          wrapperProps={{ sx: { height: 1 } }}
          tableContainerProps={{ sx: { height: 1 } }}
          data={rows}
          isLoading={query.isFetching && !query.currentData && !query.isError}
          isRefreshing={query.isFetching && Boolean(query.currentData)}
          errorContent={
            query.isError || !hasScope || !valid ? (
              <Box role="region" aria-label="Attendance report unavailable" />
            ) : undefined
          }
          noDataText={belowTargetOnly
            ? 'No students below the school target match this date range and class scope.'
            : 'No eligible students match this date range and class scope.'}
          serverSidePagination
          isSearch={false}
          isFilter={false}
          showColumns
          showExport
          showFullScreen
          page={page}
          rowsPerPage={50}
          rowsPerPageOptions={[50]}
          totalCount={query.currentData?.totalCount ?? 0}
          onServerPagination={(nextPage) =>
            context.update({ page: String(Math.max(0, nextPage - 1)) })
          }
          columns={[
            { id: 'rollNo', label: 'Roll no.', filterType: 'number' },
            { id: 'fullName', label: 'Student', minWidth: 200, filterType: 'string' },
            { id: 'expectedDays', label: 'Expected days', filterType: 'number' },
            { id: 'recordedDays', label: 'Recorded days', filterType: 'number' },
            { id: 'missingDays', label: 'Unmarked days', filterType: 'number' },
            { id: 'presentCredit', label: 'Present credit', filterType: 'number' },
            { id: 'percentageLabel', label: 'Attendance', isFilter: false },
            { id: 'completion', label: 'Completion', isFilter: false },
            {
              id: 'targetState',
              label: 'School target',
              isSort: false,
              isFilter: false,
              render: (value, row) => (
                <Label
                  color={row.isBelowThreshold === true ? 'warning' : 'default'}
                  title={
                    row.lowAttendanceThreshold == null
                      ? undefined
                      : `School attendance target: ${row.lowAttendanceThreshold}%`
                  }
                >
                  {value}
                </Label>
              ),
            },
            {
              id: 'calculationState',
              label: 'State',
              sticky: true,
              render: (value) => (
                <Label
                  color={
                    value === 'Provisional'
                      ? 'warning'
                      : value === 'Complete'
                        ? 'success'
                        : 'default'
                  }
                >
                  {value}
                </Label>
              ),
            },
          ]}
        />
      </Box>
    </Box>
  );
}
