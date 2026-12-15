import { openReportPdf } from 'src/app/api/_shared/open-report-pdf';
import { attendanceReportDownloadPath } from 'src/constants/attendance-report-paths';

export async function GET(request: Request, { params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await params;
  return openReportPdf(request, jobId, {
    downloadPath: attendanceReportDownloadPath,
    reportArea: 'Attendance',
    fallbackFileName: 'eligible-attendance-register.pdf',
  });
}
