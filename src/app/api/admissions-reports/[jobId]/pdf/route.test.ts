import { it, vi, expect, beforeEach, afterEach } from 'vitest';

import { GET } from './route';

const mock = vi.hoisted(() => ({ auth: vi.fn(), fetch: vi.fn() }));
vi.mock('src/auth', () => ({ auth: mock.auth }));

const jobId = '3a23a6b6-f55d-bc60-28c5-e3599a88f7c1';
const request = new Request('https://school.example.test/api/admissions-reports/' + jobId + '/pdf');
const context = { params: Promise.resolve({ jobId }) };

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.test');
  vi.stubGlobal('fetch', mock.fetch.mockReset());
  mock.auth.mockResolvedValue({ accessToken: 'signed-in-token' });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('streams only a private authorized PDF with a readable inline filename', async () => {
  mock.fetch.mockResolvedValue(
    new Response('%PDF-1.7', {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="admissions-inquiry.pdf"',
      },
    })
  );
  const response = await GET(request, context);
  expect(response.status).toBe(200);
  expect(response.headers.get('Content-Disposition')).toBe(
    'inline; filename="admissions-inquiry.pdf"'
  );
  expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  expect(await response.text()).toBe('%PDF-1.7');
  expect(mock.fetch).toHaveBeenCalledWith(
    'https://api.example.test/api/student/enrollment/admissions/reports/exports/' +
      jobId +
      '/download',
    expect.objectContaining({
      headers: expect.objectContaining({ Authorization: 'Bearer signed-in-token' }),
    })
  );
});

it('requires a session and never calls the downstream service when signed out', async () => {
  mock.auth.mockResolvedValue(null);
  expect((await GET(request, context)).status).toBe(401);
  expect(mock.fetch).not.toHaveBeenCalled();
});

it('shows access errors without disclosing upstream data', async () => {
  mock.fetch.mockResolvedValue(Response.json({ message: 'private record' }, { status: 403 }));
  const response = await GET(request, context);
  expect(response.status).toBe(403);
  expect(await response.text()).not.toContain('private record');
});

it('keeps Excel out of the PDF viewer', async () => {
  mock.fetch.mockResolvedValue(
    new Response('xlsx', {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      },
    })
  );
  expect((await GET(request, context)).status).toBe(415);
});
