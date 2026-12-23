import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { it, vi, expect, afterEach } from 'vitest';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { createDocumentTestStore } from 'src/redux/student/admissions/document-test-fixture';

import { eventApi } from './eventApi';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

const store = createDocumentTestStore();

afterEach(() => {
  store.dispatch(api.util.resetApiState());
  clearCachedAuthSession();
});

it('uploads the poster bytes and saves the authenticated reference on the event', async () => {
  clearCachedAuthSession();
  mswServer.use(
    http.get('*/api/auth/session', () =>
      HttpResponse.json({ accessToken: 'synthetic-event-test' })
    ),
    http.post('*/api/files', async ({ request }) => {
      expect(request.headers.get('authorization')).toBe('Bearer synthetic-event-test');
      const file = (await request.formData()).get('file') as File;
      expect(file.name).toBe('poster.png');
      expect(await file.text()).toBe('poster contents');
      return HttpResponse.json({ data: 'saved-poster.png' });
    }),
    http.post('*/api/calendar/events', async ({ request }) => {
      expect(await request.json()).toMatchObject({ poster: '/api/files/saved-poster.png' });
      return HttpResponse.json({ id: 'event' });
    })
  );
  const file = new File(['poster contents'], 'poster.png', { type: 'image/png' });
  const poster = await store.dispatch(eventApi.endpoints.uploadEventPoster.initiate(file)).unwrap();
  const saved = await store
    .dispatch(
      eventApi.endpoints.createEvent.initiate({
        params: { academicYearId: 'year' },
        data: { poster },
      })
    )
    .unwrap();
  expect(saved).toEqual({ id: 'event' });
});
