import type {
  AdmissionDecisionQueue,
  AdmissionReportRequest,
} from 'src/redux/student/admissions/admission-reports-api';

import { useState, useEffect } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, Button, Typography } from '@mui/material';
import { StudentFeedback } from 'src/components/student-feedback';
import { usePreviewAdmissionReportQuery } from 'src/redux/student/admissions/admission-reports-api';
import { CurriculumReportPreviewTable } from 'src/screens/academic/curriculum-management/reports/CurriculumReportPreviewTable';
import {
  ReportPreviewDrawer,
  reportPreviewPageSizes,
  ReportPreviewPagination,
} from 'src/components/report-preview-drawer';

import type { AdmissionApplicationStatus } from 'src/redux/student/admissions/admission-applications-api';
import {
  canQueueReport,
  reportDefinitions,
  reportExportInput,
  isReportAccessError,
  isCurrentQueueTotal,
  decisionQueueLabels,
} from './admission-report-model';
import StudentReportPreviewTotals from '../../components/student-report-preview-totals';
import { studentReportPreviewColumn } from '../../components/student-report-preview-columns';
import { ADMISSION_APPLICATION_STATUS_LABELS, getAdmissionApplicationStatusColor } from '../application-status';

const summaryLabels: Record<string, string> = {
  verifiedCases: 'Verified cases',
  pendingCases: 'Pending cases',
  missing: 'Missing',
  pendingReview: 'Pending review',
  accepted: 'Accepted',
  replacementRequested: 'Replacement requested',
  waived: 'Waived',
};

const decisionColors = {
  Pending: 'warning',
  Approved: 'success',
  Waitlisted: 'info',
  Rejected: 'error',
  Withdrawn: 'default',
} as const;

const verificationColors = {
  'Missing Required': 'error',
  'Missing Optional': 'default',
  'Pending Review': 'warning',
  'Replacement Requested': 'info',
  Accepted: 'success',
  Waived: 'default',
} as const;

const inquiryStatusColors = { interested: 'success', 'not interested': 'default', pending: 'warning' } as const;
const followUpColors = { overdue: 'error', due: 'warning', scheduled: 'info', completed: 'success' } as const;

function admissionPreviewStatusColor(type: AdmissionReportRequest['reportType'], column: string, value: string) {
  if (column === 'Decision' && Object.hasOwn(decisionColors, value)) return decisionColors[value as keyof typeof decisionColors];
  if (column === 'Verification Status' && Object.hasOwn(verificationColors, value)) return verificationColors[value as keyof typeof verificationColors];
  if (type === 'Inquiry' && column.toLowerCase() === 'follow-up status') return followUpColors[value.toLowerCase() as keyof typeof followUpColors];
  if (column === 'Status' && type === 'Inquiry') return inquiryStatusColors[value.toLowerCase() as keyof typeof inquiryStatusColors];
  if (column === 'Status' && type === 'Applications') {
    const status = Object.entries(ADMISSION_APPLICATION_STATUS_LABELS).find(([, label]) => label.toLowerCase() === value.toLowerCase());
    if (status) return getAdmissionApplicationStatusColor(Number(status[0]) as AdmissionApplicationStatus);
  }
  return undefined;
}

const overviewQueueLabels: Record<string, string> = {
  'Currently awaiting decision': 'Decision',
  'Currently awaiting finalization': 'Finalization',
  'Currently awaiting activation': 'Activation',
};

const overviewPeriodColumns = { day: 'Date', week: 'Week Starting', month: 'Month' } as const;

export default function AdmissionReportPreview({
  owner,
  request,
  onQueue,
  isQueueing,
  onDownload,
  isDownloading,
  onClose,
  scopeText,
  allowDecisionQueueSelection = false,
}: {
  owner: string;
  request: AdmissionReportRequest;
  onQueue?: (request: AdmissionReportRequest) => Promise<void>;
  isQueueing?: boolean;
  onDownload?: () => Promise<void>;
  isDownloading?: boolean;
  onClose: () => void;
  scopeText?: string;
  allowDecisionQueueSelection?: boolean;
}) {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(reportPreviewPageSizes[0]);
  const isOverview = Boolean(request.overviewFilters);
  const overviewPeriod =
    overviewPeriodColumns[(request.groupBy ?? 'week') as keyof typeof overviewPeriodColumns];
  const [sorting, setSorting] = useState(
    request.sorting ?? (isOverview && overviewPeriod ? `${overviewPeriod} asc` : undefined)
  );
  const [decisionQueue, setDecisionQueue] = useState(request.decisionFilters?.queue ?? null);

  const effectiveSort =
    sorting ?? (decisionQueue && allowDecisionQueueSelection ? 'Days Waiting desc' : undefined);
  const input = {
    ...request,
    ...(request.decisionFilters && {
      decisionFilters: { ...request.decisionFilters, queue: decisionQueue },
    }),
    skipCount: page * pageSize,
    maxResultCount: pageSize,
    sorting: effectiveSort,
  };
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
    ...studentReportPreviewColumn(label),
    sortable: label.toLowerCase() !== 'next action',
  }));
  const sortedColumn = columns.find(
    ({ id }) => effectiveSort === `${id} asc` || effectiveSort === `${id} desc`
  );
  const sortDirection = effectiveSort?.endsWith(' desc') ? 'desc' : 'asc';
  const isDocuments = Boolean(request.documentFilters);
  const summary = isDocuments ? [] : Object.entries(data?.summary ?? {});
  const queueTotals = summary.filter(([key]) => isCurrentQueueTotal(key));
  const eventTotals = summary.filter(([key]) => !isCurrentQueueTotal(key));
  const hasExportData = canQueueReport(request.reportType, data);
  const decisionQueues = data?.decisionQueues ?? preview.data?.decisionQueues;
  const selectDecisionQueue = (queue: AdmissionDecisionQueue | null) => {
    setDecisionQueue(queue);
    setPage(0);
  };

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
      closeDisabled={isQueueing || isDownloading}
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
                startIcon={<Iconify icon={request.format === 'pdf' ? GlobalIcons.pdf : GlobalIcons.excel} />}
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
          {isDocuments && data?.summary && (
            <StudentReportPreviewTotals ariaLabel="Pending document totals" totals={[
              ['Students With Pending Documents', data.summary['Students With Pending Documents'] ?? 0],
              ['Pending Documents', data.summary['Pending Documents'] ?? 0],
            ]} />
          )}
          {isOverview && queueTotals.length > 0 && (
            <StudentReportPreviewTotals title="Current Pending Work" totals={queueTotals.map(([key, count]) => [overviewQueueLabels[key] ?? key, count])} />
          )}
          {decisionQueues && allowDecisionQueueSelection && (
            <Stack
              direction="row"
              useFlexGap
              flexWrap="wrap"
              spacing={1}
              role="group"
              aria-label="Decision Queue"
              sx={{ px: { xs: 1.5, sm: 2 }, py: 1.5, flexShrink: 0 }}
            >
              <Button
                size="small"
                variant={decisionQueue === null ? 'soft' : 'outlined'}
                color={decisionQueue === null ? 'primary' : 'inherit'}
                aria-pressed={decisionQueue === null}
                disabled={isQueueing}
                onClick={() => selectDecisionQueue(null)}
              >
                All
              </Button>
              {(Object.entries(decisionQueueLabels) as [AdmissionDecisionQueue, string][]).map(
                ([key, label]) => (
                  <Button
                    key={key}
                    size="small"
                    variant={decisionQueue === key ? 'soft' : 'outlined'}
                    color={decisionQueue === key ? 'primary' : 'inherit'}
                    aria-pressed={decisionQueue === key}
                    disabled={isQueueing}
                    onClick={() => selectDecisionQueue(key)}
                  >
                    {label}
                    <Box
                      component="span"
                      sx={{
                        ml: 0.75,
                        px: 0.75,
                        borderRadius: 1,
                        bgcolor: 'action.selected',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {decisionQueues[key].toLocaleString()}
                    </Box>
                  </Button>
                )
              )}
            </Stack>
          )}
          {isOverview && (
            <Typography
              variant="subtitle2"
              component="h3"
              sx={{ px: { xs: 1.5, sm: 2 }, py: 1, flexShrink: 0 }}
            >
              Activity in Selected Dates
            </Typography>
          )}
          {eventTotals.length > 0 && (
            <StudentReportPreviewTotals title={request.reportType === 'Overview' ? 'Activity totals' : undefined}
              totals={eventTotals.map(([key, count]) => [summaryLabels[key] ?? key.replace(/^Currently /, ''), count])} />
          )}
          {!isOverview && queueTotals.length > 0 && (
            <StudentReportPreviewTotals title="Current queue" totals={queueTotals.map(([key, count]) => [summaryLabels[key] ?? key.replace(/^Currently /, ''), count])} />
          )}
          <CurriculumReportPreviewTable
            label={`${title} preview`}
            columns={columns}
            rows={data?.rows ?? []}
            isLoading={isLoading}
            isRefreshing={preview.isFetching && Boolean(data)}
            rowsPerPage={pageSize}
            renderCell={(columnId, value) => {
              const color = admissionPreviewStatusColor(request.reportType, columnId, value);
              return color ? <Label color={color}>{value}</Label> : value;
            }}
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
                  columnId !== sortedColumn?.id || !sorting
                    ? 'asc'
                    : sortDirection === 'asc'
                      ? 'desc'
                      : null;
                setSorting(next ? `${columnId} ${next}` : undefined);
                setPage(0);
              },
            }}
          />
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
