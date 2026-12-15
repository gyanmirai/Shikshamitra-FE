import type { ReactNode } from 'react';
import type { RecordsReportJob } from 'src/redux/student/records/student-record-reports-api';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, Button } from '@mui/material';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import CustomizableTable from 'src/components/customizabaleTable';
import { StudentFeedback } from 'src/components/student-feedback';

import StudentReportScopeDialog from './StudentReportScopeDialog';
import { studentReportJobFormat } from '../utils/student-report-file';
import { studentReportTitle } from '../utils/compliance-report-model';
import StudentReportHistoryPreview from './StudentReportHistoryPreview';
import { studentReportHistoryColumns } from './student-report-history-columns';
import StudentReportHistoryControls from '../../components/student-report-history-controls';
import {
  historyPageSizes,
  historyReportTypes,
  defaultHistoryPageSize,
  useStudentReportHistory,
} from '../hooks/use-student-report-history';

const reportTypeOptions = historyReportTypes.map((value) => ({
  value,
  label: studentReportTitle(value),
}));

export default function StudentReportHistory({
  recentJob,
  onHistoryLoaded,
  onOpenFilters,
  actions,
}: {
  recentJob?: RecordsReportJob | null;
  onHistoryLoaded?: () => void;
  onOpenFilters: (job: RecordsReportJob) => void;
  actions?: ReactNode;
}) {
  const history = useStudentReportHistory({ recentJob, onHistoryLoaded });
  const { previewJob, pendingCount } = history;
  const isPdf = previewJob && studentReportJobFormat(previewJob) === 'pdf';
  const canDownloadPreview =
    previewJob && (isPdf ? history.canOpenPdf(previewJob) : history.actions(previewJob).download);

  if (!history.canView) {
    return (
      <>
        <StudentReportHistoryControls actions={actions} />
        <StudentFeedback
          notificationKey="student-reports-history-access"
          presentation="inline"
          severity="info"
        >
          Student Reports view access is required to read generated files.
        </StudentFeedback>
      </>
    );
  }
  return (
    <Stack sx={{ flex: 1, gap: 1, minWidth: 0, minHeight: 0, overflow: 'hidden', position: 'relative' }}>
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
          ? `${pendingCount} report${pendingCount === 1 ? '' : 's'} waiting or generating on this page.`
          : 'No reports waiting on this page.'}
      </Box>
      <StudentReportHistoryControls
        actions={actions}
        reportType={{
          value: history.reportType,
          options: reportTypeOptions,
          onChange: history.setReportType,
        }}
      />
      <CustomizableTable
        tableId="student-generated-report-history"
        tableTitle="Generated Reports"
        columns={studentReportHistoryColumns(history, onOpenFilters)}
        data={history.rows}
        getRowKey={(row) => row.id}
        showColumns
        showFullScreen
        showExport={false}
        isFilter={false}
        refreshIndicator="none"
        isLoading={history.isLoading}
        isRefreshing={history.isRefreshing}
        error={
          history.jobs.isError
            ? 'Generated reports could not be loaded. Retry to check their current status.'
            : undefined
        }
        onRetry={() => history.jobs.refetch()}
        noDataText={
          history.isFiltered ? (
            <Stack spacing={1} alignItems="center">
              <span>No reports match the selected filters.</span>
              <Button size="small" onClick={history.clearCriteria}>
                Clear filters
              </Button>
            </Stack>
          ) : (
            'No reports have been generated yet.'
          )
        }
        serverSidePagination
        serverSideSearch
        serverSideSort
        serverSideSortMode="single"
        sorts={history.sorts}
        onServerSort={(_, sorts) => history.setSort(sorts[0])}
        page={history.page}
        rowsPerPage={history.size}
        defaultRowsPerPage={defaultHistoryPageSize}
        rowsPerPageOptions={historyPageSizes}
        maxServerRowsPerPage={100}
        totalCount={history.totalCount}
        onServerPagination={history.setPagination}
        searchTerm={history.search}
        onServerSearch={history.setSearch}
        searchFieldProps={{
          placeholder: 'Search history',
          inputProps: { 'aria-label': 'Search generated reports', maxLength: 128 },
        }}
        externalFiltersActive={Boolean(history.reportType)}
        onClearCriteria={history.clearCriteria}
        wrapperProps={{ sx: { flex: 1, minHeight: 0, minWidth: 0 } }}
        tableContainerProps={{ sx: { height: 1 } }}
      />
      <ConfirmDialog
        open={Boolean(history.decision)}
        onClose={history.closeDecision}
        disableCancel={history.busy}
        bodyBusy={history.busy}
        title={
          history.decision?.kind === 'cancel'
            ? 'Cancel Report Generation?'
            : 'Generate Report Again?'
        }
        icon="warning"
        content={
          history.decision?.kind === 'cancel'
            ? `Stop generating ${studentReportTitle(history.decision.job.reportType)}?`
            : `Generate ${history.decision ? studentReportTitle(history.decision.job.reportType) : 'this report'} using its saved request scope and your current permissions? Current stored values will be used.`
        }
        action={
          <Button
            size="small"
            color="inherit"
            variant="contained"
            disabled={history.busy || !history.decisionAllowed}
            onClick={history.confirm}
            startIcon={
              <Iconify
                icon={
                  history.decision?.kind === 'cancel'
                    ? GlobalIcons.cancel
                    : GlobalIcons.generateReport
                }
              />
            }
          >
            {history.decision?.kind === 'cancel' ? 'Cancel generation' : 'Generate report'}
          </Button>
        }
      />
      {history.scopeJob && (
        <StudentReportScopeDialog job={history.scopeJob} onClose={history.closeJob} />
      )}
      {previewJob && (
        <StudentReportHistoryPreview
          key={previewJob.id}
          job={previewJob}
          onClose={history.closeJob}
          onDownload={
            canDownloadPreview
              ? () => (isPdf ? history.openPdf(previewJob) : history.downloadFile(previewJob))
              : undefined
          }
          isDownloading={!isPdf && history.isDownloading && history.downloadJobId === previewJob.id}
        />
      )}
    </Stack>
  );
}
