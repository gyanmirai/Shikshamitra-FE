import type { AttendanceReportRequest } from 'src/redux/student/attendance-management/report-api';

import { useState, useEffect } from 'react';
import { Iconify } from 'src/components/iconify';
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

const registerColumns = [
  { id: 'rollNo', label: 'Roll no.' },
  { id: 'fullName', label: 'Student', wrap: true },
  { id: 'expectedDays', label: 'Expected days' },
  { id: 'recordedDays', label: 'Recorded days' },
  { id: 'missingDays', label: 'Unmarked days' },
  { id: 'presentCredit', label: 'Present credit' },
  { id: 'percentageLabel', label: 'Attendance' },
  { id: 'completion', label: 'Completion' },
  { id: 'targetState', label: 'School target' },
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
  const { format, gender, reportType = registerReportType, ...scope } = request;
  const summary = reportType !== registerReportType;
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
  const records = accessDenied ? undefined : query.currentData;
  const totalCount = accessDenied ? 0 : (records?.totalCount ?? query.data?.totalCount ?? 0);
  const maxPage = Math.max(0, Math.ceil(totalCount / pageSize) - 1);
  const loading = query.isFetching && !records;
  const rows = accessDenied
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
    ? (summaryQuery.currentData?.columns ?? []).map((label) => ({ id: label, label }))
    : [...registerColumns];
  const fromDate = formatDateOnly(scope.startDate.slice(0, 10), 'DD/MM/YYYY');
  const toDate = formatDateOnly(scope.endDate.slice(0, 10), 'DD/MM/YYYY');
  const periodLabel = {
    register: `${fromDate} – ${toDate}`,
    daily: fromDate,
    month: formatDateOnly(scope.startDate.slice(0, 10), 'MMMM YYYY'),
    'monthly-range': `${fromDate} – ${toDate}`,
  }[definition.period];
  const genderLabel = attendanceGenderOptions.find(({ value }) => value === gender)?.label;
  const strengthOnly =
    reportType === 'MonthlyStrengthSummary' || reportType === 'MonthlyStrengthSummaryDateRange';
  const previewHelp = strengthOnly
    ? 'Opening and closing strength use the first and last applicable school days.'
    : summary
      ? 'Draft marks do not count as submitted attendance.'
      : 'Provisional percentages exclude unmarked days.';

  useEffect(() => {
    if (records && page > maxPage) setPage(maxPage);
  }, [maxPage, page, records]);

  return (
    <ReportPreviewDrawer
      open
      title={definition.name}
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
                startIcon={
                  <Iconify icon={format === 'pdf' ? 'mdi:file-pdf-box' : 'mdi:download-outline'} />
                }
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
        <Typography variant="body2">
          {[
            scopeLabel,
            periodLabel,
            genderLabel,
            scope.assignedClassesOnly ? 'My assigned classes' : null,
            scope.belowTargetOnly ? 'Below school target only' : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {scopeLabel ? previewHelp : 'Showing current records with the saved filters.'}
        </Typography>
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
          <CurriculumReportPreviewTable
            columns={columns}
            rows={rows}
            label={summary ? `${definition.name} preview` : 'Attendance register preview'}
            rowsPerPage={pageSize}
            isLoading={loading}
            isRefreshing={query.isFetching}
            emptyText={
              definition.period === 'month' || definition.period === 'monthly-range'
                ? 'No strength or attendance data matches the selected period and filters.'
                : 'No eligible students match the selected filters.'
            }
          />
          <ReportPreviewPagination
            count={totalCount}
            page={Math.min(page, maxPage)}
            rowsPerPage={pageSize}
            disabled={loading}
            onPageChange={(_, next) => setPage(next)}
            onRowsPerPageChange={(event) => {
              setPageSize(Number(event.target.value));
              setPage(0);
            }}
          />
        </>
      )}
    </ReportPreviewDrawer>
  );
}
