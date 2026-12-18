'use client';

import type { RootState } from 'src/redux/store';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type { CommunicationReportExport } from 'src/redux/communication/communicationReportsApi';

import { useSelector } from 'react-redux';
import { Add } from '@mui/icons-material';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { fDateTime } from 'src/utils/format-time';
import CommonReport from 'src/components/common-report';
import { shikshaMitraToast } from 'src/components/toast';
import { useRef, useMemo, useState, useEffect } from 'react';
import CustomizableTable from 'src/components/customizabaleTable';
import { Box, Alert, Stack, Button, Typography } from '@mui/material';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { communicationPaths } from 'src/constants/comminication-menu';
import {
  useGetCommunicationReportExportsQuery,
  useGetCommunicationReportOptionsQuery,
  useDownloadCommunicationReportMutation,
} from 'src/redux/communication/communicationReportsApi';

import { CommunicationReportBuilder } from './CommunicationReportBuilder';

const statusColors = {
  Completed: 'success',
  Running: 'info',
  Failed: 'error',
  Queued: 'default',
  Expired: 'default',
} as const;

const categoryIcons: Record<string, string> = {
  Announcements: 'mdi:bullhorn-outline',
  Meetings: 'mdi:calendar-account-outline',
  Events: 'mdi:calendar-star',
  'Group Management': 'mdi:account-group-outline',
};

const dateColumn = (id: string, label: string): IColumn => ({
  id, label, minWidth: 150, filterType: 'dateTime',
  render: (value: string) => value === '-' ? value : fDateTime(value),
});

const columns: IColumn[] = [
  { id: 'reportType', label: 'Report type', minWidth: 210, filterType: 'string', rowHeader: true },
  {
    id: 'format', label: 'Format', minWidth: 85, filterType: 'enum',
    enumOptions: [{ value: 'pdf', label: 'PDF' }, { value: 'excel', label: 'Excel' }],
    render: (value) => value === 'pdf' ? 'PDF' : 'Excel',
  },
  { id: 'fileName', label: 'File name', minWidth: 200, filterType: 'string' },
  dateColumn('createdAt', 'Created'),
  dateColumn('completedAt', 'Completed'),
  dateColumn('expiresAt', 'Expires'),
  {
    id: 'status', label: 'Status', width: 116, sticky: true, stickyPosition: 'right', stickyOnMobile: false,
    filterType: 'enum',
    enumOptions: Object.keys(statusColors).map((value) => ({ value, label: value === 'Running' ? 'Generating' : value })),
    render: (value: string) => (
      <Label aria-live="polite" color={statusColors[value as keyof typeof statusColors] ?? 'default'}>
        {value === 'Running' ? 'Generating' : value}
      </Label>
    ),
  },
];

export default function CommunicationReports() {
  const academicYear = useSelector((state: RootState) => state.globalState.currentYear);
  if (academicYear?.id) {
    return <CommunicationReportsForYear key={academicYear.id} academicYearId={academicYear.id} />;
  }
  return (
    <Stack spacing={1}>
      <ReportBreadcrumb />
      <Alert severity="info">Select an academic year in the school header to view communication reports.</Alert>
    </Stack>
  );
}

function ReportBreadcrumb({ onBack, action }: { onBack?: () => void; action?: React.ReactNode }) {
  return (
    <CustomBreadcrumbs
      heading={onBack ? 'Generate report' : 'Reports'}
      links={[
        { name: 'Communication', href: communicationPaths.dashboard },
        { name: 'Reports', onClick: onBack },
        ...(onBack ? [{ name: 'Generate report' }] : []),
      ]}
      isBack={Boolean(onBack)}
      onBack={onBack}
      action={action}
    />
  );
}

function CommunicationReportsForYear({ academicYearId }: { academicYearId: string }) {
  const [build, setBuild] = useState(false);
  const options = useGetCommunicationReportOptionsQuery(academicYearId, { refetchOnMountOrArgChange: true });
  const history = useGetCommunicationReportExportsQuery(academicYearId, { refetchOnMountOrArgChange: true });
  const [download, downloadState] = useDownloadCommunicationReportMutation();
  const downloadInProgress = useRef(false);
  const hasRunningJobs = history.currentData?.some(({ status }) => status === 'Queued' || status === 'Running');
  const refreshHistory = history.refetch;

  useEffect(() => {
    if (!hasRunningJobs) return undefined;
    const poll = window.setInterval(refreshHistory, 4000);
    return () => window.clearInterval(poll);
  }, [hasRunningJobs, refreshHistory]);

  const data = useMemo(() => (history.currentData ?? []).map((job) => ({
    ...job, fileName: job.status === 'Completed' ? job.fileName : null,
  })), [history.currentData]);

  async function downloadReport(job: CommunicationReportExport) {
    if (downloadInProgress.current) return;
    downloadInProgress.current = true;
    try {
      const content = await download({ jobId: job.jobId, academicYearId }).unwrap();
      const url = URL.createObjectURL(new Blob([Uint8Array.from(content)], {
        type: job.format === 'pdf'
          ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }));
      const link = document.createElement('a');
      link.href = url;
      link.download = job.fileName;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      shikshaMitraToast.error({ message: 'Could not download this report. Try again or generate a new report.' });
    } finally {
      downloadState.reset();
      downloadInProgress.current = false;
    }
  }

  const tableColumns: IColumn[] = [
    ...columns,
    {
      id: 'actions', label: 'Actions', width: 134, sticky: true, stickyPosition: 'right',
      isSort: false, isFilter: false, excludeFromExport: true,
      render: (_, row) => {
        const job = row as CommunicationReportExport;
        return job.status === 'Completed' ? (
          <Button type="button" size="small" variant="outlined" color="inherit"
            aria-label={`Download ${job.reportType}`}
            startIcon={<Iconify icon={GlobalIcons.download} />}
            loading={downloadState.isLoading && downloadState.originalArgs?.jobId === job.jobId}
            disabled={downloadState.isLoading} onClick={() => { downloadReport(job); }}>
            Download
          </Button>
        ) : null;
      },
    },
  ];

  const reportOptions = options.currentData;
  const available = reportOptions?.reports ?? [];
  if (build && reportOptions && available.length > 0 && !options.isError) {
    const categories = [...new Set(available.map((report) => report.category))].map((name) => ({
      id: name, name, icon: categoryIcons[name] ?? 'mdi:file-document-outline',
    }));
    return (
      <Stack spacing={1} sx={{ height: 1, minHeight: 0 }}>
        <ReportBreadcrumb onBack={() => setBuild(false)} />
        <Box sx={{ flex: 1, minHeight: 0 }}>
          <CommonReport categories={categories}
            subCategories={available.map((report) => ({
              id: report.id, name: report.label, categoryId: report.category, description: report.description,
              configurationHelp: report.description, icon: 'mdi:file-document-outline',
              render: () => (
                <CommunicationReportBuilder key={report.id} report={report} options={reportOptions}
                  onQueued={() => {
                    setBuild(false);
                    refreshHistory();
                    shikshaMitraToast.success({ message: 'Report queued. Download it from the history when it is ready.' });
                  }}
                />
              ),
            }))}
          />
        </Box>
      </Stack>
    );
  }

  const historyError = (
    <Alert severity="error" action={<Button onClick={refreshHistory}>Retry</Button>}>
      Could not load report history for the selected academic year.
    </Alert>
  );

  return (
    <Stack spacing={1} sx={{ height: 1, minHeight: 0, overflow: 'hidden' }}>
      <ReportBreadcrumb action={
        <Button size="small" variant="contained" startIcon={<Add />}
          disabled={available.length === 0 || options.isError} onClick={() => setBuild(true)}>
          Report
        </Button>
      } />
      {reportOptions && (
        <Typography variant="body2" color="text.secondary" sx={{ px: 1 }}>
          Academic year {reportOptions.academicYear}
        </Typography>
      )}
      {options.isError && (
        <Alert severity="error" action={<Button onClick={options.refetch}>Retry</Button>}>
          Could not load the reports available for this academic year.
        </Alert>
      )}
      {options.isSuccess && available.length === 0 && (
        <Alert severity="info">There are no reports available for your access in this academic year.</Alert>
      )}
      {history.currentData && history.isError && historyError}
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <CustomizableTable tableTitle="Generated communication reports" tableId="communication-report-export-requests"
          columns={tableColumns} data={data} getRowKey={(row) => row.jobId}
          isLoading={!history.currentData && (history.isLoading || history.isFetching)}
          isRefreshing={Boolean(history.currentData && history.isFetching)} refreshIndicator="none"
          errorContent={!history.currentData && history.isError ? historyError : undefined}
          wrapperProps={{ sx: { flex: 1, minHeight: 0 } }} tableContainerProps={{ sx: { height: 1 } }}
          isPagination isSearch isFilter noDataText="No reports have been generated yet."
        />
      </Box>
    </Stack>
  );
}
