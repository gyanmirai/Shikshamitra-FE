import type { ReactNode } from 'react';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions/types';
import type {
  AdmissionReportJob,
  AdmissionReportType,
  AdmissionReportStatus,
} from 'src/redux/student/admissions/admission-reports-api';

import { Label } from 'src/components/label';
import { useRef, useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { fDateTime, formatStr } from 'src/utils/format-time';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomizableTable from 'src/components/customizabaleTable';
import { Box, Stack, Button, CircularProgress } from '@mui/material';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { admissionReportPdfPath } from 'src/constants/admission-report-paths';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import {
  useGetAdmissionReportHistoryQuery,
  useDownloadAdmissionReportMutation,
} from 'src/redux/student/admissions/admission-reports-api';

import AdmissionReportPreview from './admission-report-preview';
import { recordsQueryUrl } from '../../records/records-url-state';
import StudentReportHistoryControls from '../../components/student-report-history-controls';
import {
  reportTypes,
  reportPageSize,
  reportPageSizes,
  reportDefinitions,
  reportExportInput,
  isReportAccessError,
  readReportHistoryState,
} from './admission-report-model';

const reportTypeOptions = reportTypes.map((value) => ({
  value,
  label: reportDefinitions[value].name,
}));

const historyStatus: Record<
  AdmissionReportStatus,
  {
    label: string;
    color: 'default' | 'info' | 'success' | 'error';
  }
> = {
  Queued: { label: 'Queued', color: 'default' },
  Generating: { label: 'Generating', color: 'info' },
  Completed: { label: 'Report ready', color: 'success' },
  Failed: { label: 'Failed', color: 'error' },
  Expired: { label: 'Expired', color: 'default' },
  Cancelled: { label: 'Cancelled', color: 'default' },
};

function formatHistoryDate(value?: string | null) {
  return value ? fDateTime(value, formatStr.split.dateTime) : '—';
}

export default function AdmissionReportHistory({
  owner,
  canGenerate,
  recentJob,
  onHistoryLoaded,
  onOpenFilters,
  actions,
}: {
  owner: string;
  canGenerate: boolean;
  recentJob?: AdmissionReportJob | null;
  onHistoryLoaded?: () => void;
  onOpenFilters: (job: AdmissionReportJob) => void;
  actions?: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { reportType: type, search, page, pageSize, sorts } = readReportHistoryState(params);
  const update = (changes: Record<string, string | number | undefined>) =>
    router.replace(recordsQueryUrl(pathname, params.toString(), changes), { scroll: false });
  const [pollingInterval, setPollingInterval] = useState(0);
  const [previewJobId, setPreviewJobId] = useState<string | null>(null);
  const [download, downloadState] = useDownloadAdmissionReportMutation();
  const downloadRequest = useRef<ReturnType<typeof download> | null>(null);
  const history = useGetAdmissionReportHistoryQuery(
    {
      owner,
      skipCount: page * pageSize,
      maxResultCount: pageSize,
      reportType: type || undefined,
      search: search.trim() || undefined,
      sorting: sorts[0] ? `${sorts[0].column} ${sorts[0].direction}` : undefined,
    },
    {
      pollingInterval,
      refetchOnMountOrArgChange: true,
      refetchOnFocus: true,
      skipPollingIfUnfocused: true,
    }
  );

  const accessDenied = isReportAccessError(history.error);
  const data = accessDenied ? undefined : history.currentData;
  const filtered = Boolean(search || type);
  const waitingForHistory = !data || history.isFetching;
  const acceptedJob =
    !accessDenied &&
    recentJob &&
    !page &&
    !filtered &&
    !sorts.length &&
    waitingForHistory &&
    !data?.items.some(({ id }) => id === recentJob.id)
      ? recentJob
      : null;
  const jobs = acceptedJob ? [acceptedJob, ...(data?.items ?? [])].slice(0, pageSize) : data?.items;
  const totalCount =
    (data?.totalCount ?? history.data?.totalCount ?? 0) + Number(Boolean(acceptedJob));
  const previewJob = jobs?.find((job) => job.id === previewJobId);
  const pendingCount = jobs?.filter(
    (job) => job.status === 'Queued' || job.status === 'Generating'
  ).length;

  useEffect(() => {
    setPollingInterval(pendingCount ? 4000 : 0);
  }, [pendingCount]);

  useEffect(() => {
    if (recentJob && (accessDenied || (data && !history.isFetching))) onHistoryLoaded?.();
  }, [accessDenied, data, history.isFetching, onHistoryLoaded, recentJob]);

  useEffect(
    () => () => {
      downloadRequest.current?.abort();
      downloadRequest.current = null;
    },
    []
  );

  const downloadFile = async (job: AdmissionReportJob) => {
    if (job.status !== 'Completed' || !job.canDownload) return;
    if (job.format === 'pdf') {
      window.open(admissionReportPdfPath(job.id), '_blank', 'noopener,noreferrer');
      return;
    }
    if (downloadRequest.current) return;
    const request = download({ owner, id: job.id });
    downloadRequest.current = request;
    try {
      const file = await request.unwrap();
      if (downloadRequest.current !== request) return;
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download =
        job.fileName ||
        `admissions-${job.reportType.toLowerCase()}-${job.creationTime.slice(0, 10)}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      if (downloadRequest.current !== request) return;
      shikshaMitraToast.error({
        message: 'The Excel file could not be downloaded. Check its availability and try again.',
      });
      history.refetch();
    } finally {
      if (downloadRequest.current === request) downloadRequest.current = null;
    }
  };

  if (accessDenied) {
    return (
      <>
        <StudentReportHistoryControls actions={actions} />
        <StudentFeedback
          notificationKey="admissions-report-history-access"
          presentation="inline"
          severity="warning"
        >
          You do not have access to Admissions Reports.
        </StudentFeedback>
      </>
    );
  }

  const historyColumns: IColumn[] = [
    {
      id: 'reportType',
      label: 'Report type',
      minWidth: 185,
      sticky: true,
      stickyOnMobile: false,
      rowHeader: true,
      render: (value: AdmissionReportType) => reportDefinitions[value]?.name ?? value,
    },
    {
      id: 'format',
      label: 'Format',
      minWidth: 80,
      isSort: false,
      isFilter: false,
      render: (format: AdmissionReportJob['format']) => (format === 'pdf' ? 'PDF' : 'Excel'),
    },
    { id: 'fileName', label: 'File name', minWidth: 185, render: (value) => value ?? '—' },
    { id: 'creationTime', label: 'Created', minWidth: 155, render: formatHistoryDate },
    { id: 'completedAt', label: 'Completed', minWidth: 155, render: formatHistoryDate },
    { id: 'expiresAt', label: 'Expires', minWidth: 155, render: formatHistoryDate },
    {
      id: 'rowCount',
      label: 'Rows',
      minWidth: 65,
      align: 'right',
      render: (value) => value?.toLocaleString() ?? '—',
    },
    {
      id: 'status',
      label: 'Status',
      minWidth: 105,
      sticky: true,
      stickyPosition: 'right',
      stickyOnMobile: false,
      render: (status: AdmissionReportStatus, row) => {
        const item = historyStatus[status];
        const blocked = status === 'Completed' && !row.canDownload;
        return (
          <Stack direction="row" alignItems="center" spacing={0.75}>
            {(status === 'Queued' || status === 'Generating') && (
              <CircularProgress
                size={14}
                aria-label={status === 'Queued' ? 'Report queued' : 'Generating report'}
              />
            )}
            <Label color={blocked ? 'default' : item?.color}>
              {blocked ? 'Unavailable' : (item?.label ?? status)}
            </Label>
          </Stack>
        );
      },
    },
    {
      id: 'actions',
      label: 'Actions',
      minWidth: 100,
      align: 'center',
      isSort: false,
      isFilter: false,
      sticky: true,
      stickyPosition: 'right',
      excludeFromExport: true,
      render: (_, row) => {
        const job = row as AdmissionReportJob;
        const reportName = reportDefinitions[job.reportType]?.name ?? job.reportType;
        const rowActions: AdaptiveThreeDotsAction[] = [
          {
            id: 'view',
            label: 'View report',
            ariaLabel: `View report for ${  reportName}`,
            icon: 'mdi:eye-outline',
            onClick: () => setPreviewJobId(job.id),
          },
        ];
        if (canGenerate && (job.status === 'Failed' || job.status === 'Expired')) {
          rowActions.push({
            id: 'generate-again',
            label: 'Generate again',
            ariaLabel: `Generate again for ${  reportName}`,
            icon: 'mdi:refresh',
            onClick: () => onOpenFilters(job),
          });
        }
        if (job.status === 'Completed' && job.canDownload) {
          const isPdf = job.format === 'pdf';
          const label = isPdf ? 'Open PDF' : 'Download Excel';
          rowActions.push({
            id: 'download',
            label,
            ariaLabel: `${label  } for ${  reportName}`,
            icon: isPdf ? 'mdi:file-pdf-box' : 'mdi:download-outline',
            onClick: () => downloadFile(job),
            disabled: !isPdf && downloadState.isLoading,
            loading: !isPdf && downloadState.isLoading && downloadState.originalArgs?.id === job.id,
          });
        }
        return (
          <AdaptiveThreeDotsActions actions={rowActions} moreLabel={`Actions for ${reportName}`} />
        );
      },
    },
  ];
  const clear = () => update({ search: undefined, type: undefined, page: undefined });

  return (
    <Stack sx={{ flex: 1, gap: 1, minHeight: 0, minWidth: 0, overflow: 'hidden', position: 'relative' }}>
      <Box
        role="status"
        aria-live="polite"
        sx={{
          position: 'absolute',
          width: 1,
          height: 1,
          overflow: 'hidden',
          clipPath: 'inset(50%)',
        }}
      >
        {pendingCount
          ? `${pendingCount} report${pendingCount === 1 ? '' : 's'} waiting or generating on this page.`
          : 'No reports waiting on this page.'}
      </Box>
      <StudentReportHistoryControls
        actions={actions}
        reportType={{
          value: type,
          options: reportTypeOptions,
          onChange: (value) => {
            update({ type: value || undefined, page: undefined });
          },
        }}
      />
      <CustomizableTable
        tableId="admissions-report-history"
        tableTitle="Generated reports"
        wrapperProps={{ sx: { flex: 1, minHeight: 0, minWidth: 0 } }}
        columns={historyColumns}
        data={jobs ?? []}
        getRowKey={(row) => row.id}
        serverSidePagination
        serverSideSearch
        serverSideSort
        serverSideSortMode="single"
        sorts={sorts}
        onServerSort={(_, nextSorts) => {
          const sort = nextSorts[0];
          update({ sort: sort?.column, direction: sort?.direction, page: undefined });
        }}
        totalCount={totalCount}
        page={page}
        rowsPerPage={pageSize}
        defaultRowsPerPage={reportPageSize}
        rowsPerPageOptions={reportPageSizes}
        onServerPagination={(nextPage, size) => {
          update({
            page: nextPage > 1 ? nextPage - 1 : undefined,
            size: size === reportPageSize ? undefined : size,
          });
        }}
        searchTerm={search}
        onServerSearch={(value) => {
          if (value === search) return;
          update({ search: value, page: undefined });
        }}
        searchFieldProps={{
          placeholder: 'Search history',
          inputProps: { 'aria-label': 'Search generated reports', maxLength: 128 },
        }}
        isFilter={false}
        showExport={false}
        refreshIndicator="none"
        isLoading={history.isFetching && !jobs}
        isRefreshing={history.isFetching && Boolean(data)}
        error={history.error}
        onRetry={() => history.refetch()}
        externalFiltersActive={Boolean(type)}
        onClearCriteria={clear}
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
      />
      {previewJob && (
        <AdmissionReportPreview
          key={previewJob.id}
          owner={owner}
          request={{
            ...reportExportInput(previewJob.request),
            format: previewJob.format ?? 'excel',
          }}
          onClose={() => setPreviewJobId(null)}
          onDownload={previewJob.canDownload ? () => downloadFile(previewJob) : undefined}
          isDownloading={previewJob.format !== 'pdf' && downloadState.isLoading}
        />
      )}
    </Stack>
  );
}
