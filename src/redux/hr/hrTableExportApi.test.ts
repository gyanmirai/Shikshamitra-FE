import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, afterEach } from 'vitest';
import { primeTenantSession, clearCachedAuthSession } from 'src/redux/session-cache';

import { hrTableExportApi as api } from './hrTableExportApi';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
vi.mock('next-auth/react', () => ({
  getSession: async () => ({
    profile: { tenantid: 'school', sub: 'operator' },
    accessToken: 'synthetic-session',
  }),
}));

const store = configureStore({
  reducer: { [api.reducerPath]: api.reducer },
  middleware: (defaults) => defaults().concat(api.middleware),
});
const download = (receive: (file: Blob) => void) =>
  store.dispatch(api.endpoints.downloadHrTableExport.initiate({ id: 'export-1', format: 'pdf', receive }));

afterEach(() => {
  store.dispatch(api.util.resetApiState());
  clearCachedAuthSession();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('uses the authenticated request once and keeps private file bytes outside Redux', async () => {
  const bytes = new Uint8Array([37, 80, 68, 70, 0, 128, 255]);
  const response = new Response(bytes, { headers: { 'Content-Type': 'application/pdf' } });
  const clone = vi.spyOn(response, 'clone');
  const read = vi.fn(async (_request: Request) => response);
  vi.stubGlobal('fetch', read);
  const receive = vi.fn();
  const task = download(receive);
  await expect(task.unwrap()).resolves.toBeUndefined();
  expect(read).toHaveBeenCalledOnce();
  const [request] = read.mock.calls[0];
  expect(request.url).toBe('http://localhost:5000/api/hr/table-exports/export-1/download');
  expect(request.headers.get('Authorization')).toBe('Bearer synthetic-session');
  expect(request.credentials).toBe('include');
  expect(clone).not.toHaveBeenCalled();
  expect(receive).toHaveBeenCalledOnce();
  expect(new Uint8Array(await receive.mock.calls[0][0].arrayBuffer())).toEqual(bytes);
  expect(api.endpoints.downloadHrTableExport.select(task.requestId)(store.getState()).data).toBeUndefined();
});

it('preserves a structured access denial without delivering a file', async () => {
  const body = { errorCode: 'UserScope:AccessDenied', detail: 'Outside your assigned classes.' };
  vi.stubGlobal('fetch', async () => Response.json(body, { status: 403 }));
  const receive = vi.fn();
  await expect(download(receive).unwrap()).rejects.toEqual({ status: 403, data: body });
  expect(receive).not.toHaveBeenCalled();
});

it.each([
  ['text/html', '<html>Sign in</html>'],
  ['application/pdf', ''],
])('rejects unavailable files (%s)', async (type, body) => {
  vi.stubGlobal('fetch', async () => new Response(body, { headers: { 'Content-Type': type } }));
  const receive = vi.fn();
  await expect(download(receive).unwrap()).rejects.toMatchObject({ status: 'CUSTOM_ERROR' });
  expect(receive).not.toHaveBeenCalled();
});

it('discards an otherwise valid file when the session changed during transfer', async () => {
  vi.stubGlobal('fetch', async () => {
    clearCachedAuthSession();
    return new Response('%PDF', { headers: { 'Content-Type': 'application/pdf' } });
  });
  const receive = vi.fn();
  await expect(download(receive).unwrap()).rejects.toMatchObject({ status: 'CUSTOM_ERROR' });
  expect(receive).not.toHaveBeenCalled();
});

it.each([
  { tenantid: 'school', sub: 'another-operator' },
  { tenantid: 'another-school', sub: 'operator' },
])('checks the current tenant and operator before handing off a file (%o)', async (profile) => {
  vi.stubGlobal('fetch', async () => {
    primeTenantSession({
      profile: { ...profile, exp: 4102444800 },
      accessToken: 'replacement-session',
    });
    return new Response('%PDF', { headers: { 'Content-Type': 'application/pdf' } });
  });
  const receive = vi.fn();
  await expect(download(receive).unwrap()).rejects.toMatchObject({ status: 'CUSTOM_ERROR' });
  expect(receive).not.toHaveBeenCalled();
});
