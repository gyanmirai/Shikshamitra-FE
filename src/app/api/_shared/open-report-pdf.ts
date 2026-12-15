import { auth } from 'src/auth';

const reportIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
};

function fail(message: string, status: number) {
  return new Response(message, { status, headers: privateHeaders });
}

export async function openReportPdf(
  request: Request,
  jobId: string,
  {
    downloadPath,
    reportArea,
    fallbackFileName,
  }: {
    downloadPath: (jobId: string) => string;
    reportArea: string;
    fallbackFileName: string;
  }
) {
  if (!reportIdPattern.test(jobId)) return fail('Invalid report identifier.', 400);

  const signInMessage = `Sign in to open this ${reportArea} report.`;
  const session = (await auth()) as { accessToken?: string } | null;
  if (!session?.accessToken) return fail(signInMessage, 401);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '');
  if (!apiUrl) return fail('The report service is not configured.', 503);

  let upstream: Response;
  try {
    upstream = await fetch(`${apiUrl}/api${downloadPath(jobId)}`, {
      headers: { Authorization: `Bearer ${session.accessToken}`, Accept: 'application/pdf' },
      cache: 'no-store',
      redirect: 'manual',
      signal: request.signal,
    });
  } catch {
    return fail('The report service could not be reached.', 502);
  }

  if (upstream.status >= 300 && upstream.status < 400) {
    return fail(signInMessage, 401);
  }
  if (!upstream.ok) {
    return fail(
      `This report could not be opened. Check its availability in ${reportArea} Reports.`,
      upstream.status
    );
  }
  if (
    upstream.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/pdf'
  ) {
    return fail('This report is not a PDF.', 415);
  }
  if (!upstream.body) return fail('The PDF file could not be opened.', 502);

  const disposition = upstream.headers.get('content-disposition') ?? '';
  const fileName = /\bfilename\s*=\s*"?([a-z0-9_.-]+\.pdf)(?:"|;|$)/i.exec(disposition)?.[1];
  return new Response(upstream.body, {
    headers: {
      ...privateHeaders,
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${fileName ?? fallbackFileName}"`,
    },
  });
}
