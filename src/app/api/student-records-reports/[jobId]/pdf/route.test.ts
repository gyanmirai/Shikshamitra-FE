import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import { studentRecordsReportPdfPath } from 'src/constants/student-record-report-paths';

import { GET } from './route';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), fetch: vi.fn() }));
vi.mock('src/auth', () => ({ auth: mocks.auth }));

const jobId = '3a23a6b6-f55d-bc60-28c5-e3599a88f7c1';
const request = new Request(`https://school.example.test${studentRecordsReportPdfPath(jobId)}`);
const context = { params: Promise.resolve({ jobId }) };

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.test');
  vi.stubGlobal('fetch', mocks.fetch.mockReset());
  mocks.auth.mockResolvedValue({ accessToken: 'staff-session' });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('opens an authorized Student Records PDF inline using the saved file name', async () => {
  mocks.fetch.mockResolvedValue(
    new Response('%PDF-1.7', {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="student-gendersummary.pdf"',
      },
    })
  );

  const response = await GET(request, context);

  expect(response.status).toBe(200);
  expect(response.headers.get('Content-Disposition')).toBe(
    'inline; filename="student-gendersummary.pdf"'
  );
  expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  expect(await response.text()).toBe('%PDF-1.7');
  expect(mocks.fetch).toHaveBeenCalledWith(
    `https://api.example.test/api/students/records/reports/${jobId}/download`,
    expect.objectContaining({
      headers: { Authorization: 'Bearer staff-session', Accept: 'application/pdf' },
      redirect: 'manual',
    })
  );
});

it('requires a valid job identifier and a signed-in session', async () => {
  expect((await GET(request, { params: Promise.resolve({ jobId: 'invalid' }) })).status).toBe(400);
  mocks.auth.mockResolvedValue(null);
  expect((await GET(request, context)).status).toBe(401);
  expect(mocks.fetch).not.toHaveBeenCalled();
});

it('preserves a backend access denial without returning private error details', async () => {
  mocks.fetch.mockResolvedValue(
    Response.json({ message: 'private report details' }, { status: 403 })
  );
  const response = await GET(request, context);
  expect(response.status).toBe(403);
  expect(await response.text()).not.toContain('private report details');
});

it('keeps Excel files out of the PDF viewer', async () => {
  mocks.fetch.mockResolvedValue(
    new Response('xlsx', {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      },
    })
  );
  expect((await GET(request, context)).status).toBe(415);
});
