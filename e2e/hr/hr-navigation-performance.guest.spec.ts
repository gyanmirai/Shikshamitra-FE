/* eslint-disable import/no-extraneous-dependencies */
import { readFile } from 'node:fs/promises';
import { test, expect, type Page } from '@playwright/test';

const user = 'navigation-reviewer';
const tenant = 'navigation-school';
const role = 'operator';
const permissions = [
  'ShikshaMitra.Module.HR',
  'ShikshaMitra.Module.HR.Dashboard',
  'HR.Dashboard.View',
  'ShikshaMitra.Module.HR.Reports',
  'HR.Reports.View',
  'HR.Reports.Build',
  'HR.Employee.EmployeeList.View',
];

async function mockWorkspace(page: Page, catalogueDelay = 0, grantedPermissions = permissions) {
  const requests: string[] = [];
  await page.addInitScript(() => localStorage.setItem('onboarding_completed', 'true'));
  await page.route('**/api/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    requests.push(pathname);
    let body: unknown = { items: [], totalCount: 0 };
    if (pathname.endsWith('/auth/session'))
      body = {
        accessToken: 'local-navigation-fixture',
        expires: '2099-01-01T00:00:00Z',
        profile: { sub: user, tenantid: tenant, name: 'Navigation Reviewer', role },
      };
    else if (pathname.endsWith('/host/session-context'))
      body = {
        permissions: grantedPermissions.map((name) => ({ name, isGranted: true })),
        accountMode: 'tenant',
        tenantId: tenant,
        setupCompleted: true,
        canManageSetup: false,
        canViewTenants: false,
        canCreateTenants: false,
        canUpdateTenants: false,
        canManageTenantStatus: false,
      };
    else if (pathname.endsWith('/abp/application-configuration'))
      body = {
        currentUser: { isAuthenticated: true, id: user, userName: user, roles: [role] },
        auth: { grantedPolicies: Object.fromEntries(grantedPermissions.map((name) => [name, true])) },
      };
    else if (pathname.includes('user-scope-hierarchy'))
      body = { userId: user, isAdmin: true, accessibleHierarchy: [] };
    else if (pathname.endsWith('/me/preferences'))
      body = { toast: { position: 'bottom-end', displayTimeMs: 5000, buttonMode: 'ok-and-cancel' } };
    else if (pathname.endsWith('/payroll/pf-rules/coverage'))
      body = { hasSchoolWideScope: true, history: [] };
    else if (pathname.endsWith('/hr/school-cpd/access'))
      body = {
        own: false,
        setup: grantedPermissions.includes('HR.PerformanceManagement.Pilot.CpdSetup'),
        record: grantedPermissions.includes('HR.PerformanceManagement.Pilot.CpdRecord'),
        review: false,
        report: false,
      };
    else if (pathname.endsWith('/hr/school-cpd/periods')) body = [];
    else if (pathname.endsWith('/hr/reports/catalogue')) {
      await new Promise((resolve) => setTimeout(resolve, catalogueDelay));
      body = [
        {
          id: 'employees',
          label: 'Staff',
          category: 'Staff',
          fields: [],
          layouts: ['detail'],
          parameters: [],
          requiredParameters: [],
          summaryFunctions: [],
        },
      ];
    } else if (pathname.endsWith('/hr/reports/workspace-options')) {
      body = {
        staff: [],
        staffGroups: [],
        departments: [],
        academicYears: [],
        sections: [],
        cycles: [],
      };
    } else if (pathname.endsWith('/hr/reports/library'))
      body = [
        {
          id: 'staff-list',
          name: 'Staff list',
          description: 'Staff in your scope',
          category: 'Staff',
          isBuiltIn: true,
          visibility: 'organization',
          status: 'Published',
          revision: 1,
          publishedRevision: 1,
          canEdit: false,
          definition: {
            version: 2,
            dataSource: 'employees',
            layout: 'detail',
            columns: [],
            filters: { match: 'all', conditions: [], groups: [] },
            sorts: [],
            groups: [],
            summaries: [],
            parameters: [],
            defaultPeriod: 'thisMonth',
            dateField: '',
            paperSize: 'A4',
            orientation: 'portrait',
          },
        },
      ];
    else if (pathname.endsWith('/hr/reports/runs/query')) body = { items: [], hasMore: false };
    else if (pathname.endsWith('/hr/reports/runs/run-1'))
      body = {
        id: 'run-1',
        name: 'Captured staff list',
        templateId: 'staff-list',
        revision: 1,
        dataSource: 'employees',
        status: 'Queued',
        capturedAt: '2026-10-20T05:00:00Z',
        expiresAt: '2026-10-27T05:00:00Z',
        rowCount: 0,
        isExpired: false,
        parameters: { period: 'thisMonth', employeeIds: [], departments: [], includeDrafts: false },
        columns: [],
        totals: {},
        warnings: [],
        excelReady: false,
        pdfReady: false,
        excelStatus: '',
        pdfStatus: '',
      };
    else if (pathname.endsWith('/hr/dashboard/overview'))
      body = {
        date: '2026-10-20',
        asOfDate: '2026-10-20',
        generatedAt: '2026-10-20T05:00:00Z',
        scopeLabel: 'Staff in your assigned scope',
        capabilities: {},
        workforceState: 'Available',
        leaveState: 'Forbidden',
        attendanceState: 'Forbidden',
        payrollState: 'Forbidden',
        onboardingState: 'Forbidden',
        appraisalState: 'Forbidden',
        workforce: { activeStaff: 33, teaching: 20, nonTeaching: 13, joinedThisMonth: 1 },
      };
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
  });
  return requests;
}

const workflowPermissions = [
  'ShikshaMitra.Module.HR',
  'ShikshaMitra.Module.HR.Payroll',
  'ShikshaMitra.Module.HR.Payroll.Settings',
  'HR.PayrollManagement.RunPayroll.View',
  'HR.PayrollManagement.RunPayroll.ManageWorkflow',
];

const approvalPath = '/hr/payroll/setting/approval-workflow';
const approvalSettings = '/api/payroll/run/approval-settings';
const secondaryReads = [
  '/api/institute-setup/school-identity/branding/logo',
  '/api/app/academic-year',
  '/api/app/user-scope/user-scope-hierarchy',
  '/api/communication/notifications/me/unread-count',
];

[
  ['earning-component', 'EarningComponents', 'earning-components'],
  ['deduction-component', 'DeductionComponents', 'deduction-components'],
  ['pf', 'PfRule', 'pf-rules'],
].forEach(([path, permission, resource]) => {
  test(`school-wide ${resource} load once while the year is resolving`, async ({ page }) => {
    const calls = await mockWorkspace(page, 0, [
      ...workflowPermissions.slice(0, 3),
      `HR.PayrollManagement.Settings.${permission}.View`,
    ]);
    const list = `/api/payroll/${resource}`;
    const years = Promise.withResolvers<void>();
    await page.route('**/api/app/academic-year?**', async (route) => {
      await years.promise;
      await route.fulfill({
        json: {
          items: [
            { id: 'current', name: 'Current year', startDate: '2020-01-01', endDate: '2099-12-31' },
          ],
        },
      });
    });
    try {
      await page.goto(`/hr/payroll/setting/${path}`);
      await expect.poll(() => calls.includes(list)).toBe(true);
      expect(calls).toContain('/api/host/session-context');
      expect(calls.indexOf('/api/host/session-context')).toBeLessThan(calls.indexOf(list));
    } finally {
      years.resolve();
    }
    await expect(page.getByRole('combobox', { name: 'Academic Year' })).toHaveValue('Current year');
    await expect
      .poll(() => calls.includes('/api/communication/notifications/me/unread-count'))
      .toBe(true);
    expect(calls.filter((request) => request === list)).toHaveLength(1);
  });
});

test('PF rules settle independently of school identity on direct entry', async ({ page }) => {
  const calls = await mockWorkspace(page, 0, [
    ...workflowPermissions.slice(0, 3),
    'HR.PayrollManagement.Settings.PfRule.View',
  ]);
  const school = `/api/multi-tenancy/tenants/${tenant}`;
  const logo = '/api/institute-setup/school-identity/branding/logo';
  const pending = Promise.withResolvers<void>();
  const started: string[] = [];
  await Promise.all(
    [school, logo].map((path) =>
      page.route(`**${path}`, async (route) => {
        started.push(path);
        await pending.promise;
        if (path === logo) await route.fulfill({ status: 204 });
        else await route.fulfill({ json: { id: tenant, name: 'Test School' } });
      })
    )
  );
  try {
    await page.goto('/hr/payroll/setting/pf');
    await expect.poll(() => started.length).toBe(2);
    await expect(page.getByText('No PF rules configured.')).toBeVisible();
  } finally {
    pending.resolve();
  }
  await expect(page.getByRole('link', { name: 'Test School home' }).first()).toBeVisible();
  await expect.poll(() => calls.includes('/api/communication/notifications/me/unread-count')).toBe(true);
  expect(started.sort()).toEqual([logo, school]);
  expect(calls.filter((path) => path === '/api/payroll/pf-rules')).toHaveLength(1);
});

test('direct approval entry waits for verified permissions and skips the permission editor', async ({ page }) => {
  const calls = await mockWorkspace(page, 0, workflowPermissions);
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/api/host/session-context?includePermissions=true', async (route) => {
    await pending;
    await route.fallback();
  });
  await page.route(`**${approvalSettings}`, async (route) => {
    calls.push(approvalSettings);
    await route.fulfill({ json: { mode: 'Legacy', version: 1, canManage: true } });
  });
  const verification = page.waitForRequest((request) =>
    new URL(request.url()).searchParams.get('includePermissions') === 'true'
  );
  try {
    await page.goto(approvalPath, { waitUntil: 'domcontentloaded' });
    await verification;
    await expect(page.getByRole('progressbar', { name: 'Checking HR access' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Approval Process' })).toHaveCount(0);
    expect(calls).not.toContain(approvalSettings);
  } finally {
    release();
  }
  await expect(page.getByRole('heading', { name: 'Approval Process' })).toBeVisible();
  expect(calls.filter((path) => path === approvalSettings)).toHaveLength(1);
  expect(calls).not.toContain('/api/permission-management/permissions');
});

test('direct approval entry prioritizes settings and restores the header on failure', async ({ page }) => {
  const scopeRequest = page.waitForRequest('**/api/app/user-scope/user-scope-hierarchy?*');
  const calls = await mockWorkspace(page, 0, workflowPermissions);
  let attempts = 0;
  await page.route(`**${approvalSettings}`, async (route) => {
    calls.push(approvalSettings);
    attempts += 1;
    if (attempts === 1) await route.fulfill({ status: 503, json: {} });
    else await route.fulfill({ json: { mode: 'Legacy', version: 1, canManage: true } });
  });

  await page.goto(approvalPath);
  await expect(page.getByText('Approval settings could not be loaded.')).toBeVisible();
  await expect.poll(() => secondaryReads.every((path) => calls.includes(path))).toBe(true);
  expect(new URL((await scopeRequest).url()).searchParams.get('yearsOnly')).toBe('true');
  const first = calls.indexOf(approvalSettings);
  expect(calls.slice(0, first)).toContain('/api/host/session-context');
  expect(calls.filter((path) => path === '/api/host/session-context')).toHaveLength(1);
  expect(calls).not.toContain('/api/permission-management/permissions');
  expect(calls.slice(0, first).filter((path) => secondaryReads.includes(path))).toEqual([]);
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Approval Process' })).toBeVisible();
  expect(attempts).toBe(2);
  expect(calls).not.toContain('/api/app/education-board');
});

test('direct approval entry releases the header even while settings are stalled', async ({ page }) => {
  const calls = await mockWorkspace(page, 0, workflowPermissions);
  let release!: () => void;
  const stalled = new Promise<void>((resolve) => { release = resolve; });
  await page.route(`**${approvalSettings}`, async (route) => {
    calls.push(approvalSettings);
    await stalled;
    await route.fulfill({ json: { mode: 'Legacy', version: 1, canManage: true } });
  });
  try {
    await page.goto(approvalPath);
    await expect.poll(() => calls.includes(approvalSettings)).toBe(true);
    await expect(page.getByRole('button', { name: 'Open notifications' })).toBeVisible();
    await expect.poll(() => calls.includes('/api/app/academic-year')).toBe(true);
    await expect(page.getByRole('heading', { name: 'Approval Process' })).toHaveCount(0);
    await expect(page.getByLabel('Loading approval workflow')).toContainText('Principal Approval');
    await expect(page.getByRole('radio')).toHaveCount(0);
  } finally {
    release();
  }
  await expect(page.getByRole('heading', { name: 'Approval Process' })).toBeVisible();
  expect(calls.filter((path) => path === approvalSettings)).toHaveLength(1);
});

test('direct approval entry never reads settings without the management grant', async ({ page }) => {
  const calls = await mockWorkspace(page, 0, workflowPermissions.slice(0, -1));
  await page.goto(approvalPath);
  await expect(page.getByText(/do not have access to manage the payroll approval workflow/)).toBeVisible();
  await expect.poll(() => calls.includes('/api/app/academic-year')).toBe(true);
  expect(calls).not.toContain(approvalSettings);
});

const onboardingPermission = 'HR.Employee.EmployeeOnboarding';
const onboardingView = [
  'ShikshaMitra.Module.HR',
  'ShikshaMitra.Module.HR.Employee',
  `${onboardingPermission}.View`,
];
const candidate = {
  id: 'c6f9d319-9138-43c6-94d3-c8000b8e0001',
  fullName: 'Demo Candidate',
  applicationNumber: 'APP-001',
  status: 1,
  submittedAt: '2026-12-14T05:00:00Z',
};

test('directory and onboarding grants do not authorize the other page', async ({ page }) => {
  const directory = await mockWorkspace(page, 0, [...permissions, 'ShikshaMitra.Module.HR.Employee']);
  await page.goto('/hr/employee/onboarding');
  await expect(page.getByRole('heading', { name: 'No permission' })).toBeVisible();
  expect(directory).not.toContain('/api/employee-applications');
  const onboarding = await mockWorkspace(page, 0, onboardingView);
  await page.goto('/hr/employee');
  await expect(page.getByRole('heading', { name: 'No permission' })).toBeVisible();
  expect(onboarding).not.toContain('/api/employees');
});

test('onboarding readers can clear a status with no matches and only view a candidate', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockWorkspace(page, 0, onboardingView);
  await page.route('**/api/employee-applications?*', (route) => {
    const filtered = new URL(route.request().url()).searchParams.has('status');
    return route.fulfill({
      json: filtered ? { items: [], totalCount: 0 } : { items: [candidate], totalCount: 1 },
    });
  });
  await page.route(`**/api/employee-applications/${candidate.id}`, (route) =>
    route.fulfill({ json: candidate })
  );
  await page.goto('/hr/employee/onboarding?status=8');
  await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
  await expect(page.getByText(candidate.fullName, { exact: true })).toBeVisible();
  await expect(page.getByTestId('employee-onboarding-create-invite')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Delete Demo Candidate/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'View Demo Candidate', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Applicant Resume' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^(Update|Reject|Withdraw|Delete|Finalize)$/ })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('onboarding detail retries a failed read without fetching the list or exposing actions', async ({
  page,
}) => {
  const requests = await mockWorkspace(page, 0, [
    ...onboardingView,
    `${onboardingPermission}.Edit`,
    `${onboardingPermission}.Delete`,
  ]);
  let attempts = 0;
  await page.route(`**/api/employee-applications/${candidate.id}`, (route) => {
    attempts += 1;
    return attempts === 1
      ? route.fulfill({ status: 503, json: { detail: 'Unavailable' } })
      : route.fulfill({ json: candidate });
  });
  await page.goto(`/hr/employee/onboarding?application=${candidate.id}`);
  const retry = page.getByRole('button', { name: 'Retry', exact: true });
  await expect(retry).toBeVisible();
  await expect(page.getByRole('button', { name: 'Delete', exact: true })).toHaveCount(0);
  await retry.click();
  await expect(page.getByRole('button', { name: 'Delete', exact: true })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Reject', exact: true })).toBeEnabled();
  await expect(page.getByTestId('employee-onboarding-detail-finalize')).toHaveCount(0);
  expect(attempts).toBe(2);
  expect(requests).not.toContain('/api/employee-applications');
});

test('sorted staff directory pagination only requests the active table', async ({ page }) => {
  await mockWorkspace(page, 0, [...permissions, 'ShikshaMitra.Module.HR.Employee']);
  const reads: string[] = [];
  await page.route('**/api/employees?*', (route) => {
    reads.push('directory');
    return route.fulfill({ json: { items: [{ id: 'first', fullName: 'First staff' }], totalCount: 11 } });
  });
  await page.route('**/api/hr/table-query', (route) => {
    const { offset } = route.request().postDataJSON();
    reads.push(`sorted ${offset}`);
    return route.fulfill({
      json: { items: [{ id: String(offset), fullName: `Sorted staff ${offset}` }], totalCount: 11 },
    });
  });
  await page.goto('/hr/employee');
  await expect(page.getByText(/First staff/).first()).toBeVisible();
  await page.getByRole('button', { name: 'Sort by Name', exact: true }).click();
  await expect(page.getByText(/Sorted staff 0/).first()).toBeVisible();
  await page.getByRole('button', { name: 'Go to next page' }).click();
  await expect(page.getByText(/Sorted staff 10/).first()).toBeVisible();
  expect(reads).toEqual(['directory', 'sorted 0', 'sorted 10']);
});

test('rehire opens a blank linked form from the latest exit', async ({ page }) => {
  const staff = {
    id: '6b5966c3-18dd-4c70-923a-e7ce1a6d41ec',
    fullName: 'Former Staff',
    firstName: 'Former',
    status: 2,
    statusEffectiveDate: '2025-01-01',
    hasSubsequentEmployment: false,
  };
  const requests = await mockWorkspace(page, 0, [
    ...permissions,
    'ShikshaMitra.Module.HR.Employee',
    'HR.Employee.EmployeeList.Add',
    'HR.Employee.EmployeeList.Edit',
  ]);
  await page.route('**/api/employees?*', (route) =>
    route.fulfill({ json: { items: [staff], totalCount: 1 } })
  );
  await page.route(`**/api/employees/${staff.id}`, (route) => route.fulfill({ json: staff }));
  await page.goto('/hr/employee');
  await page.getByRole('row').filter({ hasText: staff.fullName }).getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'Rehire Staff' }).click();
  await expect(page.getByText(/Start a new employment period for Former Staff/)).toBeVisible();
  await expect(page.getByRole('textbox', { name: /First Name/i })).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Rehire Staff' })).toBeVisible();
  expect(requests.some((url) => url.includes('/personal-info'))).toBe(false);
});

['templates', 'generate'].forEach((view) => {
  test(`report ${view} shows columns while the library loads`, async ({ page }) => {
    await mockWorkspace(page);
    const library = Promise.withResolvers<void>();
    await page.route('**/api/hr/reports/library**', async (route) => {
      await library.promise;
      await route.fallback();
    });
    try {
      await page.goto(`/hr/reports/${view}`);
      const table = page.getByRole('table');
      await expect(table).toHaveAttribute('aria-busy', 'true');
      await expect(table.getByRole('columnheader').filter({ hasText: 'Template' })).toBeVisible();
      await expect(page.getByText(/No (runnable|matching) templates/)).toHaveCount(0);
      await page.getByRole('textbox', { name: 'Search report templates' }).fill('Staff');
    } finally {
      library.resolve();
    }
    await expect(page.getByText('Staff list', { exact: true })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Search report templates' })).toHaveValue(
      'Staff'
    );
  });
});

test('appraisal columns precede year selection and reviews wait for a valid year', async ({
  page,
}) => {
  const api = '**/api/hr/professional-management/appraisals';
  const calls = await mockWorkspace(page, 0, [
    ...permissions,
    'HR.PerformanceManagement.Appraisal.Manage',
  ]);
  const years = Promise.withResolvers<void>();
  await page.route(`${api}/deadlines`, (route) => route.fulfill({ json: [] }));
  await page.route(`${api}/years`, async (route) => {
    await years.promise;
    await route.fulfill({
      json: [{ id: 'period', name: '2026-27', startsOn: '2026-06-01', endsOn: '2027-05-31' }],
    });
  });
  try {
    await page.goto('/hr/professional-management/appraisals');
    const table = page.getByRole('table', { name: 'Staff Appraisals table' });
    await expect(table).toHaveAttribute('aria-busy', 'true');
    await expect(table.getByRole('columnheader').filter({ hasText: 'Reviewer' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'New cycle' })).toHaveCount(0);
    expect(calls.some((path) => path.endsWith('/reviews'))).toBe(false);
  } finally {
    years.resolve();
  }
  await expect(page.getByText('No appraisals are available for this academic year.')).toBeVisible();
});

test('school training columns precede periods and no records load without a period', async ({
  page,
}) => {
  const calls = await mockWorkspace(page, 0, [
    ...permissions,
    'HR.PerformanceManagement.Pilot.CpdSetup',
  ]);
  const periods = Promise.withResolvers<void>();
  await page.route('**/api/hr/school-cpd/periods**', async (route) => {
    await periods.promise;
    await route.fallback();
  });
  try {
    await page.goto('/hr/professional-management/school-cpd');
    const table = page.getByRole('table', { name: 'School CPD records table' });
    await expect(table).toHaveAttribute('aria-busy', 'true');
    await expect(table.getByRole('columnheader').filter({ hasText: 'Activity' })).toBeVisible();
    await expect(page.getByText(/Set up a reporting period/)).toHaveCount(0);
    expect(calls.some((path) => path.endsWith('/records'))).toBe(false);
  } finally {
    periods.resolve();
  }
  const table = page.getByRole('table', { name: 'School CPD records table' });
  await expect(table.getByText(/Set up a reporting period/)).toBeVisible();
  await expect(table.getByRole('columnheader').filter({ hasText: 'Activity' })).toBeVisible();
  expect(calls.some((path) => path.endsWith('/records'))).toBe(false);
});

test('template library opens without waiting for the design catalogue', async ({ page }) => {
  const requests = await mockWorkspace(page, 5000);
  await page.goto('/hr/reports/templates');
  await expect(page.getByRole('heading', { name: 'Report templates', exact: true })).toBeVisible();
  const start = Date.now();
  await expect(page.getByRole('textbox', { name: 'Search report templates' })).toBeVisible({
    timeout: 2000,
  });
  await expect(page.getByText('Staff list', { exact: true })).toBeVisible();
  expect(requests.filter((url) => url.endsWith('/catalogue'))).toHaveLength(0);
  await test
    .info()
    .attach('library-ready-ms', { body: String(Date.now() - start), contentType: 'text/plain' });
});

test('history deep link does not wait for templates or the design catalogue', async ({ page }) => {
  const requests = await mockWorkspace(page, 5000);
  await page.goto('/hr/reports');
  await expect(page.getByRole('heading', { name: 'Reports', exact: true })).toBeVisible();
  await expect(page.getByTestId('hr-generated-report-history')).toBeVisible();
  await expect
    .poll(() => requests.some((url) => url.endsWith('/hr/reports/runs/query')))
    .toBe(true);
  expect(requests.filter((url) => /\/(library|catalogue)$/.test(url))).toHaveLength(0);
});

async function openHistoryForExport(page: Page, destination: 'blob' | 'stream') {
  await mockWorkspace(page);
  // Headless Chromium exposes the native picker but cancels it before the export starts.
  if (destination === 'blob') {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'showSaveFilePicker', { value: undefined });
    });
  }
  await page.route('**/api/hr/reports/runs/query', (route) =>
    route.fulfill({
      json: {
        items: [{
          id: 'run-1',
          name: 'Captured staff list',
          status: 'Completed',
          capturedAt: '2026-10-20T05:00:00Z',
          rowCount: 25001,
          parameters: { timeZone: 'Asia/Kolkata' },
        }],
        hasMore: false,
      },
    })
  );
  await page.route('**/api/hr/table-exports', (route) =>
    route.fulfill({ json: { id: 'export-1', name: 'Reports', status: 'Completed' } })
  );
  await page.goto('/hr/reports');
  await expect(page.getByRole('link', { name: 'Open report Captured staff list' })).toBeVisible();
}

async function exportExcel(page: Page) {
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Excel' }).click();
}

test('HR table export downloads the complete binary file without a second text read', async ({ page }) => {
  await page.addInitScript(() => {
    const fetchRequest = window.fetch;
    window.fetch = (input, init) => {
      if (input instanceof Request && input.url.endsWith('/hr/table-exports/export-1/download')) {
        document.documentElement.dataset.exportCache = input.cache;
      }
      return fetchRequest(input, init);
    };
    const readText = Response.prototype.text;
    Response.prototype.text = async function readResponseText() {
      const text = await readText.call(this);
      if (this.url.endsWith('/hr/table-exports/export-1/download')) {
        document.documentElement.dataset.exportTextLength = String(text.length);
      }
      return text;
    };
  });
  const bytes = Buffer.alloc(4 * 1024 * 1024, 0xff);
  await openHistoryForExport(page, 'blob');
  await page.route('**/api/hr/table-exports/export-1/download', (route) =>
    route.fulfill({
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      body: bytes,
    })
  );
  const completed = page.waitForEvent('download');
  await exportExcel(page);
  const file = await completed;
  expect(file.suggestedFilename()).toBe('Reports.xlsx');
  expect((await readFile(await file.path())).equals(bytes)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.dataset.exportCache)).toBe('no-store');
  expect(await page.evaluate(() => document.documentElement.dataset.exportTextLength)).toBeUndefined();
});

test('Excel export streams the complete workbook into the selected file', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'showSaveFilePicker', {
      value: async ({ suggestedName }: { suggestedName: string }) => ({
        createWritable: async () => {
          const bytes: number[] = [];
          return new WritableStream<Uint8Array>({
            write(chunk) {
              bytes.push(...chunk);
            },
            close() {
              document.documentElement.dataset.savedName = suggestedName;
              document.documentElement.dataset.savedBytes = bytes.join(',');
            },
          });
        },
      }),
    });
  });
  const bytes = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00, 0xff, 0x80, 0x0a]);
  await openHistoryForExport(page, 'stream');
  await page.route('**/api/hr/table-exports/export-1/download', (route) =>
    route.fulfill({
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      body: bytes,
    })
  );
  await exportExcel(page);
  const documentRoot = page.locator('html');
  await expect(documentRoot).toHaveAttribute('data-saved-name', 'hr-generated-report-history.xlsx');
  await expect(documentRoot).toHaveAttribute('data-saved-bytes', bytes.join(','));
});

test('Cancel export unlocks the table while a completed file is still in transit', async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  const downloads: string[] = [];
  page.on('download', (file) => downloads.push(file.suggestedFilename()));
  await openHistoryForExport(page, 'blob');
  await page.route('**/api/hr/table-exports/export-1/download', async (route) => {
    await held;
    await route.fulfill({ contentType: 'application/octet-stream', body: 'cancelled' });
  });
  const requested = page.waitForRequest('**/api/hr/table-exports/export-1/download');
  try {
    await exportExcel(page);
    await requested;
    await page.getByRole('button', { name: 'Cancel export' }).click();
    await expect(page.getByRole('button', { name: 'Export', exact: true })).toBeEnabled({
      timeout: 3000,
    });
  } finally {
    release();
  }
  expect(downloads).toEqual([]);
});

test('the bell defers both counters and opens its inbox while the page is loading', async ({ page }) => {
  const calls = await mockWorkspace(page, 0, [...permissions, 'HR.PerformanceManagement.Appraisal.Self']);
  const count = '/api/communication/notifications/me/unread-count';
  const deadlines = '/api/hr/professional-management/appraisals/deadlines';
  let releasePage!: () => void;
  let releaseBell!: () => void;
  const pendingPage = new Promise<void>((resolve) => { releasePage = resolve; });
  const pendingBell = new Promise<void>((resolve) => { releaseBell = resolve; });
  const loading = page.waitForRequest('**/api/hr/dashboard/overview**');
  await page.route('**/api/hr/dashboard/overview**', async (route) => {
    await pendingPage;
    await route.fallback();
  });
  await Promise.all([count, deadlines].map((path) =>
    page.route(`**${path}`, async (route) => {
      calls.push(path);
      await pendingBell;
      await route.fulfill({ status: 503, json: {} });
    })
  ));
  try {
    await page.goto('/hr/dashboard');
    await loading;
    const bell = page.getByRole('button', { name: 'Open notifications' });
    await expect(bell).toBeVisible();
    expect(calls).not.toContain(count);
    expect(calls).not.toContain(deadlines);
    await bell.click();
    await expect(page.getByRole('dialog', { name: 'Notifications' })).toBeVisible();
    await expect(page.getByText('You have no notifications yet.')).toBeVisible();
    await expect.poll(() => calls.includes(count) && calls.includes(deadlines)).toBe(true);
    await page.getByRole('button', { name: 'Close notifications' }).click();
    releasePage();
    await expect(page.getByRole('button', { name: 'Refresh HR dashboard' })).toBeEnabled();
    expect(calls.filter((path) => path === count)).toHaveLength(1);
    expect(calls.filter((path) => path === deadlines)).toHaveLength(1);
  } finally {
    releasePage();
    releaseBell();
  }
});

test('HR and Reports stay in the application shell during repeat navigation', async ({ page }) => {
  await mockWorkspace(page);
  await page.goto('/hr/dashboard');
  await expect(page.getByRole('heading', { name: 'HR Dashboard', exact: true })).toBeVisible();
  const documentStart = await page.evaluate(() => performance.timeOrigin);
  const reporting = page.getByRole('button', { name: 'Reporting', exact: true });
  await expect(reporting).toBeVisible();
  if ((await reporting.getAttribute('aria-expanded')) === 'false') await reporting.click();
  await page.getByRole('link', { name: 'Reports', exact: true }).click();
  await expect(page.getByTestId('hr-generated-report-history')).toBeVisible();
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'HR Dashboard', exact: true })).toBeVisible();
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentStart);
  await page.getByRole('button', { name: 'Refresh HR dashboard' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Dashboard refreshed.' })).toBeVisible();
});

test('generation loads the template, catalogue and options when needed', async ({ page }) => {
  const requests = await mockWorkspace(page);
  await page.goto('/hr/reports/generate/staff-list');
  await expect(page.getByRole('button', { name: 'Generate report', exact: true })).toBeVisible();
  await expect.poll(() => requests.some((url) => url.endsWith('/workspace-options'))).toBe(true);
  expect(requests.filter((url) => url.endsWith('/catalogue'))).toHaveLength(1);
  expect(requests.filter((url) => url.endsWith('/library'))).toHaveLength(1);
});

test('captured result deep link loads independently of templates and catalogue', async ({
  page,
}) => {
  const requests = await mockWorkspace(page, 5000);
  await page.goto('/hr/reports/runs/run-1');
  await expect(page.getByText('Captured staff list', { exact: true })).toBeVisible();
  await expect(page.getByText('Queued', { exact: true })).toBeVisible();
  expect(requests.filter((url) => /\/(library|catalogue)$/.test(url))).toHaveLength(0);
});

test('returning to a captured page checks current access before showing previous staff rows', async ({ page }) => {
  await mockWorkspace(page);
  await page.route('**/api/hr/reports/runs/run-1', (route) =>
    route.fulfill({
      json: {
        id: 'run-1',
        name: 'Captured staff list',
        templateId: 'staff-list',
        status: 'Completed',
        capturedAt: '2026-10-20T05:00:00Z',
        rowCount: 11,
        parameters: { employeeIds: [], departments: [], timeZone: 'Asia/Kolkata' },
        columns: [{ id: 'employeeName', label: 'Staff', type: 'string' }],
        totals: { staffCount: 11 },
        warnings: [],
      },
    })
  );
  const visited: number[] = [];
  await page.route('**/api/hr/reports/runs/run-1/rows/query', (route) => {
    const { page: requested } = route.request().postDataJSON();
    visited.push(requested);
    if (visited.length > 2) {
      return route.fulfill({ status: 403, json: { detail: 'Report access changed.' } });
    }
    const rows = Array.from({ length: requested === 1 ? 10 : 1 }, (_, index) => ({
      employeeName: `Staff ${(requested - 1) * 10 + index + 1}`,
    }));
    return route.fulfill({ json: { rows, totalCount: 11, page: requested, pageSize: 10 } });
  });
  await page.goto('/hr/reports/runs/run-1?pageSize=10');
  await expect(page.getByText('Staff 1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Go to next page' }).click();
  await expect(page.getByText('Staff 11', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Go to previous page' }).click();
  await expect.poll(() => visited, { timeout: 4000 }).toEqual([1, 2, 1]);
  await expect(page.getByRole('alert').filter({ hasText: /access/ })).toBeVisible();
  await expect(page.getByText('Staff 1', { exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Captured report totals')).toHaveCount(0);
});

['CpdSetup', 'CpdRecord'].forEach((action) => {
  test(`Performance overview takes a ${action}-only coordinator to School CPD`, async ({ page }) => {
    await mockWorkspace(page, 0, [
      'ShikshaMitra.Module.HR',
      `HR.PerformanceManagement.Pilot.${action}`,
    ]);

    await page.goto('/hr/professional-management/overview');
    await expect(page).toHaveURL(/\/hr\/professional-management\/school-cpd\/?$/, {
      timeout: 15000,
    });
    await expect(page.getByRole('heading', { name: 'School CPD', exact: true })).toBeVisible();
  });
});
