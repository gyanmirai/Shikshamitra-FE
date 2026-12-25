import { auth } from 'src/auth';

const guidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const storedFilePattern = /^[0-9a-f]{32}(?:\.[a-z0-9]+)?$/i;
const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
};

function error(message: string, status: number) {
  return new Response(message, { status, headers: privateHeaders });
}

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const file = params.get('file');
  const schedule = params.get('schedule');
  const occurrence = params.get('occurrence');
  let path: string;
  if (file && !schedule && storedFilePattern.test(file)) {
    path = `/api/files/${encodeURIComponent(file)}`;
  } else if (file && schedule && guidPattern.test(file) && guidPattern.test(schedule)) {
    path = `/api/communication/schedules/${schedule}/files/${file}`;
    if (occurrence) path += `?${new URLSearchParams({ occurrenceKey: occurrence })}`;
  } else {
    return error('Invalid attachment link.', 400);
  }

  const session = (await auth()) as { accessToken?: string } | null;
  if (!session?.accessToken) return error('Sign in to ShikshaMitra to open this attachment.', 401);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '');
  if (!apiUrl) return error('The attachment service is not configured.', 503);

  let upstream: Response;
  try {
    upstream = await fetch(`${apiUrl}${path}`, {
      headers: { Authorization: `Bearer ${session.accessToken}` },
      cache: 'no-store',
      redirect: 'manual',
      signal: request.signal,
    });
  } catch {
    return error('The attachment service could not be reached.', 502);
  }

  if (upstream.status >= 300 && upstream.status < 400) {
    return error('Sign in to ShikshaMitra to open this attachment.', 401);
  }
  if (!upstream.ok) return error('This attachment is unavailable.', upstream.status);
  if (!upstream.body) return error('This attachment could not be opened.', 502);

  return new Response(upstream.body, {
    headers: {
      ...privateHeaders,
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': upstream.headers.get('content-disposition') || 'attachment',
    },
  });
}
