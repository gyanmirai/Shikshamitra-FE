import { Provider } from 'react-redux';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { act, waitFor, renderHook } from '@testing-library/react';
import { it, vi, expect, describe, afterEach, beforeEach } from 'vitest';
import { academicInsightsApi as api } from 'src/redux/academicAPI/academicInsightsApi';

import { useAcademicDashboardBalanced } from './use-academic-dashboard-balanced';

const navigation = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const state = { params: new URLSearchParams() };
  function navigate(href: string) {
    state.params = new URL(href, 'http://localhost').searchParams;
    listeners.forEach((listener) => listener());
  }
  const router = { push: vi.fn(navigate), replace: vi.fn(navigate) };
  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }
  return { state, router, subscribe, navigate };
});
vi.mock('next/navigation', async () => {
  const { useSyncExternalStore } = await import('react');
  return {
    useSearchParams: () => useSyncExternalStore(navigation.subscribe, () => navigation.state.params),
    useRouter: () => navigation.router,
    usePathname: () => '/academic/dashboard',
  };
});
vi.hoisted(() => { process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000'; });
const session = vi.hoisted(() => ({ profile: { tenantid: 'tenant-a', sub: 'user-a' } }));
vi.mock('src/redux/session-cache', () => ({
  getCachedAuthSession: async () => ({ accessToken: 'synthetic-test-token', profile: session.profile }),
  getAuthSessionCacheRevision: () => 1, isAuthSessionCacheCurrent: () => true,
}));

const permission = (name: string) => ({ name, isGranted: true });
const auth = {
  user: { sub: 'user-a' }, sessionContext: { tenantId: 'tenant-a' },
  permissions: ['ShikshaMitra.Module.Academics', 'Academics.Dashboard.View'].map(permission),
  permissionsInitialized: true, initializationVersion: 1,
};
const globalState = {
  currentYear: { id: 'year-a', name: '2026' },
  currentBoard: { id: 'board-a', name: 'Board A' },
  currentMedium: { id: 'medium-a', name: 'English' },
};
const payload = {
  role: 'admin', scopeLabel: 'Assigned divisions',
  generatedAt: '2026-10-29T10:00:00Z', sections: [], students: [],
};
const row = {
  standardId: 'class-a', standardName: 'Class A', divisionId: 'division-a', divisionName: 'A',
  teacherMapped: true, enrolledStudents: 17, recordedProgress: 50, recordedProgressRecordCount: 12,
  savedTimetables: 1, weeklyEntries: 30, savedLessonPlans: 3, publishedTaskSchedules: 4,
  submissionsWithoutRecordedReview: 2, uncoveredPeriods: 0, missingLessonLogs: 1,
  overdueLessonPlans: null, marksAwaitingReview: 1,
};
const overview = {
  asOfDate: '2026-10-29', weekStart: '2026-10-26', weekEnd: '2026-11-01',
  rows: [
    row,
    { ...row, divisionId: 'division-a2', divisionName: 'A2' },
    { ...row, standardId: 'class-b', standardName: 'Class B', divisionId: 'division-b', divisionName: 'B' },
  ],
};
const endpoint = 'http://localhost:5000/api/academic/dashboard/insights';

function createStore(initial = { auth, globalState }) {
  return configureStore({ reducer: {
    auth: (state: typeof auth | undefined, action): typeof auth => action.type === 'test/auth'
      ? action.payload as typeof auth : state ?? initial.auth,
    globalState: (state: typeof globalState | undefined, action): typeof globalState => action.type === 'test/context'
      ? action.payload as typeof globalState : state ?? initial.globalState,
    [api.reducerPath]: api.reducer,
  }, middleware: (defaults) => defaults().concat(api.middleware) });
}

let store: ReturnType<typeof createStore>;
let insightsRequests: URL[];
let overviewRequests: URL[];
const wrapper = ({ children }: { children: React.ReactNode }) => <Provider store={store}>{children}</Provider>;
beforeEach(() => {
  navigation.state.params = new URLSearchParams('tab=analytics');
  navigation.router.push.mockClear();
  navigation.router.replace.mockClear();
  session.profile = { tenantid: 'tenant-a', sub: 'user-a' };
  insightsRequests = [];
  overviewRequests = [];
  mswServer.use(
    http.get(endpoint, ({ request }) => {
      const url = new URL(request.url);
      insightsRequests.push(url);
      return HttpResponse.json({ ...payload, scopeLabel: url.searchParams.get('divisionId') ??
        url.searchParams.get('standardId') ?? 'All authorized divisions' });
    }),
    http.get(`${endpoint}/class-overview`, ({ request }) => {
      overviewRequests.push(new URL(request.url));
      return HttpResponse.json(overview);
    })
  );
  store = createStore();
});
afterEach(() => { store?.dispatch(api.util.resetApiState()); });

describe('Balanced Academic Dashboard scope', () => {
  it('uses authorized dependent filters without refetching the global class overview', async () => {
    const { result } = renderHook(useAcademicDashboardBalanced, { wrapper });
    await waitFor(() => expect(result.current.classOverview.data).toEqual(overview));
    expect(result.current.isStaff).toBe(true);
    expect(result.current.classOptions).toEqual([
      { value: '', label: 'All Classes' }, { value: 'class-a', label: 'Class A' },
      { value: 'class-b', label: 'Class B' },
    ]);
    expect(result.current.divisionOptions).toEqual([{ value: '', label: 'All Divisions' }]);
    expect(result.current.scopedRows).toHaveLength(3);
    act(() => result.current.selectDivision('division-a'));
    act(() => result.current.selectClass('unauthorized-class'));
    expect(navigation.router.push).not.toHaveBeenCalled();

    act(() => result.current.selectClass('class-a'));
    await waitFor(() => expect(result.current.query.data?.scopeLabel).toBe('class-a'));
    expect(result.current.divisionOptions.map(({ value }) => value)).toEqual(['', 'division-a', 'division-a2']);
    expect(result.current.scopedRows).toHaveLength(2);
    act(() => result.current.selectDivision('division-b'));
    expect(navigation.state.params.has('divisionId')).toBe(false);

    act(() => result.current.selectDivision('division-a'));
    await waitFor(() => expect(result.current.query.data?.scopeLabel).toBe('division-a'));
    expect(result.current.query.attentionScope).toMatchObject({ standardId: 'class-a', divisionId: 'division-a' });
    expect(result.current.scopedRows).toEqual([row]);
    expect(navigation.state.params.get('tab')).toBe('analytics');

    act(() => result.current.selectClass('class-b'));
    await waitFor(() => expect(result.current.query.data?.scopeLabel).toBe('class-b'));
    expect(result.current.divisionId).toBe('');
    expect(navigation.state.params.has('divisionId')).toBe(false);
    expect(result.current.scopedRows.map(({ divisionId }) => divisionId)).toEqual(['division-b']);
    act(() => result.current.selectClass(''));
    await waitFor(() => expect(result.current.query.data?.scopeLabel).toBe('All authorized divisions'));
    expect(result.current.classOptions).toHaveLength(3);
    expect(result.current.divisionOptions).toHaveLength(1);
    expect(navigation.state.params.has('standardId')).toBe(false);
    expect(overviewRequests).toHaveLength(1);
    expect(Object.fromEntries(overviewRequests[0].searchParams)).toEqual({
      academicYearId: 'year-a', boardId: 'board-a', educationMediumId: 'medium-a',
    });
    expect(insightsRequests).toHaveLength(4);
  });

  it('restores valid URL filters and removes an incompatible division after options load', async () => {
    navigation.state.params = new URLSearchParams('tab=checklist&standardId=class-a&divisionId=division-b');
    const { result } = renderHook(useAcademicDashboardBalanced, { wrapper });
    await waitFor(() => expect(result.current.query.data?.scopeLabel).toBe('class-a'));
    expect(result.current.standardId).toBe('class-a');
    expect(result.current.divisionId).toBe('');
    expect(navigation.state.params.has('divisionId')).toBe(false);
    expect(insightsRequests.every((url) => url.searchParams.get('divisionId') !== 'division-b')).toBe(true);
    act(() => navigation.navigate('/academic/dashboard?tab=checklist&standardId=class-a&divisionId=division-a2'));
    await waitFor(() => expect(result.current.query.data?.scopeLabel).toBe('division-a2'));
    expect(result.current.divisionOptions).toHaveLength(3);
    expect(result.current.scopedRows[0].divisionId).toBe('division-a2');
  });

  it('removes the previous academic context before the new scope resolves', async () => {
    const { result } = renderHook(useAcademicDashboardBalanced, { wrapper });
    await waitFor(() => expect(result.current.classOverview.data).toEqual(overview));
    act(() => result.current.selectClass('class-a'));
    await waitFor(() => expect(result.current.query.data?.scopeLabel).toBe('class-a'));

    let release!: () => void;
    const waiting = new Promise<void>((resolve) => { release = resolve; });
    mswServer.use(http.get(endpoint, async ({ request }) => {
      const url = new URL(request.url);
      insightsRequests.push(url);
      if (url.searchParams.get('educationMediumId') === 'medium-b') await waiting;
      return HttpResponse.json(payload);
    }));
    act(() => store.dispatch({ type: 'test/context', payload: {
      ...globalState, currentMedium: { id: 'medium-b', name: 'Other medium' },
    } }));
    expect(result.current.query.data).toBeUndefined();
    expect(result.current.scopedRows).toEqual([]);
    expect(result.current.standardId).toBe('');
    await waitFor(() => expect(navigation.state.params.has('standardId')).toBe(false));
    await waitFor(() => expect(insightsRequests.at(-1)?.searchParams.get('educationMediumId')).toBe('medium-b'));
    expect(insightsRequests.at(-1)?.searchParams.has('standardId')).toBe(false);
    await act(async () => { release(); });
    await waitFor(() => expect(result.current.isStaff).toBe(true));
  });

  it('does not use personal dashboard requests to authorize staff class options', async () => {
    navigation.state.params = new URLSearchParams('standardId=class-b&divisionId=division-b');
    mswServer.use(http.get(endpoint, ({ request }) => {
      insightsRequests.push(new URL(request.url));
      return HttpResponse.json({ ...payload, role: 'parent',
        students: [{ id: 'child-a', label: 'Child A' }] });
    }));
    const { result } = renderHook(useAcademicDashboardBalanced, { wrapper });
    await waitFor(() => expect(result.current.query.data?.role).toBe('parent'));
    expect(result.current.isStaff).toBe(false);
    await waitFor(() => expect(navigation.state.params.has('standardId')).toBe(false));
    expect(result.current.classOptions).toHaveLength(1);
    expect(result.current.scopedRows).toEqual([]);
    act(() => result.current.query.selectStudent('child-a'));
    await waitFor(() => expect(insightsRequests.at(-1)?.searchParams.get('studentId')).toBe('child-a'));
    expect(insightsRequests.every((url) => !url.searchParams.has('standardId'))).toBe(true);
    expect(overviewRequests).toHaveLength(0);
  });

  it('rechecks the current account and drops previous selections on an account switch', async () => {
    const { result } = renderHook(useAcademicDashboardBalanced, { wrapper });
    await waitFor(() => expect(result.current.classOverview.data).toEqual(overview));
    act(() => result.current.selectClass('class-a'));
    await waitFor(() => expect(result.current.query.data?.scopeLabel).toBe('class-a'));
    act(() => {
      session.profile = { tenantid: 'tenant-b', sub: 'user-b' };
      store.dispatch({ type: 'test/auth', payload: {
        ...auth, user: { sub: 'user-b' }, sessionContext: { tenantId: 'tenant-b' },
      } });
    });
    expect(result.current.query.data).toBeUndefined();
    expect(result.current.classOverview.data).toBeUndefined();
    expect(result.current.standardId).toBe('');
    await waitFor(() => expect(navigation.state.params.has('standardId')).toBe(false));
    await waitFor(() => expect(result.current.classOverview.data).toEqual(overview));
    expect(result.current.query.attentionScope.sessionOwner).toBe('tenant-b:user-b');
    expect(insightsRequests.at(-1)?.searchParams.has('standardId')).toBe(false);
    expect(overviewRequests).toHaveLength(2);
  });

  it('never requests or shows staff options after the dashboard permission is revoked', async () => {
    const { result } = renderHook(useAcademicDashboardBalanced, { wrapper });
    await waitFor(() => expect(result.current.classOverview.data).toEqual(overview));
    act(() => result.current.selectClass('class-a'));
    await waitFor(() => expect(result.current.query.data?.scopeLabel).toBe('class-a'));
    act(() => store.dispatch({ type: 'test/auth', payload: {
      ...auth, permissions: [permission('ShikshaMitra.Module.Academics')], initializationVersion: 2,
    } }));
    expect(result.current.query.authorized).toBe(false);
    expect(result.current.query.data).toBeUndefined();
    expect(result.current.isStaff).toBe(false);
    expect(result.current.classOverview.data).toBeUndefined();
    expect(result.current.scopedRows).toEqual([]);
    expect(overviewRequests).toHaveLength(1);
    await waitFor(() => expect(navigation.state.params.has('standardId')).toBe(false));
  });

  it('blocks cached staff snapshots when class overview is denied and confirms a new personal role', async () => {
    const { result } = renderHook(useAcademicDashboardBalanced, { wrapper });
    await waitFor(() => expect(result.current.classOverview.data).toEqual(overview));
    act(() => result.current.selectClass('class-a'));
    await waitFor(() => expect(result.current.query.data?.scopeLabel).toBe('class-a'));

    let release!: () => void;
    const waiting = new Promise<void>((resolve) => { release = resolve; });
    mswServer.use(
      http.get(`${endpoint}/class-overview`, () => HttpResponse.json({
        error: { message: 'Forbidden' },
      }, { status: 403 })),
      http.get(endpoint, async ({ request }) => {
        insightsRequests.push(new URL(request.url));
        await waiting;
        return HttpResponse.json({ ...payload, role: 'parent',
          students: [{ id: 'child-a', label: 'Child A' }] });
      })
    );
    act(() => { result.current.classOverview.refetch(); });
    await waitFor(() => expect(result.current.scopeAccessBlocked).toBe(true));
    expect(result.current.query.data).toBeUndefined();
    expect(result.current.classOverview.data).toBeUndefined();
    expect(result.current.scopedRows).toEqual([]);
    await waitFor(() => expect(insightsRequests).toHaveLength(3));
    expect(insightsRequests.at(-1)?.searchParams.has('standardId')).toBe(false);
    expect(result.current.query.data).toBeUndefined();

    await act(async () => { release(); });
    await waitFor(() => expect(result.current.query.data?.role).toBe('parent'));
    expect(result.current.scopeAccessBlocked).toBe(false);
    expect(result.current.isStaff).toBe(false);
    expect(result.current.classOverview.data).toBeUndefined();
    expect(result.current.query.data?.students).toEqual([{ id: 'child-a', label: 'Child A' }]);
  });

  it('hides previously loaded metrics after an insights denial until the current scope is revalidated', async () => {
    const { result } = renderHook(useAcademicDashboardBalanced, { wrapper });
    await waitFor(() => expect(result.current.classOverview.data).toEqual(overview));
    act(() => result.current.selectClass('class-a'));
    await waitFor(() => expect(result.current.query.data?.scopeLabel).toBe('class-a'));
    mswServer.use(http.get(endpoint, () => HttpResponse.json({
      error: { message: 'Forbidden' },
    }, { status: 403 })));
    act(() => { result.current.query.refetch(); });
    await waitFor(() => expect(result.current.scopeAccessBlocked).toBe(true));
    expect(result.current.query.data).toBeUndefined();
    expect(result.current.classOverview.data).toBeUndefined();
    expect(result.current.scopedRows).toEqual([]);
    await waitFor(() => expect(overviewRequests).toHaveLength(2));

    let release!: () => void;
    const waiting = new Promise<void>((resolve) => { release = resolve; });
    mswServer.use(http.get(endpoint, async () => {
      await waiting;
      return HttpResponse.json(payload);
    }));
    act(() => { result.current.query.refetch(); });
    await waitFor(() => expect(result.current.query.isFetching).toBe(true));
    expect(result.current.query.data).toBeUndefined();
    expect(result.current.classOverview.data).toBeUndefined();
    await act(async () => { release(); });
    await waitFor(() => expect(result.current.scopeAccessBlocked).toBe(false));
    expect(result.current.query.data?.role).toBe('admin');
    expect(result.current.classOverview.data).toEqual(overview);
    expect(result.current.standardId).toBe('class-a');
  });

  it('keeps an unverified deep link from requesting a class when the class overview is unavailable', async () => {
    navigation.state.params = new URLSearchParams('standardId=class-b');
    mswServer.use(http.get(`${endpoint}/class-overview`, () => HttpResponse.json({ rows: [] })));
    const { result } = renderHook(useAcademicDashboardBalanced, { wrapper });
    await waitFor(() => expect(result.current.classOverview.isError).toBe(true));
    expect(result.current.standardId).toBe('');
    expect(result.current.scopedRows).toEqual([]);
    expect(insightsRequests).toHaveLength(1);
    expect(insightsRequests[0].searchParams.has('standardId')).toBe(false);
  });
});
