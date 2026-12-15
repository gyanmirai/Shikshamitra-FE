import { studentRecordsReportApiBase } from 'src/constants/student-record-report-paths';

import { openReportPdf } from '../../../_shared/open-report-pdf';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await params;
  return openReportPdf(request, jobId, {
    downloadPath: (id) => `${studentRecordsReportApiBase}/${id}/download`,
    reportArea: 'Student Records',
    fallbackFileName: 'student-records-report.pdf',
  });
}
