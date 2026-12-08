import type { RecordsReportJob } from 'src/redux/student/records/student-record-reports-api';

import { studentReportExportFormat } from './compliance-report-model';

export function studentReportJobFormat(job: RecordsReportJob) {
  return job.format ?? job.request.format ?? studentReportExportFormat(job.reportType);
}

export function studentReportFileName(job: RecordsReportJob) {
  const extension = studentReportJobFormat(job) === 'pdf' ? 'pdf' : 'xlsx';
  return (
    job.fileName ||
    `student-${job.reportType.toLowerCase()}-${job.creationTime.slice(0, 10)}.${extension}`
  );
}

export function downloadStudentReportFile(file: Blob, job: RecordsReportJob) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = studentReportFileName(job);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
