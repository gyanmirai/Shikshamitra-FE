import type { IColumn } from 'src/components/customizabaleTable/types';
import type { RecordsReportJob } from 'src/redux/student/records/student-record-reports-api';

import ReportHistoryFile, {
  formatReportHistoryDate,
} from 'src/components/common-report/ReportHistoryFile';

import { studentReportJobFormat } from '../utils/student-report-file';
import { studentReportTitle } from '../utils/compliance-report-model';
import StudentReportHistoryActions from './StudentReportHistoryActions';

import type { useStudentReportHistory } from '../hooks/use-student-report-history';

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
      id: 'fileName',
      label: 'File name',
      minWidth: 235,
      isFilter: false,
      render: (_, row) => {
        const job = row as RecordsReportJob;
        const format = studentReportJobFormat(job);
        return (
          <ReportHistoryFile
            job={job}
            reportTitle={studentReportTitle(job.reportType)}
            format={format}
            canDownload={format === 'pdf' ? history.canOpenPdf(job) : history.actions(job).download}
          />
        );
      },
    },
    {
      id: 'creationTime',
      label: 'Created',
      minWidth: 175,
      isFilter: false,
      render: formatReportHistoryDate,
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
      id: 'actions',
      label: 'Actions',
      align: 'left',
      headerAlign: 'left',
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
