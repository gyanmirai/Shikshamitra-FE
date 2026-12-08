import type { AdmissionReportRequest } from 'src/redux/student/admissions/admission-reports-api';

import { useEffect, useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, Button, Typography } from '@mui/material';
import { StudentFeedback } from 'src/components/student-feedback';
import { usePreviewAdmissionReportQuery } from 'src/redux/student/admissions/admission-reports-api';
import { CurriculumReportPreviewTable } from 'src/screens/academic/curriculum-management/reports/CurriculumReportPreviewTable';
import {
  ReportPreviewDrawer,
  ReportPreviewPagination,
  reportPreviewPageSizes,
} from 'src/components/report-preview-drawer';

import {
  canQueueReport,
  reportDefinitions,
  reportExportInput,
  isReportAccessError,
  isCurrentQueueTotal,
} from './admission-report-model';

const summaryLabels: Record<string, string> = {
  verifiedCases: 'Verified cases',
  pendingCases: 'Pending cases',
  missing: 'Missing',
  pendingReview: 'Pending review',
  accepted: 'Accepted',
  replacementRequested: 'Replacement requested',
  waived: 'Waived',
};

export default function AdmissionReportPreview({
  owner,
  request,
  onQueue,
  isQueueing,
  onDownload,
  isDownloading,
  onClose,
}: {
  owner: string;
  request: AdmissionReportRequest;
  onQueue?: (request: AdmissionReportRequest) => Promise<void>;
  isQueueing?: boolean;
  onDownload?: () => Promise<void>;
  isDownloading?: boolean;
  onClose: () => void;
}) {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(reportPreviewPageSizes[0]);
  const [sorting, setSorting] = useState(request.sorting);

  const input = { ...request, skipCount: page * pageSize, maxResultCount: pageSize, sorting };
  const preview = usePreviewAdmissionReportQuery(
    { owner, request: input },
    { refetchOnMountOrArgChange: true }
  );
  const accessDenied = isReportAccessError(preview.error);
  const data = preview.error ? undefined : preview.currentData;
  const totalCount = accessDenied ? 0 : (data?.totalCount ?? preview.data?.totalCount ?? 0);
  const maxPage = Math.max(0, Math.ceil(totalCount / pageSize) - 1);
  const isLoading = preview.isFetching && !data && !preview.error;
  const title = reportDefinitions[request.reportType].name;
  const columns = (data?.columns ?? []).map((label) => ({
    id: label,
    label,
    sortable: label.toLowerCase() !== 'next action',
  }));
  const sortedColumn = columns.find(
    ({ id }) => sorting === `${id} asc` || sorting === `${id} desc`
  );
  const sortDirection = sorting?.endsWith(' desc') ? 'desc' : 'asc';
  const summary = Object.entries(data?.summary ?? {});
  const queueTotals = summary.filter(([key]) => isCurrentQueueTotal(key));
  const eventTotals = summary.filter(([key]) => !isCurrentQueueTotal(key));
  const hasExportData = canQueueReport(request.reportType, data);

  useEffect(() => {
    if (data && page > maxPage) setPage(maxPage);
  }, [data, maxPage, page]);

  return (
    <ReportPreviewDrawer
      open
      title={title}
      totalCount={totalCount}
      isLoading={isLoading}
      closeDisabled={isQueueing}
      onClose={onClose}
      footer={
        !accessDenied &&
        (onQueue || onDownload) && (
          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
            {onQueue ? (
              <Button
                size="small"
                variant="contained"
                loading={isQueueing}
                disabled={preview.isFetching || !hasExportData}
                startIcon={<Iconify icon="mdi:tray-arrow-down" />}
                onClick={() => onQueue(reportExportInput(input))}
              >
                Queue export
              </Button>
            ) : (
              <Button
                size="small"
                variant="contained"
                loading={isDownloading}
                startIcon={
                  <Iconify
                    icon={request.format === 'pdf' ? 'mdi:file-pdf-box' : 'mdi:download-outline'}
                  />
                }
                onClick={onDownload}
              >
                {request.format === 'pdf' ? 'Open PDF' : 'Download Excel'}
              </Button>
            )}
          </Box>
        )
      }
    >
      {preview.error ? (
        <Stack sx={{ p: 2, flex: 1 }} spacing={1} alignItems="flex-start">
          <StudentFeedback
            notificationKey="admissions-report-preview-error"
            presentation="inline"
            severity={accessDenied ? 'warning' : 'error'}
          >
            {accessDenied
              ? 'You no longer have access to preview this report.'
              : 'The report preview could not be loaded.'}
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
            rows={data?.rows ?? []}
            isLoading={isLoading}
            isRefreshing={preview.isFetching && Boolean(data)}
            rowsPerPage={pageSize}
            emptyText={
              hasExportData
                ? 'No activity matches the selected dates.'
                : 'No records match this report’s filters.'
            }
            sort={{
              columnId: sortedColumn?.id,
              direction: sortDirection,
              onSort: (columnId) => {
                if (isQueueing) return;
                const next =
                  columnId !== sortedColumn?.id ? 'asc' : sortDirection === 'asc' ? 'desc' : null;
                setSorting(next ? `${columnId} ${next}` : undefined);
                setPage(0);
              },
            }}
          />
          {(eventTotals.length > 0 || queueTotals.length > 0) && (
            <Stack spacing={0.5} sx={{ px: 2, py: 1, flexShrink: 0 }}>
              {eventTotals.length > 0 && (
                <ReportTotals
                  title={request.reportType === 'Overview' ? 'Activity totals' : undefined}
                  totals={eventTotals}
                />
              )}
              {queueTotals.length > 0 && (
                <ReportTotals title="Current queue" totals={queueTotals} />
              )}
            </Stack>
          )}
          {totalCount > 0 && (
            <ReportPreviewPagination
              count={totalCount}
              page={Math.min(page, maxPage)}
              rowsPerPage={pageSize}
              disabled={isQueueing || isLoading}
              onPageChange={(_, nextPage) => setPage(nextPage)}
              onRowsPerPageChange={(event) => {
                setPageSize(Number(event.target.value));
                setPage(0);
              }}
            />
          )}
        </>
      )}
    </ReportPreviewDrawer>
  );
}

function ReportTotals({ title, totals }: { title?: string; totals: [string, number][] }) {
  return (
    <Stack
      direction="row"
      flexWrap="wrap"
      gap={1}
      role="group"
      aria-label={title ?? 'Report totals'}
    >
      {title && (
        <Typography variant="caption" fontWeight={600}>
          {title}
        </Typography>
      )}
      {totals.map(([key, count]) => (
        <Typography key={key} variant="caption" color="text.secondary">
          {summaryLabels[key] ?? key.replace(/^Currently /, '')}{' '}
          <Box component="strong" sx={{ color: 'text.primary' }}>
            {count.toLocaleString()}
          </Box>
        </Typography>
      ))}
    </Stack>
  );
}
