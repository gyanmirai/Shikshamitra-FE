const attendanceReportsApi = '/students/attendance/reports';
export const attendanceReportApiBase = `${attendanceReportsApi}/exports`;
export const attendanceReportPreviewPath = `${attendanceReportsApi}/preview`;

export const attendanceReportDownloadPath = (id: string) =>
  `${attendanceReportApiBase}/${encodeURIComponent(id)}/download`;

export const attendanceReportPdfPath = (id: string) =>
  `/api/attendance-reports/${encodeURIComponent(id)}/pdf`;
