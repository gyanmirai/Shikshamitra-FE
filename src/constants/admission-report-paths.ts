export const admissionReportApiBase = '/student/enrollment/admissions/reports';

export const admissionReportPdfPath = (jobId: string) =>
  `/api/admissions-reports/${encodeURIComponent(jobId)}/pdf`;
