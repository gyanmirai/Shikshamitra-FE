'use client';

import type { RootState } from 'src/redux/store';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type { FinanceReportExport } from 'src/redux/finance/reports/financeReportsApi';

import { useSelector } from 'react-redux';
import { Add } from '@mui/icons-material';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { fDateTime } from 'src/utils/format-time';
import { useBoolean } from 'src/hooks/use-boolean';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import { useRef, useMemo, useEffect, useCallback } from 'react';
import CustomizableTable from 'src/components/customizabaleTable';
import { Box, Alert, Stack, Button, Typography } from '@mui/material';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { FinanceInsights } from 'src/screens/finance/components/FinanceInsights';
import {
  useGetFinanceReportOptionsQuery,
  useGetFinanceReportExportsQuery,
  useDownloadFinanceReportMutation,
} from 'src/redux/finance/reports/financeReportsApi';

import { phaseOneReports } from '../finance-report-catalog';
import { FinanceAiReportDrawer } from './FinanceAiReportDrawer';
import { FinanceReportWorkspace } from './FinanceReportWorkspace';

const statusColors = {
  Completed: 'success',
  Running: 'info',
  Failed: 'error',
  Queued: 'default',
  Expired: 'default',
} as const;

const statusLabel = (status: string) => (status === 'Running' ? 'Generating' : status);

const dateColumn = (id: string, label: string): IColumn => ({
  id,
  label,
  minWidth: 150,
  filterType: 'dateTime',
  cellSx: { whiteSpace: 'nowrap' },
  render: (value: string) => (value === '-' ? value : fDateTime(value)),
});

function reportFileName(job: FinanceReportExport) {
  return `${job.reportType} ${job.createdAt.slice(0, 10)}.${job.format === 'pdf' ? 'pdf' : 'xlsx'}`;
}

const columns: IColumn[] = [
  {
    label: 'Report type',
    id: 'reportType',
    minWidth: 200,
    rowHeader: true,
    filterType: 'string',
    cellSx: { fontWeight: 'fontWeightMedium' },
  },
  {
    label: 'Format',
    id: 'format',
    minWidth: 85,
    filterType: 'enum',
    enumOptions: [{ value: 'pdf', label: 'PDF' }, { value: 'excel', label: 'Excel' }],
    render: (value) => (value === 'pdf' ? 'PDF' : 'Excel'),
  },
  {
    label: 'File name',
    id: 'fileName',
    minWidth: 180,
    filterType: 'string',
    render: (value: string) => value === '-' ? value : (
      <CustomTooltip title={value}>
        <Typography variant="body2" noWrap tabIndex={0} sx={{ maxWidth: 260 }}>
          {value}
        </Typography>
      </CustomTooltip>
    ),
  },
  dateColumn('createdAt', 'Created'),
  dateColumn('completedAt', 'Completed'),
  dateColumn('expiresAt', 'Expires'),
  {
    label: 'Status',
    id: 'status',
    width: 116,
    filterType: 'enum',
    enumOptions: Object.keys(statusColors).map((value) => ({ value, label: statusLabel(value) })),
    sticky: true,
    stickyPosition: 'right',
    stickyOnMobile: false,
    searchValue: (value) => statusLabel(String(value)),
    render: (value: string) => (
      <Label aria-live="polite" color={statusColors[value as keyof typeof statusColors] ?? 'default'}>
        {statusLabel(value)}
      </Label>
    ),
  },
];

const FinanceReportsList = () => {
  const build = useBoolean(false);
  const ai = useBoolean(false);
  const academicYearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const options = useGetFinanceReportOptionsQuery();
  const history = useGetFinanceReportExportsQuery();
  const [download, downloadState] = useDownloadFinanceReportMutation();
  const downloadInProgress = useRef(false);
  const resetDownload = downloadState.reset;
  const available = options.currentData?.reportTypes ?? [];
  const canBuild = available.length > 0;
  const canUseAi = available.some((report) => !phaseOneReports.some((type) => type === report.id));
  const refreshHistory = history.refetch;
  const historyLoading = !history.currentData && (history.isLoading || history.isFetching);
  const historyRefreshing = Boolean(history.currentData && history.isFetching);
  const hasRunningJobs = history.currentData?.some((job) => job.status === 'Queued' || job.status === 'Running');

  useEffect(() => {
    if (!hasRunningJobs) return undefined;
    const poll = window.setInterval(refreshHistory, 4000);
    return () => window.clearInterval(poll);
  }, [hasRunningJobs, refreshHistory]);

  const handleQueued = () => {
    build.onFalse();
    ai.onFalse();
    refreshHistory();
    shikshaMitraToast.success({ message: 'Report queued. Download it from the history when it is ready.' });
  };

  const handleDownload = useCallback(async (job: FinanceReportExport) => {
    if (downloadInProgress.current) return;
    downloadInProgress.current = true;

    try {
      const file = await download(job.jobId).unwrap();
      const url = URL.createObjectURL(new Blob([Uint8Array.from(file)], {
        type: job.format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }));
      const link = document.createElement('a');
      link.href = url;
      link.download = reportFileName(job);
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      shikshaMitraToast.error({ message: 'Could not download this report. Try again or generate a new report.' });
    } finally {
      resetDownload();
      downloadInProgress.current = false;
    }
  }, [download, resetDownload]);

  const tableColumns = useMemo<IColumn[]>(() => [
    ...columns,
    {
      label: 'Actions',
      id: 'actions',
      width: 134,
      stickyPosition: 'right',
      sticky: true,
      isSort: false,
      isFilter: false,
      excludeFromExport: true,
      cellSx: { textAlign: 'right', whiteSpace: 'nowrap' },
      render: (_value, row) => {
        const job = row as FinanceReportExport;
        return job.status === 'Completed' ? (
          <Button
            type="button"
            size="small"
            variant="outlined"
            color="inherit"
            aria-label={`Download ${job.reportType}`}
            startIcon={<Iconify icon={GlobalIcons.download} />}
            loading={downloadState.isLoading && downloadState.originalArgs === job.jobId}
            loadingPosition="start"
            disabled={downloadState.isLoading}
            onClick={() => { handleDownload(job); }}
          >
            Download
          </Button>
        ) : null;
      },
    },
  ], [downloadState.isLoading, downloadState.originalArgs, handleDownload]);

  const data = useMemo(() => (history.currentData ?? []).map((job) => ({
    ...job, fileName: job.status === 'Completed' ? reportFileName(job) : null,
  })), [history.currentData]);

  if (build.value && options.currentData && canBuild) {
    return <FinanceReportWorkspace options={options.currentData} defaultYear={academicYearId}
      onBack={build.onFalse} onQueued={handleQueued} />;
  }

  const exportMetrics = (['Queued', 'Running', 'Completed', 'Failed', 'Expired'] as const).map((status) =>
    [status, history.currentData?.filter((job) => job.status === status).length] as const
  );
  const historyError = history.isError ? (
    <Alert severity="error" action={<Button onClick={refreshHistory}>Retry</Button>}>
      Could not load report history.
    </Alert>
  ) : undefined;

  return (
    <Stack spacing={1} sx={{ height: 1, minHeight: 0, overflow: 'hidden' }}>
      <CustomBreadcrumbs heading="Reports"
        links={[{ name: 'Finance', href: '/finance/dashboard' }, { name: 'Reports' }]}
        action={(
          <Stack direction="row" spacing={1} flexWrap="wrap">
            <FinanceInsights
              title="Report Insights"
              description="Available report types and the export jobs shown in your report history."
              loading={historyLoading}
              error={history.isError}
              onRetry={history.refetch}
              counts={[
                ['Available report types', options.isError ? undefined : options.currentData?.reportTypes.length],
                ['Exports in history', history.currentData?.length],
                ...exportMetrics,
              ]}
              comparison={{ title: 'Exports by Status', counts: exportMetrics }}
            />
            {canUseAi && <Button size="small" variant="soft"
              startIcon={<Iconify icon="solar:magic-stick-3-bold" />} onClick={ai.onTrue}>
              Generate with AI
            </Button>}
            <Button size="small" variant="contained" startIcon={<Add />} disabled={!canBuild} onClick={build.onTrue}>
              Report
            </Button>
          </Stack>
        )}
      />
      {options.isError && <Alert severity="error" action={<Button onClick={() => options.refetch()}>Retry</Button>}>
        Could not load the reports available to you.
      </Alert>}
      {options.isSuccess && !canBuild && <Alert severity="info">There are no finance reports available for your permissions and scope.</Alert>}
      {history.currentData && historyError}
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <CustomizableTable tableTitle="Generated finance reports" tableId="finance-report-export-requests"
          columns={tableColumns}
          data={data}
          getRowKey={(row) => row.jobId}
          isLoading={historyLoading}
          isRefreshing={historyRefreshing}
          refreshIndicator="none"
          errorContent={!history.currentData ? historyError : undefined}
          isPagination isSearch isFilter
          wrapperProps={{ sx: { flex: 1, minHeight: 0 } }}
          tableContainerProps={{ sx: { height: 1 } }}
          noDataText="No reports have been generated yet."
        />
      </Box>
      {canUseAi && <FinanceAiReportDrawer open={ai.value} onClose={ai.onFalse} onExportQueued={handleQueued} />}
    </Stack>
  );
};

export default FinanceReportsList;
