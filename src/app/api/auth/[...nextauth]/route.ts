import { handlers } from '../../../../auth';

export const { POST } = handlers;

export const GET: typeof handlers.GET = async (request) => {
  const started = performance.now();
  const response = await handlers.GET(request);
  if (request.nextUrl.pathname.endsWith('/auth/session')) {
    response.headers.append('Server-Timing', `authjs;dur=${(performance.now() - started).toFixed(1)}`);
  }
  return response;
};
