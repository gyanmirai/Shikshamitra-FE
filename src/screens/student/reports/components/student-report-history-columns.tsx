import type { IColumn } from 'src/components/customizabaleTable/types';
import type { RecordsReportJob } from 'src/redux/student/records/student-record-reports-api';

import { Label } from 'src/components/label';
import { Stack, CircularProgress } from '@mui/material';
import { fDateTime, formatStr } from 'src/utils/format-time';

import { studentReportJobFormat } from '../utils/student-report-file';
import StudentReportHistoryActions from './StudentReportHistoryActions';
import { studentReportTitle, studentReportFormatLabel } from '../utils/compliance-report-model';

import type { useStudentReportHistory } from '../hooks/use-student-report-history';

const historyStatus = {
  Queued: { label: 'Queued', color: 'default' },
  Generating: { label: 'Generating', color: 'info' },
  Completed: { label: 'Report ready', color: 'success' },
  Failed: { label: 'Failed', color: 'error' },
  Expired: { label: 'Expired', color: 'default' },
  Cancelled: { label: 'Cancelled', color: 'default' },
} as const satisfies Record<RecordsReportJob['status'], { label: string; color: string }>;

function formatHistoryDate(value?: string | null) {
  return value && Number.isFinite(Date.parse(value))
    ? fDateTime(value, formatStr.split.dateTime)
    : '—';
}

export function studentReportHistoryColumns(
  history: ReturnType<typeof useStudentReportHistory>,
  onOpenFilters: (job: RecordsReportJob) => void
): IColumn[] {
  return [
    {
      id: 'reportType',
      label: 'Report type',
      minWidth: 185,
      sticky: true,
      stickyOnMobile: false,
      rowHeader: true,
      isFilter: false,
      render: (value) => studentReportTitle(value as RecordsReportJob['reportType']),
    },
    {
      id: 'format',
      label: 'Format',
      minWidth: 80,
      isFilter: false,
      isSort: false,
      render: (_value, row) =>
        studentReportFormatLabel(studentReportJobFormat(row as RecordsReportJob)),
    },
    {
      id: 'fileName',
      label: 'File name',
      minWidth: 185,
      isFilter: false,
      render: (value) => value || '—',
    },
    {
      id: 'creationTime',
      label: 'Created',
      minWidth: 155,
      isFilter: false,
      render: formatHistoryDate,
    },
    {
      id: 'completedAt',
      label: 'Completed',
      minWidth: 155,
      isFilter: false,
      render: formatHistoryDate,
    },
    {
      id: 'expiresAt',
      label: 'Expires',
      minWidth: 155,
      isFilter: false,
      render: formatHistoryDate,
    },
    {
      id: 'rowCount',
      label: 'Rows',
      minWidth: 65,
      cellSx: { textAlign: 'right' },
      isFilter: false,
      render: (value) => value?.toLocaleString() ?? '—',
    },
    {
      id: 'status',
      label: 'Status',
      minWidth: 105,
      sticky: true,
      stickyPosition: 'right',
      stickyOnMobile: false,
      isFilter: false,
      render: (status: RecordsReportJob['status'], row) => {
        const item = historyStatus[status];
        const job = row as RecordsReportJob;
        const available =
          studentReportJobFormat(job) === 'pdf' ? history.canOpenPdf(job) : job.canDownload;
        const blocked = status === 'Completed' && !available;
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
      align: 'center',
      minWidth: 100,
      sticky: true,
      stickyPosition: 'right',
      isFilter: false,
      isSort: false,
      excludeFromExport: true,
      render: (_value, row) => (
        <StudentReportHistoryActions
          job={row as RecordsReportJob}
          history={history}
          onOpenFilters={onOpenFilters}
        />
      ),
    },
  ];
}
