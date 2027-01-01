import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import { clearCachedAuthSession } from 'src/redux/session-cache';

import { admissionReviewApi } from './admission-review-api';
import { createDocumentTestStore } from './document-test-fixture';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
let store: ReturnType<typeof createDocumentTestStore>;
beforeEach(() => {
  clearCachedAuthSession();
  store = createDocumentTestStore();
  mswServer.use(http.get('*/api/auth/session', () => HttpResponse.json(null)));
});
afterEach(() => {
  store.dispatch(api.util.resetApiState());
  clearCachedAuthSession();
});

it('keeps the historical review queue read and scoped filters', async () => {
  const queueInput = { skipCount: 20, maxResultCount: 20, overdueOnly: true, assignedToMe: true };
  mswServer.use(
    http.get('*/api/student/enrollment/admissions/reviews/queue', ({ request }) => {
      expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({
        skipCount: '20',
        maxResultCount: '20',
        overdueOnly: 'true',
        assignedToMe: 'true',
      });
      return HttpResponse.json({ data: { items: [], totalCount: 0 } });
    })
  );
  const result = await store
    .dispatch(admissionReviewApi.endpoints.getAdmissionReviewQueue.initiate(queueInput))
    .unwrap();
  expect(result).toEqual({ items: [], totalCount: 0 });
});
