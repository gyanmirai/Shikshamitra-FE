export const transportReportApiBase = '/transport/report-workspace';

export const transportReportPdfPath = (jobId: string) =>
  `/api/transport-reports/${encodeURIComponent(jobId)}/pdf`;
