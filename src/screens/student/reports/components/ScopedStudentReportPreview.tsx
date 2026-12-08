import type {
  RecordsReportType,
  RecordsReportInput,
  RecordsReportFormat,
} from 'src/redux/student/records/student-record-reports-api';

import { useEffect } from 'react';
import { Iconify } from 'src/components/iconify';
import { fNumber } from 'src/utils/format-number';
import { formatDateOnly } from 'src/utils/date-only';
import { fDateTime, formatStr } from 'src/utils/format-time';
import { Box, Stack, Button, Typography } from '@mui/material';
import { StudentFeedback } from 'src/components/student-feedback';
import { ReportPreviewDrawer, ReportPreviewPagination } from 'src/components/report-preview-drawer';
import { CurriculumReportPreviewTable } from 'src/screens/academic/curriculum-management/reports/CurriculumReportPreviewTable';

import { useScopedStudentReportPreview } from '../hooks/use-scoped-student-report-preview';
import {
  reportCellValue,
  getStudentReportError,
  reportRegenerationInput,
  studentReportFormatLabel,
  studentReportExportFormat,
  complianceReportDefinitions,
} from '../utils/compliance-report-model';

type Props = {
  request: RecordsReportInput;
  title: string;
  scopeLabel: string;
  canGenerate?: boolean;
  onClose: () => void;
  onClearFilters?: () => void;
  onQueue?: (request: RecordsReportInput) => Promise<void>;
  isQueueing?: boolean;
  readOnly?: boolean;
  onDownload?: () => void | Promise<void>;
  isDownloading?: boolean;
  format?: RecordsReportFormat;
};

const numericColumns = new Set(['Active students', 'Age (years)', 'Roll number', 'Serial no.']);
const reportEmptyTexts: Partial<Record<RecordsReportType, string>> = {
  BirthdayWishList: 'No birthdays match the selected scope and dates.',
  LeftStudentList: 'No recorded exits match this report’s filters.',
  AddressLabels: 'No address labels are available for the selected scope.',
  StudentDetailForm: 'The selected student is unavailable within this report’s scope.',
  StudentRegister: 'No enrolled students match the selected academic scope.',
  StudentRegisterWithAddress: 'No enrolled students match the selected academic scope.',
  NewStudentAdmissions: 'No new student activations match the selected scope and dates.',
  AdmissionCategoryList: 'No students match the selected scope and admission category.',
  StudentDataVerification: 'No missing student data was found in the selected scope.',
};

export default function ScopedStudentReportPreview({
  request,
  title,
  scopeLabel,
  canGenerate = false,
  onClose,
  onClearFilters,
  onQueue,
  isQueueing,
  readOnly,
  onDownload,
  isDownloading,
  format = request.format ?? studentReportExportFormat(request.reportType),
}: Props) {
  const { preview, page, setPage, size, setSize } = useScopedStudentReportPreview(request);
  const { boardId, mediumId, standardId, divisionId, exitFrom, exitTo, admissionTrack } = request;
  const dateColumn =
    request.reportType === 'LeftStudentList'
      ? 'Exit date'
      : request.reportType === 'NewStudentAdmissions'
        ? 'Activation date'
        : undefined;
  const isCompliance = Object.hasOwn(complianceReportDefinitions, request.reportType);
  const canQueue = !readOnly && canGenerate && onQueue;
  const canDownload = readOnly && onDownload;
  const busy = Boolean(isQueueing || isDownloading);
  const hasFilters = Boolean(
    boardId || mediumId || standardId || divisionId || exitFrom || exitTo || admissionTrack
  );
  const accessDenied =
    preview.error && 'status' in preview.error && [401, 403].includes(Number(preview.error.status));
  const data = preview.isError ? undefined : preview.currentData;
  const scopeSummary = preview.isError ? undefined : (data ?? preview.data);
  const totalCount = scopeSummary?.totalCount ?? 0;
  const maxPage = Math.max(0, Math.ceil(totalCount / size) - 1);
  const isLoading = preview.isFetching && !data && !preview.isError;
  const empty = data?.totalCount === 0;
  const columns = (data?.columns ?? []).map((label) => ({
    id: label,
    label,
    align: numericColumns.has(label) ? ('right' as const) : undefined,
    wrap: ['Address', 'Local address', 'Permanent address', 'Value', 'Issues'].includes(label),
  }));
  const rows = data?.rows ?? [];
  const visibleRows = isCompliance
    ? rows.map((row) =>
        Object.fromEntries(
          Object.entries(row).map(([column, value]) => [
            column,
            column === 'Last UDISE export' && value
              ? fDateTime(value, formatStr.split.dateTime)
              : reportCellValue(column, value),
          ])
        )
      )
    : dateColumn
      ? rows.map((row) => {
          const value = row[dateColumn];
          return value ? { ...row, [dateColumn]: formatDateOnly(value, 'DD/MM/YYYY') } : row;
        })
      : rows;

  useEffect(() => {
    if (data && page > maxPage) setPage(maxPage);
  }, [data, maxPage, page, setPage]);

  return (
    <ReportPreviewDrawer
      open
      title={title}
      totalCount={totalCount}
      isLoading={isLoading}
      closeDisabled={busy}
      onClose={onClose}
      footer={
        !accessDenied &&
        (canQueue || canDownload) && (
          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
            {canQueue ? (
              <Button
                size="small"
                variant="contained"
                loading={isQueueing}
                disabled={!data || empty || preview.isFetching}
                startIcon={<Iconify icon="mdi:tray-arrow-down" />}
                onClick={() => canQueue(reportRegenerationInput(request))}
              >
                Queue export
              </Button>
            ) : (
              <Button
                size="small"
                variant="contained"
                loading={isDownloading}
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
      <Stack spacing={0.5} sx={{ px: { xs: 2, sm: 3 }, py: 1.5, flexShrink: 0 }}>
        <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
          {scopeLabel}
        </Typography>
        {readOnly && (
          <Typography variant="caption" color="text.secondary">
            Showing current records with the saved filters.
          </Typography>
        )}
        {isCompliance && (
          <Typography variant="caption" color="text.secondary">
            Current saved statuses for active eligible Student Records. Policy masks apply to
            preview and exports.
          </Typography>
        )}
        {!readOnly && !canGenerate && (
          <Typography variant="caption" color="text.secondary">
            {studentReportFormatLabel(format)} export requires permission to generate reports.
          </Typography>
        )}
        {request.reportType === 'AddressLabels' &&
          scopeSummary?.skippedCount != null &&
          scopeSummary.skippedCount > 0 && (
            <Typography variant="body2" color="text.secondary">
              {scopeSummary.skippedCount === 1
                ? '1 student skipped because an address label was unavailable.'
                : `${fNumber(scopeSummary.skippedCount)} students skipped because an address label was unavailable.`}
            </Typography>
          )}
      </Stack>
      {preview.isError ? (
        <Stack sx={{ p: 2, flex: 1 }} spacing={1} alignItems="flex-start">
          <StudentFeedback
            notificationKey="student-records-preview-error"
            presentation="inline"
            severity={accessDenied ? 'warning' : 'error'}
          >
            {accessDenied
              ? 'You no longer have access to preview this report.'
              : getStudentReportError(preview.error, 'The report preview could not be loaded.')}
          </StudentFeedback>
          {!accessDenied && (
            <Button size="small" onClick={() => preview.refetch()}>
              Retry
            </Button>
          )}
        </Stack>
      ) : (
        <>
          <CurriculumReportPreviewTable
            label={`${title} preview`}
            columns={columns}
            rows={visibleRows}
            isLoading={isLoading}
            isRefreshing={preview.isFetching && Boolean(data)}
            rowsPerPage={size}
            emptyText={
              reportEmptyTexts[request.reportType] ??
              (isCompliance
                ? 'No students match this report scope.'
                : 'No active students match this report’s filters.')
            }
          />
          {empty && hasFilters && !readOnly && onClearFilters && (
            <Box sx={{ px: { xs: 2, sm: 3 }, py: 1, flexShrink: 0 }}>
              <Button size="small" variant="outlined" color="inherit" onClick={onClearFilters}>
                Clear filters
              </Button>
            </Box>
          )}
          {scopeSummary?.grandTotal != null && (
            <Stack
              direction="row"
              justifyContent="space-between"
              gap={1}
              sx={{ px: { xs: 2, sm: 3 }, py: 1, flexShrink: 0, bgcolor: 'action.selected' }}
            >
              <Typography variant="subtitle2">Grand total</Typography>
              <Typography variant="subtitle2">{fNumber(scopeSummary.grandTotal)}</Typography>
            </Stack>
          )}
          {totalCount > 0 && (
            <ReportPreviewPagination
              count={totalCount}
              page={Math.min(page, maxPage)}
              rowsPerPage={size}
              disabled={busy || isLoading}
              onPageChange={(_, nextPage) => setPage(nextPage)}
              onRowsPerPageChange={(event) => {
                setSize(Number(event.target.value));
                setPage(0);
              }}
            />
          )}
        </>
      )}
    </ReportPreviewDrawer>
  );
}
