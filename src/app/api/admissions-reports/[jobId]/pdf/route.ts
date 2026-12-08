import { admissionReportApiBase } from 'src/constants/admission-report-paths';

import { openReportPdf } from '../../../_shared/open-report-pdf';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ jobId: string }> }
): Promise<Response> {
  const { jobId } = await params;
  return openReportPdf(request, jobId, {
    downloadPath: (id) => `${admissionReportApiBase}/exports/${id}/download`,
    reportArea: 'Admissions',
    fallbackFileName: 'admissions-report.pdf',
  });
}
