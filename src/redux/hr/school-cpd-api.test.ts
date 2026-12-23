import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, afterEach } from 'vitest';
import { clearCachedAuthSession } from 'src/redux/session-cache';

import { schoolCpdApi as api } from './school-cpd-api';

const fixture = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
  return { tenantid: 'school-1', sub: 'teacher' };
});

vi.mock('next-auth/react', () => ({
  getSession: async () => ({ profile: { ...fixture }, accessToken: 'synthetic-session' }),
}));

const store = configureStore({
  reducer: { [api.reducerPath]: api.reducer },
  middleware: (defaults) => defaults().concat(api.middleware),
});
const { getSchoolCpdRecords, previewSchoolCpdRoster } = api.endpoints;
const page = {
  skipCount: 25,
  maxResultCount: 25,
  periodId: 'period',
  own: true,
  unassigned: false,
};

afterEach(() => {
  store.dispatch(api.util.resetApiState());
  clearCachedAuthSession();
  fixture.tenantid = 'school-1';
});

it('keeps CPD records scoped to the current school and sends only the requested page and filters', async () => {
  const requests: Record<string, string>[] = [];
  mswServer.use(
    http.get('*/api/hr/school-cpd/records', ({ request }) => {
      requests.push(Object.fromEntries(new URL(request.url).searchParams));
      return HttpResponse.json({ items: [{ id: fixture.tenantid }], totalCount: 26 });
    })
  );
  const first = { owner: 'school-1:teacher', ...page };
  const second = { owner: 'school-2:teacher', ...page };
  const read = store.dispatch(getSchoolCpdRecords.initiate(first));
  expect((await read.unwrap()).items[0].id).toBe('school-1');
  expect(getSchoolCpdRecords.select(second)(store.getState()).data).toBeUndefined();
  clearCachedAuthSession();
  fixture.tenantid = 'school-2';
  const next = store.dispatch(getSchoolCpdRecords.initiate(second));
  expect((await next.unwrap()).items[0].id).toBe('school-2');
  const filters = {
    skipCount: '25',
    maxResultCount: '25',
    periodId: 'period',
    own: 'true',
    unassigned: 'false',
  };
  expect(requests).toEqual([filters, filters]);
  read.unsubscribe();
  next.unsubscribe();
});

it('rejects a stale school or user before sending a CPD read or roster preview', async () => {
  const sent = vi.fn();
  mswServer.use(
    http.all('*/api/hr/school-cpd/*', () => {
      sent();
      return HttpResponse.json({});
    })
  );
  const read = store.dispatch(getSchoolCpdRecords.initiate({ owner: 'school-1:other', ...page }));
  await expect(read.unwrap()).rejects.toMatchObject({ status: 'CUSTOM_ERROR' });
  await expect(
    store
      .dispatch(previewSchoolCpdRoster.initiate({ owner: 'school-2:teacher', body: { rows: [] } }))
      .unwrap()
  ).rejects.toMatchObject({ status: 'CUSTOM_ERROR' });
  expect(sent).not.toHaveBeenCalled();
  read.unsubscribe();
});
