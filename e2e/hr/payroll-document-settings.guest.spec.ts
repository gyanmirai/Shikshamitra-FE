/* eslint-disable import/no-extraneous-dependencies, no-restricted-syntax */
import { test, expect, type Page } from '@playwright/test';

const settingsPath = '/hr/payroll/setting/payslip-statement-settings';
const payslipsPath = '/hr/payroll/payslip-generation';
const statementsPath = '/hr/payroll/employee-statements';
const registerPath = '/hr/payroll/school-payroll-register';
const emailLabel = 'Email each employee after payroll finalization';

async function mockPayrollDocuments(page: Page, { canEdit = true, canViewReports = false, tds = false } = {}) {
  const year = { id: '11111111-1111-1111-1111-111111111111', name: '2026-2027' };
  let settings = {
    schoolName: 'Institute Setup School',
    schoolAddress: 'School Road, Ahmedabad',
    automaticEmail: false,
    concurrencyStamp: 'version-1',
    idempotencyKey: 'previous-request',
  };
  const writes: Record<string, unknown>[] = [];
  await page.addInitScript((academicYear) => {
    localStorage.setItem(
      'persist:root',
      JSON.stringify({
        globalState: JSON.stringify({
          currentYear: academicYear,
          currentBoard: {},
          currentMedium: {},
        }),
        _persist: JSON.stringify({ version: -1, rehydrated: true }),
      })
    );
    localStorage.setItem('onboarding_completed', 'true');
  }, year);
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    let body: unknown = { items: [], totalCount: 0 };
    if (url.pathname.endsWith('/auth/session'))
      body = {
        accessToken: 'synthetic-document-reviewer',
        expires: '2099-01-01T00:00:00Z',
        profile: { sub: 'document-reviewer', name: 'Document Reviewer', role: 'admin' },
      };
    else if (url.pathname.endsWith('/host/session-context'))
      body = {
        accountMode: 'tenant',
        tenantId: year.id,
        setupCompleted: true,
        canManageSetup: false,
        canViewTenants: false,
        canCreateTenants: false,
        canUpdateTenants: false,
        canManageTenantStatus: false,
      };
    else if (url.pathname.includes('permission-management'))
      body = {
        groups: [
          {
            name: 'Payslip & statement settings test',
            permissions: [
              'ShikshaMitra.Module.HR',
              'ShikshaMitra.Module.HR.Payroll',
              'ShikshaMitra.Module.HR.Payroll.Settings',
              'HR.PayrollManagement.Overview.View',
              ...(tds ? ['HR.PayrollManagement.Settings.Tds'] : []),
              'HR.PayrollManagement.GenerateSalarySlip.View',
              'ShikshaMitra.Module.InstituteSetup',
              'InstituteSetup.SchoolIdentity.View',
              ...(canEdit ? ['HR.PayrollManagement.GenerateSalarySlip.Add'] : []),
              ...(canViewReports ? ['HR.Reports.View'] : []),
            ].map((name) => ({ name, isGranted: true })),
          },
        ],
      };
    else if (url.pathname.includes('academic-year')) body = { items: [year], totalCount: 1 };
    else if (url.pathname.includes('user-scope-hierarchy'))
      body = { isAdmin: true, accessibleHierarchy: [] };
    else if (url.pathname.endsWith('/hr/setup-readiness')) body = { isReady: true, checks: [] };
    else if (url.pathname.endsWith('/hr/reports/preview')) {
      const { dataSource, reportType, page: reportPage, pageSize, filters } = request.postDataJSON();
      body = {
        dataSource,
        reportType,
        page: reportPage,
        pageSize,
        normalizedFilters: filters,
        totalCount: 0,
        columns: [],
        rows: [],
      };
    }
    else if (url.pathname.endsWith('/payroll/payslip-settings')) {
      if (request.method() === 'PUT') {
        const submitted = request.postDataJSON();
        writes.push(submitted);
        settings = { ...settings, ...submitted, concurrencyStamp: 'version-2' };
      }
      body = settings;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
  });
  return writes;
}

for (const canViewReports of [true, false]) {
  test(`TDS shows no inactive form and respects report access (${canViewReports})`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const requests: string[] = [];
    page.on('request', (request) => {
      if (/\/api\/.*employees?\b/i.test(request.url())) requests.push(request.url());
    });
    await mockPayrollDocuments(page, { tds: true, canViewReports });
    await page.goto('/hr/payroll/setting/tds');
    await expect(page.getByText('TDS', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0);
    await expect(page.getByText(/TDS setup is unavailable/)).toBeVisible();
    const link = page.getByRole('link', { name: 'Open payroll register' });
    if (canViewReports) await expect(link).toHaveAttribute('href', registerPath);
    else await expect(link).toHaveCount(0);
    expect(requests).toEqual([]);
  });
}

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
]) {
  test(`payroll document settings move, save and navigation at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const writes = await mockPayrollDocuments(page);
    await page.goto(payslipsPath);
    const settingsLink = page.getByRole('link', { name: 'Settings', exact: true });
    await expect(settingsLink).toHaveAttribute('href', settingsPath);
    await expect(page.getByRole('button', { name: 'Payslip settings', exact: true })).toHaveCount(
      0
    );
    await expect(page.getByLabel('Loading payslip', { exact: true })).toHaveCount(0);
    if (viewport.width === 1440) {
      await expect(page.getByRole('link', { name: 'Overview', exact: true })).not.toHaveClass(
        /state--active/
      );
      await expect(page.getByRole('link', { name: 'Monthly Payslips', exact: true })).toHaveClass(
        /state--active/
      );
    }
    await settingsLink.click();
    await expect(
      page.getByRole('heading', { name: 'Payslip & statement settings', exact: true })
    ).toBeVisible();
    await expect(page.getByText('Institute Setup School', { exact: true })).toBeVisible();
    await expect(page.getByLabel('School name', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Open School Identity' })).toHaveAttribute(
      'href',
      '/setting/school-identity'
    );
    const switchBounds = await page.getByRole('switch').evaluateAll((inputs) =>
      inputs.map((input) => {
        const label = input.closest('label')!;
        let scrollArea = label.parentElement!;
        while (getComputedStyle(scrollArea).overflowY !== 'auto') {
          scrollArea = scrollArea.parentElement!;
        }
        const labelBounds = label.getBoundingClientRect();
        const areaBounds = scrollArea.getBoundingClientRect();
        return {
          label: label.textContent,
          contained: labelBounds.left >= areaBounds.left && labelBounds.right <= areaBounds.right,
          touchHeight: labelBounds.height,
        };
      })
    );
    expect(switchBounds).toHaveLength(6);
    for (const bounds of switchBounds) {
      expect(bounds.contained, `${bounds.label} should not be clipped`).toBe(true);
      expect(bounds.touchHeight, `${bounds.label} should be easy to tap`).toBeGreaterThanOrEqual(44);
    }
    await page.getByText('Staff details', { exact: true }).click();
    await expect(page.getByRole('switch', { name: 'Staff details', exact: true })).not.toBeChecked();
    await page.getByText('Bank details', { exact: true }).click();
    await expect(page.getByRole('switch', { name: 'Bank details', exact: true })).not.toBeChecked();
    await page.getByText('Zero-value deductions', { exact: true }).click();
    await expect(page.getByRole('switch', { name: 'Zero-value deductions', exact: true })).toBeChecked();
    const email = page.getByRole('switch', { name: emailLabel });
    await email.check();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Saved settings | Changes apply to new documents')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
    expect(writes).toHaveLength(1);
    expect(writes[0]).not.toHaveProperty('schoolName');
    expect(writes[0]).not.toHaveProperty('schoolAddress');
    expect(writes[0].automaticEmail).toBe(true);
    expect(writes[0].presentation).toMatchObject({
      showStaffDetails: false,
      showBankDetails: false,
      showZeroDeductions: true,
    });
    await page.reload();
    await expect(email).toBeChecked();
    await expect(page.getByRole('switch', { name: 'Staff details', exact: true })).not.toBeChecked();
    await expect(page.getByRole('switch', { name: 'Bank details', exact: true })).not.toBeChecked();
    await expect(page.getByRole('switch', { name: 'Zero-value deductions', exact: true })).toBeChecked();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).toBe(true);
    await page.screenshot({
      path: test.info().outputPath('payroll-documents.png'),
      fullPage: true,
    });
    // The shared ProgressBar installs one same-URL history guard entry on mount.
    await page.goBack();
    await page.goBack();
    await expect(settingsLink).toBeVisible();
  });
}

test('view-only payroll document access cannot change settings', async ({ page }) => {
  const writes = await mockPayrollDocuments(page, { canEdit: false });
  await page.goto(settingsPath);
  await expect(page.getByRole('switch', { name: emailLabel })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  expect(writes).toHaveLength(0);
});

test('opens each payroll document from the sidebar and retains the payroll month', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mockPayrollDocuments(page, { canViewReports: true });
  const month = '?month=2026-09';
  await page.goto(`${payslipsPath}${month}`);

  const documentGroup = page.getByRole('button', { name: 'Payslips & Reports', exact: true });
  await expect(documentGroup).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('heading', { name: 'Monthly Payslips', exact: true })).toBeVisible();
  await expect(page.getByRole('tablist', { name: 'Salary document type' })).toHaveCount(0);

  const statements = page.getByRole('link', { name: 'Employee Statements', exact: true });
  await expect(statements).toHaveAttribute('href', `${statementsPath}${month}`);
  await statements.click();
  await expect(page).toHaveURL(`${statementsPath}${month}`);
  await expect(page.getByRole('heading', { name: 'Employee Statements', exact: true })).toBeVisible();
  await expect(page.getByLabel('From month', { exact: true })).toHaveValue('2026-04');
  await expect(statements).toHaveClass(/state--active/);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Open HR navigation' }).click();
  const register = page.getByRole('link', { name: 'School Payroll Register', exact: true });
  await expect(register).toHaveAttribute('href', `${registerPath}${month}`);
  await register.click();
  await expect(page).toHaveURL(`${registerPath}${month}`);
  await expect(
    page.getByRole('heading', { name: 'School Payroll Register', exact: true })
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Close HR navigation' })).toHaveCount(0);
  const payrollMonth = page.getByRole('group', { name: 'Payroll month', exact: true });
  await expect(payrollMonth.getByRole('spinbutton', { name: 'Month', exact: true })).toHaveText(
    'September'
  );
  await expect(payrollMonth.getByRole('spinbutton', { name: 'Year', exact: true })).toHaveText(
    '2026'
  );
  await expect(page.getByRole('button', { name: 'Find by employee', exact: true })).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: 'Staff member', exact: true })).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.reload();
  await expect(register).toHaveClass(/state--active/);
  await expect(page.getByRole('tablist', { name: 'Salary document type' })).toHaveCount(0);
});

test('payslip-only access hides report links and denies direct report routes', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mockPayrollDocuments(page);
  await page.goto(payslipsPath);
  await expect(page.getByRole('link', { name: 'Monthly Payslips', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Employee Statements', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'School Payroll Register', exact: true })).toHaveCount(0);

  const forbidden = page.getByRole('heading', { name: 'No permission' });
  await page.goto(statementsPath);
  await expect(forbidden).toBeVisible();
  await page.goto(registerPath);
  await expect(forbidden).toBeVisible();
});
