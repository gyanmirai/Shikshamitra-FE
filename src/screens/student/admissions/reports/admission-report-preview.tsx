import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AdmissionReportRequest } from 'src/redux/student/admissions/admission-reports-api';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useId, useRef, useMemo, useState } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomizableTable from 'src/components/customizabaleTable';
import { FormSectionHeader } from 'src/components/form-section-card/section-header';
import { Box, Stack, Button, Drawer, Tooltip, IconButton, Typography } from '@mui/material';
import {
  usePreviewAdmissionReportQuery,
  useCreateAdmissionReportExportMutation,
} from 'src/redux/student/admissions/admission-reports-api';

import {
  reportPageSize,
  canQueueReport,
  reportPageSizes,
  reportDefinitions,
  reportExportInput,
  isReportAccessError,
  isCurrentQueueTotal,
} from './admission-report-model';

const loadingColumns: IColumn[] = [
  { id: 'record', label: 'Record', isSort: false },
  { id: 'class', label: 'Class', isSort: false },
  { id: 'status', label: 'Status', isSort: false },
];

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
  canGenerate,
  onClose,
  onQueued,
}: {
  owner: string;
  request: AdmissionReportRequest;
  canGenerate: boolean;
  onClose: () => void;
  onQueued: () => void;
}) {
  const titleId = useId();
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(reportPageSize);
  const [search, setSearch] = useState(request.search ?? '');
  const [searchInput, setSearchInput] = useState(request.search ?? '');
  const [sorting, setSorting] = useState(request.sorting ?? '');
  const exportAttempt = useRef<{ signature: string; key: string } | null>(null);
  const queueLock = useRef(false);
  const [queue, queueState] = useCreateAdmissionReportExportMutation();

  const input = {
    ...request,
    skipCount: page * pageSize,
    maxResultCount: pageSize,
    search: search.trim() || undefined,
    sorting: sorting || undefined,
  };
  const preview = usePreviewAdmissionReportQuery(
    { owner, request: input },
    { refetchOnMountOrArgChange: true }
  );
  const accessDenied = isReportAccessError(preview.error);
  const data = accessDenied ? undefined : preview.currentData;
  const headers = accessDenied ? undefined : preview.data?.columns;
  const columns = useMemo<IColumn[]>(
    () =>
      headers?.map((label, index) => ({
        id: `value-${index}`,
        label,
        isSort: label.toLowerCase() !== 'next action',
        isFilter: false,
        minWidth: 130,
      })) ?? loadingColumns,
    [headers]
  );
  const rows = useMemo(
    () =>
      data?.rows.map((row) =>
        Object.fromEntries(
          data.columns.map((header, index) => [`value-${index}`, row[header] ?? '—'])
        )
      ) ?? [],
    [data]
  );
  const sortedColumn = columns.find(
    (column) => sorting === `${column.label} asc` || sorting === `${column.label} desc`
  );
  const sortDirection = sorting.endsWith(' desc') ? 'desc' : 'asc';
  const summary = Object.entries(data?.summary ?? {});
  const queueTotals = summary.filter(([key]) => isCurrentQueueTotal(key));
  const eventTotals = summary.filter(([key]) => !isCurrentQueueTotal(key));
  const hasExportData = canQueueReport(request.reportType, data);
  const exportUnavailable =
    searchInput !== search || preview.isFetching || preview.isError || !hasExportData;

  const close = () => {
    if (!queueLock.current) onClose();
  };

  const submitExport = async () => {
    if (queueLock.current || exportUnavailable || !canGenerate) return;
    queueLock.current = true;
    const scope = reportExportInput(input);
    const signature = JSON.stringify(scope);
    if (exportAttempt.current?.signature !== signature) {
      exportAttempt.current = { signature, key: crypto.randomUUID() };
    }
    try {
      await queue({ owner, request: { ...scope, clientKey: exportAttempt.current.key } }).unwrap();
      shikshaMitraToast.success({
        message: 'Report queued. Download it from your report history when it is ready.',
      });
      onQueued();
    } catch {
      shikshaMitraToast.error({
        message: 'The report could not be queued. Your filters are still available.',
      });
    } finally {
      queueLock.current = false;
    }
  };

  return (
    <Drawer
      open
      anchor="right"
      onClose={close}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-modal': true,
          'aria-labelledby': titleId,
          sx: { width: { xs: '100%', sm: 'min(1040px, 96vw)' }, minWidth: 0 },
        },
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        gap={1}
        sx={{ px: { xs: 2, sm: 3 }, py: 2, borderBottom: 1, borderColor: 'divider' }}
      >
        <Box id={titleId} sx={{ minWidth: 0 }}>
          <FormSectionHeader
            icon={GlobalIcons.generateReport}
            title={reportDefinitions[request.reportType].name}
            descriptionTooltip="The preview shows the current matching records. An Excel export includes all matching records across pages."
          />
        </Box>
        <Tooltip title="Close preview">
          <IconButton
            aria-label="Close report preview"
            onClick={close}
            disabled={queueState.isLoading}
            sx={{ width: 44, height: 44, flexShrink: 0 }}
          >
            <Iconify icon={GlobalIcons.cancel} />
          </IconButton>
        </Tooltip>
      </Stack>

      <Stack sx={{ px: { xs: 2, sm: 3 }, py: 2, flex: 1, minHeight: 0, minWidth: 0 }} gap={1}>
        {eventTotals.length > 0 && (
          <ReportTotals
            title={request.reportType === 'Overview' ? 'Activity totals' : undefined}
            totals={eventTotals}
          />
        )}
        {queueTotals.length > 0 && <ReportTotals title="Current queue" totals={queueTotals} />}
        {accessDenied ? (
          <StudentFeedback
            notificationKey="admissions-report-preview-access"
            presentation="inline"
            severity="warning"
          >
            You no longer have access to preview this report.
          </StudentFeedback>
        ) : (
          <CustomizableTable
            tableId={`admissions-report-preview-${request.reportType.toLowerCase()}`}
            tableTitle="Report preview"
            wrapperProps={{ sx: { flex: 1, height: 1, minHeight: 0, minWidth: 0 } }}
            columns={columns}
            data={rows}
            totalCount={data?.totalCount ?? preview.data?.totalCount ?? 0}
            page={page}
            rowsPerPage={pageSize}
            defaultRowsPerPage={reportPageSize}
            rowsPerPageOptions={reportPageSizes}
            onServerPagination={(nextPage, size) => {
              setPageSize(size);
              setPage(nextPage - 1);
            }}
            serverSidePagination
            serverSideSearch
            searchTerm={search}
            onSearchInputChange={setSearchInput}
            onServerSearch={(value) => {
              if (value === search) return;
              setSearch(value);
              setPage(0);
            }}
            searchFieldProps={{
              placeholder:
                request.reportType === 'Documents'
                  ? 'Search applicant or reference'
                  : 'Search report',
              inputProps: { 'aria-label': 'Search report preview', maxLength: 128 },
            }}
            serverSideSort
            serverSideSortMode="single"
            sorts={sortedColumn ? [{ column: sortedColumn.id, direction: sortDirection }] : []}
            onServerSort={(_, sorts) => {
              const sort = sorts[0];
              const column = columns.find((candidate) => candidate.id === sort?.column);
              setSorting(column && sort ? `${column.label} ${sort.direction}` : '');
              setPage(0);
            }}
            isLoading={preview.isFetching && !data}
            isRefreshing={preview.isFetching && Boolean(data)}
            isFilter={false}
            showExport={false}
            showFullScreen={false}
            error={preview.error}
            onRetry={() => preview.refetch()}
            noDataText={
              <Stack alignItems="center" spacing={1}>
                <span>
                  {hasExportData
                    ? 'No activity matches the selected dates.'
                    : 'No records match this report’s filters.'}
                </span>
                <Button
                  size="small"
                  onClick={() => {
                    if (search) {
                      setSearch('');
                      setSearchInput('');
                      setPage(0);
                    } else close();
                  }}
                >
                  {search ? 'Clear search' : 'Review filters'}
                </Button>
              </Stack>
            }
          />
        )}
      </Stack>

      {canGenerate && !accessDenied && (
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          justifyContent="space-between"
          gap={1}
          sx={{ px: { xs: 2, sm: 3 }, py: 1.75, borderTop: 1, borderColor: 'divider' }}
        >
          <Typography variant="caption" color="text.secondary">
            {data?.totalCount
              ? 'The Excel file will include every matching row.'
              : hasExportData
                ? 'The Excel file will include the current queue totals.'
                : 'An Excel export requires matching records.'}
          </Typography>
          <Button
            size="small"
            variant="contained"
            loading={queueState.isLoading}
            disabled={exportUnavailable}
            startIcon={<Iconify icon={GlobalIcons.excel} />}
            onClick={() => submitExport()}
          >
            Queue Excel export
          </Button>
        </Stack>
      )}
    </Drawer>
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
