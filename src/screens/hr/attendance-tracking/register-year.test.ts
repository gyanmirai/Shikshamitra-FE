import type { RootState } from 'src/redux/store';

import { api } from 'src/redux/service';
import { it, expect, afterEach } from 'vitest';
import { yearApi } from 'src/redux/year/yearApi';
import { configureStore } from '@reduxjs/toolkit';
import { userScopeApi } from 'src/redux/userScope/userScopeApi';

import { selectRegisterYearId } from './register-year';

const store = configureStore({
  reducer: { [api.reducerPath]: api.reducer },
  middleware: (defaults) => defaults().concat(api.middleware),
});
const user = { sub: 'staff', tenantid: 'school' };
const auth = {
  isAuthenticated: true,
  permissionsInitialized: true,
  user,
  sessionContext: { accountMode: 'tenant', tenantId: user.tenantid, setupCompleted: true },
};
const scopeArgs = { userId: user.sub, cacheTenantId: user.tenantid, yearsOnly: true };
const query = (overrides = {}, selection = {}) =>
  selectRegisterYearId({
    ...store.getState(),
    globalState: { currentYear: {}, ...selection },
    auth: { ...auth, ...overrides },
  } as unknown as RootState);

const loadYears = () =>
  store.dispatch(
    yearApi.util.upsertQueryData('getYear', undefined, {
      items: [
        { id: 'old', startDate: '2000-01-01', endDate: '2000-12-31' },
        { id: 'current', startDate: '2020-01-01', endDate: '2100-12-31' },
      ],
    })
  );
const loadScope = (year: string, userId = user.sub, args = scopeArgs) =>
  store.dispatch(
    userScopeApi.util.upsertQueryData('getUserScopeHierarchy', args, {
      userId,
      userName: 'staff',
      isAdmin: false,
      fromCache: false,
      generatedAt: '',
      accessibleHierarchy: [
        { academicYearId: year, academicYearName: year, hasFullBoardAccess: false, boards: [] },
      ],
    })
  );

afterEach(() => {
  store.dispatch(api.util.resetApiState());
});

it('uses the header default only when both scoped reads are ready', async () => {
  expect(query()).toBeUndefined();
  await loadYears();
  expect(query()).toBeUndefined();
  await loadScope('current');
  expect(query()).toBe('current');
  expect(query({}, { currentYear: { id: 'old' } })).toBe('old');
  expect(query({}, { academicYearReady: true })).toBeUndefined();
  expect(query({ loading: true })).toBeUndefined();
  expect(query({ permissionsInitialized: false })).toBeUndefined();
  expect(query({ isAuthenticated: false })).toBeUndefined();
  expect(
    query({ sessionContext: { ...auth.sessionContext, setupCompleted: false } })
  ).toBeUndefined();
  expect(query({ sessionContext: { ...auth.sessionContext, tenantId: 'other' } })).toBeUndefined();
});

it('never infers a year from another scope, user or school', async () => {
  await loadYears();
  await loadScope('current', user.sub, { ...scopeArgs, cacheTenantId: 'other' });
  expect(query()).toBeUndefined();
  await loadScope('current', 'other');
  expect(query()).toBeUndefined();
  await loadScope('old');
  expect(query()).toBeUndefined();
  await loadScope('current');
  expect(query()).toBe('current');
  store.dispatch(api.util.resetApiState());
  expect(query()).toBeUndefined();
});
