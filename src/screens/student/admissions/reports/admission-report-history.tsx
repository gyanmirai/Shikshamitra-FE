import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions/types';
import type {
  AdmissionReportJob,
  AdmissionReportType,
  AdmissionReportStatus,
} from 'src/redux/student/admissions/admission-reports-api';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Box, Stack, Button } from '@mui/material';
import { useRef, useState, useEffect } from 'react';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import { fDateTime, formatStr } from 'src/utils/format-time';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomizableTable from 'src/components/customizabaleTable';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import {
  useGetAdmissionReportHistoryQuery,
  useDownloadAdmissionReportMutation,
} from 'src/redux/student/admissions/admission-reports-api';

import { recordsQueryUrl } from '../../records/records-url-state';
import {
  reportTypes,
  reportPageSize,
  reportPageSizes,
  reportDefinitions,
  isReportAccessError,
  allReportFilterValues,
  readReportHistoryState,
} from './admission-report-model';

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
  onOpenFilters,
}: {
  owner: string;
  onOpenFilters: (job: AdmissionReportJob) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { reportType: type, search, page, pageSize, sorts } = readReportHistoryState(params);
  const update = (changes: Record<string, string | number | undefined>) =>
    router.replace(recordsQueryUrl(pathname, params.toString(), changes), { scroll: false });
  const [pollingInterval, setPollingInterval] = useState(0);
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
  const jobs = data?.items;
  const pendingCount = jobs?.filter(
    (job) => job.status === 'Queued' || job.status === 'Generating'
  ).length;

  useEffect(() => {
    setPollingInterval(pendingCount ? 4000 : 0);
  }, [pendingCount]);

  useEffect(
    () => () => {
      downloadRequest.current?.abort();
      downloadRequest.current = null;
    },
    []
  );

  const downloadFile = async (job: AdmissionReportJob) => {
    if (!job.canDownload || downloadRequest.current) return;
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
      <StudentFeedback
        notificationKey="admissions-report-history-access"
        presentation="inline"
        severity="warning"
      >
        You do not have access to Admissions Reports.
      </StudentFeedback>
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
          <Label color={blocked ? 'default' : item?.color}>
            {blocked ? 'Unavailable' : (item?.label ?? status)}
          </Label>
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
        const retry = job.status === 'Failed' || job.status === 'Expired';
        const actions: AdaptiveThreeDotsAction[] = [
          {
            id: 'saved-filters',
            label: retry ? 'Review filters to generate again' : 'View saved filters',
            ariaLabel: `${retry ? 'Review filters to generate again' : 'View saved filters'} for ${reportName}`,
            icon: GlobalIcons.applyFilter,
            onClick: () => onOpenFilters(job),
          },
        ];
        if (job.status === 'Completed' && job.canDownload) {
          actions.push({
            id: 'download',
            label: 'Download Excel',
            ariaLabel: `Download Excel for ${reportName}`,
            icon: GlobalIcons.download,
            onClick: () => downloadFile(job),
            disabled: downloadState.isLoading,
            loading: downloadState.isLoading && downloadState.originalArgs?.id === job.id,
          });
        }
        return (
          <AdaptiveThreeDotsActions actions={actions} moreLabel={`Actions for ${reportName}`} />
        );
      },
    },
  ];
  const filtered = Boolean(search || type);
  const clear = () => update({ search: undefined, type: undefined, page: undefined });

  return (
    <Box sx={{ flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden', position: 'relative' }}>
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
      <CustomizableTable
        tableId="admissions-report-history"
        tableTitle="Generated reports"
        wrapperProps={{ sx: { height: 1, minHeight: 0, minWidth: 0 } }}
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
        totalCount={data?.totalCount ?? history.data?.totalCount ?? 0}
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
        toolbarFilters={
          <CustomSelect
            name="historyReportType"
            size="small"
            label="Report type"
            value={type || allReportFilterValues}
            options={[
              { value: allReportFilterValues, label: 'All report types' },
              ...reportTypes.map((value) => ({ value, label: reportDefinitions[value].name })),
            ]}
            formControlProps={{ sx: { width: { xs: '100%', sm: 245 }, minWidth: 0 } }}
            onChange={(value) => {
              update({
                type: reportTypes.find((reportType) => reportType === value),
                page: undefined,
              });
            }}
          />
        }
        isFilter={false}
        showExport={false}
        isLoading={history.isFetching && !data}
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
    </Box>
  );
}
