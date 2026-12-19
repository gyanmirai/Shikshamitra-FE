import type { ReactNode } from 'react';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions/types';
import type {
  TransportReportJob,
  TransportReportScope,
  TransportReportDefinition,
} from 'src/redux/transport/report-workspace-api';

import { GlobalIcons } from 'src/utils/icons';
import { Box, Stack, Button } from '@mui/material';
import { useRef, useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomizableTable from 'src/components/customizabaleTable';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { transportReportPdfPath } from 'src/constants/transport-report-paths';
import { recordsQueryUrl } from 'src/screens/student/records/records-url-state';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import StudentReportHistoryControls from 'src/screens/student/components/student-report-history-controls';
import ReportHistoryFile, {
  formatReportHistoryDate,
} from 'src/components/common-report/ReportHistoryFile';
import {
  useGetTransportReportWorkspaceHistoryQuery,
  useDownloadTransportReportWorkspaceMutation,
} from 'src/redux/transport/report-workspace-api';

import TransportReportPreview from './report-preview';
import {
  exportInput,
  selectLabel,
  reportPageSize,
  reportPageSizes,
  readHistoryState,
  isReportAccessError,
} from './report-model';

export default function TransportReportHistory({
  owner,
  scope,
  scopeLabel,
  definitions,
  catalogLoading = false,
  catalogError,
  onRetryCatalog,
  canGenerate,
  recentJob,
  onHistoryLoaded,
  onOpenFilters,
  actions,
}: {
  owner: string;
  scope: TransportReportScope;
  scopeLabel?: string;
  definitions?: TransportReportDefinition[];
  catalogLoading?: boolean;
  catalogError?: unknown;
  onRetryCatalog?: () => void;
  canGenerate: boolean;
  recentJob?: TransportReportJob | null;
  onHistoryLoaded?: () => void;
  onOpenFilters: (job: TransportReportJob) => void;
  actions?: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const available = definitions ?? [];
  const { type, search, page, pageSize, sorts } = readHistoryState(
    params,
    available.map(({ id }) => id)
  );
  const update = (changes: Record<string, string | number | undefined>) =>
    router.replace(recordsQueryUrl(pathname, params.toString(), changes), { scroll: false });
  const [pollingInterval, setPollingInterval] = useState(0);
  const [previewJobId, setPreviewJobId] = useState<string | null>(null);
  const [download, downloadState] = useDownloadTransportReportWorkspaceMutation();
  const downloadRequest = useRef<ReturnType<typeof download> | null>(null);
  const history = useGetTransportReportWorkspaceHistoryQuery(
    {
      owner,
      ...scope,
      skipCount: page * pageSize,
      maxResultCount: pageSize,
      reportType: type,
      search: search.trim() || undefined,
      sorting: sorts[0] ? `${sorts[0].column} ${sorts[0].direction}` : undefined,
    },
    {
      skip: !scope.academicYearId || (!definitions && params.has('type')),
      pollingInterval,
      refetchOnMountOrArgChange: true,
      refetchOnFocus: true,
      skipPollingIfUnfocused: true,
    }
  );

  const accessDenied = isReportAccessError(history.error);
  const data = accessDenied || !definitions ? undefined : history.currentData;
  const visibleJobs = data?.items.filter((job) =>
    available.some(({ id }) => id === job.reportType)
  );
  const filtered = Boolean(search || type);
  const waitingForHistory = !data || history.isFetching;
  const acceptedJob =
    !accessDenied &&
    recentJob &&
    available.some(({ id }) => id === recentJob.reportType) &&
    !page &&
    !filtered &&
    !sorts.length &&
    waitingForHistory &&
    !data?.items.some(({ id }) => id === recentJob.id)
      ? recentJob
      : null;
  const jobs = acceptedJob ? [acceptedJob, ...(visibleJobs ?? [])].slice(0, pageSize) : visibleJobs;
  const totalCount = (data?.totalCount ?? 0) + Number(Boolean(acceptedJob));
  const previewJob = jobs?.find(
    (job) => job.id === previewJobId && available.some(({ id }) => id === job.reportType)
  );
  const pendingCount = jobs?.filter(
    (job) => job.status === 'Queued' || job.status === 'Generating'
  ).length;
  const reportName = (id: string) =>
    available.find((item) => item.id === id)?.name ?? selectLabel(id);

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

  const downloadFile = async (job: TransportReportJob) => {
    if (
      job.status !== 'Completed' ||
      !job.canDownload ||
      !available.some(({ id }) => id === job.reportType)
    )
      return;
    if (job.format === 'pdf') {
      window.open(transportReportPdfPath(job.id), '_blank', 'noopener,noreferrer');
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
        `transport-${job.reportType.toLowerCase()}-${job.creationTime.slice(0, 10)}.xlsx`;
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
          notificationKey="transport-report-history-access"
          presentation="inline"
          severity="warning"
        >
          You do not have access to Transport Reports.
        </StudentFeedback>
      </>
    );
  }

  const columns: IColumn[] = [
    {
      id: 'reportType',
      label: 'Report type',
      minWidth: 185,
      sticky: true,
      stickyOnMobile: false,
      rowHeader: true,
      render: reportName,
    },
    {
      id: 'fileName',
      label: 'File name',
      minWidth: 235,
      isFilter: false,
      render: (_, row) => {
        const job = row as TransportReportJob;
        return (
          <ReportHistoryFile
            job={job}
            reportTitle={reportName(job.reportType)}
            format={job.format ?? job.request.format ?? 'excel'}
            canDownload={job.canDownload}
          />
        );
      },
    },
    { id: 'creationTime', label: 'Created', minWidth: 175, render: formatReportHistoryDate },
    {
      id: 'rowCount',
      label: 'Rows',
      minWidth: 65,
      cellSx: { textAlign: 'right' },
      render: (value) => value?.toLocaleString() ?? '—',
    },
    {
      id: 'actions',
      label: 'Actions',
      minWidth: 100,
      isSort: false,
      isFilter: false,
      sticky: true,
      stickyPosition: 'right',
      excludeFromExport: true,
      render: (_, row) => {
        const job = row as TransportReportJob;
        const name = reportName(job.reportType);
        if (!available.some(({ id }) => id === job.reportType)) return '—';
        const rowActions: AdaptiveThreeDotsAction[] = [
          {
            id: 'view',
            label: 'View report',
            ariaLabel: `View report for ${name}`,
            icon: GlobalIcons.eye,
            onClick: () => setPreviewJobId(job.id),
          },
        ];
        if (canGenerate && (job.status === 'Failed' || job.status === 'Expired')) {
          rowActions.push({
            id: 'generate-again',
            label: 'Generate again',
            ariaLabel: `Generate again for ${name}`,
            icon: GlobalIcons.refresh,
            onClick: () => onOpenFilters(job),
          });
        }
        if (job.status === 'Completed' && job.canDownload) {
          const pdf = job.format === 'pdf';
          const label = pdf ? 'Open PDF' : 'Download Excel';
          rowActions.push({
            id: 'download',
            label,
            ariaLabel: `${label} for ${name}`,
            icon: GlobalIcons.download,
            onClick: () => downloadFile(job),
            disabled: !pdf && downloadState.isLoading,
            loading: !pdf && downloadState.isLoading && downloadState.originalArgs?.id === job.id,
          });
        }
        return (
          <AdaptiveThreeDotsActions
            actions={rowActions}
            moreLabel={`Actions for ${name}`}
            sx={{ justifyContent: 'flex-end' }}
          />
        );
      },
    },
  ];
  const clear = () => update({ search: undefined, type: undefined, page: undefined });

  return (
    <Stack
      sx={{ flex: 1, gap: 1, minHeight: 0, minWidth: 0, overflow: 'hidden', position: 'relative' }}
    >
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
          options: available.map(({ id, name }) => ({ value: id, label: name })),
          onChange: (value) => update({ type: value || undefined, page: undefined }),
        }}
      />
      <CustomizableTable
        tableId="transport-report-history"
        tableTitle="Generated transport reports"
        wrapperProps={{ sx: { flex: 1, minHeight: 0, minWidth: 0 } }}
        tableContainerProps={{ sx: { height: 1, minHeight: 0 } }}
        columns={columns}
        data={jobs ?? []}
        getRowKey={(row) => row.id}
        serverSidePagination
        serverSideSearch
        serverSideSort
        serverSideSortMode="single"
        sorts={sorts}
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
        defaultRowsPerPage={reportPageSize}
        rowsPerPageOptions={reportPageSizes}
        onServerPagination={(nextPage, size) =>
          update({
            page: nextPage > 1 ? nextPage - 1 : undefined,
            size: size === reportPageSize ? undefined : size,
          })
        }
        searchTerm={search}
        onServerSearch={(value) => {
          if (value !== search) update({ search: value, page: undefined });
        }}
        searchFieldProps={{
          placeholder: 'Search history',
          inputProps: { 'aria-label': 'Search generated reports', maxLength: 128 },
        }}
        isFilter={false}
        showColumns
        showFullScreen
        showExport={false}
        refreshIndicator="none"
        isLoading={catalogLoading || (history.isFetching && !jobs)}
        isRefreshing={history.isFetching && Boolean(data)}
        error={catalogError ?? history.error}
        onRetry={catalogError ? onRetryCatalog : () => history.refetch()}
        externalFiltersActive={Boolean(type)}
        onClearCriteria={clear}
        noDataText={
          !scope.academicYearId ? (
            'Select an academic year to view generated reports.'
          ) : !definitions?.length ? (
            'No reports are available.'
          ) : filtered ? (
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
        <TransportReportPreview
          key={previewJob.id}
          owner={owner}
          title={reportName(previewJob.reportType)}
          scopeText={scopeLabel}
          savedFilters
          request={{
            ...exportInput(previewJob.request),
            format: previewJob.format ?? previewJob.request.format ?? 'excel',
          }}
          onClose={() => setPreviewJobId(null)}
          onDownload={previewJob.canDownload ? () => downloadFile(previewJob) : undefined}
          isDownloading={previewJob.format !== 'pdf' && downloadState.isLoading}
        />
      )}
    </Stack>
  );
}
