export const studentRecordsReportApiBase = '/students/records/reports';

export const studentRecordsReportPdfPath = (jobId: string) =>
  `/api/student-records-reports/${encodeURIComponent(jobId)}/pdf`;
