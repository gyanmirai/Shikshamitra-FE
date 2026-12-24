import type { AttendanceReportRequest } from 'src/redux/student/attendance-management/report-api';

import { useState, useEffect } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Label } from 'src/components/label';
import { formatDateOnly } from 'src/utils/date-only';
import { Box, Button, Typography } from '@mui/material';
import { StudentFeedback } from 'src/components/student-feedback';
import { attendanceError } from 'src/redux/student/attendance-management/types';
import { useGetAttendanceRegisterQuery } from 'src/redux/student/attendance-management/api';
import { usePreviewAttendanceSummaryQuery } from 'src/redux/student/attendance-management/report-api';
import { CurriculumReportPreviewTable } from 'src/screens/academic/curriculum-management/reports/CurriculumReportPreviewTable';
import {
  ReportPreviewDrawer,
  reportPreviewPageSizes,
  ReportPreviewPagination,
} from 'src/components/report-preview-drawer';

import {
  registerReportType,
  attendanceGenderOptions,
  attendanceReportDefinitions,
  attendanceRegisterDisplayRow,
} from '../attendance-report-model';
import { attendanceCriteriaFilters, attendanceScopeFields } from '../attendance-report-criteria';
import StudentReportPreviewTotals from '../../../components/student-report-preview-totals';
import { studentReportPreviewColumn } from '../../../components/student-report-preview-columns';

const registerColumns = [
  { id: 'rollNo', label: 'Roll no.' },
  { id: 'fullName', label: 'Student', wrap: true },
  { id: 'expectedDays', label: 'Expected days' },
  { id: 'recordedDays', label: 'Recorded days' },
  { id: 'missingDays', label: 'Unmarked days' },
  { id: 'presentCredit', label: 'Present credit' },
  { id: 'percentageLabel', label: 'Attendance' },
  { id: 'completion', label: 'Completion' },
  { id: 'calculationState', label: 'State' },
] as const;

export default function AttendanceRegisterPreview({
  owner,
  request,
  onClose,
  onQueue,
  onDownload,
  busy,
  scopeLabel,
}: {
  owner: string;
  request: AttendanceReportRequest;
  onClose: () => void;
  onQueue?: () => void;
  onDownload?: () => void;
  busy?: boolean;
  scopeLabel?: string;
}) {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(reportPreviewPageSizes[0]);
  const { format, gender, criteria, reportType = registerReportType, ...scope } = request;
  const summary = reportType !== registerReportType || Boolean(criteria);
  const definition = attendanceReportDefinitions[reportType];
  const pagination = { skipCount: page * pageSize, maxResultCount: pageSize };
  const registerQuery = useGetAttendanceRegisterQuery(
    {
      ...scope,
      owner,
      ...pagination,
    },
    { skip: summary, refetchOnMountOrArgChange: true }
  );
  const summaryQuery = usePreviewAttendanceSummaryQuery(
    { owner, request: { ...request, ...pagination } },
    { skip: !summary, refetchOnMountOrArgChange: true }
  );
  const query = summary ? summaryQuery : registerQuery;
  const accessDenied =
    query.error && 'status' in query.error && [401, 403].includes(Number(query.error.status));
  const records = query.isError ? undefined : query.currentData;
  const totalCount = accessDenied ? 0 : (records?.totalCount ?? query.data?.totalCount ?? 0);
  const maxPage = Math.max(0, Math.ceil(totalCount / pageSize) - 1);
  const loading = query.isFetching && !records;
  const rows = query.isError
    ? []
    : summary
      ? (summaryQuery.currentData?.rows ?? [])
      : (registerQuery.currentData?.rows ?? []).map((entry) => {
          const row = attendanceRegisterDisplayRow(entry);
          return Object.fromEntries(
            registerColumns.map(({ id }) => [id, row[id] == null ? null : String(row[id])])
          );
        });
  const columns = summary
    ? (summaryQuery.currentData?.columns ?? []).map(studentReportPreviewColumn)
    : [...registerColumns];
  const fromDate = formatDateOnly(scope.startDate.slice(0, 10));
  const toDate = formatDateOnly(scope.endDate.slice(0, 10));
  const periodLabel = {
    register: `${fromDate} – ${toDate}`,
    daily: fromDate,
    month: formatDateOnly(scope.startDate.slice(0, 10), 'MMMM YYYY'),
    'monthly-range': `${fromDate} – ${toDate}`,
  }[definition.period];
  const genderLabel = attendanceGenderOptions.find(({ value }) => value === gender)?.label;
  const selectedFilters = criteria ? attendanceCriteriaFilters(reportType).flatMap(({ key, label, choices }) => {
    const selected = choices.filter((choice) => criteria[key]?.includes(choice.value)).map((choice) => choice.label);
    return selected.length ? [`${label}: ${selected.join(', ')}`] : [];
  }) : [];
  const savedScope = criteria && !scopeLabel ? attendanceScopeFields.flatMap(([key, , , label]) => criteria[key].length ? [`${criteria[key].length} ${label} selected`] : []) : [];
  const strengthOnly =
    reportType === 'MonthlyStrengthSummary' || reportType === 'MonthlyStrengthSummaryDateRange';
  const previewHelp = strengthOnly
    ? 'Opening and closing strength use the first and last applicable school days.'
    : reportType === 'MonthlyStrengthAttendanceSummary'
      ? 'Monthly attendance counts are student-days. Draft marks do not count as submitted attendance.'
    : reportType !== registerReportType
      ? 'Draft marks do not count as submitted attendance.'
      : 'Provisional percentages exclude unmarked days.';
  const previewScope = [
    scopeLabel,
    periodLabel,
    genderLabel,
    ...savedScope,
    ...selectedFilters,
    scope.assignedClassesOnly ? 'My assigned classes' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  useEffect(() => {
    if (records && page > maxPage) setPage(maxPage);
  }, [maxPage, page, records]);

  return (
    <ReportPreviewDrawer
      open
      title={definition.name}
      scopeText={previewScope}
      totalCount={totalCount}
      isLoading={loading}
      closeDisabled={busy}
      onClose={onClose}
      footer={
        !accessDenied &&
        (onQueue || onDownload) && (
          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
            {onQueue ? (
              <Button
                size="small"
                variant="contained"
                loading={busy}
                disabled={!records?.totalCount || query.isFetching || query.isError}
                startIcon={<Iconify icon="mdi:tray-arrow-down" />}
                onClick={onQueue}
              >
                Queue export
              </Button>
            ) : (
              <Button
                size="small"
                variant="contained"
                loading={busy}
                startIcon={<Iconify icon={format === 'pdf' ? GlobalIcons.pdf : GlobalIcons.excel} />}
                onClick={onDownload}
              >
                {format === 'pdf' ? 'Open PDF' : 'Download Excel'}
              </Button>
            )}
          </Box>
        )
      }
    >
      <Box sx={{ px: { xs: 2, sm: 3 }, py: 1.5 }}>
        <Typography variant="caption" color="text.secondary">
          {scopeLabel ? previewHelp : 'Showing current records with the saved filters.'}
        </Typography>
        {criteria && reportType !== registerReportType && (criteria.attendanceStatuses.length > 0 || criteria.recordingStatuses.length > 0) && (
          <Typography variant="caption" color="text.secondary" display="block">Totals reflect the matching division rows.</Typography>
        )}
      </Box>
      {query.isError && (
        <Box sx={{ p: 1 }}>
          <StudentFeedback
            presentation="inline"
            severity={accessDenied ? 'warning' : 'error'}
            notificationKey="attendance-preview-error"
          >
            {attendanceError(query.error, 'Attendance preview could not be loaded.')}
            {!accessDenied && (
              <Button size="small" onClick={() => query.refetch()}>
                Retry
              </Button>
            )}
          </StudentFeedback>
        </Box>
      )}
      {!accessDenied && (!query.isError || records) && (
        <>
          {summaryQuery.currentData?.summary && criteria && (
            <StudentReportPreviewTotals totals={Object.entries(summaryQuery.currentData.summary)} />
          )}
          <CurriculumReportPreviewTable
            columns={columns}
            rows={rows}
            label={summary ? `${definition.name} preview` : 'Attendance register preview'}
            rowsPerPage={pageSize}
            isLoading={loading}
            isRefreshing={query.isFetching}
            renderCell={(column, value) => {
              if (!criteria || !['Recording Status', 'Attendance Status'].includes(column)) return value;
              const color = ['Complete', 'Meets Target', 'No Unmarked'].includes(value) ? 'success'
                : ['Below Target', 'Has Unmarked', 'Provisional'].includes(value) ? 'warning' : 'default';
              return <Label variant="soft" color={color}>{value}</Label>;
            }}
            emptyText={
              definition.period === 'month' || definition.period === 'monthly-range'
                ? 'No strength or attendance data matches the selected period and filters.'
                : 'No eligible students match the selected filters.'
            }
          />
          {totalCount > 0 && <ReportPreviewPagination
            count={totalCount}
            page={Math.min(page, maxPage)}
            rowsPerPage={pageSize}
            disabled={loading}
            onPageChange={(_, next) => setPage(next)}
            onRowsPerPageChange={(event) => {
              setPageSize(Number(event.target.value));
              setPage(0);
            }}
          />}
        </>
      )}
    </ReportPreviewDrawer>
  );
}
