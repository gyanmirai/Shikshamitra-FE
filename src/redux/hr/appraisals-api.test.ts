import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, afterEach } from 'vitest';
import { clearCachedAuthSession } from 'src/redux/session-cache';

import { appraisalsApi as api } from './appraisals-api';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

vi.mock('next-auth/react', () => ({
  getSession: async () => ({
    profile: { tenantid: 'school', sub: 'member' },
    accessToken: 'synthetic-session',
  }),
}));

const root = '*/api/hr/professional-management/appraisals';
const owner = 'school:member';
const store = configureStore({
  reducer: { [api.reducerPath]: api.reducer },
  middleware: (defaults) => defaults().concat(api.middleware),
});
const { appraisalReviews, appraisalDetail, changeAppraisal } = api.endpoints;

afterEach(() => {
  store.dispatch(api.util.resetApiState());
  clearCachedAuthSession();
});

it('sends only scoped review filters and paginates before loading details', async () => {
  const requests: Record<string, string>[] = [];
  mswServer.use(
    http.get(`${root}/reviews`, ({ request }) => {
      requests.push(Object.fromEntries(new URL(request.url).searchParams));
      return HttpResponse.json({ items: [], totalCount: 0 });
    })
  );
  const args = {
    owner,
    academicYearId: 'year',
    search: 'staff',
    status: 'Published',
    skipCount: 25,
    maxResultCount: 25,
  };
  const query = store.dispatch(appraisalReviews.initiate(args));
  await query.unwrap();
  expect(requests).toEqual([
    {
      academicYearId: 'year',
      search: 'staff',
      status: 'Published',
      skipCount: '25',
      maxResultCount: '25',
    },
  ]);
  expect(
    appraisalReviews.select({ ...args, owner: 'other:member' })(store.getState()).data
  ).toBeUndefined();
  query.unsubscribe();
});

it('blocks detail reads and review changes with a stale session owner before transport', async () => {
  const sent = vi.fn();
  mswServer.use(
    http.all(`${root}/*`, () => {
      sent();
      return HttpResponse.json({});
    })
  );
  const stale = { owner: 'other:member', id: 'review' };
  const read = store.dispatch(appraisalDetail.initiate(stale));
  await expect(read.unwrap()).rejects.toMatchObject({ status: 'CUSTOM_ERROR' });
  const write = store.dispatch(
    changeAppraisal.initiate({
      ...stale,
      expectedRevision: 3,
      action: 'publish',
      body: {},
    })
  );
  await expect(write.unwrap()).rejects.toMatchObject({ status: 'CUSTOM_ERROR' });
  expect(sent).not.toHaveBeenCalled();
  read.unsubscribe();
});

it('retains an open review on transient failures and refreshes after a confirmed decision', async () => {
  const reads = vi.fn();
  let offline = true;
  const bodies: unknown[] = [];
  mswServer.use(
    http.get(`${root}/reviews/one`, () => {
      reads();
      return HttpResponse.json({ id: 'one', revision: 3 });
    }),
    http.post(`${root}/reviews/one/respond`, async ({ request }) => {
      bodies.push(await request.json());
      return offline ? HttpResponse.json({}, { status: 503 }) : HttpResponse.json({ id: 'one' });
    })
  );
  const query = store.dispatch(appraisalDetail.initiate({ owner, id: 'one' }));
  await query.unwrap();
  const save = () =>
    store
      .dispatch(
        changeAppraisal.initiate({
          owner,
          id: 'one',
          expectedRevision: 3,
          action: 'respond',
          body: { dispute: true, response: 'Check evidence' },
        })
      )
      .unwrap();
  await expect(save()).rejects.toMatchObject({ status: 503 });
  await Promise.all(store.dispatch(api.util.getRunningQueriesThunk()));
  expect(reads).toHaveBeenCalledTimes(1);
  offline = false;
  await save();
  await Promise.all(store.dispatch(api.util.getRunningQueriesThunk()));
  expect(reads).toHaveBeenCalledTimes(2);
  const expected = { expectedRevision: 3, dispute: true, response: 'Check evidence' };
  expect(bodies).toEqual([expected, expected]);
  query.unsubscribe();
});

it('excludes assigned subjects from the staff page and appends one scoped batch, refreshing the list', async () => {
  const { appraisalStaff, addAppraisalAssignments } = api.endpoints;
  const writes: unknown[] = [];
  const requests: Record<string, string>[] = [];
  let count = 100;
  mswServer.use(
    http.get(`${root}/staff`, ({ request }) => {
      requests.push(Object.fromEntries(new URL(request.url).searchParams));
      return HttpResponse.json({ items: [], totalCount: 0 });
    }),
    http.get(`${root}/reviews`, () => HttpResponse.json({ items: [], totalCount: count })),
    http.post(`${root}/cycles/cycle/assignments`, async ({ request }) => {
      writes.push(await request.json());
      count += 1;
      return HttpResponse.json({ id: 'cycle' });
    })
  );
  const args = { owner, academicYearId: 'year', skipCount: 0, maxResultCount: 25 };
  const reviews = store.dispatch(appraisalReviews.initiate(args));
  expect((await reviews.unwrap()).totalCount).toBe(100);
  const staff = store.dispatch(
    appraisalStaff.initiate({
      owner,
      academicYearId: 'year',
      search: 'name',
      skipCount: 25,
      excludeCycleId: 'cycle',
    })
  );
  await staff.unwrap();
  expect(requests).toEqual([
    {
      academicYearId: 'year',
      search: 'name',
      skipCount: '25',
      maxResultCount: '25',
      excludeCycleId: 'cycle',
    },
  ]);
  const assignments = [{ employeeId: 'one', reviewerId: 'two' }];
  const add = (session: string) =>
    store
      .dispatch(addAppraisalAssignments.initiate({ owner: session, cycleId: 'cycle', assignments }))
      .unwrap();
  await expect(add('other:manager')).rejects.toMatchObject({ status: 'CUSTOM_ERROR' });
  await add(owner);
  await Promise.all(store.dispatch(api.util.getRunningQueriesThunk()));
  expect(writes).toEqual([{ assignments }]);
  expect(appraisalReviews.select(args)(store.getState()).data?.totalCount).toBe(101);
  reviews.unsubscribe();
  staff.unsubscribe();
});

it('keeps rubric writes scoped to the school and refreshes saved items after archive', async () => {
  const { appraisalRubrics, saveRubric, archiveRubric } = api.endpoints;
  const body = {
    name: 'Class participation',
    criteria: [{ name: 'Feedback', weight: 100, guidance: 'Use examples' }],
  };
  const saved = { id: 'template', ...body };
  let active = false;
  const writes: unknown[] = [];
  mswServer.use(
    http.get(`${root}/rubrics`, () => HttpResponse.json(active ? [saved] : [])),
    http.post(`${root}/rubrics`, async ({ request }) => {
      writes.push(await request.json());
      active = true;
      return HttpResponse.json(saved);
    }),
    http.delete(`${root}/rubrics/template`, () => {
      active = false;
      return new HttpResponse(null, { status: 204 });
    })
  );
  const query = store.dispatch(appraisalRubrics.initiate(owner));
  expect(await query.unwrap()).toEqual([]);
  await expect(
    store.dispatch(saveRubric.initiate({ owner: 'other:member', body })).unwrap()
  ).rejects.toMatchObject({ status: 'CUSTOM_ERROR' });
  await store.dispatch(saveRubric.initiate({ owner, body })).unwrap();
  await Promise.all(store.dispatch(api.util.getRunningQueriesThunk()));
  expect(writes).toEqual([body]);
  expect(appraisalRubrics.select(owner)(store.getState()).data).toEqual([saved]);
  expect(appraisalRubrics.select('other:member')(store.getState()).data).toBeUndefined();
  await store.dispatch(archiveRubric.initiate({ owner, id: saved.id })).unwrap();
  await Promise.all(store.dispatch(api.util.getRunningQueriesThunk()));
  expect(appraisalRubrics.select(owner)(store.getState()).data).toEqual([]);
  query.unsubscribe();
});
