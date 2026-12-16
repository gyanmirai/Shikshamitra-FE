import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, afterEach } from 'vitest';
import { clearCachedAuthSession } from 'src/redux/session-cache';

import { teacherPilotApi as api } from './teacher-performance-pilot-api';

const fixture = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
  return { tenantid: 'school-1', sub: 'teacher' };
});

vi.mock('next-auth/react', () => ({
  getSession: async () => ({ profile: { ...fixture }, accessToken: 'synthetic-session' }),
}));

const page = { skipCount: 10, maxResultCount: 10 };
const root = '*/api/hr/professional-management/pilot';
const store = configureStore({
  reducer: { [api.reducerPath]: api.reducer },
  middleware: (defaults) => defaults().concat(api.middleware),
});
const { getTeacherGrowthPlans, getTeacherCpdClaims, writeTeacherPilot } = api.endpoints;
const command = {
  method: 'POST' as const,
  path: '/growth/member/transition',
  body: { requestId: 'synthetic-command', expectedRevision: 0 },
};

afterEach(() => {
  store.dispatch(api.util.resetApiState());
  clearCachedAuthSession();
  fixture.tenantid = 'school-1';
});

it('partitions cached teacher records by owner while preserving page arguments on the wire', async () => {
  const requests: string[] = [];
  mswServer.use(
    http.get(`${root}/growth`, ({ request }) => {
      requests.push(new URL(request.url).search);
      return HttpResponse.json({ items: [{ memberId: fixture.tenantid }], totalCount: 11 });
    })
  );
  const first = { owner: 'school-1:teacher', ...page };
  const second = { owner: 'school-2:teacher', ...page };
  const firstRead = store.dispatch(getTeacherGrowthPlans.initiate(first));
  await firstRead.unwrap();
  expect(getTeacherGrowthPlans.select(second)(store.getState()).data).toBeUndefined();
  clearCachedAuthSession();
  fixture.tenantid = 'school-2';
  const secondRead = store.dispatch(getTeacherGrowthPlans.initiate(second));
  expect((await secondRead.unwrap()).items[0].memberId).toBe('school-2');
  expect(requests).toEqual(['?skipCount=10&maxResultCount=10', '?skipCount=10&maxResultCount=10']);
  firstRead.unsubscribe();
  secondRead.unsubscribe();
});

it('stops stale actions and CPD reads before transport after a school or account change', async () => {
  const sent = vi.fn();
  mswServer.use(
    http.all(`${root}/*`, () => {
      sent();
      return HttpResponse.json({});
    })
  );
  const read = store.dispatch(
    getTeacherCpdClaims.initiate({ owner: 'school-1:other', ...page, verify: true })
  );
  await expect(read.unwrap()).rejects.toMatchObject({ status: 'CUSTOM_ERROR' });
  await expect(
    store
      .dispatch(
        writeTeacherPilot.initiate({
          owner: 'school-2:teacher',
          ...command,
        })
      )
      .unwrap()
  ).rejects.toMatchObject({ status: 'CUSTOM_ERROR' });
  expect(sent).not.toHaveBeenCalled();
  read.unsubscribe();
});

it('preserves active drafts after an unconfirmed write and refreshes once on success', async () => {
  let reads = 0;
  let offline = true;
  const bodies: unknown[] = [];
  const owner = 'school-1:teacher';
  mswServer.use(
    http.get(`${root}/growth`, () => {
      reads += 1;
      return HttpResponse.json({ items: [], totalCount: 0 });
    }),
    http.post(`${root}${command.path}`, async ({ request }) => {
      bodies.push(await request.json());
      return offline
        ? HttpResponse.json({}, { status: 503 })
        : HttpResponse.json({ id: 'member', appliedRevision: 1 });
    })
  );
  const subscription = store.dispatch(getTeacherGrowthPlans.initiate({ owner, ...page }));
  await subscription.unwrap();
  const save = () => store.dispatch(writeTeacherPilot.initiate({ owner, ...command })).unwrap();
  await expect(save()).rejects.toMatchObject({ status: 503 });
  await Promise.all(store.dispatch(api.util.getRunningQueriesThunk()));
  expect(reads).toBe(1);
  offline = false;
  await save();
  await waitFor(() => expect(reads).toBe(2));
  expect(bodies).toEqual([command.body, command.body]);
  subscription.unsubscribe();
});
