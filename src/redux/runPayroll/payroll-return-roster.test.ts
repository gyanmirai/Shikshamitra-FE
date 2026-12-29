import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, afterAll, afterEach } from 'vitest';

import { payrollApprovalApi as api } from './payroll-approval-api';

const originalApiUrl = vi.hoisted(() => {
  const previous = process.env.NEXT_PUBLIC_API_URL;
  process.env.NEXT_PUBLIC_API_URL = 'http://payroll-approval.test';
  return previous;
});
vi.mock('src/redux/session-cache', () => ({
  getCachedAuthSession: async () => ({ accessToken: 'synthetic-token' }),
  clearCachedAuthSession: vi.fn(),
  getAuthSessionCacheRevision: () => 0,
  isAuthSessionCacheCurrent: () => true,
  isAuthSessionOwnerCurrent: () => true,
}));

const store = configureStore({
  reducer: { [api.reducerPath]: api.reducer },
  middleware: (defaults) => defaults().concat(api.middleware),
});
afterEach(() => {
  store.dispatch(api.util.resetApiState());
});
afterAll(() => {
  if (originalApiUrl === undefined) delete process.env.NEXT_PUBLIC_API_URL;
  else process.env.NEXT_PUBLIC_API_URL = originalApiUrl;
});

const batch = { id: '509edfb9-76ba-4234-af92-91369a410a79', version: 2, staffCount: 2 };
const submission = { ...batch, state: 'Pending', isStale: false, allowedActions: ['return'] };
const items = ['Asha', 'Bina'].map((employeeName, index) => ({
  employeeId: `employee-${index}`,
  employeeName,
  employeeIdentifier: `QA${index}`,
  reviewSectionId: index === 0 ? 'section-1' : null,
  reviewSectionName: index === 0 ? 'Primary' : null,
}));
const roster = { submission, items, totalCount: 2 };
const url = `http://payroll-approval.test/api/payroll/run/submissions/${batch.id}/return-roster`;
const read = () => store.dispatch(api.endpoints.payrollReturnRoster.initiate(batch));

it('requests the selected version once and caches only picker fields', async () => {
  const requests: string[] = [];
  mswServer.use(
    http.get(url, ({ request }) => {
      requests.push(request.url);
      return HttpResponse.json({
        ...roster,
        items: items.map((row) => ({ ...row, netPay: 900, payableDays: 20 })),
      });
    })
  );
  await expect(read().unwrap()).resolves.toEqual(items);
  expect(requests).toEqual([`${url}?version=2`]);
});

it.each([
  ['another submission', { submission: { ...submission, id: 'another' } }],
  ['changed version', { submission: { ...submission, version: 3 } }],
  ['changed staff count', { submission: { ...submission, staffCount: 1 } }],
  ['finalized batch', { submission: { ...submission, state: 'Finalized' } }],
  ['stale evidence', { submission: { ...submission, isStale: true } }],
  ['unknown freshness', { submission: { ...submission, isStale: undefined } }],
  ['lost permission', { submission: { ...submission, allowedActions: ['finalize'] } }],
  ['invalid permissions', { submission: { ...submission, allowedActions: 'return' } }],
  ['changed total', { totalCount: 1 }],
  ['partial staff', { items: items.slice(0, 1) }],
  ['duplicate staff', { items: [items[0], items[0]] }],
  ['blank ID', { items: [items[0], { ...items[1], employeeId: ' ' }] }],
  ['missing ID', { items: [items[0], { ...items[1], employeeId: undefined }] }],
  [
    'empty GUID',
    { items: [items[0], { ...items[1], employeeId: '00000000-0000-0000-0000-000000000000' }] },
  ],
  ['malformed section', { items: [items[0], { ...items[1], reviewSectionName: {} }] }],
  ['missing member', { items: [items[0], null] }],
  ['malformed roster', { items: null }],
] as const)('blocks a return on %s', async (_name, changes) => {
  mswServer.use(http.get(url, () => HttpResponse.json({ ...roster, ...changes })));
  await expect(read().unwrap()).rejects.toMatchObject({ status: 'CUSTOM_ERROR' });
});

it.each([403, 404, 409])('does not fall back to salary pages after HTTP %s', async (status) => {
  const staff = vi.fn(() => HttpResponse.json(roster));
  mswServer.use(
    http.get(url, () => HttpResponse.json({}, { status })),
    http.get('*/api/payroll/run/submissions/:id/staff', staff)
  );
  await expect(read().unwrap()).rejects.toMatchObject({ status });
  expect(staff).not.toHaveBeenCalled();
});

it('discards an aborted roster before it can populate the picker', async () => {
  mswServer.use(http.get(url, () => HttpResponse.json(roster)));
  const request = read();
  request.abort();
  await expect(request.unwrap()).rejects.toMatchObject({ name: 'AbortError' });
  expect(api.endpoints.payrollReturnRoster.select(batch)(store.getState()).data).toBeUndefined();
});
