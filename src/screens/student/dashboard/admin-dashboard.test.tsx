import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { vi, it, expect, describe } from 'vitest';
import { loadUser } from 'src/redux/auth/authSlice';
import { setCurrentYear } from 'src/redux/globalState/globalSlice';
import { act, screen, within, waitFor, fireEvent } from '@testing-library/react';
import { studentOnboardingApi } from 'src/redux/student/onboarding/student-onboarding-api';

import {
  mountAdmin,
  adminContext,
  adminSection,
  navigateAdmin,
  getAdminStore,
  adminRequests,
  adminNavigation,
  adminPermissions,
  deferAdminResponse,
} from './admin-test-harness';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
// Real shared tables and MUI menus render alongside several authenticated reads.
vi.setConfig({ testTimeout: 15000 });
const ready = () =>
  screen.findByRole('button', { name: 'Active students: 111. View details' }, { timeout: 5000 });
const sectionRequests = () =>
  adminRequests.filter(({ path }) => ['records', 'admissions', 'attendance'].includes(path));
const scopedQuery = 'year=year-1&board=board-1&medium=medium-1&class=class-5&division=division-a';
const select = async (label: string, option: string) => {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  fireEvent.click(await screen.findByRole('option', { name: option }));
};

describe('Admin Student dashboard with real shared components and scoped RTK reads', () => {
  it('shows the Phase 2 views, scoped counts and details without duplicate summary reads', async () => {
    mswServer.use(
      http.get('*/api/students/dashboard/admin/activity', ({ request }) => {
        const params = new URL(request.url).searchParams;
        return HttpResponse.json({
          generatedAt: '2026-12-28T12:00:00Z',
          from: params.get('from'),
          to: params.get('to'),
          groupBy: params.get('groupBy'),
          milestones: [],
          buckets: [],
          recent: [],
          conversion: null,
          workflows: [
            {
              id: 'primary',
              name: 'Primary admissions',
              version: 1,
              stages: [
                { id: 'registration', label: 'Registration', value: 16, averageDays: 2 },
                { id: 'documents', label: 'Documents', value: 5, averageDays: null },
                { id: 'review', label: 'Application review', value: 0, averageDays: null },
              ],
            },
            {
              id: 'secondary',
              name: 'Secondary admissions',
              version: 1,
              stages: [{ id: 'documents-2', label: 'Documents', value: 3, averageDays: 1 }],
            },
          ],
        });
      })
    );
    mountAdmin();
    await ready();
    expect(screen.getByRole('tab', { name: 'Today' })).toHaveAttribute('aria-selected', 'true');
    expect(
      screen
        .getAllByRole('button', { name: /View details$/ })
        .map((button) => button.getAttribute('aria-label'))
    ).toEqual([
      'Open inquiries: 18. View details',
      'Applications in pipeline: 24. View details',
      'Setup pending: 12. View details',
      'Active students: 111. View details',
    ]);
    expect(
      await screen.findByRole('button', { name: 'View Setup needing attention' })
    ).toBeVisible();
    expect(await screen.findByRole('link', { name: 'Open registers' })).toHaveAttribute('href');
    expect(screen.getByRole('heading', { name: "Today's birthdays" })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Class-wise strength' })).not.toBeInTheDocument();
    await waitFor(() =>
      expect(
        sectionRequests()
          .map(({ path }) => path)
          .sort()
      ).toEqual(['admissions', 'attendance', 'records'])
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Analytics' }));
    const stages = await screen.findByRole('table', { name: 'Applications by stage table' });
    const [registration, documents, review] = within(stages).getAllByRole('row').slice(1);
    expect(within(registration).getByText('16')).toBeVisible();
    expect(within(documents).getByText('5')).toBeVisible();
    expect(within(review).getByText('0')).toBeVisible();
    const workflow = screen.getByRole('combobox', { name: 'Workflow' });
    expect(workflow).toHaveTextContent('Primary admissions');
    fireEvent.mouseDown(workflow);
    const workflows = await screen.findByRole('listbox', { name: 'Workflow' });
    expect(
      within(workflows)
        .getAllByRole('option')
        .map((option) => option.textContent)
    ).toEqual(['Primary admissions (v1)', 'Secondary admissions (v1)']);
    fireEvent.click(within(workflows).getByRole('option', { name: 'Secondary admissions (v1)' }));
    expect(within(stages).getByText('3')).toBeVisible();
    expect(within(stages).queryByText('Registration')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Tasks' }));
    expect(screen.getByRole('tab', { name: 'Tasks' })).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps zero student counts distinct from loading and shows real empty work without invented health', async () => {
    mswServer.use(
      http.get('*/api/students/dashboard/sections/:section', ({ params }) =>
        HttpResponse.json(
          adminSection(
            String(params.section) as 'records' | 'admissions' | 'attendance',
            'year-1',
            0
          )
        )
      ),
      http.get('*/api/students/dashboard/admin/tasks', () =>
        HttpResponse.json({
          generatedAt: '2026-12-28T12:00:00Z',
          schoolDate: '2026-12-28',
          queues: [],
        })
      ),
      http.get('*/api/students/dashboard/class-strength', () =>
        HttpResponse.json({ items: [], totalCount: 0 })
      )
    );
    mountAdmin();
    await screen.findByRole('button', { name: 'Active students: 0. View details' });
    const birthdayEmpty = await screen.findByText('No birthdays today in the selected scope.');
    expect(birthdayEmpty).toBeVisible();
    expect(birthdayEmpty.parentElement?.querySelector('svg image')).toHaveAttribute(
      'href',
      '/assets/illustrations/characters/shikshamitra-student-empty.webp'
    );
    expect(await screen.findByText('Nothing needs attention in this scope.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Setup pending: 0. View details' })).toBeVisible();
    expect(await screen.findByText('No attendance registers')).toBeVisible();
    expect(screen.queryByText('Healthy')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Analytics' }));
    expect(await screen.findByText('Admission stages are unavailable')).toBeVisible();
    const classEmpty = await screen.findAllByText('No active class placements match this scope.');
    classEmpty.forEach((title) => expect(title).toBeVisible());
  });

  it('keeps filters compact and exposes helper guidance through focusable custom tooltips', async () => {
    mountAdmin();
    await ready();
    const header = screen.getByRole('heading', { name: 'Student Dashboard' }).closest('header');
    expect(header).toContainElement(screen.getByRole('combobox', { name: 'Board' }));
    expect(header).toContainElement(screen.getByRole('combobox', { name: 'Division' }));
    expect(screen.getByRole('heading', { name: 'Needs attention' })).toBeVisible();
    expect(screen.queryByText('Select a class first')).not.toBeInTheDocument();
    const divisionInfo = screen.getByRole('button', { name: 'About Division filter' });
    expect(screen.getByRole('combobox', { name: 'Division' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    act(() => divisionInfo.focus());
    expect(divisionInfo).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Select a class first to choose a division.'
    );
  });

  it('does not show empty success illustrations when setup or decision data fails to load', async () => {
    mswServer.use(
      http.get('*/api/students/dashboard/sections/admissions', () =>
        HttpResponse.json({}, { status: 500 })
      ),
      http.get('*/api/students/dashboard/admin/tasks', () => HttpResponse.json({}, { status: 500 }))
    );
    mountAdmin();
    await ready();
    expect(await screen.findByText('Data could not be loaded.')).toBeVisible();
    expect(screen.queryByText('Nothing needs attention in this scope.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry Setup pending' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Retry Applications in pipeline' })).toBeVisible();
    expect(await screen.findByRole('link', { name: 'Open registers' })).toBeVisible();
  });

  it('retains the header and loading state while an authorized section is pending', async () => {
    let release: (() => void) | undefined;
    mswServer.use(
      http.get('*/api/students/dashboard/sections/admissions', async () => {
        const pending = deferAdminResponse();
        ({ release } = pending);
        await pending.promise;
        return HttpResponse.json(adminSection('admissions'));
      })
    );
    mountAdmin();
    await waitFor(() => expect(release).toBeDefined());
    expect(screen.getByRole('heading', { name: 'Student Dashboard' })).toBeVisible();
    expect(screen.getByLabelText('Loading Setup pending')).toBeVisible();
    expect(screen.getByLabelText('Loading Applications in pipeline')).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Active students: 0/ })).not.toBeInTheDocument();
    act(() => release?.());
    await ready();
    await screen.findByRole('button', { name: 'View Setup needing attention' });
  });

  it('keeps successful sections usable and recovers through the existing dashboard refresh', async () => {
    let attempts = 0;
    mswServer.use(
      http.get('*/api/students/dashboard/sections/attendance', ({ request }) => {
        attempts += 1;
        return attempts === 1
          ? HttpResponse.json({}, { status: 500 })
          : HttpResponse.json(
              adminSection(
                'attendance',
                'year-1',
                111,
                new URL(request.url).searchParams.get('date') ?? undefined
              )
            );
      })
    );
    mountAdmin(adminPermissions, 'date=2026-10-14');
    await ready();
    const attendance = within(screen.getByRole('region', { name: "Today's attendance" }));
    await attendance.findByText(/Today's attendance could not be loaded/);
    expect(
      screen.getByRole('button', { name: 'Active students: 111. View details' })
    ).toBeVisible();
    expect(
      screen.queryByRole('progressbar', { name: 'Registers submitted' })
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(attempts).toBe(2));
    expect(await screen.findByRole('progressbar', { name: 'Registers submitted' })).toHaveAttribute(
      'aria-valuenow',
      '70'
    );
    expect(screen.getByRole('link', { name: 'Open registers' })).toHaveAttribute(
      'href',
      '/student/attendance/take-attendance?date=2026-10-14&view=pending'
    );
    expect(
      attendance.queryByText(/Today's attendance could not be loaded/)
    ).not.toBeInTheDocument();
    expect(adminRequests.filter(({ path }) => path === 'records')).toHaveLength(2);
    expect(adminRequests.filter(({ path }) => path === 'admissions')).toHaveLength(2);
  });

  it('applies the selected school day to attendance and its task preview without reloading unrelated summaries', async () => {
    const previewRequests: URLSearchParams[] = [];
    mswServer.use(
      http.get('*/api/students/dashboard/admin/tasks', () =>
        HttpResponse.json({
          generatedAt: '2026-12-28T12:00:00Z',
          schoolDate: '2026-12-28',
          queues: [
            {
              id: 'registers-not-submitted',
              module: 'attendance',
              priority: 'pending',
              label: 'Registers not submitted',
              count: 3,
              href: '/student/attendance/take-attendance?dashboard=pending-registers&status=not-submitted',
            },
          ],
        })
      ),
      http.get('*/api/students/dashboard/admin/tasks/registers-not-submitted', ({ request }) => {
        previewRequests.push(new URL(request.url).searchParams);
        return HttpResponse.json({
          totalCount: 3,
          items: [],
          queue: {
            id: 'registers-not-submitted',
            module: 'attendance',
            label: 'Registers not submitted',
            priority: 'pending',
            count: 3,
            href: '/student/attendance/take-attendance?date=2026-09-15&dashboard=pending-registers&status=not-submitted',
          },
        });
      })
    );
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('pointer: fine') || query.includes('prefers-reduced-motion'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
    }));
    try {
      mountAdmin(adminPermissions, `${scopedQuery}&date=2026-10-14`);
      await screen.findByRole('link', { name: 'Open registers' });
      fireEvent.click(screen.getByRole('button', { name: /Choose date/ }));
      fireEvent.click(await screen.findByRole('button', { name: 'Previous month' }));
      fireEvent.click(screen.getByRole('gridcell', { name: '15' }));
    } finally {
      vi.unstubAllGlobals();
    }
    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'Open registers' })).toHaveAttribute(
        'href',
        expect.stringContaining('date=2026-09-15')
      )
    );
    fireEvent.click(await screen.findByRole('button', { name: 'View Registers not submitted' }));
    const drawer = await screen.findByRole('dialog', { name: 'Registers not submitted' });
    expect(await within(drawer).findByText('3 matching records')).toBeVisible();
    expect(previewRequests[0].get('date')).toBe('2026-09-15');
    expect(within(drawer).getByRole('link', { name: 'View all' })).toHaveAttribute(
      'href',
      expect.stringContaining('date=2026-09-15')
    );
    expect(
      sectionRequests()
        .filter(({ path }) => path === 'attendance')
        .at(-1)
        ?.query.get('date')
    ).toBe('2026-09-15');
    expect(sectionRequests().filter(({ path }) => path !== 'attendance')).toHaveLength(2);
  });

  it('hydrates scope from URLs and sends all four hierarchy filters to every summary exactly once', async () => {
    mountAdmin(adminPermissions, scopedQuery);
    await ready();
    expect(screen.getByRole('combobox', { name: 'Board' })).toHaveTextContent('CBSE');
    expect(screen.getByRole('combobox', { name: 'Medium' })).toHaveTextContent('English');
    expect(screen.getByRole('combobox', { name: 'Class' })).toHaveTextContent('Class 5');
    expect(screen.getByRole('combobox', { name: 'Division' })).toHaveTextContent('A');
    expect(sectionRequests()).toHaveLength(3);
    sectionRequests().forEach(({ query }) =>
      expect(Object.fromEntries(query)).toMatchObject({
        academicYearId: 'year-1',
        boardId: 'board-1',
        mediumId: 'medium-1',
        standardId: 'class-5',
        divisionId: 'division-a',
      })
    );
    await waitFor(() =>
      expect(adminRequests.filter(({ path }) => ['activity', 'tasks'].includes(path))).toHaveLength(
        2
      )
    );
    adminRequests
      .filter(({ path }) => ['activity', 'tasks'].includes(path))
      .forEach(({ query }) =>
        expect(Object.fromEntries(query)).toMatchObject({
          academicYearId: 'year-1',
          boardId: 'board-1',
          mediumId: 'medium-1',
          standardId: 'class-5',
          divisionId: 'division-a',
        })
      );
  });

  it('applies all four picker selections while route navigation is unavailable', async () => {
    adminNavigation.replace.mockImplementation(() => undefined);
    mountAdmin();
    await ready();

    expect(screen.getByRole('combobox', { name: 'Medium' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    expect(screen.getByRole('combobox', { name: 'Class' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    expect(screen.getByRole('combobox', { name: 'Division' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    await select('Board', 'CBSE');
    expect(screen.getByRole('combobox', { name: 'Board' })).toHaveTextContent('CBSE');
    expect(screen.getByRole('combobox', { name: 'Medium' })).not.toHaveAttribute(
      'aria-disabled',
      'true'
    );
    expect(screen.getByRole('combobox', { name: 'Class' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    await select('Medium', 'English');
    expect(screen.getByRole('combobox', { name: 'Medium' })).toHaveTextContent('English');
    expect(screen.getByRole('combobox', { name: 'Class' })).not.toHaveAttribute(
      'aria-disabled',
      'true'
    );
    expect(screen.getByRole('combobox', { name: 'Division' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    await select('Class', 'Class 5');
    expect(screen.getByRole('combobox', { name: 'Class' })).toHaveTextContent('Class 5');
    await select('Division', 'A');
    expect(screen.getByRole('combobox', { name: 'Division' })).toHaveTextContent('A');

    expect(Object.fromEntries(new URLSearchParams(window.location.search))).toEqual(
      Object.fromEntries(new URLSearchParams(scopedQuery))
    );
    expect(adminNavigation.replace).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(
        sectionRequests().filter(
          ({ query }) =>
            query.get('boardId') === 'board-1' &&
            query.get('mediumId') === 'medium-1' &&
            query.get('standardId') === 'class-5' &&
            query.get('divisionId') === 'division-a'
        )
      ).toHaveLength(3)
    );
  });

  it('resets dependent fields when a parent changes and restores prior URL state on navigation', async () => {
    mountAdmin(adminPermissions, scopedQuery);
    await ready();
    await select('Board', 'State Board');
    await waitFor(() =>
      expect(new URLSearchParams(adminNavigation.query).get('board')).toBe('board-2')
    );
    ['medium', 'class', 'division'].forEach((key) =>
      expect(new URLSearchParams(adminNavigation.query).has(key)).toBe(false)
    );
    expect(screen.getByRole('combobox', { name: 'Division' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    await waitFor(() =>
      expect(
        sectionRequests().filter(({ query }) => query.get('boardId') === 'board-2')
      ).toHaveLength(3)
    );
    act(() => navigateAdmin(scopedQuery));
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Division' })).toHaveTextContent('A')
    );
    await select('Division', 'B');
    await waitFor(() =>
      expect(new URLSearchParams(adminNavigation.query).get('division')).toBe('division-b')
    );
    await waitFor(() =>
      expect(
        sectionRequests().filter(({ query }) => query.get('divisionId') === 'division-b')
      ).toHaveLength(3)
    );
    await select('Medium', 'All mediums');
    expect(new URLSearchParams(adminNavigation.query).has('class')).toBe(false);
    expect(new URLSearchParams(adminNavigation.query).has('division')).toBe(false);
    expect(screen.getByRole('combobox', { name: 'Class' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    expect(screen.getByRole('combobox', { name: 'Division' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
  });

  it('clears scope through Reset filters and preserves unrelated URL context', async () => {
    mountAdmin(adminPermissions, `${scopedQuery}&source=operations`);
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Board' })).toHaveTextContent('All boards')
    );
    const query = new URLSearchParams(adminNavigation.query);
    expect(query.get('source')).toBe('operations');
    ['board', 'medium', 'class', 'division'].forEach((key) => expect(query.has(key)).toBe(false));
  });

  it('rejects a stale or incompatible hierarchy before requesting any section and recovers through Clear filters', async () => {
    mountAdmin(adminPermissions, 'year=year-1&board=board-2&medium=medium-1&class=class-5');
    await screen.findByText(/These filters are outside the selected year or permitted scope/);
    expect(sectionRequests()).toEqual([]);
    expect(adminRequests.filter(({ path }) => ['activity', 'tasks'].includes(path))).toEqual([]);
    expect(screen.queryByRole('button', { name: /^Active students:/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    await ready();
    expect(sectionRequests()).toHaveLength(3);
  });

  it('keeps authorized summaries usable when the unfiltered hierarchy fails', async () => {
    mswServer.use(
      http.get('*/api/students/dashboard/filters', () => HttpResponse.json({}, { status: 500 }))
    );
    mountAdmin();
    await screen.findByText(/Academic filter choices could not be loaded/);
    expect(
      await screen.findByRole('button', { name: 'Active students: 111. View details' })
    ).toBeEnabled();
    expect(screen.getByRole('combobox', { name: 'Board' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
  });

  it('does not request guessed summaries when filter scope cannot be confirmed and retries the filter read', async () => {
    let attempts = 0;
    mswServer.use(
      http.get('*/api/students/dashboard/filters', () => {
        attempts += 1;
        return HttpResponse.json({}, { status: 500 });
      })
    );
    mountAdmin(adminPermissions, 'board=board-1');
    await screen.findByText(/Academic filter choices could not be loaded/);
    expect(sectionRequests()).toEqual([]);
    expect(adminRequests.filter(({ path }) => ['activity', 'tasks'].includes(path))).toEqual([]);
    expect(screen.getByRole('combobox', { name: 'Board' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    expect(screen.queryByRole('button', { name: 'Retry filters' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(attempts).toBe(2));
    expect(sectionRequests()).toEqual([]);
  });

  it('shows every class without a footer and opens the matching active-enrollment directory', async () => {
    mountAdmin(adminPermissions, `${scopedQuery}&tab=analytics`);
    expect(await screen.findByRole('row', { name: /Unassigned class/ })).toBeVisible();
    const table = screen.getByRole('table', { name: 'Class-wise strength table' });
    expect(within(table).getAllByRole('row')).toHaveLength(6);
    expect(screen.queryByRole('button', { name: /class strength page/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Showing.*classes/)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'View student list' })).not.toBeInTheDocument();
    expect(within(table).getByText('Action')).toBeVisible();
    expect(within(table).getByRole('link', { name: 'View students in Class 5' })).toHaveAttribute(
      'href',
      `/student/records/directory?population=Active&dashboard=class-strength&${scopedQuery}`
    );
    expect(within(table).getByRole('link', { name: 'View students in Class 6' })).toHaveAttribute(
      'href',
      '/student/records/directory?population=Active&dashboard=class-strength&year=year-1&board=board-1&medium=medium-1&class=class-6'
    );
    expect(
      within(screen.getByRole('row', { name: /Unassigned class/ })).queryByRole('link')
    ).not.toBeInTheDocument();
    const page = adminRequests.find(
      ({ path, query }) => path === 'class-strength' && query.get('skipCount') === '4'
    );
    expect(Object.fromEntries(page?.query ?? [])).toMatchObject({
      maxResultCount: '100',
      divisionId: 'division-a',
    });
  });

  it('shows Other separately and withholds hidden gender values without losing the class total', async () => {
    mountAdmin(adminPermissions, 'tab=analytics');
    expect(await screen.findByText('Includes 1 other')).toBeVisible();
    const row = await screen.findByRole('row', { name: /Unassigned class/ });
    expect(within(row).getAllByLabelText('Unavailable')).toHaveLength(3);
    expect(within(row).getByText('4')).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Unassigned class' })).not.toBeInTheDocument();
  });

  it('refreshes admissions, activity and task data after successful owner assignment and preserves reads after rejection', async () => {
    let admissionsReads = 0;
    let attentionCount = 21;
    let rejectAssignment = false;
    const assignments: unknown[] = [];
    mswServer.use(
      http.get('*/api/students/dashboard/sections/admissions', () => {
        admissionsReads += 1;
        const section = adminSection('admissions');
        return HttpResponse.json({
          ...section,
          metrics: section.metrics.map((item) =>
            item.id === 'attention' ? { ...item, value: attentionCount } : item
          ),
        });
      }),
      http.put('*/api/student/onboarding/case-1/owner', async ({ request }) => {
        assignments.push(await request.json());
        if (rejectAssignment)
          return HttpResponse.json(
            { detail: 'The case changed. Reload before assigning an owner.' },
            { status: 409 }
          );
        attentionCount = 20;
        return HttpResponse.json({
          data: {
            id: 'case-1',
            assignedToUserId: 'owner-2',
            assignedToUserName: 'Meera Joshi',
            concurrencyStamp: 'case-stamp-2',
          },
        });
      })
    );
    mountAdmin();
    await ready();
    const setupRow = () =>
      screen.getByRole('button', { name: 'View Setup needing attention' }).parentElement;
    await screen.findByRole('button', { name: 'View Setup needing attention' });
    expect(setupRow()).toHaveTextContent('21');
    const store = getAdminStore();
    await act(async () => {
      await store
        .dispatch(
          studentOnboardingApi.endpoints.assignStudentOnboardingOwner.initiate({
            id: 'case-1',
            userId: 'owner-2',
            concurrencyStamp: 'case-stamp-1',
          })
        )
        .unwrap();
      await Promise.all(store.dispatch(api.util.getRunningQueriesThunk()));
    });
    await waitFor(() => expect(setupRow()).toHaveTextContent('20'));
    expect(admissionsReads).toBe(2);
    ['activity', 'tasks'].forEach((path) =>
      expect(adminRequests.filter((request) => request.path === path)).toHaveLength(2)
    );
    ['records', 'attendance', 'context', 'filters'].forEach((path) =>
      expect(adminRequests.filter((request) => request.path === path)).toHaveLength(1)
    );
    rejectAssignment = true;
    await act(async () => {
      const result = await store.dispatch(
        studentOnboardingApi.endpoints.assignStudentOnboardingOwner.initiate({
          id: 'case-1',
          userId: 'owner-3',
          concurrencyStamp: 'stale-stamp',
        })
      );
      expect(result).toMatchObject({ error: { status: 409 } });
      await Promise.all(store.dispatch(api.util.getRunningQueriesThunk()));
    });
    expect(admissionsReads).toBe(2);
    ['activity', 'tasks'].forEach((path) =>
      expect(adminRequests.filter((request) => request.path === path)).toHaveLength(2)
    );
    ['records', 'attendance', 'context', 'filters'].forEach((path) =>
      expect(adminRequests.filter((request) => request.path === path)).toHaveLength(1)
    );
    expect(assignments).toEqual([
      { userId: 'owner-2', concurrencyStamp: 'case-stamp-1' },
      { userId: 'owner-3', concurrencyStamp: 'stale-stamp' },
    ]);
    expect(setupRow()).toHaveTextContent('20');
  });

  it('clears old-year data and hierarchy while the next year is loading', async () => {
    let release: (() => void) | undefined;
    mswServer.use(
      http.get('*/api/students/dashboard/sections/records', async ({ request }) => {
        const year = new URL(request.url).searchParams.get('academicYearId') ?? '';
        if (year === 'year-2') {
          const pending = deferAdminResponse();
          ({ release } = pending);
          await pending.promise;
        }
        return HttpResponse.json(adminSection('records', year, year === 'year-2' ? 222 : 111));
      })
    );
    mountAdmin(adminPermissions, scopedQuery);
    await ready();
    act(() => {
      getAdminStore().dispatch(setCurrentYear({ id: 'year-2', name: '2027–28' }));
    });
    await waitFor(() => expect(release).toBeDefined());
    expect(screen.queryByRole('button', { name: /^Active students: 111/ })).not.toBeInTheDocument();
    expect(
      adminRequests
        .filter(
          ({ path, query }) =>
            ['activity', 'tasks'].includes(path) && query.get('academicYearId') === 'year-2'
        )
        .every(({ query }) => !query.has('standardId'))
    ).toBe(true);
    expect(new URLSearchParams(adminNavigation.query).has('class')).toBe(false);
    expect(
      sectionRequests()
        .filter(({ query }) => query.get('academicYearId') === 'year-2')
        .every(({ query }) => !query.has('boardId') && !query.has('standardId'))
    ).toBe(true);
    act(() => release?.());
    await screen.findByRole('button', { name: 'Active students: 222. View details' });
  });

  it('does not render or request dashboard content without the dashboard view permission', async () => {
    mountAdmin(adminPermissions.filter(({ name }) => name !== 'Students.Dashboard.View'));
    await screen.findByText(/do not have permission/);
    expect(adminRequests).toEqual([]);
    expect(screen.queryByText('Aarav Shah')).not.toBeInTheDocument();
  });

  it('does not expose onboarding data when its module visibility is missing even if responses contain it', async () => {
    mswServer.use(
      http.get('*/api/students/dashboard/admin/tasks', () =>
        HttpResponse.json({
          generatedAt: '2026-12-28T12:00:00Z',
          schoolDate: '2026-12-28',
          queues: [
            {
              id: 'setup-overdue',
              module: 'onboarding',
              priority: 'overdue',
              label: 'Student setup',
              count: 4,
              href: '/student/onboarding/setup?dashboard=overdue',
            },
          ],
        })
      )
    );
    mountAdmin(
      adminPermissions.filter(({ name }) => name !== 'ShikshaMitra.Module.Students.Onboarding')
    );
    await ready();
    expect(screen.queryByText('Aarav Shah')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'View Setup needing attention' })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'View Student setup' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Setup pending:/ })).not.toBeInTheDocument();
  });

  it('keeps admission decisions hidden for an Admin with only the owning View permission', async () => {
    mswServer.use(
      http.get('*/api/students/dashboard/admin/tasks', () =>
        HttpResponse.json({
          generatedAt: '2026-12-28T12:00:00Z',
          schoolDate: '2026-12-28',
          queues: [
            {
              id: 'admission-decisions',
              module: 'admissions',
              priority: 'pending',
              count: 4,
              label: 'Admission decisions',
              href: '/student/admissions/applications?dashboard=admission-decisions',
            },
          ],
        })
      )
    );
    mountAdmin(
      adminPermissions.filter(({ name }) => name !== 'Students.Admissions.Applications.Add')
    );
    await ready();
    await screen.findByRole('button', { name: 'View Setup needing attention' });
    expect(
      screen.queryByRole('button', { name: 'View Admission decisions' })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Applications in pipeline:/ })).toBeVisible();
  });

  it('ignores the retired record approvals queue in a cached dashboard response', async () => {
    const oldHref = '/student/records/changes';
    mswServer.use(
      http.get('*/api/students/dashboard/context', () =>
        HttpResponse.json({
          ...adminContext,
          links: [
            ...adminContext.links,
            {
              id: 'changes',
              label: 'Record changes',
              href: oldHref,
              permission: 'Students.Records.Changes.View',
              visibilityPermission: 'ShikshaMitra.Module.Students.Records',
            },
          ],
        })
      ),
      http.get('*/api/students/dashboard/sections/records', () =>
        HttpResponse.json({
          ...adminSection('records'),
          workGroups: [
            {
              id: 'recordApprovals',
              label: 'Record changes awaiting approval',
              href: oldHref,
              permission: 'Students.Records.Changes.View',
              value: 3,
            },
          ],
        })
      ),
      http.get('*/api/students/dashboard/admin/tasks', () =>
        HttpResponse.json({
          generatedAt: '2026-12-28T12:00:00Z',
          schoolDate: '2026-12-28',
          queues: [
            {
              id: 'recordApprovals',
              module: 'records',
              priority: 'pending',
              count: 3,
              label: 'Record changes',
              href: oldHref,
            },
          ],
        })
      )
    );
    mountAdmin();
    await ready();
    expect(screen.queryByText('Record changes')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Review changes' })).not.toBeInTheDocument();
  });

  it('removes old authorized content immediately after permission identity changes while access is rechecked', async () => {
    let release: (() => void) | undefined;
    mountAdmin();
    await ready();
    await screen.findByRole('button', { name: 'View Setup needing attention' });
    mswServer.use(
      http.get('*/api/students/dashboard/context', async () => {
        const pending = deferAdminResponse();
        ({ release } = pending);
        await pending.promise;
        return HttpResponse.json({ ...adminContext, sections: [], links: [] });
      })
    );
    const store = getAdminStore();
    act(() => {
      store.dispatch(loadUser.pending('updated-permissions', {}));
      store.dispatch(
        loadUser.fulfilled(
          {
            user: { sub: 'admin-1' },
            mainModuleVisibility: [],
            permissionData: adminPermissions.filter(
              ({ name }) => name !== 'Students.Onboarding.View'
            ),
            sessionContext: {
              accountMode: 'tenant',
              tenantId: 'school-1',
              canViewTenants: false,
              canCreateTenants: false,
              canUpdateTenants: false,
              canManageTenantStatus: false,
            },
          },
          'updated-permissions',
          {}
        )
      );
    });
    await waitFor(() => expect(release).toBeDefined());
    expect(
      screen.queryByRole('button', { name: 'View Setup needing attention' })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Active students:/ })).not.toBeInTheDocument();
    act(() => release?.());
    await waitFor(() =>
      expect(screen.queryByLabelText('Loading student dashboard')).not.toBeInTheDocument()
    );
  });
});
