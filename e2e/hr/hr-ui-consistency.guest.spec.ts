/* eslint-disable import/no-extraneous-dependencies, no-await-in-loop, no-restricted-syntax */
import { test, expect, type Page } from '@playwright/test';

import { hrPermissions } from '../../src/constants/hr-menus';
import { defaultToastPreferences } from '../../src/components/toast/toast-preferences';

const permissionNames = (value: unknown): string[] =>
  typeof value === 'string'
    ? [value, ...['View', 'Add', 'Edit', 'Delete'].map((action) => `${value}.${action}`)]
    : Object.values(value as Record<string, unknown>).flatMap(permissionNames);

const permissions = permissionNames(hrPermissions);
const year = {
  id: 'hr-ui-year',
  name: '2026-27',
  startDate: '2026-06-01T00:00:00Z',
  endDate: '2027-05-31T23:59:59Z',
};
const employee = { id: 'hr-ui-staff', fullName: 'HR UI Reviewer', status: 0 };

async function mockHr(page: Page) {
  await page.addInitScript(
    ({ academicYear, staff, grants }) => {
      localStorage.setItem(
        'persist:root',
        JSON.stringify({
          globalState: JSON.stringify({
            currentYear: academicYear,
            currentBoard: {},
            currentMedium: {},
          }),
          auth: JSON.stringify({
            user: { sub: staff.id, name: staff.fullName, role: 'admin' },
            isAuthenticated: true,
            loading: false,
            permissionsInitialized: true,
            employee: staff,
            permissions: grants.map((name) => ({ name, isGranted: true })),
            mainModuleVisibility: [false, false, false, false, true],
          }),
          _persist: JSON.stringify({ version: -1, rehydrated: true }),
        })
      );
      localStorage.setItem('onboarding_completed', 'true');
    },
    { academicYear: year, staff: employee, grants: permissions }
  );

  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    let body: unknown = { items: [], totalCount: 0 };
    if (url.pathname.includes('/auth/session')) {
      body = {
        accessToken: 'local-hr-ui-fixture',
        expires: '2099-01-01T00:00:00Z',
        profile: { sub: employee.id, name: employee.fullName, role: 'admin' },
      };
    } else if (url.pathname.endsWith('/me/preferences')) {
      body = { toast: defaultToastPreferences };
    } else if (url.pathname.includes('/host/session-context')) {
      body = {
        permissions: permissions.map((name) => ({ name, isGranted: true })),
        accountMode: 'tenant',
        tenantId: 'hr-ui-tenant',
        setupCompleted: true,
        canViewTenants: false,
        canCreateTenants: false,
        canUpdateTenants: false,
        canManageTenantStatus: false,
      };
    } else if (url.pathname.includes('application-configuration')) {
      body = {
        currentUser: { isAuthenticated: true, id: employee.id, roles: ['admin'] },
        auth: { grantedPolicies: Object.fromEntries(permissions.map((name) => [name, true])) },
      };
    } else if (url.pathname.includes('/employees/me')) {
      body = employee;
    } else if (url.pathname.includes('academic-year')) {
      body = { items: [year], totalCount: 1 };
    } else if (url.pathname.includes('user-scope-hierarchy')) {
      body = { userId: employee.id, isAdmin: true, accessibleHierarchy: [] };
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
  });
  await page.route('**/permission-management/permissions?**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        groups: [
          { name: 'HR UI', permissions: permissions.map((name) => ({ name, isGranted: true })) },
        ],
      }),
    })
  );
}

async function noOverflow(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
      )
    )
    .toBe(true);
}

const calendar = {
  id: 'fixture-calendar',
  name: 'Synthetic school calendar',
  status: 'active',
  effectiveFrom: '2026-06-01T00:00:00Z',
  effectiveTo: '2027-05-31T00:00:00Z',
  version: 1,
  holidaySummary: { includedCount: 2 },
};

async function populate(page: Page) {
  await page.route('**/api/hr/work-shifts**', async (route) => {
    const url = new URL(route.request().url());
    const skip = Number(url.searchParams.get('skipCount') || 0);
    const size = Number(url.searchParams.get('maxResultCount') || 20);
    const rows = Array.from({ length: 25 }, (_, index) => ({
      id: `fixture-shift-${index}`,
      shiftName: `Synthetic shift ${index + 1}`,
      startTime: '08:00:00',
      endTime: '14:00:00',
    }));
    await route.fulfill({ json: { items: rows.slice(skip, skip + size), totalCount: 25 } });
  });
  await page.route('**/api/hr/work-calendar-policies?**', async (route) => {
    const url = new URL(route.request().url());
    const archived = url.searchParams.get('isArchived') === 'true';
    const search = url.searchParams.get('search') || '';
    const rows =
      !archived && (!search || calendar.name.toLowerCase().includes(search.toLowerCase()))
        ? [calendar]
        : [];
    await route.fulfill({ json: { items: rows, totalCount: rows.length } });
  });
}

test('attendance policies use one paged list and defer calendar options', async ({ page }) => {
  await mockHr(page);
  await populate(page);
  const attendanceRequests: URL[] = [];
  const calendarRequests: URL[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.endsWith('/hr/attendance/policies')) attendanceRequests.push(url);
    if (url.pathname.endsWith('/hr/work-calendar-policies')) calendarRequests.push(url);
  });
  await page.route('**/api/hr/attendance/policies?**', (route) =>
    route.fulfill({
      json: {
        totalCount: 1,
        activeDefaultCount: 0,
        items: [
          {
            id: 'attendance-policy',
            name: 'Standard staff attendance',
            status: 'active',
            isDefault: false,
            captureMode: 'integrated',
            version: 1,
            workCalendarPolicyId: calendar.id,
            workCalendarPolicyName: calendar.name,
          },
        ],
      },
    })
  );

  await page.goto('/hr/attendance');
  await expect(page.getByText(calendar.name, { exact: true })).toBeVisible();
  await expect(page.getByText('Default attendance policy missing')).toBeVisible();
  expect(attendanceRequests).toHaveLength(1);
  expect(attendanceRequests[0].searchParams.get('maxResultCount')).toBe('10');
  expect(calendarRequests).toHaveLength(0);

  await page.getByRole('button', { name: /new standard policy/i }).click();
  await expect(page.getByRole('combobox', { name: /work calendar/i })).toContainText(calendar.name);
  expect(calendarRequests).toHaveLength(1);
});

test('leave policy shows errors beside the fields and focuses the first invalid input', async ({
  page,
}) => {
  await mockHr(page);
  await page.goto('/hr/leave-policies');
  await page.getByRole('button', { name: 'New Leave Policy' }).click();
  const form = page.getByRole('group', { name: 'Leave policy fields' });
  const title = form.getByRole('textbox', { name: /Policy Name/i });
  const days = form.getByRole('spinbutton', { name: /Days/i }).first();
  await days.fill('');
  await form.getByLabel('Effective To').fill('2026-01-01');
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(title).toHaveAccessibleDescription('Policy name is required.');
  await expect(title).toBeFocused();
  await expect(form.getByLabel('Effective To')).toHaveAccessibleDescription(/before/i);
  await expect(days).toHaveAccessibleDescription(/required/i);
  await expect(form.getByRole('combobox', { name: /Status/ })).toBeVisible();
  await title.fill('Synthetic leave policy');
  await form.getByLabel('Effective To').fill('2027-05-31');
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(days).toBeFocused();
  await days.fill('0');
  await expect(days).not.toHaveAttribute('aria-invalid', 'true');
  await expect(title).toHaveValue('Synthetic leave policy');
  await noOverflow(page);
});

test('settlement opens with 25 rows and filters the full run on the server', async ({ page }) => {
  await mockHr(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const requests: URL[] = [];
  const rows = Array.from({ length: 1000 }, (_, index) => ({
    id: `settlement-${index}`,
    employeeName: `Fixture Staff ${index + 1}`,
    status: index === 899 ? 'Blocked' : 'Draft',
    issueCodes: index === 899 ? ['pending_leave'] : [],
    accruedDays: 12,
    carriedDays: 4,
    encashedDays: 2,
    amount: 2000,
  }));
  await page.route('**/api/leave-management/year-end-settlements**', (route) => {
    const url = new URL(route.request().url());
    requests.push(url);
    const { searchParams } = url;
    const filtered =
      searchParams.get('blockedOnly') === 'true'
        ? rows.filter((row) => row.status === 'Blocked')
        : rows;
    if (url.pathname.endsWith('/export')) return route.fulfill({ json: filtered });
    if (!url.pathname.endsWith('/page')) return route.fulfill({ status: 404 });

    const skip = Number(searchParams.get('skipCount'));
    const size = Number(searchParams.get('maxResultCount'));
    return route.fulfill({
      json: {
        id: 'settlement-draft',
        academicYearId: year.id,
        status: 'Draft',
        totalItems: rows.length,
        blockedItems: 1,
        totalCarriedDays: 4000,
        totalEncashedDays: 2000,
        totalEncashmentAmount: 2000000,
        items: filtered.slice(skip, skip + size),
      },
    });
  });

  await page.goto('/hr/leave-policies');
  const open = page.getByRole('button', { name: 'Review year-end settlements' });
  await expect(open).toBeVisible();
  expect(requests).toHaveLength(0);
  await open.click();
  const drawer = page.getByRole('dialog', { name: 'Year-End Settlements' });
  await expect(drawer.getByText('Fixture Staff 1', { exact: true })).toBeVisible();
  expect(requests).toHaveLength(1);
  expect(requests[0].searchParams.get('maxResultCount')).toBe('25');
  const next = drawer.getByRole('button', { name: 'Go to next page' });
  await next.click();
  await expect(drawer.getByText('Fixture Staff 26', { exact: true })).toBeVisible();
  expect(requests[1].searchParams.get('skipCount')).toBe('25');

  await drawer.getByRole('checkbox', { name: 'Show blocked staff only' }).check();
  await expect(drawer.getByText('Fixture Staff 900', { exact: true })).toBeVisible();
  await expect(drawer.getByText('1000 staff', { exact: true })).toBeVisible();
  expect(requests[2].searchParams.get('blockedOnly')).toBe('true');
  expect(requests[2].searchParams.get('skipCount')).toBe('0');
  const sortedPage = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return (
      url.pathname.endsWith('/year-end-settlements/page') &&
      url.searchParams.get('sortBy') === 'amount'
    );
  });
  await drawer.getByRole('button', { name: 'Sort by Payout' }).click();
  await sortedPage;
  await expect(drawer.getByText('Fixture Staff 900', { exact: true })).toBeVisible();

  const download = page.waitForEvent('download');
  await drawer.getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Excel', exact: true }).click();
  expect((await download).suggestedFilename()).toMatch(/\.xlsx$/);
  const exportRequest = requests.find((url) => url.pathname.endsWith('/export'));
  expect(exportRequest?.searchParams.get('blockedOnly')).toBe('true');
  expect(exportRequest?.searchParams.get('sortBy')).toBe('amount');
  expect(exportRequest?.searchParams.has('maxResultCount')).toBe(false);
  await noOverflow(page);
});

test.describe('HR shared table consistency with synthetic readers', () => {
  test.beforeEach(async ({ page }) => {
    await mockHr(page);
    await populate(page);
    await page.route('**/api/**', async (route) => {
      if (!['GET', 'HEAD', 'OPTIONS'].includes(route.request().method())) {
        await route.fulfill({ status: 405, json: { error: 'Synthetic read-only test' } });
      } else await route.fallback();
    });
  });

  for (const theme of ['light', 'dark']) {
    for (const width of [390, 768, 1440]) {
      test(`${theme} shared workspaces at ${width}px @visual @accessibility`, async ({
        page,
      }, testInfo) => {
        await page.setViewportSize({ width, height: 900 });
        await page.addInitScript((mode) => {
          localStorage.setItem('theme-mode', mode);
          localStorage.setItem('app-settings', JSON.stringify({ colorScheme: mode }));
        }, theme);
        for (const screen of [
          {
            route: '/hr/attendance-setting/shiftManagement',
            table: 'hr-attendance-shift-management',
            content: 'Synthetic shift 1',
          },
          {
            route: '/hr/calendars',
            table: 'hr-work-calendars',
            content: 'Synthetic school calendar',
          },
          { route: '/hr/setting', table: 'hr-document-settings', content: '' },
          { route: '/hr/employee', table: 'employee-table', content: '' },
        ]) {
          await page.goto(screen.route);
          const table = page.getByTestId(screen.table);
          await expect(table).toBeVisible();
          if (screen.content)
            await expect(table.getByText(screen.content, { exact: true })).toBeVisible();
          if (width === 390 && screen.table === 'hr-work-calendars') {
            const record = table.getByText(calendar.name, { exact: true });
            await record.scrollIntoViewIfNeeded();
            await expect(record).toBeInViewport();
            const pageSize = table.getByRole('combobox', { name: /Rows per page/ });
            await pageSize.scrollIntoViewIfNeeded();
            await expect(pageSize).toBeInViewport();
            await expect(record).toBeInViewport();
          }
          await expect(table.getByRole('button', { name: 'Columns', exact: true })).toBeVisible();
          await expect(table.getByRole('button', { name: 'Export', exact: true })).toBeVisible();
          await expect(
            table.getByRole('button', { name: 'Full screen', exact: true })
          ).toBeVisible();
          await expect(
            table.getByRole('button', { name: 'Sort by Actions', exact: true })
          ).toHaveCount(0);
          await expect(
            table.getByRole('button', { name: 'Filter Actions', exact: true })
          ).toHaveCount(0);
          await expect(page.locator('html')).toHaveAttribute('data-mui-color-scheme', theme);
          await noOverflow(page);
          await page.screenshot({
            animations: 'disabled',
            path: testInfo.outputPath(`${screen.table}-${theme}-${width}.png`),
          });
        }
      });
    }
  }

  test('calendar read error occupies the table body and retry recovers @regression', async ({
    page,
  }) => {
    let failed = true;
    await page.route('**/api/hr/work-calendar-policies?**', (route) =>
      route.fulfill(
        failed
          ? { status: 500, json: { error: { message: 'Synthetic calendar reader unavailable' } } }
          : { json: { items: [calendar], totalCount: 1 } }
      )
    );
    await page.goto('/hr/calendars');
    const table = page.getByTestId('hr-work-calendars');
    await expect(table.getByRole('button', { name: 'Retry', exact: true })).toBeVisible();
    await expect(table.getByText('No work calendars.', { exact: true })).toHaveCount(0);
    failed = false;
    await table.getByRole('button', { name: 'Retry', exact: true }).click();
    await expect(table.getByText(calendar.name, { exact: true })).toBeVisible();
  });

  test('calendar search resets and full screen keeps one table @regression', async ({ page }) => {
    await page.goto('/hr/calendars');
    const table = page.getByTestId('hr-work-calendars');
    await expect(table.getByText(calendar.name, { exact: true })).toBeVisible();
    await table
      .getByRole('textbox', { name: 'Search table', exact: true })
      .fill('No matching fixture');
    await expect(table.getByText(calendar.name, { exact: true })).toHaveCount(0);
    await table.getByLabel('Clear search', { exact: true }).click();
    await expect(table.getByText(calendar.name, { exact: true })).toBeVisible();
    await table.getByRole('button', { name: 'Full screen', exact: true }).press('Enter');
    await expect(
      page.getByRole('table', { name: 'Work calendars table', exact: true })
    ).toHaveCount(1);
    await page.getByRole('button', { name: 'Exit full screen', exact: true }).click();
    await expect(
      page.getByRole('table', { name: 'Work calendars table', exact: true })
    ).toHaveCount(1);
  });
});
