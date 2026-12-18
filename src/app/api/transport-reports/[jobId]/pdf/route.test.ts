import { it, vi, expect, beforeEach, afterEach } from 'vitest';

import { GET } from './route';

const mock = vi.hoisted(() => ({ auth: vi.fn(), fetch: vi.fn() }));
vi.mock('src/auth', () => ({ auth: mock.auth }));

const jobId = '3a23a6b6-f55d-bc60-28c5-e3599a88f7c1';
const request = new Request(`https://school.example.test/api/transport-reports/${jobId}/pdf`);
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

it('streams the authorized PDF through the transport report download route', async () => {
  mock.fetch.mockResolvedValue(
    new Response('%PDF-1.7', {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="transport-route-register.pdf"',
      },
    })
  );
  const response = await GET(request, context);
  expect(response.status).toBe(200);
  expect(response.headers.get('Content-Disposition')).toBe(
    'inline; filename="transport-route-register.pdf"'
  );
  expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  expect(await response.text()).toBe('%PDF-1.7');
  expect(mock.fetch).toHaveBeenCalledWith(
    `https://api.example.test/api/transport/report-workspace/exports/${jobId}/download`,
    expect.objectContaining({
      headers: expect.objectContaining({ Authorization: 'Bearer signed-in-token' }),
    })
  );
});

it('requires sign-in and preserves the downstream permission denial', async () => {
  mock.auth.mockResolvedValue(null);
  expect((await GET(request, context)).status).toBe(401);
  expect(mock.fetch).not.toHaveBeenCalled();
  mock.auth.mockResolvedValue({ accessToken: 'signed-in-token' });
  mock.fetch.mockResolvedValue(Response.json({ message: 'private record' }, { status: 403 }));
  const response = await GET(request, context);
  expect(response.status).toBe(403);
  expect(await response.text()).not.toContain('private record');
});
