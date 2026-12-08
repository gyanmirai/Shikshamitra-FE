import type { ReactNode } from 'react';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions/types';
import type {
  AttendanceReportJob,
  AttendanceReportStatus,
} from 'src/redux/student/attendance-management/report-api';

import { useState, useEffect } from 'react';
import { Label } from 'src/components/label';
import { shikshaMitraToast } from 'src/components/toast';
import { studentPaths } from 'src/constants/student-menu';
import { useRouter, useSearchParams } from 'next/navigation';
import { fDateTime, formatStr } from 'src/utils/format-time';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import CustomizableTable from 'src/components/customizabaleTable';
import { Box, Stack, Button, CircularProgress } from '@mui/material';
import { attendanceError } from 'src/redux/student/attendance-management/types';
import { attendanceReportPdfPath } from 'src/constants/attendance-report-paths';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import {
  useCancelAttendanceReportMutation,
  useGetAttendanceReportHistoryQuery,
  useDownloadAttendanceReportMutation,
} from 'src/redux/student/attendance-management/report-api';

import AttendanceRegisterPreview from './attendance-register-preview';
import { recordsQueryUrl, positivePageValue } from '../../../records/records-url-state';
import StudentReportHistoryControls from '../../../components/student-report-history-controls';
import {
  attendancePickerHref,
  attendanceReportTypes,
  readAttendanceReportType,
  attendanceReportDefinitions,
} from '../attendance-report-model';

const statuses = {
  Queued: { label: 'Queued', color: 'default' },
  Generating: { label: 'Generating', color: 'info' },
  Completed: { label: 'Report ready', color: 'success' },
  Failed: { label: 'Failed', color: 'error' },
  Expired: { label: 'Expired', color: 'default' },
  Cancelled: { label: 'Cancelled', color: 'default' },
} as const satisfies Record<AttendanceReportStatus, { label: string; color: string }>;

const pageSizes = [10, 25, 50, 100];
const defaultSize = 25;
const sortColumns = ['fileName', 'creationTime', 'completedAt', 'expiresAt', 'rowCount', 'status'];
const date = (value?: string | null) =>
  value && Number.isFinite(Date.parse(value)) ? fDateTime(value, formatStr.split.dateTime) : '—';
const pending = ({ status }: AttendanceReportJob) => status === 'Queued' || status === 'Generating';
const downloadable = (job: AttendanceReportJob) => job.status === 'Completed' && job.canDownload;
const reportTypeOptions = attendanceReportTypes.map((value) => ({
  value,
  label: attendanceReportDefinitions[value].name,
}));

export default function AttendanceReportHistory({
  owner,
  canGenerate,
  actions,
  recentJob,
  onHistoryLoaded,
}: {
  owner: string;
  canGenerate: boolean;
  actions: ReactNode;
  recentJob: AttendanceReportJob | null;
  onHistoryLoaded: () => void;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const type = readAttendanceReportType(params.get('type'));
  const search = (params.get('search') ?? '').slice(0, 128);
  const page = positivePageValue(params.get('page'), 0, 100000);
  const size = Number(params.get('size'));
  const pageSize = pageSizes.includes(size) ? size : defaultSize;
  const sort = sortColumns.find((column) => column === params.get('sort'));
  const sortDirection = params.get('direction') === 'desc' ? ('desc' as const) : ('asc' as const);
  const filtered = Boolean(type || search);
  const update = (changes: Record<string, string | number | undefined>) => {
    router.replace(recordsQueryUrl(studentPaths.attendance.reports, params.toString(), changes), {
      scroll: false,
    });
  };
  const clear = () => update({ type: undefined, search: undefined, page: undefined });

  const [pollingInterval, setPollingInterval] = useState(0);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [download, downloadState] = useDownloadAttendanceReportMutation();
  const [cancel, cancelState] = useCancelAttendanceReportMutation();
  const query = useGetAttendanceReportHistoryQuery(
    {
      owner,
      reportType: type,
      search: search.trim() || undefined,
      sorting: sort ? `${sort} ${sortDirection}` : undefined,
      skipCount: page * pageSize,
      maxResultCount: pageSize,
    },
    {
      pollingInterval,
      skipPollingIfUnfocused: true,
      refetchOnMountOrArgChange: true,
      refetchOnFocus: true,
    }
  );
  const denied =
    query.error && 'status' in query.error && [401, 403].includes(Number(query.error.status));
  const data = denied ? undefined : query.currentData;
  const accepted =
    !query.isError &&
    !page &&
    !filtered &&
    recentJob &&
    (!data || query.isFetching) &&
    !data?.items.some(({ id }) => id === recentJob.id)
      ? recentJob
      : null;
  const jobs = accepted
    ? [accepted, ...(data?.items ?? [])].slice(0, pageSize)
    : (data?.items ?? []);
  const totalCount = denied
    ? 0
    : (data?.totalCount ?? query.data?.totalCount ?? 0) + Number(Boolean(accepted));
  const pendingCount = jobs.filter(pending).length;
  const previewJob = jobs.find(({ id }) => id === previewId);
  const cancelJob = jobs.find(({ id, canCancel }) => id === cancelId && canCancel);

  useEffect(() => {
    setPollingInterval(pendingCount ? 4000 : 0);
  }, [pendingCount]);
  useEffect(() => {
    if (recentJob && (query.isError || (data && !query.isFetching))) onHistoryLoaded();
  }, [data, onHistoryLoaded, query.isError, query.isFetching, recentJob]);

  const downloadFile = async (job: AttendanceReportJob) => {
    if (!downloadable(job) || downloadState.isLoading) return;
    if (job.format === 'pdf') {
      window.open(attendanceReportPdfPath(job.id), '_blank', 'noopener,noreferrer');
      return;
    }
    try {
      const file = await download({ owner, id: job.id }).unwrap();
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      const fileName = attendanceReportDefinitions[job.reportType]?.fileName ?? 'attendance-report';
      link.download = job.fileName || `${fileName}-${job.creationTime.slice(0, 10)}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      shikshaMitraToast.error({
        message: attendanceError(
          error,
          'The attendance report could not be downloaded. Try again.'
        ),
      });
      query.refetch();
    }
  };

  const cancelReport = async () => {
    if (!cancelJob || cancelState.isLoading) return;
    try {
      await cancel({ owner, id: cancelJob.id }).unwrap();
      setCancelId(null);
      shikshaMitraToast.success({ message: 'Report generation cancelled.' });
    } catch (error) {
      shikshaMitraToast.error({
        message: attendanceError(error, 'The report could not be cancelled.'),
      });
      query.refetch();
    }
  };

  const columns: IColumn[] = [
    {
      id: 'reportType',
      label: 'Report type',
      minWidth: 185,
      rowHeader: true,
      sticky: true,
      stickyOnMobile: false,
      render: (value: AttendanceReportJob['reportType']) =>
        attendanceReportDefinitions[value]?.name ?? value,
    },
    {
      id: 'format',
      label: 'Format',
      minWidth: 85,
      render: (value) => (value === 'pdf' ? 'PDF' : 'Excel'),
    },
    { id: 'fileName', label: 'File name', minWidth: 185, render: (value) => value || '—' },
    { id: 'creationTime', label: 'Created', minWidth: 155, render: date },
    { id: 'completedAt', label: 'Completed', minWidth: 155, render: date },
    { id: 'expiresAt', label: 'Expires', minWidth: 155, render: date },
    {
      id: 'rowCount',
      label: 'Rows',
      minWidth: 65,
      render: (value) => value?.toLocaleString() ?? '—',
    },
    {
      id: 'status',
      label: 'Status',
      minWidth: 120,
      sticky: true,
      stickyPosition: 'right',
      stickyOnMobile: false,
      render: (status: AttendanceReportStatus, row) => (
        <Stack direction="row" gap={0.75} alignItems="center">
          {pending(row as AttendanceReportJob) && (
            <CircularProgress size={14} aria-label={statuses[status].label} />
          )}
          <Label
            color={status === 'Completed' && !row.canDownload ? 'default' : statuses[status]?.color}
          >
            {status === 'Completed' && !row.canDownload
              ? 'Unavailable'
              : (statuses[status]?.label ?? status)}
          </Label>
        </Stack>
      ),
    },
    {
      id: 'actions',
      label: 'Actions',
      minWidth: 100,
      align: 'center',
      sticky: true,
      stickyPosition: 'right',
      render: (_, row) => {
        const job = row as AttendanceReportJob;
        const definition = attendanceReportDefinitions[job.reportType];
        const reportTitle = definition?.name ?? job.reportType;
        const rowActions: AdaptiveThreeDotsAction[] = [];
        if (definition && job.status === 'Completed') {
          rowActions.push({
            id: 'preview',
            label: 'View report',
            ariaLabel: `View report for ${reportTitle}`,
            icon: 'mdi:eye-outline',
            onClick: () => setPreviewId(job.id),
          });
        }
        if (downloadable(job)) {
          const label = job.format === 'pdf' ? 'Open PDF' : 'Download Excel';
          rowActions.push({
            id: 'download',
            label,
            ariaLabel: `${label} for ${reportTitle}`,
            icon: job.format === 'pdf' ? 'mdi:file-pdf-box' : 'mdi:download-outline',
            onClick: () => downloadFile(job),
            loading: downloadState.isLoading && downloadState.originalArgs?.id === job.id,
            disabled: job.format === 'excel' && downloadState.isLoading,
          });
        }
        if (definition && canGenerate && ['Failed', 'Cancelled', 'Expired'].includes(job.status)) {
          rowActions.push({
            id: 'retry',
            label: 'Generate again',
            icon: 'mdi:refresh',
            onClick: () =>
              router.push(
                attendancePickerHref(
                  {
                    ...job.request,
                    reportType: job.reportType,
                    format: job.format,
                  },
                  params
                ),
                { scroll: false }
              ),
          });
        }
        if (canGenerate && job.canCancel) {
          rowActions.push({
            id: 'cancel',
            label: 'Cancel generation',
            icon: 'mdi:cancel',
            onClick: () => setCancelId(job.id),
          });
        }
        return rowActions.length ? (
          <AdaptiveThreeDotsActions actions={rowActions} moreLabel={`Actions for ${reportTitle}`} />
        ) : (
          '—'
        );
      },
    },
  ];

  return (
    <Stack
      sx={{ flex: 1, gap: 1, minHeight: 0, minWidth: 0, overflow: 'hidden', position: 'relative' }}
    >
      <Box
        role="status"
        aria-live="polite"
        sx={{
          position: 'absolute',
          width: '1px',
          height: '1px',
          overflow: 'hidden',
          clipPath: 'inset(50%)',
        }}
      >
        {pendingCount
          ? `${pendingCount} reports waiting or generating on this page.`
          : 'No reports waiting on this page.'}
      </Box>
      <StudentReportHistoryControls
        actions={actions}
        reportType={{
          value: type,
          options: reportTypeOptions,
          onChange: (value) => update({ type: value || undefined, page: undefined }),
        }}
      />
      <CustomizableTable
        tableId="student-attendance-generated-report-history"
        tableTitle="Generated Reports"
        columns={columns.map((column) => ({
          ...column,
          isSort: sortColumns.includes(column.id),
          isFilter: false,
        }))}
        data={jobs}
        getRowKey={(row) => row.id}
        showColumns
        showFullScreen
        showExport={false}
        isFilter={false}
        serverSideSearch
        serverSidePagination
        serverSideSort
        serverSideSortMode="single"
        sorts={sort ? [{ column: sort, direction: sortDirection }] : []}
        onServerSort={(_, nextSorts) =>
          update({
            sort: nextSorts[0]?.column,
            direction: nextSorts[0]?.direction,
            page: undefined,
          })
        }
        totalCount={totalCount}
        page={page}
        rowsPerPage={pageSize}
        defaultRowsPerPage={defaultSize}
        rowsPerPageOptions={pageSizes}
        onServerPagination={(nextPage, nextSize) =>
          update({
            page: nextPage > 1 ? nextPage - 1 : undefined,
            size: nextSize === defaultSize ? undefined : nextSize,
          })
        }
        searchTerm={search}
        onServerSearch={(next) => {
          if (next !== search) update({ search: next.slice(0, 128), page: undefined });
        }}
        searchFieldProps={{
          placeholder: 'Search history',
          inputProps: { 'aria-label': 'Search generated reports', maxLength: 128 },
        }}
        externalFiltersActive={Boolean(type)}
        onClearCriteria={clear}
        refreshIndicator="none"
        isLoading={query.isFetching && !data && !accepted}
        isRefreshing={query.isFetching && Boolean(data)}
        error={query.error}
        onRetry={() => query.refetch()}
        noDataText={
          filtered ? (
            <Stack spacing={1} alignItems="center">
              <span>No reports match the selected filters.</span>
              <Button size="small" onClick={clear}>
                Clear filters
              </Button>
            </Stack>
          ) : (
            'No reports have been generated yet.'
          )
        }
        wrapperProps={{ sx: { flex: 1, minHeight: 0, minWidth: 0 } }}
        tableContainerProps={{ sx: { height: 1 } }}
      />
      {previewJob && (
        <AttendanceRegisterPreview
          key={previewJob.id}
          owner={owner}
          request={{
            ...previewJob.request,
            reportType: previewJob.reportType,
            format: previewJob.format,
          }}
          onClose={() => setPreviewId(null)}
          onDownload={downloadable(previewJob) ? () => downloadFile(previewJob) : undefined}
          busy={downloadState.isLoading}
        />
      )}
      <ConfirmDialog
        open={Boolean(cancelJob)}
        title="Cancel Report Generation?"
        icon="warning"
        content="The pending export will stop. You can generate the report again from its saved filters."
        onClose={() => setCancelId(null)}
        action={
          <Button
            variant="contained"
            color="error"
            loading={cancelState.isLoading}
            onClick={cancelReport}
          >
            Cancel generation
          </Button>
        }
      />
    </Stack>
  );
}
