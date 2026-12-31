'use client';

import type { RootState } from 'src/redux/store';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions/types';
import type {
  RecordsReportJob,
  RecordsReportType,
  RecordsReportInput,
} from 'src/redux/student/records/student-record-reports-api';

import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { useRef, useState, useEffect } from 'react';
import { CustomTabs } from 'src/components/custom-tabs';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import { studentPaths } from 'src/constants/student-menu';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomizableTable from 'src/components/customizabaleTable';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { formatReportCellValue, formatReportColumnLabel } from 'src/utils/report-display';
import {
  Box,
  Tab,
  Stack,
  Paper,
  Button,
  Typography,
} from '@mui/material';
import { isAuthSessionOwnerCurrent, getAuthSessionCacheRevision } from 'src/redux/session-cache';
import ReportHistoryFile, { formatReportHistoryDate } from 'src/components/common-report/ReportHistoryFile';
import {
  useGetRecordsReportJobsQuery,
  useCreateRecordsReportMutation,
  useCancelRecordsReportMutation,
  useGetRecordsReportPreviewQuery,
  useDownloadRecordsReportMutation,
} from 'src/redux/student/records/student-record-reports-api';

import RecordsStudentPicker from './records-student-picker';
import { recordsQueryUrl, positivePageValue } from './records-url-state';
import { studentReportJobFormat, downloadStudentReportFile } from '../reports/utils/student-report-file';
import {
  studentReportTitle,
  studentReportSourceGrants,
} from '../reports/utils/compliance-report-model';

const types: { value: RecordsReportType; label: string; grants: string[] }[] = [
  { value: 'Directory', label: 'Student directory', grants: ['Students.Records.StudentList.View'] },
  { value: 'Changes', label: 'Record changes', grants: ['Students.Records.Changes.View'] },
  {
    value: 'Documents',
    label: 'Document issuance',
    grants: ['Students.Records.Certificates.View', 'Students.Records.StudentICard.View'],
  },
  {
    value: 'Transitions',
    label: 'Year-end and transitions',
    grants: ['Students.Records.Transitions.View'],
  },
];

export default function StudentRecordReports() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const owner = useSelector(
    (state: RootState) => `${state.auth.sessionContext?.tenantId ?? ''}:${state.auth.user?.sub ?? ''}`
  );
  const currentYear = useSelector((state: RootState) => state.globalState.currentYear);
  const reportType = types.some((x) => x.value === params.get('type'))
    ? (params.get('type') as RecordsReportType)
    : 'Directory';
  const tab = params.get('tab') === 'history' ? 'history' : 'preview';
  const year = params.get('year') ?? currentYear?.id ?? 'all';
  const studentId = params.get('student') ?? '';
  const page = positivePageValue(params.get('page'), 0, 100000);
  const update = (values: Record<string, string | number | undefined>) =>
    router.push(recordsQueryUrl(pathname, params.toString(), values), { scroll: false });
  const canGenerate = hasGrantedPermission(permissions, 'Students.Records.Reports.Add');
  const canCancel = hasGrantedPermission(permissions, 'Students.Records.Reports.Add');
  const canRead = (type: RecordsReportType) =>
    studentReportSourceGrants(type).length > 0 &&
    studentReportSourceGrants(type).every((grant) => hasGrantedPermission(permissions, grant));
  const input: RecordsReportInput = {
    reportType,
    academicYearId: year === 'all' ? undefined : year,
    studentId: studentId || undefined,
    maxResultCount: 25,
    skipCount: page * 25,
  };
  const preview = useGetRecordsReportPreviewQuery(input, {
    skip: tab !== 'preview' || !canRead(reportType),
    refetchOnMountOrArgChange: true,
  });
  const previewLoadFailed =
    tab === 'preview' && canRead(reportType) && preview.isError && !preview.currentData;
  const [pollingInterval, setPollingInterval] = useState(0);
  const jobs = useGetRecordsReportJobsQuery(
    { skipCount: page * 25, maxResultCount: 25 },
    { skip: tab !== 'history', pollingInterval, skipPollingIfUnfocused: true }
  );
  useEffect(() => {
    setPollingInterval(
      jobs.currentData?.items.some((x) => x.status === 'Queued' || x.status === 'Generating')
        ? 5000
        : 0
    );
  }, [jobs.currentData]);
  const [create, createState] = useCreateRecordsReportMutation();
  const [cancel, cancelState] = useCancelRecordsReportMutation();
  const [download, downloadState] = useDownloadRecordsReportMutation();
  const fileRequest = useRef<ReturnType<typeof download> | null>(null);
  useEffect(() => () => {
    fileRequest.current?.abort();
    fileRequest.current = null;
  }, [owner]);
  const [failure, setFailure] = useState<string | null>(null);
  const [generation, setGeneration] = useState<RecordsReportInput | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const retryKey = useRef<{ signature: string; key: string } | null>(null);
  const startGeneration = async () => {
    if (!generation) return;
    setFailure(null);
    const { clientKey: _priorKey, ...scope } = generation;
    const signature = JSON.stringify(scope);
    if (retryKey.current?.signature !== signature)
      retryKey.current = { signature, key: crypto.randomUUID() };
    try {
      await create({
        ...scope,
        skipCount: 0,
        maxResultCount: 100,
        clientKey: retryKey.current.key,
      }).unwrap();
      retryKey.current = null;
      setGeneration(null);
      update({ tab: 'history', page: 0 });
      shikshaMitraToast.success({
        message: 'Report queued. You can return here when it is ready.',
      });
    } catch {
      setFailure('The report could not be queued. Your scope has been kept. Retry when ready.');
    }
  };
  const downloadFile = async (job: RecordsReportJob) => {
    if (fileRequest.current) return;
    setFailure(null);
    const sessionRevision = getAuthSessionCacheRevision();
    const request = download({ id: job.id, owner });
    fileRequest.current = request;
    try {
      const file = await request.unwrap();
      if (fileRequest.current !== request || !isAuthSessionOwnerCurrent(sessionRevision, owner)) return;
      downloadStudentReportFile(file, job);
    } catch {
      if (fileRequest.current !== request || !isAuthSessionOwnerCurrent(sessionRevision, owner)) return;
      setFailure(
        'The report could not be downloaded. Refresh the list to check availability and access.'
      );
    } finally {
      if (fileRequest.current === request) fileRequest.current = null;
    }
  };
  const cancelGeneration = async () => {
    if (!cancelId) return;
    setFailure(null);
    try {
      await cancel(cancelId).unwrap();
      setCancelId(null);
      shikshaMitraToast.success({ message: 'Report generation cancelled.' });
    } catch {
      setFailure(
        'The report could not be cancelled. It may have finished already. Refresh and retry.'
      );
    }
  };
  const jobColumns: IColumn[] = [
    {
      id: 'reportType',
      label: 'Report type',
      render: (value) => studentReportTitle(value as RecordsReportType),
    },
    {
      id: 'fileName',
      label: 'File name',
      minWidth: 235,
      render: (_, row) => {
        const job = row as RecordsReportJob;
        return (
          <ReportHistoryFile
            job={job}
            reportTitle={studentReportTitle(job.reportType)}
            format={studentReportJobFormat(job)}
            canDownload={job.canDownload}
          />
        );
      },
    },
    {
      id: 'creationTime',
      label: 'Created',
      minWidth: 175,
      render: formatReportHistoryDate,
    },
    { id: 'rowCount', label: 'Rows', render: (value) => value?.toLocaleString() ?? '—' },
    {
      id: 'actions',
      label: 'Actions',
      isSort: false,
      isFilter: false,
      align: 'left',
      headerAlign: 'left',
      sticky: true,
      stickyPosition: 'right',
      excludeFromExport: true,
      render: (_value, row) => {
        const job = row as RecordsReportJob;
        const title = studentReportTitle(job.reportType);
        const actions: AdaptiveThreeDotsAction[] = [];
        if (job.status === 'Completed' && job.canDownload) {
          actions.push({
            id: 'download',
            label: studentReportJobFormat(job) === 'pdf' ? 'Download PDF' : 'Download Excel',
            ariaLabel: `Download ${title} report`,
            icon: studentReportJobFormat(job) === 'pdf' ? GlobalIcons.pdf : GlobalIcons.excel,
            disabled: downloadState.isLoading,
            onClick: () => downloadFile(job),
          });
        }
        if (canGenerate && canRead(job.reportType) &&
          ['Completed', 'Failed', 'Expired', 'Cancelled'].includes(job.status)) {
          actions.push({
            id: 'generate',
            label: 'Generate again',
            ariaLabel: `Generate ${title} again`,
            icon: GlobalIcons.refresh,
            disabled: createState.isLoading,
            onClick: () => setGeneration(job.request),
          });
        }
        if (canCancel && ['Queued', 'Generating'].includes(job.status)) {
          actions.push({
            id: 'cancel',
            label: 'Cancel generation',
            ariaLabel: `Cancel generation of ${title}`,
            icon: GlobalIcons.cancel,
            onClick: () => setCancelId(job.id),
          });
        }
        return (
          <AdaptiveThreeDotsActions actions={actions} moreLabel={`Actions for ${title}`} sx={{ justifyContent: 'flex-start' }} />
        );
      },
    },
  ];
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 1, minHeight: 0, gap: 1 }}>
      <CustomBreadcrumbs
        heading="Reports"
        description="Preview scoped student records and generate Excel reports with download history."
        links={[
          { name: 'Student', href: studentPaths.dashboard },
          { name: 'Student Records', href: studentPaths.records.root },
          { name: 'Reports' },
        ]}
        action={
          tab === 'preview' && canGenerate ? (
            <Button
              variant="contained"
              disabled={!canRead(reportType) || preview.isFetching || preview.isError}
              onClick={() => setGeneration(input)}
            >
              Generate report
            </Button>
          ) : undefined
        }
      />
      <Paper sx={{ borderRadius: 1.5, flexShrink: 0 }}>
        <CustomTabs value={tab} guardUnsavedChanges={false} aria-label="Report workspace">
          <Tab
            value="preview"
            label="Preview"
            icon={<Iconify icon="mdi:table-eye" />}
            iconPosition="start"
            component={RouterLink}
            href={recordsQueryUrl(pathname, params.toString(), { tab: 'preview', page: 0 })}
            id="record-report-tab-preview"
            aria-controls="record-report-panel"
          />
          <Tab
            value="history"
            label="Generated reports"
            icon={<Iconify icon="mdi:history" />}
            iconPosition="start"
            component={RouterLink}
            href={recordsQueryUrl(pathname, params.toString(), { tab: 'history', page: 0 })}
            id="record-report-tab-history"
            aria-controls="record-report-panel"
          />
        </CustomTabs>
      </Paper>
      {tab === 'preview' && (
        <Paper variant="outlined" sx={{ p: 1.5 }}>
          <Stack spacing={1.5}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <CustomSelect
                label="Report type"
                value={reportType}
                options={types.map(({ value, label }) => ({ value, label }))}
                onChange={(value) => update({ type: String(value), page: 0 })}
              />
              <CustomSelect
                label="Academic year"
                value={year}
                options={[
                  ...(currentYear?.id
                    ? [
                        {
                          value: currentYear.id,
                          label: currentYear.name ?? 'Current academic year',
                        },
                      ]
                    : []),
                  { value: 'all', label: 'All years in my scope' },
                ]}
                onChange={(value) => update({ year: String(value), student: undefined, page: 0 })}
              />
              <Button onClick={() => update({ student: undefined, page: 0 })}>
                All students in scope
              </Button>
            </Stack>
            <RecordsStudentPicker
              toastRecovery
              selectedId={studentId}
              onSelect={(student) => update({ student: student?.studentId, page: 0 })}
            />
          </Stack>
        </Paper>
      )}
      {failure && (
        <StudentFeedback
          notificationKey="STU-0901"
          presentation="persistent"
          severity="error"
          onClose={() => setFailure(null)}
        >
          {failure}
        </StudentFeedback>
      )}
      {tab === 'preview' && !canRead(reportType) && (
        <StudentFeedback notificationKey="STU-0902" presentation="inline" severity="info">
          You need permission to view the source module for this report.
        </StudentFeedback>
      )}
      {!previewLoadFailed && (tab === 'preview' ? preview.isError : jobs.isError) && (
        <StudentFeedback
          notificationKey="STU-0903"
          presentation="toast"
          severity="error"
          toastAction={
            <Button
              color="inherit"
              onClick={() => (tab === 'preview' ? preview.refetch() : jobs.refetch())}
            >
              Retry
            </Button>
          }
        >
          Reports could not be loaded. Your selected scope has been kept.
        </StudentFeedback>
      )}
      {tab === 'preview' && preview.currentData && (
        <Typography variant="caption">
          {preview.currentData.totalCount} matching rows · Updated{' '}
          {formatReportHistoryDate(preview.currentData.asOf)} · Excel generation
          includes every matching row.
        </Typography>
      )}
      <Box
        role="tabpanel"
        id="record-report-panel"
        aria-labelledby={`record-report-tab-${tab}`}
        sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}
      >
        <CustomizableTable
          key={tab === 'preview' ? reportType : 'jobs'}
          tableId={`student-record-reports-${tab}-${reportType}`}
          tableTitle={tab === 'preview' ? 'Report preview' : 'Generated reports'}
          columns={
            tab === 'preview'
              ? (preview.currentData?.columns.map((id) => ({
                  id,
                  label: formatReportColumnLabel(id) ?? id,
                  minWidth: 140,
                  render: (value: string | null, row: Record<string, string | null>) =>
                    formatReportCellValue(id, value, row),
                })) ?? [])
              : jobColumns
          }
          data={
            tab === 'preview'
              ? (preview.currentData?.rows.map((row, index) => ({
                  ...row,
                  id: `${page}-${index}`,
                })) ?? [])
              : (jobs.currentData?.items ?? [])
          }
          totalCount={
            tab === 'preview'
              ? (preview.currentData?.totalCount ?? 0)
              : (jobs.currentData?.totalCount ?? 0)
          }
          isLoading={
            tab === 'preview'
              ? preview.isFetching && !preview.currentData
              : jobs.isFetching && !jobs.currentData
          }
          isRefreshing={
            tab === 'preview'
              ? preview.isFetching && !!preview.currentData
              : jobs.isFetching && !!jobs.currentData
          }
          errorContent={
            previewLoadFailed && !preview.isFetching ? (
              <StudentFeedback
                notificationKey="STU-0903"
                presentation="persistent"
                severity="error"
                action={
                  <Button size="small" color="inherit" onClick={preview.refetch}>
                    Retry
                  </Button>
                }
              >
                Report preview could not be loaded. Your selected scope has been kept.
              </StudentFeedback>
            ) : undefined
          }
          isSearch={false}
          isFilter={false}
          serverSidePagination
          page={page}
          rowsPerPage={25}
          rowsPerPageOptions={[25]}
          onServerPagination={(next) => update({ page: next })}
          wrapperProps={{ sx: { height: 1 } }}
          tableContainerProps={{ sx: { height: 1 } }}
          noDataText={
            tab === 'preview'
              ? 'No student records match this scope.'
              : 'No reports have been generated yet.'
          }
        />
      </Box>
      <ConfirmDialog
        open={Boolean(generation)}
        onClose={() => {
          if (!createState.isLoading) setGeneration(null);
        }}
        icon="info"
        title="Generate student report?"
        content={
          <Stack spacing={1}>
            <Typography variant="body2">
              Generate {generation ? studentReportTitle(generation.reportType) : 'report'} as Excel
              for{' '}
              {generation?.academicYearId
                ? 'the selected academic year'
                : 'all years in your scope'}{' '}
              and {generation?.studentId ? 'the selected student' : 'all students in your scope'}.
              You can leave this page while it runs. Downloads expire after seven days.
            </Typography>
            {failure && (
              <StudentFeedback
                notificationKey="STU-0905"
                presentation="persistent"
                severity="error"
              >
                {failure}
              </StudentFeedback>
            )}
          </Stack>
        }
        action={
          <Button variant="contained" loading={createState.isLoading} onClick={startGeneration}>
            Generate report
          </Button>
        }
        disableCancel={createState.isLoading}
        disableBackdropClick={createState.isLoading}
      />
      <ConfirmDialog
        open={Boolean(cancelId)}
        onClose={() => {
          if (!cancelState.isLoading) setCancelId(null);
        }}
        icon="warning"
        title="Cancel report generation?"
        content="This stops the selected report. Student records remain available, and you can generate the report again."
        action={
          <Button variant="contained" loading={cancelState.isLoading} onClick={cancelGeneration}>
            Cancel generation
          </Button>
        }
        disableCancel={cancelState.isLoading}
      />
    </Box>
  );
}
