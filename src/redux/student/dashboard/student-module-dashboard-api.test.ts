import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, afterEach } from 'vitest';
import { clearCachedAuthSession } from 'src/redux/session-cache';

import { studentModuleDashboardApi as api } from './student-module-dashboard-api';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

const store = configureStore({
  reducer: { [api.reducerPath]: api.reducer },
  middleware: (defaults) => defaults().concat(api.middleware),
});
const endpoint = api.endpoints.getStudentModuleDashboardClassStrength;
const route = '*/api/students/dashboard/class-strength';
const scope = {
  identityKey: 'cache-only',
  academicYearId: 'year-a',
  boardId: 'board-a',
  mediumId: 'medium-a',
  standardId: 'class-a',
  divisionId: 'division-a',
};
const classRow = (index: number) => ({
  standardId: String(index),
  className: `Class ${index}`,
  boys: null,
  girls: null,
  notRecorded: null,
  otherRecorded: null,
  totalStudents: 10,
});

afterEach(() => {
  store.dispatch(api.util.resetApiState());
  clearCachedAuthSession();
});

it.each([0, 12, 100, 103])('loads all %i classes with bounded scoped requests', async (totalCount) => {
  const requests: URLSearchParams[] = [];
  const items = Array.from({ length: totalCount }, (_, index) => classRow(index));
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json(null)),
    http.get(route, ({ request }) => {
      const params = new URL(request.url).searchParams;
      requests.push(params);
      const skipCount = Number(params.get('skipCount'));
      return HttpResponse.json({
        data: { totalCount, items: items.slice(skipCount, skipCount + 100) },
      });
    })
  );

  const result = await store.dispatch(endpoint.initiate(scope)).unwrap();

  expect(result).toEqual({ items, totalCount });
  expect(requests.map((params) => params.get('skipCount'))).toEqual(
    totalCount > 100 ? ['0', '100'] : ['0']
  );
  requests.forEach((params) => {
    expect(Object.fromEntries(params)).toMatchObject({
      academicYearId: scope.academicYearId,
      boardId: scope.boardId,
      mediumId: scope.mediumId,
      standardId: scope.standardId,
      divisionId: scope.divisionId,
      maxResultCount: '100',
    });
    expect(params.has('identityKey')).toBe(false);
  });
});

it('rejects an incomplete result and restarts from the first page on Retry', async () => {
  const items = [classRow(1), classRow(2)];
  let complete = false;
  const offsets: string[] = [];
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json(null)),
    http.get(route, ({ request }) => {
      const offset = new URL(request.url).searchParams.get('skipCount') ?? '';
      offsets.push(offset);
      if (offset === '0') return HttpResponse.json({ totalCount: 2, items: items.slice(0, 1) });
      return complete
        ? HttpResponse.json({ totalCount: 2, items: items.slice(1) })
        : HttpResponse.json({}, { status: 500 });
    })
  );

  const subscription = store.dispatch(endpoint.initiate(scope));
  await expect(subscription.unwrap()).rejects.toMatchObject({ status: 500 });
  expect(endpoint.select(scope)(store.getState()).data).toBeUndefined();

  complete = true;
  await expect(subscription.refetch().unwrap()).resolves.toEqual({ items, totalCount: 2 });
  expect(offsets).toEqual(['0', '1', '0', '1']);
});

it('does not publish rows if the roster count changes during paging', async () => {
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json(null)),
    http.get(route, ({ request }) => {
      const firstPage = new URL(request.url).searchParams.get('skipCount') === '0';
      return HttpResponse.json(
        firstPage ? { totalCount: 2, items: [classRow(1)] } : { totalCount: 1, items: [] }
      );
    })
  );

  await expect(store.dispatch(endpoint.initiate(scope)).unwrap()).rejects.toMatchObject({
    status: 'CUSTOM_ERROR',
  });
  expect(endpoint.select(scope)(store.getState()).data).toBeUndefined();
});
