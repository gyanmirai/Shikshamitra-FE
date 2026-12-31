/* eslint-disable import/no-extraneous-dependencies, no-await-in-loop, no-restricted-syntax */
import * as XLSX from 'xlsx';
import { test, expect, type Page } from '@playwright/test';

import { hrPermissions, hrAppraisalPermissions } from '../../src/constants/hr-menus';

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

async function mockHr(page: Page, grantedPermissions = permissions, role = 'admin') {
  await page.addInitScript(
    ({ academicYear, staff, grants, actorRole }) => {
      localStorage.setItem(
        'persist:root',
        JSON.stringify({
          globalState: JSON.stringify({
            currentYear: academicYear,
            currentBoard: {},
            currentMedium: {},
          }),
          auth: JSON.stringify({
            user: { sub: staff.id, name: staff.fullName, role: actorRole },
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
    { academicYear: year, staff: employee, grants: grantedPermissions, actorRole: role }
  );

  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    let body: unknown = { items: [], totalCount: 0 };
    if (url.pathname.includes('/auth/session')) {
      body = {
        accessToken: 'local-hr-ui-fixture',
        expires: '2099-01-01T00:00:00Z',
        profile: { sub: employee.id, name: employee.fullName, role, tenantid: 'hr-ui-tenant' },
      };
    } else if (url.pathname.includes('/host/session-context')) {
      body = {
        permissions: grantedPermissions.map((name) => ({ name, isGranted: true })),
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
        currentUser: { isAuthenticated: true, id: employee.id, roles: [role] },
        auth: {
          grantedPolicies: Object.fromEntries(grantedPermissions.map((name) => [name, true])),
        },
      };
    } else if (url.pathname.endsWith('/hr/notifications/events')) {
      body = { events: [], isDeliveryAvailable: true, isEmailConfigured: false };
    } else if (url.pathname.includes('/employees/me')) {
      body = employee;
    } else if (url.pathname.includes('academic-year')) {
      body = { items: [year], totalCount: 1 };
    } else if (url.pathname.includes('user-scope-hierarchy')) {
      body = { userId: employee.id, isAdmin: role === 'admin', accessibleHierarchy: [] };
    } else if (url.pathname.endsWith('/me/preferences')) {
      body = {
        toast: { position: 'bottom-end', buttonMode: 'ok-and-cancel', displayTimeMs: 5000 },
      };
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
          {
            name: 'HR UI',
            permissions: grantedPermissions.map((name) => ({ name, isGranted: true })),
          },
        ],
      }),
    })
  );
}

for (const { timezoneId, now, schoolDate } of [
  {
    timezoneId: 'America/Vancouver',
    now: '2026-12-13T20:00:00Z',
    schoolDate: '2026-12-14',
  },
  {
    timezoneId: 'Pacific/Kiritimati',
    now: '2026-12-13T12:00:00Z',
    schoolDate: '2026-12-13',
  },
]) {
  test.describe(timezoneId, () => {
    test.use({ timezoneId });

    test('My Attendance uses the school date for a linked staff member', async ({ page }) => {
      await page.clock.setFixedTime(new Date(now));
      await mockHr(page, [], 'teacher');
      await page.route('**/api/staff/self/attendance?*', (route) => {
        const date = new URL(route.request().url()).searchParams.get('date');
        if (date && date <= schoolDate) {
          return route.fulfill({
            json: {
              employeeId: employee.id,
              date,
              academicYearId: year.id,
              academicYearName: year.name,
              attendanceDays: [],
              attendanceTrend: [],
              holidays: [],
            },
          });
        }
        return route.fulfill({ status: 400, json: { error: { message: 'Future date' } } });
      });
      const [request] = await Promise.all([
        page.waitForRequest('**/api/staff/self/attendance?*', { timeout: 60_000 }),
        page.goto('/dashboard/my-attendance'),
      ]);
      expect(new URL(request.url()).searchParams.get('date')).toBe(schoolDate);
      const datePicker = page.getByLabel('As of date');
      await expect(datePicker).toHaveValue(schoolDate);
      await expect(datePicker).toHaveAttribute('max', schoolDate);
      await expect(page.getByRole('region', { name: 'Attendance calendar' })).toBeVisible();
    });
  });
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

async function openStaffDirectory(
  page: Page,
  extraPermissions: string[] = [],
  organizationNames: string[] = []
) {
  await mockHr(
    page,
    [
      hrPermissions.root,
      hrPermissions.employee.root,
      `${hrPermissions.employee.list}.View`,
      ...extraPermissions,
    ],
    'teacher'
  );
  await page.route('**/api/employees?*', (route) =>
    route.fulfill({
      json: {
        items: [{ ...employee, employeeIdentifier: 'HR-READ-01', organizationNames }],
        totalCount: 1,
      },
    })
  );
  await page.goto('/hr/employee');
  return page.getByRole('row', { name: /HR-READ-01/ });
}

for (const width of [1280, 1440]) {
  test(`long organization stays readable without crowding the shift at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    const organizations = Array.from(
      { length: 6 },
      (_, index) => `Senior school division ${index + 1}`
    );
    const row = await openStaffDirectory(page, [], organizations);
    const organization = row.getByText(organizations.join(', '), { exact: true });
    await expect(organization).toBeVisible();
    expect((await organization.boundingBox())!.width).toBeLessThanOrEqual(240);
    await organization.focus();
    await expect(organization).toBeFocused();
    await expect(page.getByRole('tooltip')).toHaveText(organizations.join(', '));
    await page.keyboard.press('Escape');
    await expect(page.getByRole('tooltip')).toBeHidden();
    await noOverflow(page);
  });
}

test('professional tax readers cannot change rules', async ({ page }) => {
  await mockHr(
    page,
    [
      hrPermissions.root,
      hrPermissions.payroll.root,
      hrPermissions.payroll.settings.root,
      `${hrPermissions.payroll.settings.professionalTax}.View`,
    ],
    'teacher'
  );
  await page.goto('/hr/payroll/setting/professional-tax');
  await expect(page.getByText('No professional tax ranges configured.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add tax range' })).toHaveCount(0);
});

test('directory-only readers cannot request payroll data on the staff profile', async ({
  page,
}) => {
  await mockHr(
    page,
    [hrPermissions.root, hrPermissions.employee.root, `${hrPermissions.employee.list}.View`],
    'teacher'
  );
  const requests: string[] = [];
  await page.route('**/api/employees/hr-ui-staff**', async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname.includes('/payroll')) requests.push(pathname);
    await route.fulfill({ json: employee });
  });
  await page.goto('/hr/employee?employee=hr-ui-staff&tab=personalInformation&infoTab=payroll');
  await expect(page.getByText('You do not have permission to view salary.')).toBeVisible();
  expect(requests).toEqual([]);
  await expect(page.getByText('Bank details', { exact: true })).toHaveCount(0);
  await page.goto(
    '/hr/employee?employee=hr-ui-staff&tab=personalInformation&infoTab=personalInformation'
  );
  await expect(page.getByText('Basic Details', { exact: true })).toBeVisible();
  await expect(page.getByText('Identification Details', { exact: true })).toHaveCount(0);
});

test('staff directory viewers only see actions they can use', async ({ page }) => {
  const staffRow = await openStaffDirectory(page);
  await expect(staffRow.getByRole('button', { name: 'View', exact: true })).toBeVisible();
  await expect(staffRow.getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0);
  await expect(staffRow.getByRole('button', { name: 'More actions', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add Staff', exact: true })).toHaveCount(0);

  await page.goto('/hr/employee?mode=form');
  await expect(page.getByText(/Unable to open this staff add form/)).toBeVisible();
});

test('staff directory separates edit and status actions from salary access', async ({ page }) => {
  const staffRow = await openStaffDirectory(page, [`${hrPermissions.employee.list}.Edit`]);
  await expect(staffRow.getByRole('button', { name: 'Edit', exact: true })).toBeVisible();
  await staffRow.getByRole('button', { name: 'More actions', exact: true }).click();
  await expect(page.getByRole('menuitem', { name: 'Change Status', exact: true })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Salary Structure', exact: true })).toHaveCount(
    0
  );
});

test('staff directory keeps a searched row and its status action reachable at narrow width', async ({
  page,
}) => {
  await page.setViewportSize({ width: 550, height: 688 });
  const staffRow = await openStaffDirectory(page, [`${hrPermissions.employee.list}.Edit`]);
  const searchResult = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === '/api/employees' && url.searchParams.get('search') === 'HR-READ-01';
  });
  await page.getByRole('textbox', { name: 'Search table' }).fill('HR-READ-01');
  expect((await searchResult).ok()).toBe(true);
  const name = staffRow.getByRole('button', { name: /View HR UI Reviewer/ });
  await expect(name).toBeInViewport();
  const menu = staffRow.getByRole('button', { name: 'More actions', exact: true });
  await menu.click();
  await expect(page.getByRole('menuitem', { name: 'Change Status', exact: true })).toBeVisible();
});

test('staff directory preserves the salary shortcut for an authorized salary viewer', async ({
  page,
}) => {
  const staffRow = await openStaffDirectory(page, [
    hrPermissions.payroll.root,
    hrPermissions.payroll.compensationRevisionActions.view,
  ]);
  await expect(staffRow.getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0);
  await staffRow.getByRole('button', { name: 'More actions', exact: true }).click();
  await expect(
    page.getByRole('menuitem', { name: 'Salary Structure', exact: true })
  ).toHaveAttribute('href', /\/hr\/payroll\/structure\/hr-ui-staff\/edit/);
  await expect(page.getByRole('menuitem', { name: 'Change Status', exact: true })).toHaveCount(0);
});

test('invitation history hides link management from a view-only operator', async ({ page }) => {
  await mockHr(
    page,
    permissions.filter((name) => name !== `${hrPermissions.employee.onboarding}.Edit`),
    'staff'
  );
  const pending = {
    id: employee.id,
    applicationNumber: 'APP-14',
    status: 0,
    fullName: 'Jamie Morgan',
    linkLastIssuedAt: '2026-01-02T00:00:00Z',
    tokenExpiresAt: '2026-02-02T00:00:00Z',
  };
  await page.route('**/api/employee-applications?*', (route) =>
    route.fulfill({ json: { totalCount: 1, items: [pending] } })
  );
  await page.route(`**/api/employee-applications/${employee.id}`, (route) =>
    route.fulfill({ json: pending })
  );
  await page.route('**/api/hr/notifications/invitation-introduction', (route) =>
    route.fulfill({ json: { introduction: 'Welcome' } })
  );
  await page.goto('/hr/hr-notification?tab=employee');
  await expect(page.getByRole('tabpanel')).toContainText('Jamie Morgan');
  await expect(page.getByRole('button', { name: 'Edit introduction' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Review Jamie Morgan' }).click();
  await expect(page.getByRole('heading', { name: 'Jamie Morgan Application' })).toBeVisible();
  await expect(page.getByTestId('employee-onboarding-regenerate-link')).toHaveCount(0);
  await expect(page.getByTestId('employee-onboarding-copy-link')).toHaveCount(0);
});

for (const width of [390, 1440]) {
  test(`HR delivery review confirms a safe retry and test email at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockHr(page);
    const api = '**/api/hr/notifications';
    await page.route(`${api}/events`, (route) =>
      route.fulfill({
        json: {
          events: [
            {
              eventKey: 'HR.Leave.Approved',
              category: 'Leave',
              supportsEmail: true,
              enabled: true,
              emailEnabled: true,
              sampleSubject: 'Leave approved',
              sampleMessage: 'Your leave has been approved.',
              concurrencyStamp: 'saved',
              isRemoved: false,
            },
          ],
          isDeliveryAvailable: true,
          isEmailConfigured: true,
        },
      })
    );
    let tests = 0;
    await page.route(`${api}/test-email`, (route) => {
      expect(route.request().postDataJSON()).toEqual({ requestId: expect.any(String) });
      tests += 1;
      return route.fulfill({ json: { status: 'accepted' } });
    });
    let retries = 0;
    const sent = {
      source: 'attendance',
      channel: 'email',
      eventKey: 'Attendance.Absent',
      queuedAt: '2026-12-26T08:01:01Z',
      attempts: 1,
      recipient: 'Alex Patel',
    };
    const pending = Promise.withResolvers<void>();
    await page.route(`${api}/deliveries?*`, async (route) => {
      const status = new URL(route.request().url()).searchParams.get('status');
      if (status === 'pending') await pending.promise;
      const items = [
        { ...sent, id: 'check-me', status: 'uncertain', detail: 'Check provider records.' },
        {
          ...sent,
          id: 'rejected',
          status: retries ? 'pending' : 'failed',
          retryToken: retries ? null : 'version',
          detail: retries ? 'Waiting for processing.' : 'Check sender settings.',
        },
      ].filter((item) => status === 'all' || item.status === status);
      return route.fulfill({
        json: {
          totalCount: items.length,
          items,
          health: {
            pending: retries,
            processing: 0,
            failed: 1 - retries,
            uncertain: 1,
            oldestPendingAt: retries ? sent.queuedAt : null,
            eventsEnabled: true,
            attendanceEnabled: true,
          },
        },
      });
    });
    await page.route(`${api}/deliveries/rejected/retry`, (route) => {
      expect(route.request().postDataJSON()).toEqual({ source: 'attendance', retryToken: 'version' });
      retries += 1;
      return route.fulfill({ status: 204 });
    });
    await page.goto('/hr/hr-notification');
    await page.getByRole('button', { name: 'Send test email' }).click();
    expect(tests).toBe(0);
    await page.getByRole('button', { name: 'Send to me' }).click();
    await expect.poll(() => tests).toBe(1);
    await expect(page.getByText(/Provider accepted the test email/)).toBeVisible();
    await page.getByRole('button', { name: /^OK$/i }).click();
    await page.getByRole('tab', { name: 'Delivery History' }).click();
    await expect(page.getByText('Check provider records.')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Retry / })).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await expect(page.getByRole('button', { name: /^Retry / })).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: test.info().outputPath('delivery-history.png'), animations: 'disabled' });
    await page.getByRole('button', { name: /^Retry / }).click();
    expect(retries).toBe(0);
    await page.getByRole('button', { name: 'Retry delivery', exact: true }).click();
    await expect(page.getByText('Waiting for processing.')).toBeVisible();
    expect(retries).toBe(1);

    const total = page.getByRole('button', { name: /^Pending 1$/ });
    await total.click();
    await expect(page.getByRole('status', { name: 'Loading Delivery History' })).toBeVisible();
    await expect(total).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: /^Processing/ })).toBeEnabled();
    await expect(page.getByText('Check provider records.')).toHaveCount(0);
    pending.resolve();
    await expect(page.getByText('Waiting for processing.')).toBeVisible();
  });
}

test('HR events save together after review and a leave notice opens its request', async ({
  page,
}) => {
  await mockHr(page);
  const event = (eventKey: string, category: string, supportsEmail = true) => ({
    eventKey,
    category,
    supportsEmail,
    sampleSubject: 'Sample subject',
    sampleMessage: 'Alex Patel requested leave for 12 to 14 July.',
    isRemoved: false,
    enabled: true,
    emailEnabled: false,
    concurrencyStamp: 'first',
  });
  const events = [
    event('HR.Leave.Submitted', 'Leave'),
    event('HR.Leave.Approved', 'Leave'),
    event('HR.Payslip.Issued', 'Payslips', false),
  ];
  let writes = 0;
  let reads = 0;
  await page.route('**/api/hr/notifications/events**', (route) => {
    const request = route.request();
    if (request.method() === 'PUT') {
      writes += 1;
      expect(new URL(request.url()).pathname).toBe('/api/hr/notifications/events');
      expect(request.postDataJSON()).toEqual({
        changes: events.slice(0, 2).map(({ eventKey }) => ({
          eventKey,
          enabled: true,
          emailEnabled: true,
          concurrencyStamp: 'first',
        })),
      });
      events[0].emailEnabled = true;
      events[1].emailEnabled = true;
    } else reads += 1;
    return route.fulfill({ json: { events, isDeliveryAvailable: true, isEmailConfigured: true } });
  });
  await page.goto('/hr/hr-notification');
  const email = page.getByRole('switch', { name: 'Leave request submitted: email' });
  await expect(email).not.toBeChecked();
  await expect(page.getByRole('switch', { name: 'Payslip issued: email' })).toHaveCount(0);
  for (const [width, height] of [
    [1440, 900],
    [768, 1024],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(page.getByRole('button', { name: 'Add email (2)' })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    ).toBeLessThanOrEqual(0);
    await page.screenshot({
      path: test.info().outputPath(`hr-events-${width}.png`),
      fullPage: true,
    });
  }
  await page.getByRole('button', { name: 'Preview Leave request submitted' }).click();
  await expect(page.getByText('Alex Patel requested leave for 12 to 14 July.')).toBeVisible();
  await page.getByRole('button', { name: 'Delivery channels' }).click();
  await expect(page.getByRole('dialog')).toContainText('WhatsApp');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Add email (2)' }).click();
  await expect(email).toBeChecked();
  const search = page.getByRole('searchbox');
  await search.pressSequentially('payslip');
  await expect(page).toHaveURL(/eventSearch=payslip/);
  await expect(email).toHaveCount(0);
  await page.getByRole('tab', { name: 'Attendance' }).click();
  await page.getByRole('button', { name: 'Keep editing' }).click();
  await page.getByRole('button', { name: 'Review changes' }).click();
  await expect(page.getByRole('dialog')).toContainText('Leave approved');
  expect(writes).toBe(0);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(writes).toBe(1);
  expect(reads).toBe(1);
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(email).toBeChecked();
  await page.setViewportSize({ width: 1280, height: 900 });

  const id = '8c5d8f0e-0c0b-4a63-9a4e-6f2d3b1a7c55';
  await page.route(`**/api/leave-management/${id}**`, (route) =>
    route.fulfill({
      json: {
        id,
        employeeId: 'other-staff',
        employeeName: 'Jamie Morgan',
        status: 'Pending',
        startDate: '2026-12-28',
        endDate: '2026-12-29',
      },
    })
  );
  await page.goto(`/hr/leave-center?tab=approvals&leave=${id}`);
  const request = page.getByRole('dialog');
  await expect(request.getByRole('button', { name: 'Approve' })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('leave-link.png') });
  await request.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByRole('dialog')).toContainText('Approve Leave Request');
  await expect(page).toHaveURL(/leave-center\?tab=approvals$/);
});

test('an appraisal notice opens its review', async ({ page }) => {
  await mockHr(page, [...permissions, ...Object.values(hrAppraisalPermissions)]);
  const root = '**/api/hr/professional-management/appraisals';
  const id = '8c5d8f0e-0c0b-4a63-9a4e-6f2d3b1a7c55';
  await page.route(`${root}/deadlines`, (route) => route.fulfill({ json: [] }));
  await page.route(`${root}/years`, (route) =>
    route.fulfill({
      json: [{ id: year.id, name: year.name, startsOn: '2026-06-01', endsOn: '2027-05-31' }],
    })
  );
  await page.route(`${root}/reviews/${id}`, (route) => route.fulfill({ status: 404, json: {} }));
  await page.goto(`/hr/professional-management/appraisals?review=${id}`);
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('alert')).toBeVisible();
});

for (const { role, path } of [
  { role: 'teacher', path: '/dashboard/my-leave' },
  { role: 'admin', path: '/hr/leave-center' },
]) {
  test(`a leave decision notice opens the request for a ${role}`, async ({ page }) => {
    await mockHr(page, permissions, role);
    await page.route('**/user-scope-hierarchy**', (route) =>
      route.fulfill({ json: { userId: employee.id, isAdmin: true, accessibleHierarchy: [] } })
    );
    const id = '8c5d8f0e-0c0b-4a63-9a4e-6f2d3b1a7c55';
    await page.route(`**/api/leave-management/**${id}**`, (route) =>
      route.fulfill({
        json: {
          id,
          employeeId: employee.id,
          employeeName: employee.fullName,
          status: 'Approved',
          startDate: '2026-12-28',
          endDate: '2026-12-29',
        },
      })
    );
    await page.goto(`${path}?tab=my-requests&leave=${id}`);
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('View Leave Request');
    await expect(dialog).toContainText('28 Dec 2026');
    await dialog.getByRole('button', { name: /close/i }).first().click();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`${path}\\?tab=my-requests$`));
  });
}

test('read-only attendance email and device events do not expose actions', async ({ page }) => {
  await mockHr(
    page,
    permissions.filter(
      (grant) =>
        ![
          hrPermissions.notificationActions.add,
          hrPermissions.notificationActions.delete,
          `${hrPermissions.attendance.biometricAttendance}.Add`,
        ].includes(grant)
    ),
    'staff'
  );
  await page.route('**/api/attendance/automated-notifications**', (route) =>
    route.fulfill({
      json: {
        totalCount: 1,
        items: [{ id: 'rule', employeeAttendanceStatusType: 0, notificationMethods: [0] }],
      },
    })
  );
  await page.goto('/hr/hr-notification?tab=attendanceLeave');
  const rules = page.getByRole('list', { name: 'Attendance emails' });
  await expect(rules).toContainText('Present');
  await expect(rules.getByRole('button')).toHaveCount(0);
  await page.route('**/api/hr/attendance/device-events**', (route) => {
    const params = new URL(route.request().url()).searchParams;
    const pageTwo = params.get('skipCount') === '10';
    if (params.get('status') === 'failed') return route.fulfill({ status: 403, json: {} });
    return route.fulfill({
      json: {
        totalCount: 11,
        items: Array.from({ length: pageTwo ? 1 : 10 }, (_, index) => ({
          id: String(index),
          employeeCode: pageTwo ? 'EMP-11' : `EMP-0${index}`,
          integrationProvider: 'Clock',
          externalEventId: 'p1',
          attendanceDate: '2026-12-15',
          occurredAt: '2026-12-15T04:00:00Z',
          direction: 'in',
          status: 'failed',
          canRetry: true,
        })),
      },
    });
  });
  await page.goto('/hr/biometric-attendance');
  await page.getByRole('button', { name: 'Review device events' }).click();
  const drawer = page.getByRole('dialog', { name: 'Device events' });
  await expect(drawer).toContainText('EMP-00');
  await expect(drawer).toContainText('1–10 of 11');
  await expect(drawer.getByRole('button', { name: 'Retry event' })).toHaveCount(0);
  await drawer.getByRole('button', { name: 'Go to page 2' }).click();
  await expect(drawer).toContainText('EMP-11');
  await expect(drawer).toContainText('11–11 of 11');
  await drawer.getByRole('button', { name: 'Failed' }).click();
  await expect(drawer).toContainText('Access is restricted');
  await expect(drawer).not.toContainText('EMP-11');
});

function mockSectionReviewer(page: Page) {
  return mockHr(page, [
    'ShikshaMitra.Module.HR',
    'ShikshaMitra.Module.HR.Payroll',
    hrPermissions.payroll.runPayrollReviewSection,
  ]);
}

async function mockSectionInbox(page: Page) {
  await mockSectionReviewer(page);
  const primary = {
    id: 'primary',
    stageId: 'primary',
    stageName: 'Primary',
    cycleId: 'cycle',
    state: 'Pending',
    reviewerRoleName: 'Junior coordinator',
    staffCount: 51,
    version: 1,
    allowedActions: ['review', 'return'],
    salaryVisible: false,
  };
  const secondary = {
    ...primary,
    id: 'secondary',
    stageId: 'secondary',
    stageName: 'Secondary',
    resolvedByName: 'Senior coordinator',
    state: 'Reviewed',
    staffCount: 2,
    allowedActions: [],
  };
  await page.route('**/api/payroll/run/submissions/page?*', (route) =>
    route.fulfill({ json: { items: [primary, secondary], offset: 0, summary: { totalCount: 2 } } })
  );
  await page.route('**/api/payroll/run/submissions/primary/staff?*', (route) =>
    route.fulfill({
      json: {
        submission: primary,
        totalCount: primary.staffCount,
        items: Array.from({ length: primary.staffCount }, (_, index) => ({
          employeeId: String(index),
          employeeName: `Staff ${String(primary.staffCount - index).padStart(2, '0')}`,
          employeeIdentifier: `QA${index}`,
          payableDays: 22,
          totalWorkingDays: 25,
          presentDays: 22,
          halfWorkingDays: 0,
          leaveUnitsByTypeJson: '{}',
        })),
      },
    })
  );
  await page.goto('/hr/payroll/run-payroll?month=2026-12');
  return page.getByRole('table', { name: /Payroll approval progress/i });
}

test('approval progress filters steps without changing overall review counts', async ({ page }) => {
  const table = await mockSectionInbox(page);
  await expect(table.getByRole('button', { name: 'Secondary' })).toBeVisible();
  for (const [column, option, value] of [
    ['Step', 'Contains', 'prim'],
    ['Staff', 'Greater Than', '10'],
    ['Reviewer', 'Contains', 'junior'],
    ['Status', 'Awaiting section review', ''],
  ]) {
    const name = `Filter ${column}`;
    await table.getByRole('button', { name, exact: true }).click();
    const filter = page.getByRole('dialog', { name });
    await filter.getByRole('combobox').click();
    await page.getByRole('option', { name: option, exact: true }).click();
    if (value) await filter.getByRole(column === 'Staff' ? 'spinbutton' : 'textbox').fill(value);
    await filter.getByRole('button', { name: 'Apply' }).click();
    await expect(table.getByRole('button', { name: 'Primary' })).toBeVisible();
    await expect(table.getByRole('button', { name: 'Secondary' })).toHaveCount(0);
    await expect(page.getByText('1 of 2 section reviews complete · 1 pending')).toBeVisible();
    await page.getByRole('button', { name: 'Clear (1)' }).click();
    await expect(table.getByRole('button', { name: 'Secondary' })).toBeVisible();
  }
});

test('a complete section batch stays sortable without hiding staff or exposing salaries', async ({
  page,
}) => {
  const table = await mockSectionInbox(page);
  await table.getByRole('button', { name: 'Primary' }).click();
  const dialog = page.getByRole('dialog', { name: 'Section Review Batches' });
  const staff = dialog.getByRole('table', { name: /Staff in payroll approval batch/i });
  const rows = staff.getByRole('rowheader');
  await expect(rows).toHaveCount(51);
  await expect(rows.first()).toContainText('Staff 51');
  await expect(dialog.getByText(/Rows per page|Net pay|Earnings|Deductions/)).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: /^(Filter |Export)/ })).toHaveCount(0);
  await expect(dialog.getByRole('textbox', { name: /search/i })).toHaveCount(0);
  await staff.getByRole('button', { name: 'Sort by Staff' }).click();
  await expect(rows.first()).toContainText('Staff 01');
  await expect(rows.last()).toContainText('Staff 51');
  await expect(rows).toHaveCount(51);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await rows.last().scrollIntoViewIfNeeded();
    await expect(rows.last()).toBeInViewport();
    await expect(staff.getByRole('button', { name: 'Sort by Staff' })).toBeInViewport();
    await expect(dialog.getByRole('button', { name: 'Mark section reviewed' })).toBeInViewport();
  }
});

test('section reviewers see inbox columns while submissions load without a salary request', async ({
  page,
}) => {
  await mockSectionReviewer(page);
  const submissions = Promise.withResolvers<void>();
  const salaryRequests: string[] = [];
  page.on('request', (request) => {
    if (/payroll\/run\/(register|previews)/.test(request.url())) salaryRequests.push(request.url());
  });
  await page.route('**/api/payroll/run/submissions/page?*', async (route) => {
    await submissions.promise;
    await route.fulfill({ json: { items: [], offset: 0, summary: { totalCount: 0 } } });
  });
  try {
    await page.goto('/hr/payroll/run-payroll?month=2026-12');
    const table = page.getByRole('table', { name: /Payroll approval progress/i });
    await expect(table).toHaveAttribute('aria-busy', 'true');
    await expect(table.getByRole('columnheader').filter({ hasText: 'Reviewer' })).toBeVisible();
    await expect(page.getByText(/No section reviews/)).toHaveCount(0);
  } finally {
    submissions.resolve();
  }
  await expect(page.getByText(/No section reviews assigned/)).toBeVisible();
  expect(salaryRequests).toEqual([]);
});

test.describe('HR UI polish', () => {
  test.beforeEach(async ({ page }) => mockHr(page));

  test('the payroll register shows selected columns before preview rows arrive', async ({ page }) => {
    const preview = Promise.withResolvers<void>();
    await page.route('**/api/payroll/register-layouts', (route) =>
      route.fulfill({ json: { personal: { columns: ['pf', 'pt'] } } })
    );
    await page.route('**/api/hr/reports/preview', async (route) => {
      await preview.promise;
      await route.fulfill({
        json: {
          dataSource: 'payroll_register',
          reportType: 'School payroll register',
          columns: [
            { id: 'employeeName', label: 'Staff name' },
            { id: 'pf', label: 'PF' },
          ],
          page: 1,
          pageSize: 25,
          totalCount: 1,
          rows: [{ employeeName: 'Example staff', pf: '500' }],
        },
      });
    });
    const table = page.getByRole('table', { name: /School payroll register Preview/i });
    try {
      await page.goto('/hr/payroll/school-payroll-register');
      await expect(table).toHaveAttribute('aria-busy', 'true');
      await expect(table.getByRole('columnheader').filter({ hasText: 'Staff name' })).toBeVisible();
      await expect(table.getByRole('columnheader').filter({ hasText: 'PF' })).toBeVisible();
      await expect(page.getByText(/No issued payroll/)).toHaveCount(0);
    } finally {
      preview.resolve();
    }
    await expect(table.getByText('Example staff')).toBeVisible();
    await expect(table.getByRole('columnheader')).toHaveCount(2);
  });

  test('assignment columns stay visible without asking for a year during automatic selection', async ({
    page,
  }) => {
    const years = Promise.withResolvers<void>();
    await page.route('**/api/app/academic-year**', async (route) => {
      await years.promise;
      await route.fallback();
    });
    try {
      await page.goto('/hr/assignments');
      await expect(page.getByRole('columnheader').filter({ hasText: 'Payroll Policy' })).toBeVisible();
      await expect(page.getByText('Select an academic year', { exact: true })).toHaveCount(0);
      await expect(page.getByRole('table', { name: /HR Policy Assignments/ })).toHaveAttribute('aria-busy', 'true');
    } finally {
      years.resolve();
    }
    await expect(page.getByText('Active payroll, attendance, and leave policies are required.')).toBeVisible();
  });

  test('assignments wait for policy checks before warning about missing policies', async ({
    page,
  }) => {
    const policies = Promise.withResolvers<void>();
    await page.route('**/api/hr/payroll/policies?*', async (route) => {
      await policies.promise;
      await route.fallback();
    });
    const warning = page.getByText('Active payroll, attendance, and leave policies are required.');
    try {
      await page.goto('/hr/assignments');
      await expect(
        page.getByRole('columnheader').filter({ hasText: 'Payroll Policy' })
      ).toBeVisible();
      await expect(page.getByRole('button', { name: 'New Assignment' })).toBeDisabled();
      await expect(warning).toHaveCount(0);
    } finally {
      policies.resolve();
    }
    await expect(warning).toBeVisible();
  });

  test('delivery history filters the school queue and restores bounded pages', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const reads: string[] = [];
    let drained = false;
    await page.route('**/api/attendance/notifications?*', (route) => {
      const params = new URL(route.request().url()).searchParams;
      const status = params.get('deliveryStatus');
      const skip = Number(params.get('skipCount'));
      reads.push([status, skip, params.get('maxResultCount'), params.get('sorting')].join('|'));
      if (status === 'FAILED') return route.fulfill({ status: 403, json: {} });
      const totalCount = !status ? 10000 : drained ? 0 : 11;
      return route.fulfill({
        json: {
          totalCount,
          items: Array.from({ length: Math.max(0, Math.min(10, totalCount - skip)) }, (_, i) => ({
            id: String(skip + i),
            receiverName: status ? `Waiting ${skip + i + 1}` : 'Recently accepted',
            notificationType: 0,
            notificationTime: new Date(Date.now() - 65 * 60000).toISOString(),
            deliveryStatus: status ?? 'ACCEPTED',
          })),
        },
      });
    });
    await page.goto('/hr/hr-notification?tab=attendanceLeave&deliveryStatus=PENDING');
    const panel = page.getByRole('tabpanel');
    const history = panel.getByRole('list', { name: 'Delivery History' });
    await expect(history).toContainText('Waiting 1');
    expect(reads).toEqual(['PENDING|0|10|NotificationTime asc']);
    await expect(history).toContainText('1 h 5 min');
    await panel.getByRole('button', { name: 'Go to page 2' }).click();
    await expect(history).toContainText('Waiting 11');
    expect(reads.at(-1)).toBe('PENDING|10|10|NotificationTime asc');
    await page.reload();
    await expect(history).toContainText('Waiting 11');
    drained = true;
    await panel.getByRole('button', { name: 'Refresh', exact: true }).click();
    await expect(panel).toContainText('No records remain on this page.');
    await panel.getByRole('button', { name: 'First page' }).click();
    await expect(panel).toContainText('No deliveries match this status.');
    await panel.getByRole('button', { name: 'Clear filter' }).click();
    await expect(history).toContainText('Recently accepted');
    expect(reads.at(-1)).toBe('|0|10|NotificationTime desc, Id desc');
    await panel.getByRole('combobox', { name: 'Delivery status' }).click();
    await page.getByRole('option', { name: 'Failed' }).click();
    await expect(panel).toContainText('Access is restricted');
    await expect(panel).not.toContainText('Recently accepted');
    await page.goBack();
    await expect(history).toContainText('Recently accepted');
  });

  test('attendance email requires confirmation and distinguishes acceptance from receipt', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const rule = { employeeAttendanceStatusType: 0, notificationMethods: [0] };
    let enabled = false;
    let attempts = 0;
    const refreshed = Promise.withResolvers<void>();
    await page.route('**/api/attendance/automated-notifications**', async (route) => {
      const request = route.request();
      if (enabled && request.method() === 'GET') await refreshed.promise;
      if (request.method() === 'POST') {
        expect(request.postDataJSON()).toEqual(rule);
        attempts += 1;
        if (attempts === 1) return route.fulfill({ status: 409, json: {} });
        enabled = true;
        return route.fulfill({ status: 201, json: { id: 'rule', ...rule } });
      }
      if (request.method() === 'DELETE') {
        expect(request.url()).toMatch(/automated-notifications\/rule$/);
        enabled = false;
        return route.fulfill({ status: 204 });
      }
      return route.fulfill({
        json: { totalCount: Number(enabled), items: enabled ? [{ id: 'rule', ...rule }] : [] },
      });
    });
    await page.route('**/api/attendance/notifications?*', (route) =>
      route.fulfill({
        json: {
          totalCount: 1,
          items: [
            {
              id: 'n1',
              notificationType: 0,
              receiverName: 'Morgan Silva',
              deliveryStatus: 'ACCEPTED',
              isDelivered: true,
              notificationTime: '2026-12-16T11:00:00Z',
              attendanceDate: '2026-12-15',
            },
          ],
        },
      })
    );
    await page.goto('/hr/hr-notification?tab=attendanceLeave');
    const panel = page.getByRole('tabpanel');
    await expect(panel).toContainText('Accepted by provider');
    await expect(panel).toContainText('15 Dec 2026');
    const enable = panel.getByRole('button', { name: 'Enable Present emails' });
    await enable.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('employee');
    expect(attempts).toBe(0);
    await dialog.getByRole('button', { name: 'Enable' }).click();
    await expect(page.getByText(/Change was not confirmed/)).toBeVisible();
    await enable.click();
    await dialog.getByRole('button', { name: 'Enable' }).click();
    const settings = panel.getByRole('list', { name: 'Attendance emails' });
    await expect(settings).toHaveAttribute('aria-busy', 'true');
    await expect(enable).toBeDisabled();
    await expect(settings).toContainText('Half day');
    refreshed.resolve();
    await panel.getByRole('button', { name: 'Disable Present emails' }).click();
    expect(enabled).toBe(true);
    await dialog.getByRole('button', { name: 'Disable' }).click();
    await expect(enable).toBeEnabled();
    expect(enabled).toBe(false);
  });

  test('device events retry only recoverable failures and interrupted pairs', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 900 });
    let retried = false;
    const event = {
      id: 'evt1',
      employeeId: 'emp1',
      employeeCode: 'EMP-37',
      integrationProvider: 'Clock',
      externalEventId: 'p1',
      attendanceDate: '2026-12-15',
      occurredAt: '2026-12-15T04:00:00Z',
      direction: 'in',
      status: 'failed',
      errorCode: 'HR:Attendance:020304',
      canRetry: true,
    };
    await page.route('**/api/hr/attendance/device-events**', (route) => {
      const request = route.request();
      if (request.method() === 'POST') {
        expect(request.url()).toMatch(/device-events\/evt1\/retry$/);
        retried = true;
        return route.fulfill({ json: { ...event, status: 'applied', canRetry: false } });
      }
      const params = new URL(request.url()).searchParams;
      expect(params.get('maxResultCount')).toBe('10');
      const items =
        params.get('status') === 'failed'
          ? [
              ...(retried ? [] : [event]),
              {
                ...event,
                id: 'evt2',
                employeeCode: 'EMP-48',
                externalEventId: 'p2',
                errorCode: 'HR:Attendance:020320',
                canRetry: false,
              },
            ]
          : [
              {
                ...event,
                status: 'pending',
                canRetry: params.get('status') === 'pending' && !retried,
              },
            ];
      return route.fulfill({ json: { totalCount: items.length, items } });
    });
    await page.goto('/hr/biometric-attendance');
    await page.getByRole('button', { name: 'Review device events' }).click();
    const drawer = page.getByRole('dialog', { name: 'Device events' });
    await expect(drawer).toContainText('EMP-37');
    await expect(drawer.getByRole('button', { name: 'Retry event' })).toHaveCount(0);
    await drawer.getByRole('button', { name: 'Pending' }).click();
    await expect(drawer).toContainText('Another punch is available.');
    const retry = drawer.getByRole('button', { name: 'Retry event for EMP-37, Clock event p1' });
    await retry.click();
    await page.getByRole('button', { name: 'Retry', exact: true }).click();
    await expect(drawer).not.toContainText('Another punch is available.');
    expect(retried).toBe(true);
    retried = false;
    await drawer.getByRole('button', { name: 'Failed' }).click();
    await expect(drawer).toContainText('EMP-48');
    await retry.click();
    expect(retried).toBe(false);
    await page
      .getByRole('dialog')
      .filter({ hasText: /Retry this event/ })
      .getByRole('button', { name: 'Retry', exact: true })
      .click();
    await expect(drawer).toContainText('EMP-48');
    await expect(drawer).not.toContainText('EMP-37');
    await expect(drawer.getByRole('button', { name: 'Retry event' })).toHaveCount(0);
    expect(retried).toBe(true);
  });

  test('invitation history supports editing the introduction and recovering a rejected save', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    let introduction = 'Welcome';
    let writes = 0;
    await page.route('**/api/hr/notifications/invitation-introduction', (route) => {
      if (route.request().method() === 'PUT') {
        writes += 1;
        if (writes === 1) return route.fulfill({ status: 409, json: {} });
        ({ introduction } = route.request().postDataJSON());
      }
      return route.fulfill({ json: { introduction } });
    });
    await page.goto('/hr/hr-notification?tab=employee');
    await page.getByRole('button', { name: 'Edit introduction' }).click();
    const field = page.getByRole('textbox', { name: 'School introduction' });
    await expect(field).toHaveValue('Welcome');
    const submit = page.getByRole('button', { name: 'Submit', exact: true });
    await field.fill('Visit https://example.test');
    await expect(submit).toBeDisabled();
    await field.fill('Welcome to our school.');
    await submit.click();
    await expect(page.getByText(/Save was not confirmed/)).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await expect(field).toHaveValue('Welcome to our school.');
    expect(writes).toBe(1);
    await submit.click();
    await expect(page.getByRole('tabpanel')).toContainText('Welcome to our school.');
    expect(writes).toBe(2);
  });

  test('attendance notification bookmarks open school history and recover from a failed read', async ({
    page,
  }) => {
    let requests = 0;
    await page.route('**/api/attendance/notifications?*', (route) => {
      expect(route.request().method()).toBe('GET');
      requests += 1;
      if (requests === 1) return route.fulfill({ status: 503, json: {} });
      return route.fulfill({
        json: {
          totalCount: 1,
          items: [
            {
              id: 'delivery-1',
              receiverName: 'Morgan Silva',
              receiverRole: 'Teacher',
              notificationType: 1,
              notificationTime: '2026-12-16T11:00:00Z',
              isDelivered: false,
            },
          ],
        },
      });
    });
    await page.goto('/hr/attendance-notification');
    await expect(page).toHaveURL(/\/hr\/hr-notification\?tab=attendanceLeave$/);
    await expect(page.getByRole('tab', { name: 'Attendance' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    const panel = page.getByRole('tabpanel');
    await panel.getByRole('button', { name: 'Retry' }).click();
    const history = panel.getByRole('list', { name: 'Delivery History' });
    await expect(history).toContainText('Morgan Silva');
    await expect(history).toContainText('Half day');
    await expect(history).toContainText('Unconfirmed');
    expect(requests).toBe(2);
  });

  test('staff attendance history exports every dated row in the selected period', async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date('2026-12-13T16:00:00Z'));
    const rows = Array.from({ length: 12 }, (_, index) => ({
      date: `2026-12-${String(index + 1).padStart(2, '0')}`,
      day: 'Workday',
      inTime: '09:00',
      outTime: '17:00',
      hoursWorked: '08:00',
      status: 0,
      description: `Attendance record ${index + 1}`,
    }));
    const requestPageSizes: number[] = [];
    let truncateResponse = false;
    await page.route(`**/api/employees/${employee.id}`, (route) =>
      route.fulfill({ json: employee })
    );
    await page.route('**/api/attendance-tracking/employee-wise?*', (route) => {
      const query = new URL(route.request().url()).searchParams;
      const pageNumber = Number(query.get('page'));
      const pageSize = Number(query.get('pageSize'));
      requestPageSizes.push(pageSize);
      return route.fulfill({
        json: {
          items: rows.slice(
            (pageNumber - 1) * pageSize,
            truncateResponse ? 10 : pageNumber * pageSize
          ),
          totalCount: rows.length,
          attendanceSummary: { present: rows.length },
        },
      });
    });

    await page.goto(`/hr/employee?employee=${employee.id}&tab=attendance`);
    await expect(page.getByText('Attendance record 1', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const completed = page.waitForEvent('download');
    await page.getByRole('menuitem', { name: 'Excel', exact: true }).click();
    const document = XLSX.readFile((await (await completed).path())!);
    const cells = XLSX.utils
      .sheet_to_json<string[]>(document.Sheets[document.SheetNames[0]], { header: 1 })
      .flat();
    expect(cells.filter((cell) => /^Attendance record \d+$/.test(cell))).toHaveLength(rows.length);
    expect(requestPageSizes).toEqual([91]);

    truncateResponse = true;
    await page.reload();
    await expect(page.getByText(/Some attendance records are missing/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Export', exact: true })).toHaveCount(0);
  });

  test('failed leave details can be retried in the same dialog @accessibility', async ({
    page,
  }) => {
    const request = {
      id: 'hr-ui-leave',
      employeeName: 'Leave Reviewer',
      employeeCode: 'STAFF-01',
      paidType: 'Paid',
      startDate: '2026-11-20',
      endDate: '2026-11-20',
      totalDays: 0.5,
      status: 'Pending',
    };
    await page.route(/\/api\/leave-management\?/, (route) =>
      route.fulfill({ json: { items: [request], totalCount: 1 } })
    );
    let attempts = 0;
    await page.route('**/api/leave-management/hr-ui-leave', (route) => {
      attempts += 1;
      return attempts === 1
        ? route.fulfill({ status: 503, json: { error: { message: 'Unavailable' } } })
        : route.fulfill({ json: { ...request, halfDay: true, description: 'Verified reason' } });
    });

    await page.goto('/hr/leave-center?tab=my-requests');
    const row = page.getByRole('row', { name: /Leave Reviewer/ });
    await row.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'View' }).click();

    const dialog = page.getByRole('dialog', { name: 'View Leave Request' });
    await expect(dialog.getByText('Unable to load leave request details.')).toBeVisible({
      timeout: 5000,
    });
    await expect(dialog.getByText('Full day', { exact: true })).toHaveCount(0);
    const retry = dialog.getByRole('button', { name: 'Retry' });
    await retry.focus();
    await retry.press('Enter');
    await expect(dialog.getByText('Verified reason')).toBeVisible();
    await expect(dialog.getByText('Half day (session unspecified)', { exact: true })).toBeVisible();
    expect(attempts).toBe(2);
    await page.setViewportSize({ width: 390, height: 844 });
    await noOverflow(page);
  });

  for (const screen of [
    {
      route: '/hr/setting',
      heading: 'Document Types',
      action: 'Add Document',
      table: 'hr-document-settings',
    },
    {
      route: '/hr/attendance-setting/shiftManagement',
      heading: 'Work Shifts',
      action: 'Create work shift',
      table: 'hr-attendance-shift-management',
    },
  ]) {
    test(`${screen.heading} empty action supports keyboard @accessibility`, async ({ page }) => {
      await page.goto(screen.route);
      await expect(page.getByRole('heading', { name: screen.heading, exact: true })).toBeVisible();
      const action = page
        .getByTestId(screen.table)
        .getByRole('button', { name: screen.action, exact: true });
      await expect(action).toBeVisible();
      await action.focus();
      await action.press('Enter');
      await expect(page.getByRole('dialog')).toBeVisible();
      await expect(page.getByRole('dialog').locator('form')).toHaveCount(1);
      await noOverflow(page);
    });
  }

  test('populated shifts scroll inside the table @visual', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 700 });
    const shifts = Array.from({ length: 25 }, (_, index) => ({
      id: `shift-${index}`,
      shiftName: `Morning shift ${index + 1}`,
      startTime: '08:00:00',
      endTime: '14:00:00',
    }));
    await page.route('**/api/hr/work-shifts?**', (route) => {
      const params = new URL(route.request().url()).searchParams;
      const start = Number(params.get('skipCount') ?? 0);
      const size = Number(params.get('maxResultCount') ?? 20);
      return route.fulfill({
        json: { items: shifts.slice(start, start + size), totalCount: shifts.length },
      });
    });
    await page.goto('/hr/attendance-setting/shiftManagement');
    await expect(page.getByText('Morning shift 1', { exact: true })).toBeVisible();
    const table = page.getByTestId('hr-attendance-shift-management');
    const bounds = await table.boundingBox();
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(700);
    const action = page.getByRole('button', { name: 'Create work shift', exact: true });
    await expect(action).toHaveCount(1);
    expect(Math.round((await action.boundingBox())!.height)).toBe(30);
    const tableViewport = table.locator('.MuiTableContainer-root .simplebar-content-wrapper');
    const heights = await tableViewport.evaluate((element) => ({
      content: element.scrollHeight,
      viewport: element.clientHeight,
    }));
    expect(heights.content).toBeGreaterThan(heights.viewport);
    await tableViewport.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
    await expect
      .poll(() => tableViewport.evaluate((element) => element.scrollTop))
      .toBeGreaterThan(0);
    await expect(action).toBeInViewport();
    await noOverflow(page);
  });

  test('dark mode keeps notification tabs contained and labelled @accessibility', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      localStorage.setItem('theme-mode', 'dark');
      localStorage.setItem('app-settings', JSON.stringify({ colorScheme: 'dark' }));
    });
    await page.goto('/hr/hr-notification');
    await expect(page.locator('html')).toHaveAttribute('data-mui-color-scheme', 'dark');
    await expect(page.getByRole('tablist', { name: 'Notification settings' })).toBeVisible();
    await page.getByRole('tab', { name: 'Attendance' }).click();
    await expect(page).toHaveURL(/tab=attendanceLeave/);
    await expect(page.getByRole('tab', { name: 'Attendance' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    await noOverflow(page);
  });

  for (const width of [1280, 1440]) {
    for (const [route, label] of [
      ['attendance', 'Integration'],
      ['assignments', 'Payroll Policy'],
      ['leave-approvals', 'Total Days'],
    ]) {
      test(`${route} keeps ${label} clear of pinned controls at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(`/hr/${route}`);
        const heading = page.getByRole('columnheader').filter({ hasText: label });
        await expect(heading).toBeVisible();
        await expect
          .poll(() =>
            heading.evaluate((cell) => {
              const rect = cell.getBoundingClientRect();
              const hit = document.elementFromPoint(rect.right - 5, rect.top + rect.height / 2);
              return cell.contains(hit);
            })
          )
          .toBe(true);
        await noOverflow(page);
      });
    }

    test(`desktop directory layout and filter recovery at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/hr/employee');
      const main = page.getByRole('main');
      const filters = main.getByTestId('hr-employee-list-filters');
      const table = main.getByTestId('employee-table');
      const header = main.locator('[data-layout="inline"]').filter({
        has: page.getByRole('heading', { name: 'Staff Directory', exact: true }),
      });
      await expect(header.getByText('Staff Directory', { exact: true })).toHaveCount(1);
      await expect(table.getByText('No staff in the directory yet.')).toBeVisible();
      const filterBox = await filters.boundingBox();
      const tableBox = await table.boundingBox();
      expect(filterBox!.height).toBeLessThan(64);
      expect(tableBox!.y - filterBox!.y - filterBox!.height).toBeCloseTo(8, 0);
      await filters.getByRole('combobox').last().click();
      await page.getByRole('option').nth(1).click();
      await table.getByRole('button', { name: 'Clear filters' }).click();
      await expect(filters.getByText('All Statuses')).toBeVisible();
      await expect(table.getByText('No staff in the directory yet.')).toBeVisible();
      await noOverflow(page);
    });
  }

  for (const width of [390, 768, 1440]) {
    test(`HR workspaces fit ${width}px @visual`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      for (const screen of [
        { route: '/hr/employee', heading: 'Staff Directory' },
        { route: '/hr/setting', heading: 'Document Types' },
        { route: '/hr/attendance-setting/shiftManagement', heading: 'Work Shifts' },
        { route: '/hr/attendance-tracking', heading: 'Attendance Register' },
        { route: '/hr/hr-notification', heading: 'Notification' },
      ]) {
        await page.goto(screen.route);
        await expect(
          page.getByRole('heading', { name: screen.heading, exact: true }).first()
        ).toBeVisible();
        await expect(page.getByRole('main').getByText('HR/Staff', { exact: true })).toHaveCount(0);
        await noOverflow(page);
        await page.screenshot({
          animations: 'disabled',
          path: testInfo.outputPath(`${screen.heading.replaceAll(' ', '-')}-${width}.png`),
        });
      }
    });
  }
});
