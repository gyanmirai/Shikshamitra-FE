import { http, HttpResponse } from 'msw';
import { it, vi, expect } from 'vitest';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { yearApi } from 'src/redux/year/yearApi';
import { clearCachedAuthSession } from 'src/redux/session-cache';

import { attendanceApi as api } from './attendance-api';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

it('resolves only assigned years and isolates attendance reads and commands by session owner', async () => {
  const store = configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  const known = { id: 'known', name: '2026-2027' };
  const older = { id: 'older', name: '2024-2025' };
  const scope = { owner: 'school:driver', academicYearId: 'known' };
  const wrong = { ...scope, owner: 'school:other' };
  const reads: string[] = [];
  clearCachedAuthSession();
  mswServer.use(
    http.get('*/api/auth/session', () =>
      HttpResponse.json({
        accessToken: 'test-token',
        profile: { tenantid: 'school', sub: 'driver' },
      })
    ),
    http.get('*/api/transport/attendance/years', () =>
      HttpResponse.json({ data: ['known', 'older'] })
    ),
    http.get('*/api/app/academic-year/:id', ({ params }) => {
      reads.push(String(params.id));
      return HttpResponse.json(older);
    }),
    http.get('*/api/transport/attendance', ({ request }) => {
      reads.push(new URL(request.url).search);
      return HttpResponse.json({ data: { trips: [] } });
    })
  );
  try {
    store.dispatch(
      yearApi.util.upsertQueryEntries([
        { endpointName: 'getYear', arg: undefined, value: { items: [known] } },
      ])
    );
    expect(
      await store.dispatch(api.endpoints.getAttendanceYears.initiate(scope.owner)).unwrap()
    ).toEqual([known, older]);
    await store.dispatch(api.endpoints.getAttendanceDay.initiate(scope)).unwrap();
    expect(api.endpoints.getAttendanceDay.select(wrong)(store.getState()).isUninitialized).toBe(
      true
    );
    const rejected = { status: 'CUSTOM_ERROR' };
    await expect(
      store.dispatch(api.endpoints.getAttendanceDay.initiate(wrong)).unwrap()
    ).rejects.toMatchObject(rejected);
    await expect(
      store
        .dispatch(api.endpoints.getAttendanceTrip.initiate({ ...wrong, tripId: 'trip' }))
        .unwrap()
    ).rejects.toMatchObject(rejected);
    await expect(
      store
        .dispatch(
          api.endpoints.updateAttendanceTrip.initiate({
            target: { ...wrong, tripId: 'trip' },
            command: { kind: 'start' },
          })
        )
        .unwrap()
    ).rejects.toMatchObject(rejected);
    expect(reads).toEqual(['older', '?academicYearId=known']);
  } finally {
    store.dispatch(api.util.resetApiState());
    clearCachedAuthSession();
  }
});
