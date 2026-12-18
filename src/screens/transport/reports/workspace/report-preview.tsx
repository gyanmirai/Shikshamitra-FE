import type { TransportReportRequest } from 'src/redux/transport/report-workspace-api';

import { useState, useEffect } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, Button, Typography } from '@mui/material';
import { StudentFeedback } from 'src/components/student-feedback';
import { usePreviewTransportReportWorkspaceQuery } from 'src/redux/transport/report-workspace-api';
import { CurriculumReportPreviewTable } from 'src/screens/academic/curriculum-management/reports/CurriculumReportPreviewTable';
import {
  ReportPreviewDrawer,
  reportPreviewPageSizes,
  ReportPreviewPagination,
} from 'src/components/report-preview-drawer';

import { exportInput, hasReportRows, isReportAccessError } from './report-model';

export default function TransportReportPreview({
  owner,
  title,
  scopeText,
  request,
  savedFilters = false,
  onQueue,
  isQueueing,
  onDownload,
  isDownloading,
  onClose,
}: {
  owner: string;
  title: string;
  scopeText?: string;
  request: TransportReportRequest;
  savedFilters?: boolean;
  onQueue?: (request: TransportReportRequest) => Promise<void>;
  isQueueing?: boolean;
  onDownload?: () => Promise<void>;
  isDownloading?: boolean;
  onClose: () => void;
}) {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(reportPreviewPageSizes[0]);
  const [sorting, setSorting] = useState(request.sorting);
  const input = { ...request, skipCount: page * pageSize, maxResultCount: pageSize, sorting };
  const preview = usePreviewTransportReportWorkspaceQuery(
    { owner, request: input },
    { refetchOnMountOrArgChange: true }
  );
  const accessDenied = isReportAccessError(preview.error);
  const data = preview.isError ? undefined : preview.currentData;
  const totalCount = accessDenied ? 0 : (data?.totalCount ?? preview.data?.totalCount ?? 0);
  const maxPage = Math.max(0, Math.ceil(totalCount / pageSize) - 1);
  const isLoading = preview.isFetching && !data && !preview.error;
  const columns = (data?.columns ?? []).map(({ key, label, numeric }) => ({
    id: key,
    label,
    sortable: true,
    align: numeric ? ('right' as const) : undefined,
  }));
  const sortedColumn = columns.find(
    ({ id }) => sorting === `${id} asc` || sorting === `${id} desc`
  );
  const summary = Object.entries(data?.summary ?? {});

  useEffect(() => {
    if (data && page > maxPage) setPage(maxPage);
  }, [data, maxPage, page]);

  return (
    <ReportPreviewDrawer
      open
      title={title}
      scopeText={scopeText}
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
                disabled={preview.isFetching || !hasReportRows(data)}
                startIcon={<Iconify icon={GlobalIcons.download} />}
                onClick={() => onQueue(exportInput(input))}
              >
                Queue export
              </Button>
            ) : (
              <Button
                size="small"
                variant="contained"
                loading={isDownloading}
                startIcon={<Iconify icon={GlobalIcons.download} />}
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
            notificationKey="transport-report-preview-error"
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
          {savedFilters && (
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ px: 2, py: 1, flexShrink: 0 }}
            >
              Preview shows current records matching the saved filters. Downloads use the generated
              file.
            </Typography>
          )}
          <CurriculumReportPreviewTable
            label={`${title} preview`}
            columns={columns}
            rows={data?.rows ?? []}
            isLoading={isLoading}
            isRefreshing={preview.isFetching && Boolean(data)}
            rowsPerPage={pageSize}
            emptyText="No records match this report’s filters."
            sort={{
              columnId: sortedColumn?.id,
              direction: sorting?.endsWith(' desc') ? 'desc' : 'asc',
              onSort: (columnId) => {
                if (isQueueing) return;
                const next =
                  columnId !== sortedColumn?.id
                    ? 'asc'
                    : sorting?.endsWith(' desc')
                      ? undefined
                      : 'desc';
                setSorting(next ? `${columnId} ${next}` : undefined);
                setPage(0);
              },
            }}
          />
          {summary.length > 0 && (
            <Stack
              direction="row"
              flexWrap="wrap"
              gap={1}
              sx={{ px: 2, py: 1, flexShrink: 0 }}
              role="group"
              aria-label="Report totals"
            >
              {summary.map(([label, value]) => (
                <Typography key={label} variant="caption" color="text.secondary">
                  {label}{' '}
                  <Box component="strong" sx={{ color: 'text.primary' }}>
                    {value.toLocaleString()}
                  </Box>
                </Typography>
              ))}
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
