import { it, vi, expect, afterEach, beforeEach } from 'vitest';

import { GET } from './route';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), fetch: vi.fn() }));
vi.mock('src/auth', () => ({ auth: mocks.auth }));

const storedFile = '3a23a6b6f55dbc6028c5e3599a88f7c1.pdf';
const schedule = '3a23a6b6-f55d-bc60-28c5-e3599a88f7c1';
const attachment = 'd4339ae1-8907-4ac1-98ca-7a8fdace7777';
const request = (query: string) => new Request(`https://school.example.test/api/communication/documents?${query}`);

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.test');
  vi.stubGlobal('fetch', mocks.fetch.mockReset());
  mocks.auth.mockResolvedValue({ accessToken: 'recipient-session' });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it.each([
  [`file=${storedFile}`, `/api/files/${storedFile}`],
  [`schedule=${schedule}&file=${attachment}&occurrence=2026-12-26T09%3A00`,
    `/api/communication/schedules/${schedule}/files/${attachment}?occurrenceKey=2026-12-26T09%3A00`],
])('downloads a linked attachment using the signed-in recipient session', async (query, path) => {
  mocks.fetch.mockResolvedValue(new Response('document', {
    headers: { 'Content-Disposition': 'attachment; filename="circular.pdf"' },
  }));
  const response = await GET(request(query));
  expect(response.status).toBe(200);
  expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  expect(await response.text()).toBe('document');
  expect(mocks.fetch).toHaveBeenCalledWith(`https://api.example.test${path}`, expect.objectContaining({
    headers: { Authorization: 'Bearer recipient-session' },
    redirect: 'manual',
  }));
});

it('requires a signed-in session and preserves backend access denials', async () => {
  mocks.auth.mockResolvedValue(null);
  expect((await GET(request(`file=${storedFile}`))).status).toBe(401);
  expect(mocks.fetch).not.toHaveBeenCalled();

  mocks.auth.mockResolvedValue({ accessToken: 'recipient-session' });
  mocks.fetch.mockResolvedValue(new Response('unavailable', { status: 403 }));
  expect((await GET(request(`file=${storedFile}`))).status).toBe(403);
});
