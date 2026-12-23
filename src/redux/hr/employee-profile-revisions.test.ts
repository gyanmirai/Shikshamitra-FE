import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, afterEach, beforeEach } from 'vitest';

import { employeeApi } from './employeeApi';
import { primeTenantSession, clearCachedAuthSession } from '../session-cache';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

const store = configureStore({
  reducer: { [employeeApi.reducerPath]: employeeApi.reducer },
  middleware: (defaults) => defaults().concat(employeeApi.middleware),
});

beforeEach(() => {
  primeTenantSession({
    accessToken: 'synthetic-token',
    profile: { tenantid: 'school', sub: 'admin', exp: 4000000000 },
  });
});

afterEach(() => {
  store.dispatch(employeeApi.util.resetApiState());
  clearCachedAuthSession();
});

it.each(['family-info', 'work-experience'])(
  'preserves the quoted %s revision and rejects stale updates',
  async (path) => {
    const url = `*/api/employees/staff/${path}`;
    const family = path === 'family-info';
    const source = family ? { fatherDetails: { name: 'Alex' } } : [{ designation: 'Teacher' }];
    const received = vi.fn();
    mswServer.use(
      http.get(url, () => HttpResponse.json(source, { headers: { ETag: '"source"' } })),
      http.put(url, async ({ request }) => {
        received(request.headers.get('If-Match'), await request.json());
        if (received.mock.calls.length === 1) {
          return new HttpResponse(null, { status: 204, headers: { ETag: '"accepted"' } });
        }
        return HttpResponse.json({ message: 'Changed' }, { status: 412 });
      })
    );
    const { endpoints } = employeeApi;
    const read = family ? endpoints.getFamilyInformation : endpoints.getWorkExperience;
    const update = family
      ? endpoints.updateFamilyInformation
      : endpoints.updateExperienceInformation;
    const data = await store.dispatch(read.initiate('staff', { subscribe: false })).unwrap();
    expect(data).toEqual(
      family ? { ...source, revision: '"source"' } : { items: source, revision: '"source"' }
    );
    const request = { employeeId: 'staff', body: source, revision: data.revision };
    const saved = await store.dispatch(update.initiate(request)).unwrap();
    expect(saved).toEqual({ revision: '"accepted"' });
    expect(received).toHaveBeenCalledExactlyOnceWith('"source"', source);
    await expect(store.dispatch(update.initiate(request)).unwrap()).rejects.toMatchObject({
      status: 412,
    });
    expect(received).toHaveBeenCalledTimes(2);
  }
);
