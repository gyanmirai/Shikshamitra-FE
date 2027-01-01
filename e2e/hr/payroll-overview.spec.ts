import { test, expect } from '@playwright/test';

import { syntheticPayments } from '../fixtures/payroll-overview/payments';

test.beforeEach(async ({ request }) => {
  await request.post('/fixture/state');
});

['review-only', 'run-only'].forEach((actor) => {
  test(`Run Payroll breadcrumb omits the unavailable overview for ${actor}`, async ({ page }) => {
    await page.goto(`/hr/payroll/run-payroll?month=2026-09&actor=${actor}`);
    await expect(page.getByRole('heading', { name: 'Run Payroll', exact: true })).toBeVisible();
    await expect(page.getByText('Payroll Management', { exact: true })).toHaveCount(0);
  });
});

test('Run Payroll breadcrumb returns to the selected month with overview access', async ({ page }) => {
  await page.goto('/hr/payroll/run-payroll?month=2026-09&actor=hr');
  const overview = page.getByRole('link', { name: 'Payroll Management' });
  await expect(overview).toHaveAttribute('href', '/hr/payroll?month=2026-09');
  await overview.click();
  await expect(page).toHaveURL('/hr/payroll?month=2026-09');
});

test('opens saved and empty months without generating payroll', async ({ page }) => {
  const starts: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/api/payroll/run/previews'))
      starts.push(request.url());
  });
  await page.goto('/hr/payroll?month=2026-09');
  await expect(page.getByText(/Review how earning components count toward ESIC wages/)).toBeVisible();
  await page.goto('/hr/payroll?month=2026-08');
  await expect(page.getByText('Payroll has not been calculated for this month.')).toBeVisible();
  expect(starts).toHaveLength(0);
});

test('overview access alone reads no payroll, and payslip access reads issued amounts only', async ({
  page,
}) => {
  const reads: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith('/api/payroll/run/')) reads.push(pathname);
  });

  await page.goto('/hr/payroll?month=2026-09&actor=overview-only');
  await expect(page.getByRole('status')).toContainText('requires Run Payroll or Payslip access');
  await expect(page.getByRole('link', { name: 'Open payroll' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Refresh', exact: true })).toHaveCount(0);
  expect(reads).toEqual([]);

  await page.goto('/hr/payroll?month=2026-09&previewRunId=run-1&actor=overview-payslips');
  await expect(page.getByRole('heading', { name: 'Net Pay', exact: true })).toBeVisible();
  await expect(page.getByText('No payslips are issued for this month.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Payroll Progress' })).toHaveCount(0);
  await expect(page.getByText('Latest calculation, all staff')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Open payslips' }).first()).toHaveAttribute(
    'href',
    '/hr/payroll/payslip-generation?month=2026-09'
  );
  expect(new Set(reads)).toEqual(new Set(['/api/payroll/run/overview']));
});

test('keeps disputed pay separate until Finance confirms the transfer', async ({ page }, testInfo) => {
  let underReview = true;
  await page.route('**/api/payroll/run/overview?*', async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    await route.fulfill({
      response,
      json: {
        ...json,
        cycle: {
          ...json.cycle,
          toReview: 0,
          reviewed: 0,
          blockedCount: 0,
          blockingIssues: [],
          underReview: underReview ? 1 : 0,
          paid: underReview ? 1 : 2,
        },
        amounts: {
          ...json.amounts,
          issuedNetPay: 70400,
          paidNetPay: underReview ? 38400 : 70400,
          underReviewNetPay: underReview ? 32000 : 0,
        },
        trend: [{ month: json.month, staffCount: 2, netPay: 70400 }],
      },
    });
  });
  await page.goto('/hr/payroll?month=2026-09');
  const progress = page.getByRole('region', { name: 'Payroll Progress' });
  const amounts = page.getByRole('region', { name: 'Net Pay', exact: true });
  await expect(progress).toContainText('2 of 2');
  await expect(progress).toContainText('1 payment is under review.');
  await expect(amounts).toContainText('Under review₹32,000');
  await expect(amounts).toContainText('Paid₹38,400');
  await expect(amounts).toContainText('Left to pay₹0');
  const checkLayout = async (width: number) => {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`payment-review-${width}.png`), fullPage: true });
  };
  await checkLayout(1280);
  await checkLayout(390);
  underReview = false;
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(progress).toContainText('Everyone is paid for this month.');
  await expect(amounts).toContainText('Paid₹70,400');
  await expect(amounts).not.toContainText('Under review');
});

test('salary payments page the month and review the full filtered selection', async ({ page }, testInfo) => {
  const queries: URLSearchParams[] = [];
  const selections: { search?: string; documentIds?: string[] }[] = [];
  page.on('request', (request) => {
    const url=new URL(request.url());
    if(url.pathname==='/api/payroll/salary-payments')queries.push(url.searchParams);
    if(url.pathname==='/api/payroll/salary-payments/selection')selections.push(request.postDataJSON());
  });
  await page.goto('/hr/payroll/payslip-generation?month=2026-09&view=payments&actor=payments');
  await expect(page.getByText('Team 01', { exact: true })).toBeVisible();
  expect(queries[0].get('maxResultCount')).toBe('25');
  expect(queries[0].get('status')).toBe('unpaid');
  await expect(page.getByText('Team 32', { exact: true })).toHaveCount(0);
  await page.getByPlaceholder('Search staff name or code').fill('Team');
  await expect.poll(() => queries.at(-1)?.get('search')).toBe('Team');
  const selectAll = page.getByRole('checkbox', { name: /Select all 32 unpaid/ });
  await selectAll.click();
  await expect(selectAll).toBeChecked();
  await expect(page.getByRole('button', { name: 'Download bank sheet (32)' })).toBeEnabled();
  expect(selections[0]).toMatchObject({ search: 'Team' });
  await page.getByRole('button', { name: /next page/i }).click();
  await expect(page.getByRole('checkbox', { name: 'Select salary payment for Team 32' })).toBeChecked();
  expect(queries.at(-1)?.get('skipCount')).toBe('25');
  await page.screenshot({ path: testInfo.outputPath('payment-page.png') });
  await page.getByRole('button', { name: 'Download bank sheet (32)' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Team 32');
  expect(selections[1].documentIds).toHaveLength(32);
  await expect(dialog.getByRole('button', { name: 'Download', exact: true })).toBeDisabled();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(dialog.getByRole('checkbox')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('payment-phone.png') });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('clearing a filtered batch keeps only separate selections after an off-page staff swap', async ({ page }) => {
  const monthYear = '2026-09';
  const params = new URLSearchParams({ monthYear, status: 'unpaid', maxResultCount: '100' });
  const { items } = syntheticPayments(params);
  let swapped = false;
  const staff = () => items.map((row, index) => ({
    ...row,
    employeeCode: index > 0 && index !== (swapped ? 30 : 31) ? `Group-${index}` : null,
  }));
  const selected = () => staff().filter((row) => row.employeeCode);
  await page.route('**/api/payroll/salary-payments?*', (route) => {
    const query = new URL(route.request().url()).searchParams;
    const matches = query.get('search') === 'Group' ? selected() : staff();
    return route.fulfill({ json: {
      ...syntheticPayments(params), items: matches.slice(0, 25), totalCount: matches.length,
    } });
  });
  await page.route('**/api/payroll/salary-payments/selection', (route) =>
    route.fulfill({ json: { monthYear, items: selected(), totalCount: selected().length } })
  );
  await page.goto('/hr/payroll/payslip-generation?month=2026-09&view=payments&actor=payments');
  await page.getByRole('checkbox', { name: 'Select salary payment for Team 01' }).check();
  const search = page.getByPlaceholder('Search staff name or code');
  await search.fill('Group');
  const header = page.getByRole('checkbox', { name: /Select all 30 unpaid/ });
  await header.click();
  await expect(header).toBeChecked();
  await expect(page.getByRole('button', { name: 'Record payments (31)' })).toBeEnabled();
  swapped = true;
  await header.click();
  await expect(page.getByRole('button', { name: 'Record payments (1)' })).toBeEnabled();
  await search.clear();
  await expect(page.getByRole('checkbox', { name: 'Select salary payment for Team 01' })).toBeChecked();
});

test('a direct Overview visit requires the separate Overview grant', async ({ page }) => {
  const previewRequests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/payroll/run/'))
      previewRequests.push(request.url());
  });

  await page.goto('/hr/payroll?month=2026-09&actor=run-only');
  await expect(page.getByText('No permission')).toBeVisible();
  await page.goto('/hr/payroll?month=2026-09&actor=denied');
  await expect(page.getByText('No permission')).toBeVisible();
  expect(previewRequests).toEqual([]);
});

test('direct entry keeps columns visible during a single register and preview read', async ({ page }) => {
  const reads: string[] = [];
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/api/payroll/run/register?*', async (route) => {
    await pending;
    await route.continue();
  });
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith('/api/payroll/run/previews') || pathname.endsWith('/run/register'))
      reads.push(request.url());
  });
  await page.goto('/hr/payroll/run-payroll?month=2026-09&theme=dark');
  const register = page.getByRole('region', { name: 'Payroll Register' });
  try {
    await expect.poll(() => reads.length).toBe(1);
    expect(new URL(reads[0]).searchParams.get('compact')).toBe('true');
    expect(new URL(reads[0]).searchParams.get('includePreview')).toBe('true');
    expect(new URL(reads[0]).searchParams.has('rowsOnly')).toBe(false);
    await expect(register).toHaveAttribute('aria-busy', 'true');
    await expect(register.getByRole('columnheader').first()).toBeVisible();
    await expect(register.getByRole('button', { name: 'Columns' })).toBeVisible();
    await expect(register.getByRole('button', { name: 'View', exact: true })).toHaveCount(0);
    await expect(register.getByRole('checkbox', { name: 'Select payroll for Asha Rao' })).toHaveCount(0);
  } finally {
    release();
  }
  await expect(register.getByText('Asha Rao')).toBeVisible();
  await expect(register.getByRole('button', { name: 'View', exact: true }).first()).toBeEnabled();
  await expect(register).toHaveAttribute('aria-busy', 'false');
  expect(reads).toHaveLength(1);
});

test('linked payroll reads its status independently of the register', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(new URL(request.url()).pathname));
  await page.goto('/hr/payroll/run-payroll?month=2026-09&previewRunId=run-1');
  await expect(page.getByRole('region', { name: 'Payroll Register' }).getByText('Asha Rao')).toBeVisible();
  expect(requests).toContain('/api/payroll/run/previews/run-1');
  expect(requests).not.toContain('/api/payroll/run/previews/current');
  expect(requests.filter((path) => path.endsWith('/run/register'))).toHaveLength(1);
});

test('combined read failure can recover without generating payroll', async ({ page }) => {
  const writes: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/run/previews')) writes.push(request.url());
  });
  await page.route('**/api/payroll/run/register?*', (route) =>
    route.fulfill({ status: 503, json: { message: 'Synthetic register outage' } }), { times: 1 });
  await page.goto('/hr/payroll/run-payroll?month=2026-09');
  const retry = page.getByRole('button', { name: 'Retry lookup', exact: true });
  await expect(retry).toBeEnabled();
  await retry.click();
  await expect(page.getByRole('region', { name: 'Payroll Register' })
    .getByRole('button', { name: 'View', exact: true }).first()).toBeEnabled();
  expect(writes).toEqual([]);
});

test('overview navigation retains the selected month', async ({ page }) => {
  await page.goto('/hr/payroll?month=2026-09');
  await expect(page.getByRole('link', { name: 'Open payroll' }).first()).toHaveAttribute(
    'href',
    /month=2026-09/
  );
  await page.getByRole('link', { name: 'Open payslips', exact: true }).click();
  await expect(page).toHaveURL(/month=2026-09/);
  await expect(page.getByRole('group', { name: 'Pay period' })).toContainText('2026');
  await expect(page.getByRole('group', { name: 'Pay period' })).toContainText('September');
  await page.reload();
  await expect(page.getByRole('group', { name: 'Pay period' })).toContainText('September');
  await page.getByRole('link', { name: 'Payroll Management', exact: true }).click();
  await expect(page).toHaveURL(/\/hr\/payroll\?month=2026-09/);
  await page.goBack();
  await expect(page.getByRole('group', { name: 'Pay period' })).toContainText('September');
});

test('refresh rereads the overview without starting a calculation', async ({ page }) => {
  const starts: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET' && new URL(request.url()).pathname.startsWith('/api/'))
      starts.push(request.url());
  });
  await page.goto('/hr/payroll?month=2026-09&previewRunId=run-1');
  const refresh = page.getByRole('button', { name: 'Refresh', exact: true });
  await expect(refresh).toBeEnabled();
  const reread = page.waitForResponse('**/api/payroll/run/overview?*');
  await refresh.click();
  await reread;
  await expect(refresh).toBeEnabled();
  expect(starts).toHaveLength(0);
  await expect(page).toHaveURL(/previewRunId=run-1/);
});

test('blockers explain the action and hide unknown internal codes', async ({ page }) => {
  await page.goto('/hr/payroll?month=2026-09');
  await expect(
    page.getByRole('link', { name: 'ESI wage classification required' })
  ).toHaveAttribute('href', /registerIssueCode=ESI_WAGE_CLASSIFICATION_REQUIRED/);
  await expect(page.getByText('NEW_UNKNOWN_BLOCKER')).toHaveCount(0);
  await expect(page.getByText('Open the register to see the affected staff.')).toBeVisible();
});

test('a failed refresh keeps the last figures, marks them stale and recovers', async ({ page }) => {
  await page.goto('/hr/payroll?month=2026-09');
  await expect(page.getByText('0 of 2')).toBeVisible();
  await page.route('**/api/payroll/run/overview?*', (route) =>
    route.fulfill({ status: 503, json: { message: 'Synthetic read outage' } })
  );
  const refresh = page.getByRole('button', { name: 'Refresh', exact: true });
  const warning = page.getByRole('alert').filter({ hasText: 'Payroll could not be updated' });
  await refresh.click();
  await expect(warning).toBeVisible();
  await expect(page.getByText(/Stale · Updated/)).toBeVisible();
  await expect(page.getByText('0 of 2')).toBeVisible();
  await page.unroute('**/api/payroll/run/overview?*');
  await refresh.click();
  await expect(warning).toHaveCount(0);
});

test('the register keeps payroll checks and server criteria in their standard controls', async ({
  page,
}) => {
  await page.goto('/hr/payroll/run-payroll?month=2026-09&previewRunId=run-1');
  const register = page.getByRole('region', { name: 'Payroll Register' });
  await expect(register.getByRole('columnheader', { name: /Net pay/ })).toBeVisible();
  await expect(register.getByRole('columnheader', { name: 'Full-month gross' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'View registrations' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Payroll checks', exact: true }).click();
  const checks = page.getByRole('dialog', { name: 'Payroll Checks' });
  await expect(checks.getByRole('button', { name: 'View registrations' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(checks).toHaveCount(0);

  await register.getByRole('button', { name: 'Filter Status' }).click();
  await page.getByRole('combobox', { name: /^Status/ }).click();
  await page.getByRole('option', { name: 'Reviewed', exact: true }).click();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page).toHaveURL(/registerState=REVIEWED/);
  await expect(page.getByRole('dialog', { name: 'Filter Status' })).toHaveCount(0);
  await expect(register).toHaveAttribute('aria-busy', 'false');
  await register.getByRole('button', { name: 'Filter Issues' }).click();
  const issueFilter = page.getByRole('dialog', { name: 'Filter Issues' });
  await expect(issueFilter).toBeVisible();
  await issueFilter.getByRole('combobox', { name: /^Issues/ }).click();
  await page.getByRole('option', { name: 'Blocking issues', exact: true }).click();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page).toHaveURL(/registerIssue=CRITICAL/);
  await expect(issueFilter).toHaveCount(0);
  await expect(register).toHaveAttribute('aria-busy', 'false');

  const sorted = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return url.pathname === '/api/payroll/run/register' && url.searchParams.get('sort') === 'netPay';
  });
  await register.getByRole('button', { name: 'Sort by Net pay' }).click();
  const criteria = new URL((await sorted).url()).searchParams;
  expect(criteria.get('reviewState')).toBe('REVIEWED');
  expect(criteria.get('issueClass')).toBe('CRITICAL');
  expect(criteria.get('page')).toBe('0');
  await register.getByRole('button', { name: 'Clear (2)', exact: true }).click();
  await expect(page).not.toHaveURL(/registerState=|registerIssue=/);
  await expect(page).toHaveURL(/registerSort=netPay/);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('button', { name: 'Payroll checks', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('opens the staff behind a payroll check and resets the register without losing sort', async ({
  page,
}) => {
  await page.goto(
    '/hr/payroll/run-payroll?month=2026-09&actor=hr&search=Asha&registerState=REVIEWED&registerSort=netPay'
  );
  const register = page.getByRole('region', { name: 'Payroll Register' });
  await expect(register.getByText('Asha Rao')).toBeVisible();
  await page.getByRole('button', { name: 'Payroll checks', exact: true }).click();
  const checks = page.getByRole('dialog', { name: 'Payroll Checks' });
  await expect(checks.getByText('Another payroll check needs attention')).toBeVisible();
  await expect(checks.getByText(/Ask your HR administrator/)).toHaveCount(0);
  await expect(checks.getByRole('button', { name: /Show staff with/ })).toHaveCount(1);
  await expect(checks.getByRole('heading', { name: 'Payroll Checks' })).toBeVisible();
  await checks.getByRole('button', { name: 'Show staff with ESI wage classification required' }).click();
  await expect(checks).toHaveCount(0);
  await expect(page).toHaveURL(/registerIssueCode=ESI_WAGE_CLASSIFICATION_REQUIRED/);
  await expect(page).not.toHaveURL(/search=|registerState=/);
  await expect(register.getByText('Vikram Shah')).toBeVisible();
  await expect(register.getByText('Asha Rao')).toHaveCount(0);
  await register.getByRole('button', { name: 'View', exact: true }).click();
  const details = page.getByLabel('Staff Payroll Details');
  await expect(details.getByText('₹38,280')).toBeVisible();
  await expect(details.getByText('0.9091')).toBeVisible();
  await expect(details.getByText(/Review how earning components count/)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(details).toHaveCount(0);
  await register.getByRole('button', { name: 'Show all staff' }).click();
  await expect(page).not.toHaveURL(/registerIssueCode=/);
  await expect(page).toHaveURL(/registerSort=netPay/);
  await expect(register.getByText('Asha Rao')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await register.getByRole('button', { name: 'Show blockers' }).click();
  await expect(page).toHaveURL(/registerIssue=CRITICAL/);
  await expect(register.getByRole('heading', { name: 'Payroll Register' })).toBeFocused();
  await expect(register.getByText('Vikram Shah')).toBeVisible();
  await expect(register.getByText('Asha Rao')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('monthly payroll counts open the corresponding staff across search and page boundaries', async ({
  page,
}) => {
  const seen: URLSearchParams[] = [];
  await page.route('**/api/payroll/run/register?*', async (route) => {
    const url = new URL(route.request().url());
    seen.push(new URLSearchParams(url.searchParams));
    // Only the pending employee in this fixture has a blocker.
    if (url.searchParams.get('reviewState') === 'BLOCKED') {
      url.searchParams.delete('reviewState');
      url.searchParams.set('issueClass', 'CRITICAL');
    }
    const response = await route.fetch({ url: url.href });
    const body = await response.json();
    Object.assign(body.readiness, { blockedCount: 1, readyForReviewCount: 0, submittedCount: 0 });
    return route.fulfill({ response, json: body });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/hr/payroll/run-payroll?month=2026-09&search=Asha&actor=hr&registerSort=netPay');
  const register = page.getByRole('region', { name: 'Payroll Register' });
  await expect(register.getByText('Asha Rao')).toBeVisible();
  await page.getByRole('button', { name: 'Payroll checks' }).click();
  const groups = page.getByRole('region', { name: 'All staff this month' });
  await expect(groups.getByRole('button', { name: 'Ready to review 0' })).toBeDisabled();
  await expect(groups.getByRole('button', { name: 'Pending finalization 0' })).toBeDisabled();
  await expect(groups.getByRole('button', { name: 'Finalized 0' })).toBeDisabled();
  await groups.getByRole('button', { name: 'Blocked 1' }).click();
  await expect(register.getByText('Vikram Shah')).toBeVisible();
  await expect(register.getByText('Asha Rao')).toHaveCount(0);
  await expect(page).toHaveURL(/registerState=BLOCKED/);
  await expect(page).not.toHaveURL(/search=/);
  expect(seen.at(-1)?.get('reviewState')).toBe('BLOCKED');
  expect(seen.at(-1)?.get('sort')).toBe('netPay');
  expect(seen.at(-1)?.get('page')).toBe('0');
});

test('loads fresh compact register details for one employee and never shows a mismatched result', async ({
  page,
}) => {
  const details: URLSearchParams[] = [];
  let compactRequests = 0;
  await page.route('**/api/payroll/run/register?*', async (route) => {
    const params = new URL(route.request().url()).searchParams;
    const response = await route.fetch();
    const body = await response.json();
    if (params.get('compact') === 'true') {
      compactRequests += 1;
      expect(body.items).toEqual([]);
      body.registerItems = body.registerItems.map((row: { employeeId: string }) => ({
        ...row,
        hasPayrollAdjustments: row.employeeId === 'fixture-staff-1',
      }));
    } else if (params.has('employeeId')) {
      details.push(params);
      if (details.length === 1) return route.fulfill({ status: 503, json: {} });
      expect(body.totalCount).toBe(1);
      const [employee] = body.items;
      body.items = [{
        ...employee,
        employeeId: details.length === 2 ? 'fixture-staff-2' : employee.employeeId,
        dayCalculationMode: details.length === 2 ? 'Wrong staff detail' : 'Calendar days',
        payrollAdjustments: [{ id: 'local', name: 'Local allowance', amount: 200, isEarning: true }],
      }];
    }
    return route.fulfill({ response, json: body });
  });
  await page.goto('/hr/payroll/run-payroll?month=2026-09&actor=hr&registerSort=netPay&registerDirection=desc');
  const register = page.getByRole('region', { name: 'Payroll Register' });
  const staff = register.getByRole('row').filter({ hasText: 'Asha Rao' });
  await expect(staff).toBeVisible();
  expect(compactRequests).toBe(1);
  expect(details).toHaveLength(0);
  await staff.getByRole('checkbox').check();
  await expect(register.getByRole('button', { name: 'Unmark' })).toBeDisabled();
  await staff.getByRole('button', { name: 'View', exact: true }).click();
  const drawer = page.getByLabel('Staff Payroll Details');
  await expect(drawer.getByText('Asha Rao')).toBeVisible();
  await expect(drawer.getByText('Pay Summary')).toHaveCount(0);
  await drawer.getByRole('button', { name: 'Retry' }).click();
  await expect(drawer.getByText(/no longer match/)).toBeVisible();
  await expect(drawer.getByText('Wrong staff detail')).toHaveCount(0);
  await expect(drawer.getByText('Pay Summary')).toHaveCount(0);
  await expect(drawer).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
  await expect(staff.getByRole('checkbox')).toBeChecked();
  await page.setViewportSize({ width: 390, height: 844 });
  await staff.getByRole('button', { name: 'View', exact: true }).click();
  await expect(drawer.getByText('Local allowance')).toBeVisible();
  await expect(drawer.getByText('Calendar days', { exact: true })).toBeVisible();
  expect(details).toHaveLength(3);
  details.forEach((params) => {
    expect(Object.fromEntries(params)).toEqual({
      employeeId: 'fixture-staff-1', month: '2026-09', academicYearId: 'year-2026',
      includePreview: 'true', page: '0', pageSize: '1',
    });
  });
});

test('tracks the active run and opens reviews to repeat after the calculation', async ({ page }) => {
  const progress = { status: 'QUEUED', employeeCount: 2, completedEmployees: 0 };
  await page.route('**/api/payroll/run/previews/run-1', async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: { ...(await response.json()), ...progress, isCurrent: progress.status === 'SUCCEEDED' },
    });
  });
  await page.route('**/api/payroll/run/register?*', async (route) => {
    const url = new URL(route.request().url());
    // In this synthetic register the only pending employee had a review reset.
    if (url.searchParams.get('reviewState') === 'RECHECK') url.searchParams.set('reviewState', 'PENDING');
    const response = await route.fetch({ url: url.href });
    const body = await response.json();
    if (body.readiness) body.readiness.reviewResetCount = 1;
    await route.fulfill({ response, json: body });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/hr/payroll/run-payroll?month=2026-09&previewRunId=run-1&actor=hr&theme=dark');
  const register = page.getByRole('region', { name: 'Payroll Register' });
  await expect(page.getByText('Payroll queued')).toBeVisible();
  progress.status = 'RUNNING';
  progress.completedEmployees = 1;
  await expect(page.getByText('Calculating payroll · 1 of 2 staff')).toBeVisible();
  await expect(register.getByRole('progressbar', { name: /Calculating payroll/ })).toHaveAttribute(
    'aria-valuenow', '50'
  );
  progress.completedEmployees = 2;
  await expect(page.getByText('Saving payroll results · 2 of 2 staff')).toBeVisible();
  const repeat = register.getByRole('button', { name: 'Reviews to repeat (1)' });
  await expect(repeat).toHaveCount(0);
  progress.status = 'SUCCEEDED';
  await expect(repeat).toBeVisible();
  const request = page.waitForRequest((req) => new URL(req.url()).searchParams.get('reviewState') === 'RECHECK');
  await repeat.click();
  await request;
  await expect(page).toHaveURL(/registerState=RECHECK/);
  await expect(register.getByText('Vikram Shah')).toBeVisible();
  await expect(register.getByText(/Check the recalculated amounts/)).toBeVisible();
  await expect(repeat).toHaveCount(0);
  await expect(register.getByText('Asha Rao')).toHaveCount(0);
  await expect(register.getByRole('button', { name: 'Clear (1)' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('waits for the generated register before announcing payroll completion', async ({ page }) => {
  let generating = false;
  let releaseRegister!: () => void;
  const registerGate = new Promise<void>((resolve) => { releaseRegister = resolve; });
  await page.route('**/api/payroll/run/register?*', async (route) => {
    if (generating) await registerGate;
    await route.continue();
  });
  await page.goto('/hr/payroll/run-payroll?month=2026-08&actor=hr');
  const generate = page.getByRole('button', { name: 'Generate payroll', exact: true });
  const register = page.getByRole('region', { name: 'Payroll Register' });
  const completion = page.getByText('Payroll preview updated.', { exact: true });
  await expect(generate).toBeEnabled();
  const generationStatus = page.waitForResponse((response) =>
    new URL(response.url()).pathname.startsWith('/api/payroll/run/previews/run-2026-08-')
  );
  try {
    generating = true;
    await generate.click();
    await generationStatus;
    await expect(register).toHaveAttribute('aria-busy', 'true');
    await expect(completion).toHaveCount(0);
    await expect(page.getByText(/Payroll inputs changed/)).toHaveCount(0);
  } finally {
    releaseRegister();
  }
  await expect(completion).toBeVisible();
  await expect(register.getByText('Asha Rao')).toBeVisible();
  await expect(register).toHaveAttribute('aria-busy', 'false');
});

test('warns about stale payroll outside the register and clears the warning after recalculation', async ({
  page,
}) => {
  const warning = 'Payroll inputs changed. Recalculate payroll before continuing.';
  await page.route('**/api/payroll/run/previews/run-1', async (route) => {
    const response = await route.fetch();
    const status = await response.json();
    await route.fulfill({ response, json: { ...status, isCurrent: false } });
  });
  await page.goto('/hr/payroll/run-payroll?month=2026-09&previewRunId=run-1&actor=hr&theme=dark');
  const register = page.getByRole('region', { name: 'Payroll Register' });
  const toast = page.getByText(warning, { exact: true });
  await expect(toast).toBeVisible();
  const notifications = page.locator(
    '[data-sonner-toaster][data-y-position="bottom"][data-x-position="right"]'
  );
  await expect(notifications.getByText(warning)).toBeVisible();
  await expect(register.getByText(warning)).toHaveCount(0);
  await register.getByRole('checkbox', { name: 'Select payroll for Asha Rao' }).check();
  const unmark = register.getByRole('button', { name: 'Unmark', exact: true });
  await expect(unmark).toBeDisabled();
  await page.getByRole('button', { name: 'Recalculate payroll' }).click();
  await expect(page.getByText('Payroll preview updated.', { exact: true })).toBeVisible();
  await expect(toast).toHaveCount(0);
  await expect(register.getByRole('checkbox', { name: 'Select payroll for Asha Rao' })).toBeEnabled();
});

test('Payroll Activity scopes events to the selected month and retries failed reads', async ({ page }) => {
  let failFirstPage = true;
  const auditRequests: URLSearchParams[] = [];
  await page.route('**/api/hr/audit-events?*', async (route) => {
    const query = new URL(route.request().url()).searchParams;
    auditRequests.push(query);
    if (failFirstPage) {
      failFirstPage = false;
      await route.fulfill({ status: 503, json: { message: 'Synthetic audit outage' } });
      return;
    }
    const month = query.get('payrollMonth');
    const secondPage = query.get('skipCount') === '20';
    const event = {
      id: secondPage ? 'review-event' : 'lock-event',
      entityType: 'payroll_run',
      entityId: 'run-1',
      entityName: 'September payroll',
      action: secondPage ? 'payroll_reviewed' : 'payroll_locked',
      actionLabel: secondPage ? 'Reviewed' : 'Locked',
      actorDisplayName: secondPage ? 'Test Payroll Reviewer' : 'Test Payroll Approver',
      occurredAt: '2026-09-30T12:00:00Z',
      summary: secondPage ? 'Reviewed 1 payroll row.' : 'Locked 1 payroll row.',
      changedFields: [],
    };
    await route.fulfill({
      json: month === '2026-09' ? { items: [event], totalCount: 21 } : { items: [], totalCount: 0 },
    });
  });
  await page.goto('/hr/payroll/run-payroll?month=2026-09&actor=auditor');
  const activityButton = page.getByRole('button', { name: 'Payroll activity', exact: true });
  await activityButton.click();
  const activity = page.getByRole('dialog', { name: 'Payroll Activity' });
  await expect(activity.getByText('Payroll activity could not be loaded.')).toBeVisible();
  await activity.getByRole('button', { name: 'Retry' }).click();
  await expect(activity.getByText('Actor: Test Payroll Approver')).toBeVisible();
  await activity.getByRole('button', { name: 'Next' }).click();
  await expect(activity.getByText('Actor: Test Payroll Reviewer')).toBeVisible();
  await expect(activity.getByRole('button', { name: 'Next' })).toBeDisabled();
  expect(auditRequests.map((query) => query.get('skipCount'))).toEqual(['0', '0', '20']);
  auditRequests.forEach((query) => {
    expect(query.get('payrollMonth')).toBe('2026-09');
    expect(query.get('academicYearId')).toBe('year-2026');
    expect(query.get('entityType')).toBe('payroll_run');
  });

  await page.keyboard.press('Escape');
  await expect(activityButton).toBeFocused();
  await page.getByRole('button', { name: /Choose date/ }).click();
  await page.getByRole('radio', { name: 'October' }).click();
  await expect(page).toHaveURL(/month=2026-10/);
  await activityButton.click();
  await expect(activity.getByText('No payroll activity has been recorded for this month.')).toBeVisible();
  expect(auditRequests.at(-1)?.get('payrollMonth')).toBe('2026-10');
  expect(auditRequests.at(-1)?.get('skipCount')).toBe('0');

  const auditedReads = auditRequests.length;
  await page.goto('/hr/payroll/run-payroll?month=2026-09&actor=hr');
  await expect(page.getByRole('button', { name: 'Recalculate payroll' })).toBeEnabled();
  await expect(activityButton).toHaveCount(0);
  expect(auditRequests).toHaveLength(auditedReads);
});

test('aligns review actions with the register heading and keeps recalculation on the right', async ({
  page,
}) => {
  await page.goto('/hr/payroll/run-payroll?month=2026-09&previewRunId=run-1&actor=auditor');
  const register = page.getByRole('region', { name: 'Payroll Register' });
  const reviewActions = register.getByRole('group', { name: 'Review and lock selected payroll rows' });
  await expect(reviewActions).toHaveCount(0);
  await register.getByRole('checkbox', { name: 'Select payroll for Asha Rao' }).check();
  await expect(reviewActions.getByRole('button', { name: 'Lock Reviewed' })).toBeVisible();

  const heading = (await register.getByText('Payroll Register', { exact: true }).boundingBox())!;
  const review = (await reviewActions.boundingBox())!;
  expect(review.x).toBeGreaterThan(heading.x + heading.width);
  expect(review.y).toBeLessThan(heading.y + heading.height);
  const checks = (await page.getByRole('button', { name: 'Payroll checks' }).boundingBox())!;
  const activity = (await page.getByRole('button', { name: 'Payroll activity' }).boundingBox())!;
  const recalculate = (await page.getByRole('button', { name: 'Recalculate payroll' }).boundingBox())!;
  expect(activity.x - (checks.x + checks.width)).toBeGreaterThanOrEqual(0);
  expect(activity.x - (checks.x + checks.width)).toBeLessThanOrEqual(16);
  expect(recalculate.x - (activity.x + activity.width)).toBeGreaterThanOrEqual(0);
  expect(recalculate.x - (activity.x + activity.width)).toBeLessThanOrEqual(16);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(reviewActions).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Payroll checks' })).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Payroll activity' })).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Recalculate payroll' })).toBeInViewport();
});

test('approval settings are separate and recovery returns to the selected month', async ({ page }) => {
  let settings = {
    mode: 'Paused',
    canManage: true,
    version: 3,
    approverId: 'principal',
    allowSelfFinalization: false,
  };
  await page.route('**/api/payroll/run/approval-settings', (route) => route.fulfill({ json: settings }));
  await page.route('**/api/payroll/run/approval-settings/workflow', (route) => {
    if (route.request().method() === 'PUT') {
      expect(route.request().postDataJSON()).toMatchObject({
        mode: 'Active',
        approverId: 'admin',
        expectedVersion: 4,
        reason: 'Use the backup approver',
      });
      settings = { ...settings, approverId: 'admin', version: 5 };
    }
    return route.fulfill({ json: settings });
  });
  await page.route('**/api/payroll/run/approval-settings/approvers?*', (route) =>
    route.fulfill({ json: [
      { id: 'principal', name: 'Test Principal' },
      { id: 'admin', name: 'Backup Admin' },
    ] })
  );
  await page.route('**/api/payroll/run/approval-settings/resume', (route) => {
    expect(route.request().postDataJSON()).toMatchObject({
      expectedVersion: 3,
      reason: 'Resume synthetic payroll',
    });
    settings = { ...settings, mode: 'Active', version: 4 };
    return route.fulfill({ json: settings });
  });
  await page.route('**/api/payroll/run/submissions?*', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/payroll/run/submissions', (route) => route.fulfill({
    status: 400,
    json: { errorCode: 'PAYROLL_APPROVER_UNAVAILABLE' },
  }));
  await page.goto('/hr/payroll/run-payroll?month=2026-09&actor=hr');
  await expect(page.getByText(/Payroll approval is paused/)).toBeVisible();
  await expect(page.getByText(/Contact your payroll administrator/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open approval settings' })).toHaveCount(0);
  await page.goto('/hr/payroll/setting/approval-workflow?returnMonth=2026-09');
  await expect(page.getByText(/You do not have access to manage/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save workflow' })).toHaveCount(0);

  await page.goto('/hr/payroll/setting?actor=manager');
  await page.getByRole('link', { name: 'Open approval workflow' }).click();
  await expect(page.getByRole('heading', { name: 'Approval Workflow', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Back to Run Payroll' })).toHaveCount(0);
  await page.goto('/hr/payroll/run-payroll?month=2026-09');
  const recovery = page.getByRole('link', { name: 'Open approval settings' });
  await expect(recovery).toHaveAttribute('href', '/hr/payroll/setting/approval-workflow?returnMonth=2026-09');
  await recovery.click();
  await expect(page.getByRole('button', { name: 'Resume workflow' })).toBeDisabled();
  await page.getByRole('textbox', { name: /Reason for change/ }).fill('Resume synthetic payroll');
  await page.getByRole('button', { name: 'Resume workflow' }).click();
  await expect(page.getByText('Approval workflow updated.')).toBeVisible();
  const approver = page.getByRole('combobox', { name: /Final approver/ });
  await approver.fill('Backup');
  await page.getByRole('option', { name: 'Backup Admin', exact: true }).click();
  await expect(page.getByText(/Resolve or withdraw pending batches/)).toBeVisible();
  await page.getByRole('textbox', { name: /Reason for change/ }).fill('Use the backup approver');
  await page.getByRole('button', { name: 'Save workflow' }).click();
  await expect(page.getByRole('button', { name: 'Pause workflow' })).toBeVisible();
  await expect(approver).toHaveValue('Backup Admin');
  await page.getByRole('link', { name: 'Back to Run Payroll' }).click();
  await expect(page).toHaveURL(/\/hr\/payroll\/run-payroll\?month=2026-09/);
  await expect(page.getByRole('button', { name: 'Approval batches' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open approval settings' })).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'Select payroll for Asha Rao' }).check();
  await page.getByRole('button', { name: 'Send for approval', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm and send' }).click();
  const sendDialog = page.getByRole('dialog', { name: 'Send payroll for approval' });
  await expect(sendDialog.getByText(/needs payroll lock permission/)).toBeVisible();
  await expect(sendDialog.getByRole('link', { name: 'Open approval settings' })).toHaveAttribute(
    'href',
    '/hr/payroll/setting/approval-workflow?returnMonth=2026-09'
  );
});

test('missing attendance blocks payroll review and is skipped by select all', async ({ page }) => {
  let allAttendanceMissing = false;
  await page.route('**/api/payroll/run/register?*', async (route) => {
    const response = await route.fetch();
    const result = await response.json();
    result.registerItems = result.registerItems.map((row: { employeeName: string; issueCodes: string[] }) => ({
      ...row,
      reviewStatus: 'PENDING',
      issueCodes: allAttendanceMissing || row.employeeName === 'Vikram Shah'
        ? ['NO_ATTENDANCE']
        : row.issueCodes,
    }));
    await route.fulfill({ response, json: result });
  });
  await page.route('**/api/payroll/run/reviews', (route) =>
    route.fulfill({ json: { employeesProcessed: 1, message: 'Marked 1 payroll row as reviewed.' } })
  );
  await page.goto('/hr/payroll/run-payroll?month=2026-09&actor=hr');
  const blocked = page.getByRole('checkbox', { name: 'Select payroll for Vikram Shah' });
  const eligible = page.getByRole('checkbox', { name: 'Select payroll for Asha Rao' });
  await expect(blocked).toBeDisabled();
  const attendance = page.getByText('Attendance missing', { exact: true });
  await expect(attendance).toBeVisible();
  expect(await attendance.evaluate((element) => element.closest('[title]'))).toBeNull();
  await page.getByRole('checkbox', { name: /Select all .*payroll rows on this page/ }).check();
  await expect(blocked).not.toBeChecked();
  await expect(eligible).toBeChecked();
  const refreshes: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (request.method() === 'GET' && pathname.startsWith('/api/payroll/run/'))
      refreshes.push(pathname);
  });
  const review = page.waitForRequest((request) =>
    request.method() === 'POST' && new URL(request.url()).pathname === '/api/payroll/run/reviews'
  );
  await page.getByRole('button', { name: 'Mark Reviewed', exact: true }).click();
  expect((await review).postDataJSON().employeeIds).toEqual(['fixture-staff-1']);
  await expect(page.getByText('Marked 1 payroll row as reviewed.', { exact: true })).toBeVisible();
  expect(refreshes).toEqual(['/api/payroll/run/register']);

  allAttendanceMissing = true;
  await page.reload();
  await expect(attendance).toHaveCount(2);
  await expect(page.getByRole('checkbox', { name: /Select all .*payroll rows on this page/ }))
    .toBeDisabled();
  await expect(page.getByText(/Record attendance and recalculate payroll before reviewing/))
    .toHaveCount(0);
});

const approvalPage = (path: string, items: unknown[]) =>
  path.endsWith('/page') ? { items, offset: 0, summary: { totalCount: items.length } } : items;
const approvalStaff = (submission: unknown) => ({
  submission, totalCount: 1,
  items: [{ employeeId: 'fixture-staff-1', employeeName: 'Asha Rao', employeeIdentifier: 'QA001', payableDays: 22, netPay: 38400 }],
});

test('an open finalization pauses during refresh and rejects a changed batch', async ({ page }) => {
  const batch = {
    id: 'batch-refresh',
    salaryVisible: true,
    state: 'Pending',
    version: 1,
    staffCount: 1,
    netPay: 10000,
    submitterId: 'hr',
    approverId: 'principal',
    selfFinalization: false,
    isStale: false,
    allowedActions: ['finalize', 'return'],
  };
  let refresh = false;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const commands: string[] = [];
  await page.route('**/api/payroll/run/approval-settings', (route) =>
    route.fulfill({
      json: { mode: 'Active', version: 2, approverId: 'principal', allowSelfFinalization: false },
    })
  );
  const reads: string[] = [];
  await page.route('**/api/payroll/run/submissions**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    reads.push(path);
    if (path.endsWith('/summary'))
      return route.fulfill({ json: { totalCount: 1, pendingSections: 0, pendingApprovals: 1, hasCorrections: false } });
    if (route.request().method() === 'POST') {
      commands.push(route.request().url());
      return route.fulfill({ json: batch });
    }
    if (!path.endsWith('/batch-refresh/staff')) {
      return route.fulfill({ json: approvalPage(path, [batch]) });
    }
    if (refresh) await gate;
    return route.fulfill({ json: approvalStaff(batch) });
  });
  await page.goto('/hr/payroll/run-payroll?month=2026-09&actor=principal');
  const approval = page.getByRole('button', { name: 'Approval batches (1 pending)' });
  await expect(approval).toBeVisible();
  expect(reads).toEqual(['/api/payroll/run/submissions/summary']);
  await approval.click();
  await page.getByRole('button', { name: 'Finalize batch' }).click();
  const confirm = page.getByRole('button', { name: 'Confirm finalization' });
  await expect(confirm).toBeEnabled();
  refresh = true;
  const refreshed = page.waitForRequest('**/api/payroll/run/submissions/batch-refresh/staff?*');
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await refreshed;
  try {
    await expect(confirm).toBeDisabled();
  } finally {
    batch.version += 1;
    release();
  }
  await expect(page.getByText(/Batch changed/)).toBeVisible();
  await expect(confirm).toBeDisabled();
  expect(commands).toEqual([]);
});

test('HR sends only ready rows and the principal confirms the exact batch', async ({ page }) => {
  const clean = { employeeId: 'staff-1', employeeName: 'Ready Staff', employeeIdentifier: 'S1', payableDays: 22,
    totalEarnings: 10500, totalDeduction: 500, netPay: 10000, grossSalary: 10500, reviewStatus: 'REVIEWED', issueCodes: [] };
  const blocked = { ...clean, employeeId: 'staff-2', employeeName: 'Blocked Staff', employeeIdentifier: 'S2',
    issueCodes: ['NO_WORKING_DAYS'] };
  let state: 'Pending' | 'Finalized' | null = null;
  let submission: Record<string, unknown> | undefined;
  let confirmation: Record<string, unknown> | undefined;
  const batch = () => ({
    id: 'batch-1', state, version: state === 'Pending' ? 1 : 2, staffCount: 1, netPay: 10000,
    salaryVisible: true,
    submitterId: 'hr', approverId: 'principal', selfFinalization: false, isStale: false,
    allowedActions: state === 'Pending' && page.url().includes('actor=principal') ? ['finalize', 'return'] : [],
  });
  await page.route('**/api/payroll/run/approval-settings', (route) => route.fulfill({
    json: { mode: 'Active', version: 2, approverId: 'principal', allowSelfFinalization: true },
  }));
  await page.route('**/api/payroll/run/register?*', (route) => route.fulfill({ json: {
    previewLookup: { currentRun: {
      id: 'run-1', month: '2026-09', academicYearId: 'year-2026',
      status: 'SUCCEEDED', employeeCount: 2, completedEmployees: 2, isCurrent: true,
    } },
    previewRunId: 'run-1', isCurrent: true, isGenerated: false, totalCount: 2, currentPage: 0, pageSize: 25,
    items: [{ ...clean, isSubmitted: state === 'Pending', isLocked: state === 'Finalized' }, blocked],
    readiness: { month: '2026-09', employeeCount: 2, snapshotCount: 2, lockedCount: state === 'Finalized' ? 1 : 0,
      reviewedCount: 2, canPreview: true, blockingIssues: [], missingAttendanceCount: 0,
      missingSalaryStructureCount: 0, policyConfigurationIssueCount: 0 },
  } }));
  await page.route('**/api/payroll/run/submissions**', async (route) => {
    const request = route.request();
    if (new URL(request.url()).pathname.endsWith('/summary'))
      return route.fulfill({ json: {
        totalCount: state ? 1 : 0, pendingSections: 0, pendingApprovals: state === 'Pending' ? 1 : 0, hasCorrections: false,
      } });
    if (request.method() === 'POST' && request.url().endsWith('/finalize')) {
      confirmation = request.postDataJSON();
      state = 'Finalized';
      return route.fulfill({ json: batch() });
    }
    if (request.method() === 'POST') {
      submission = request.postDataJSON();
      state = 'Pending';
      return route.fulfill({ json: batch() });
    }
    const path = new URL(request.url()).pathname;
    if (path.endsWith('/batch-1/staff')) return route.fulfill({ json: { submission: batch(), items: [clean], totalCount: 1 } });
    return route.fulfill({ json: approvalPage(path, state ? [batch()] : []) });
  });
  await page.goto('/hr/payroll/run-payroll?month=2026-09&actor=hr');
  await page.getByRole('checkbox', { name: 'Select payroll for Ready Staff' }).check();
  await page.getByRole('checkbox', { name: 'Select payroll for Blocked Staff' }).check();
  await expect(page.getByRole('button', { name: 'Review sheet Excel' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Review sheet PDF' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Prepare to finalize myself' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Send for approval' }).click();
  await expect(page.getByText('A different authorized approver must finalize this batch.')).toBeVisible();
  await page.getByRole('button', { name: 'Confirm and send' }).click();
  await expect(page.getByText('Batch sent for approval.')).toBeVisible();
  expect(submission).toMatchObject({ employeeIds: ['staff-1'], expectedSettingsVersion: 2, selfFinalize: false });
  expect(submission?.commandKey).toBeTruthy();
  await expect(page.getByRole('button', { name: 'Finalize batch' })).toHaveCount(0);

  await page.goto('/hr/payroll/run-payroll?month=2026-09&actor=principal');
  await page.getByRole('button', { name: 'Approval batches (1 pending)' }).click();
  await expect(page.getByRole('table', { name: 'Staff in payroll approval batch' }).getByText(/Ready Staff/)).toBeVisible();
  await expect(page.getByRole('table', { name: 'Staff in payroll approval batch' }).getByText(/Blocked Staff/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Finalize batch' }).click();
  await page.getByRole('button', { name: 'Confirm finalization' }).click();
  await expect(page.getByText('1 staff finalized.')).toBeVisible();
  expect(confirmation).toMatchObject({ expectedVersion: 1, bankAccountId: 'fixture-payroll-bank' });
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByText('Partially finalized', { exact: true })).toBeVisible();
});

[390, 768, 1440].forEach((width) => {
  ['light', 'dark'].forEach((theme) => {
    test(`overview guidance remains usable at ${width}px in ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await page.goto(`/hr/payroll?month=2026-09&previewRunId=run-1&theme=${theme}`);
      await expect(
        page.getByText(/Review how earning components count toward ESIC wages/)
      ).toBeVisible();
      await expect(page.getByRole('button', { name: 'Refresh', exact: true })).toBeEnabled();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
      ).toBe(true);
      await page
        .getByRole('group', { name: 'Payroll month' })
        .getByRole('spinbutton', { name: 'Month', exact: true })
        .press('ArrowDown');
      await expect(page).toHaveURL(/month=2026-08/);
      await expect(page.getByRole('link', { name: 'Open payslips', exact: true })).toHaveAttribute(
        'href',
        /month=2026-08/
      );
    });
  });
});

test('recovers the result of a committed lock after its response is lost', async ({ page }) => {
  let lockKey = '';
  let committed: unknown;
  let clicks = 0;
  await page.route('**/api/payroll/run/locks/*', async (route) => {
    expect(route.request().url()).toContain(lockKey);
    await route.fulfill({ json: committed, status: 200 });
  });
  await page.route('**/api/payroll/run', async (route) => {
    clicks += 1;
    lockKey = route.request().postDataJSON().operationId;
    expect(lockKey).toMatch(/^[0-9a-f-]{36}$/);
    const issued = await route.fetch();
    expect(issued.ok()).toBe(true);
    committed = await issued.json();
    await route.abort('failed');
  });
  await page.goto('/hr/payroll/run-payroll?month=2026-09&previewRunId=run-1&actor=section-hr');
  await page.getByRole('checkbox', { name: 'Select payroll for Asha Rao' }).check();
  await page.getByRole('button', { name: 'Lock Reviewed', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Lock Reviewed Payroll Rows' })
    .getByRole('button', { name: /Yes, lock reviewed|Lock reviewed payroll/ })
    .click();
  await expect(page.getByRole('row', { name: /Asha Rao/ })).toContainText('Finalized');
  await expect(page.getByText('Payroll locked.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Retry same lock' })).toHaveCount(0);
  expect(clicks).toBe(1);
});

test('keeps incomplete and mismatched lock results pending until the receipt accounts for the selection', async ({ page }) => {
  let operationId = '';
  let writes = 0;
  let lookups = 0;
  const previewStarts: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/api/payroll/run/previews'))
      previewStarts.push(request.url());
  });
  await page.route('**/api/payroll/run', async (route) => {
    writes += 1;
    ({ operationId } = route.request().postDataJSON());
    await route.fulfill({ json: { employeesProcessed: 1 } });
  });
  await page.route('**/api/payroll/run/locks/*', async (route) => {
    expect(route.request().url()).toContain(operationId);
    lookups += 1;
    await route.fulfill({
      json: {
        employeesProcessed: lookups === 1 ? 2 : 0,
        employeesSkipped: lookups === 1 ? 0 : 1,
        employeesFailed: 0,
        message: 'Confirmed payroll receipt.',
      },
    });
  });
  await page.goto('/hr/payroll/run-payroll?month=2026-09&previewRunId=run-1&actor=section-hr');
  await page.getByRole('checkbox', { name: 'Select payroll for Asha Rao' }).check();
  const lock = page.getByRole('button', { name: 'Lock Reviewed', exact: true });
  await lock.click();
  await page.getByRole('dialog', { name: 'Lock Reviewed Payroll Rows' })
    .getByRole('button', { name: /Yes, lock reviewed|Lock reviewed payroll/ }).click();
  const check = page.getByRole('button', { name: 'Check lock result' });
  await expect(check).toBeEnabled();
  await expect(lock).toBeDisabled();
  await expect(page.getByText('Confirmed payroll receipt.')).toHaveCount(0);
  await check.click();
  await expect(page.getByText('Confirmed payroll receipt.')).toBeVisible();
  await expect(check).toHaveCount(0);
  expect(lookups).toBe(2);
  expect(previewStarts).toHaveLength(0);
  expect(writes).toBe(1);
});

test('checking an unresolved lock reads the register without generating a preview', async ({ page }) => {
  let starts = 0;
  let reads = 0;
  await page.route('**/api/payroll/run', (route) => route.abort('failed'));
  await page.route('**/api/payroll/run/locks/*', async (route) => {
    reads += 1;
    await route.fulfill({ status: 404 });
  });
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/api/payroll/run/previews')) starts += 1;
  });
  await page.goto('/hr/payroll/run-payroll?month=2026-09&previewRunId=run-1&actor=section-hr');
  await page.getByRole('checkbox', { name: 'Select payroll for Asha Rao' }).check();
  await page.getByRole('button', { name: 'Lock Reviewed', exact: true }).click();
  await page.getByRole('dialog', { name: 'Lock Reviewed Payroll Rows' })
    .getByRole('button', { name: /Yes, lock reviewed|Lock reviewed payroll/ }).click();
  const check = page.getByRole('button', { name: 'Check lock result' });
  await check.click();
  await expect.poll(() => reads).toBe(2);
  await expect(check).toBeEnabled();
  expect(starts).toBe(0);
});

test('retries the exact lock when no receipt exists after a connection failure', async ({ page }) => {
  const attempts: unknown[] = [];
  await page.route('**/api/payroll/run/locks/*', (route) => route.fulfill({ status: 404 }));
  await page.route('**/api/payroll/run', async (route) => {
    attempts.push(route.request().postDataJSON());
    if (attempts.length === 1) await route.abort('failed');
    else await route.continue();
  });
  await page.goto('/hr/payroll/run-payroll?month=2026-09&previewRunId=run-1&actor=section-hr');
  await page.getByRole('checkbox', { name: 'Select payroll for Asha Rao' }).check();
  await page.getByRole('button', { name: 'Lock Reviewed', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Lock Reviewed Payroll Rows' })
    .getByRole('button', { name: /Yes, lock reviewed|Lock reviewed payroll/ })
    .click();
  await expect(page.getByRole('row', { name: /Asha Rao/ })).not.toContainText('Finalized');
  await expect(page.getByRole('button', { name: 'Lock Reviewed', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Retry same lock' }).click();
  await expect(page.getByRole('row', { name: /Asha Rao/ })).toContainText('Finalized');
  expect(attempts).toHaveLength(2);
  expect(attempts[1]).toEqual(attempts[0]);
});

test('recovers a lock receipt after a reload without storing payroll details or repeating issuance', async ({ page }) => {
  const base = '/hr/payroll/run-payroll?month=2026-09&previewRunId=run-1';
  const attempts: string[] = [];
  const reads: string[] = [];
  await page.route('**/api/payroll/run', async (route) => {
    attempts.push(route.request().postDataJSON().operationId);
    await route.abort('failed');
  });
  await page.route('**/api/payroll/run/locks/*', async (route) => {
    reads.push(route.request().url().split('/').pop()!);
    if (reads.length === 1) await route.fulfill({ status: 404 });
    else await route.fulfill({
      json: { employeesProcessed: 1, employeesFailed: 0, message: 'Payroll locked.' },
    });
  });
  await page.goto(`${base}&actor=section-hr`);
  await page.getByRole('checkbox', { name: 'Select payroll for Asha Rao' }).check();
  await page.getByRole('button', { name: 'Lock Reviewed', exact: true }).click();
  await page.getByRole('dialog', { name: 'Lock Reviewed Payroll Rows' })
    .getByRole('button', { name: /Yes, lock reviewed|Lock reviewed payroll/ }).click();
  const check = page.getByRole('button', { name: 'Check lock result' });
  await expect(check).toBeEnabled();
  await page.reload();
  await expect(check).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Retry same lock' })).toHaveCount(0);
  const stored = await page.evaluate(() => JSON.stringify(sessionStorage));
  expect(stored).toContain(attempts[0]);
  expect(stored).not.toMatch(/fixture-staff|Asha Rao|overrideReason|employeeIds|run-1/i);
  const expectNoReceipt = async (query: string) => {
    await page.goto(base + query);
    await expect(page.getByRole('row', { name: /Asha Rao/ })).toBeVisible();
    await expect(check).toHaveCount(0);
  };
  await expectNoReceipt('&actor=principal');
  await expectNoReceipt('&actor=section-hr&school=other');
  await page.goto(`${base}&actor=section-hr`);
  await check.click();
  await expect(check).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('row', { name: /Asha Rao/ })).toBeVisible();
  await expect(check).toHaveCount(0);
  expect(attempts).toHaveLength(1);
  expect(reads).toEqual([attempts[0], attempts[0]]);
});

test('only clears a restored reminder after a missing receipt and fresh register check', async ({ page }) => {
  let status = 503;
  let posts = 0;
  await page.route('**/api/payroll/run', async (route) => {
    posts += 1;
    await route.abort('failed');
  });
  await page.route('**/api/payroll/run/locks/*', (route) => route.fulfill({ status }));
  await page.goto('/hr/payroll/run-payroll?month=2026-09&previewRunId=run-1&actor=section-hr');
  await page.getByRole('checkbox', { name: 'Select payroll for Asha Rao' }).check();
  await page.getByRole('button', { name: 'Lock Reviewed', exact: true }).click();
  await page.getByRole('dialog', { name: 'Lock Reviewed Payroll Rows' })
    .getByRole('button', { name: /Yes, lock reviewed|Lock reviewed payroll/ }).click();
  const check = page.getByRole('button', { name: 'Check lock result' });
  const dismiss = page.getByRole('button', { name: 'Clear local reminder' });
  await expect(check).toBeEnabled();
  await page.reload();
  await expect(page.getByRole('row', { name: /Asha Rao/ })).toBeVisible();
  await check.click();
  await expect(check).toBeEnabled();
  await expect(dismiss).toHaveCount(0);
  status = 404;
  await check.click();
  await dismiss.click();
  await expect(check).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: 'Select payroll for Asha Rao' })).not.toBeChecked();
  expect(posts).toBe(1);
});

test('fits approval choices and the combined workflow to the available payroll workspace', async ({ page }) => {
  await page.setViewportSize({ width: 2096, height: 891 });
  await page.goto('/hr/payroll/setting/approval-workflow?actor=manager&theme=dark');
  await page.getByRole('radio', { name: /^Section Review \+ Principal Approval/ }).check();
  await expect(page.getByRole('button', { name: 'Add section' })).toBeEnabled();
  const group = page.getByRole('radiogroup', { name: 'Approval process' });
  const preview = page.getByRole('list', { name: 'Workflow preview' });
  const reviewers = page.getByRole('heading', { name: 'Section Reviewers' });
  const final = page.getByRole('heading', { name: 'Final Approval' });
  const rowCount = () => group.getByRole('radio').evaluateAll((options) =>
    new Set(options.map((option) => Math.round(option.getBoundingClientRect().top))).size
  );
  expect(await rowCount()).toBe(1);
  expect((await group.boundingBox())!.width).toBeGreaterThan(2096 * 0.9);
  expect((await preview.boundingBox())!.width).toBeGreaterThan(2096 * 0.9);
  expect((await reviewers.boundingBox())!.y).toBeCloseTo((await final.boundingBox())!.y, 0);
  await expect(page.getByRole('button', { name: 'Save workflow' })).toBeInViewport();

  await page.setViewportSize({ width: 768, height: 1024 });
  await expect.poll(rowCount).toBe(2);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(rowCount).toBe(4);
  expect((await final.boundingBox())!.y).toBeGreaterThan((await reviewers.boundingBox())!.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('prefetches only approval settings on manager intent and reuses the request', async ({ page }) => {
  const reads: string[] = [];
  await page.route('**/api/payroll/run/approval-settings**', (route) => {
    reads.push(new URL(route.request().url()).pathname);
    return route.continue();
  });
  await page.goto('/hr/payroll/setting?actor=manager');
  const link = page.getByRole('link', { name: 'Open approval workflow' });
  await expect(link).toBeVisible();
  expect(reads).toEqual([]);
  const response = page.waitForResponse('**/api/payroll/run/approval-settings');
  await link.focus();
  expect((await response).ok()).toBe(true);
  await link.hover();
  await link.blur();
  await link.focus();
  expect(reads).toEqual(['/api/payroll/run/approval-settings']);
});

test('keeps the breadcrumb visible with two routes on a tablet and phone', async ({ page }) => {
  await page.goto('/hr/payroll/setting/approval-workflow?actor=manager');
  await page.getByRole('radio', { name: /^Section Review \+/ }).check();
  const add = page.getByRole('button', { name: 'Add section' });
  await add.click();
  await add.click();
  await expect(page.getByRole('combobox', { name: 'School section' })).toHaveCount(2);
  const checkLayout = async (width: number, height: number) => {
    await page.setViewportSize({ width, height });
    const crumb = page.getByRole('link', { name: 'Settings', exact: true });
    await expect(crumb).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('button', { name: 'Save workflow' })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  };
  await checkLayout(390, 844);
  await checkLayout(768, 1024);
});

test('prioritizes the selected year and retains existing routes from other years', async ({ page }) => {
  await page.route('**/api/payroll/run/approval-settings', (route) =>
    route.fulfill({ json: {
      mode: 'SectionReview', canManage: true, version: 3,
      sectionRoutes: [{ stageId: 'old', roleId: 'role-primary' }],
    } })
  );
  await page.goto('/hr/payroll/setting/approval-workflow?actor=manager');
  const field = page.getByRole('combobox', { name: 'School section' });
  await expect(field).toHaveText('Primary (previous year)');
  await page.getByRole('button', { name: 'Add section' }).click();
  await field.last().click();
  const menu = page.getByRole('listbox');
  await expect(menu.getByRole('option').first()).toHaveText('Primary');
  await expect(menu.getByText('Selected academic year')).toBeVisible();
  await expect(menu.getByText('Other academic years')).toBeVisible();
  await expect(menu.getByRole('option', { name: /previous year/ })).toBeDisabled();
  await menu.getByRole('textbox').fill('previous');
  await expect(menu.getByRole('option')).toHaveCount(1);
  await expect(menu.getByRole('option')).toContainText('previous year');
});

test('requires school-wide access before showing payroll workflow configuration', async ({ page }) => {
  await page.route('**/api/payroll/run/approval-settings', (route) =>
    route.fulfill({ json: { mode: 'Legacy', canManage: false, version: 0 } })
  );
  await page.goto('/hr/payroll/setting/approval-workflow?actor=manager');
  await expect(page.getByText(/requires school-wide payroll access/)).toBeVisible();
  await expect(page.getByRole('radio')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Save workflow' })).toHaveCount(0);
});

test('saves mandatory reviews and principal approval together from a new school', async ({ page }) => {
  await page.route('**/api/payroll/run/approval-settings/approvers?*', (route) =>
    route.fulfill({ json: [
      { id: 'principal', name: 'Test Principal' },
      { id: 'alternate', name: 'Alternate Admin' },
    ] })
  );
  await page.goto('/hr/payroll/setting/approval-workflow?actor=manager');
  await expect(page.getByRole('radio')).toHaveCount(4);
  await expect(page.getByRole('radio', { name: /^Direct Finalization/ })).toBeChecked();
  await page.getByRole('radio', { name: /^Principal Approval/ }).check();
  await page.getByRole('switch', { name: /Allow authorized submitters/ }).check();
  await page.getByRole('combobox', { name: /Final approver/ }).click();
  await page.getByRole('option', { name: 'Test Principal' }).click();
  await page.getByRole('combobox', { name: /Alternate approver/ }).click();
  await expect(page.getByRole('option', { name: 'Test Principal' })).toBeDisabled();
  await page.getByRole('option', { name: 'Alternate Admin' }).click();
  await page.getByRole('radio', { name: /^Principal Approval/ }).press('ArrowRight');
  await expect(page.getByRole('radio', { name: /^Section Review \+ Principal Approval/ })).toBeChecked();
  await expect(page.getByText(/Allow authorized submitters/)).toHaveCount(0);
  const preview = page.getByRole('list', { name: 'Workflow preview' });
  await expect(preview.getByRole('listitem')).toHaveCount(4);
  await expect(preview).toContainText('Principal approves and finalizes');
  await page.getByRole('textbox', { name: /Reason for change/ }).fill('School policy');
  const save = page.getByRole('button', { name: 'Save workflow' });
  await expect(save).toBeDisabled();
  await page.getByRole('button', { name: 'Add section' }).click();
  await page.getByRole('combobox', { name: /School section/ }).click();
  await page.getByRole('option', { name: 'Primary', exact: true }).click();
  await page.getByRole('combobox', { name: /Review role/ }).click();
  await page.getByRole('option', { name: 'Primary principal', exact: true }).click();
  const request = page.waitForRequest('**/api/payroll/run/approval-settings/workflow');
  await save.click();
  expect((await request).postDataJSON()).toEqual({
    mode: 'Combined', approverId: 'principal', alternateApproverId: 'alternate',
    allowSelfFinalization: false, expectedVersion: 0, reason: 'School policy',
    sectionRoutes: [{ stageId: 'stage-primary', roleId: 'role-primary' }],
  });
  await expect(page.getByRole('button', { name: 'Pause workflow' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('radio', { name: /^Section Review \+ Principal Approval Current/ })).toBeChecked();
  await expect(page.getByRole('combobox', { name: /Final approver/ })).toHaveValue('Test Principal');
  await expect(page.getByRole('combobox', { name: /Alternate approver/ })).toHaveValue('Alternate Admin');
});

test('keeps payroll workflow edits after a conflict until the manager discards the draft', async ({ page }) => {
  let version = 1;
  await page.route('**/api/payroll/run/approval-settings', (route) =>
    route.fulfill({ json: { mode: 'Legacy', canManage: true, version, allowSelfFinalization: false } })
  );
  await page.route('**/api/payroll/run/approval-settings/workflow', (route) => {
    version = 2;
    return route.fulfill({ status: 409, json: { errorCode: 'PAYROLL_SETTINGS_VERSION_CONFLICT' } });
  });
  await page.goto('/hr/payroll/setting/approval-workflow?actor=manager');
  await page.getByRole('radio', { name: /^Principal Approval/ }).check();
  await page.getByRole('combobox', { name: /Final approver/ }).click();
  await page.getByRole('option', { name: 'Test Principal' }).click();
  const reason = page.getByRole('textbox', { name: /Reason for change/ });
  await reason.fill('School policy');
  const save = page.getByRole('button', { name: 'Save workflow' });
  await save.click();
  const discard = page.getByRole('button', { name: 'Discard draft' });
  await expect(discard).toBeVisible();
  await expect(reason).toHaveValue('School policy');
  await expect(save).toBeDisabled();
  await discard.click();
  await expect(page.getByRole('radio', { name: /^Direct Finalization/ })).toBeChecked();
});

test('a stale section sends the full batch back without promising a partial review', async ({ page }) => {
  const items = ['Asha', 'Vikram'].map((employeeName, index) => ({
    employeeId: `staff-${index}`, employeeName, employeeIdentifier: `PAY-${index}`,
    presentDays: 22, totalWorkingDays: 22, payableDays: 22, leaveUnitsByTypeJson: '{}',
  }));
  let command: Record<string, unknown> | undefined;
  await page.route('**/api/payroll/run/submissions**', async (route) => {
    const request = route.request();
    if (request.method() === 'POST') command = request.postDataJSON();
    const submission = {
      id: 'review', stageId: 'primary', stageName: 'Primary', cycleId: 'cycle-1', staffCount: 2,
      salaryVisible: false, netPay: 0, version: command ? 2 : 1, isStale: !command,
      state: command ? 'Returned' : 'Pending', allowedActions: command ? [] : ['return', 'review'],
      returnedEmployeeIds: command ? items.map((row) => row.employeeId) : [],
    };
    if (request.method() === 'POST') return route.fulfill({ json: submission });
    const path = new URL(request.url()).pathname;
    return route.fulfill({ json: path.endsWith('/review/staff') ? { submission, items, totalCount: items.length } : approvalPage(path, [submission]) });
  });
  await page.goto('/hr/payroll/run-payroll?month=2026-09&actor=review-only');
  await page.getByRole('button', { name: 'Primary' }).click();
  await expect(page.getByText(/Payroll evidence changed/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mark section reviewed' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Return to HR' }).click();
  await expect(page.getByText(/remaining staff will be marked reviewed/)).toHaveCount(0);
  await expect(page.getByText(/all 2 staff/i)).toBeVisible();
  await page.getByLabel(/Reason/).fill('Attendance revised');
  await page.getByRole('button', { name: 'Return to HR' }).click();
  await expect(page.getByText('Returned to HR for correction.')).toBeVisible();
  expect(command).toMatchObject({ expectedVersion: 1, reason: 'Attendance revised' });
  expect(command).not.toHaveProperty('employeeIds');
});

test('corrected staff must be submitted separately from new staff', async ({ page }) => {
  const parent = {
    id: 'cycle-1', cycleId: 'cycle-1', staffCount: 1, isStale: false, version: 4, salaryVisible: true,
    netPay: 38400, state: 'Waiting', returnedEmployeeIds: ['fixture-staff-1'], allowedActions: ['withdraw'],
  };
  await page.route('**/api/payroll/run/approval-settings', (route) => route.fulfill({
    json: { mode: 'Combined', version: 2, approverId: 'principal', allowSelfFinalization: false },
  }));
  const next = { ...parent, id: 'cycle-2', returnedEmployeeIds: [], version: 1 };
  const child = {
    ...next, id: 'section-2', state: 'Pending', stageId: 'primary', stageName: 'Primary', allowedActions: [],
  };
  let command: Record<string, unknown> | undefined;
  await page.route('**/api/payroll/run/section-reviews', (route) => {
    command = route.request().postDataJSON();
    return route.fulfill({ json: [child, next] });
  });
  await page.route('**/api/payroll/run/submissions**', (route) => {
    if (new URL(route.request().url()).pathname.endsWith('/summary'))
      return route.fulfill({ json: {
        totalCount: command ? 4 : 1, pendingSections: command ? 1 : 0, pendingApprovals: 0, hasCorrections: !command,
      } });
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/cycle-2/staff')) return route.fulfill({ json: approvalStaff(next) });
    return route.fulfill({ json: approvalPage(path, command ? [
      child, next, { ...parent, state: 'Returned' }, { ...child, id: 'section-1', state: 'Reviewed' },
    ] : [parent]) });
  });
  await page.route('**/api/payroll/run/register?*', async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    if (json.registerItems) Object.assign(json.registerItems[1], { issueCodes: [], reviewStatus: 'REVIEWED' });
    return route.fulfill({ response, json });
  });
  await page.goto('/hr/payroll/run-payroll?month=2026-09&actor=section-hr');
  await expect(page.getByText(/Corrections needed/)).toBeVisible();
  await page.getByRole('checkbox', { name: 'Select payroll for Asha Rao' }).check();
  await page.getByRole('checkbox', { name: 'Select payroll for Vikram Shah' }).check();
  await page.getByRole('button', { name: 'Send for section review' }).click();
  await expect(page.getByText(/2 reviewed staff/)).toBeVisible();
  await expect(page.getByText(/Send corrections for one batch at a time/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Confirm and send' })).toBeDisabled();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('checkbox', { name: 'Select payroll for Vikram Shah' }).uncheck();
  await page.getByRole('button', { name: 'Send for section review' }).click();
  await expect(page.getByText(/Resubmitting 1 of 1 returned staff/)).toBeVisible();
  await page.getByRole('button', { name: 'Confirm and send' }).click();
  await expect(page.getByText('0 of 1 section review complete · 1 pending')).toBeVisible();
  await expect(page.getByRole('table', { name: 'Payroll approval progress' })).toContainText('Waiting for sections');
  expect(command).toMatchObject({ employeeIds: ['fixture-staff-1'] });
});

test('a linked batch pages 500 staff and refuses a partial return roster', async ({ page }) => {
  const id = '509edfb9-76ba-4234-af92-91369a410a79';
  const submission = {
    id, cycleId: id, version: 2, staffCount: 500, salaryVisible: true, state: 'Pending',
    netPay: 50000, isStale: false, allowedActions: ['return', 'finalize'],
  };
  const staff = Array.from({ length: 500 }, (_, index) => ({
    employeeId: String(index + 1), employeeName: `Staff ${String(index + 1).padStart(3, '0')}`,
    employeeIdentifier: `QA${index + 1}`, payableDays: 22, netPay: 100,
  }));
  const sizes: number[] = [];
  const commands: string[] = [];
  const reads: string[] = [];
  const rosterReads: string[] = [];
  const roster = staff.map(({ employeeId, employeeName, employeeIdentifier }) => ({
    employeeId, employeeName, employeeIdentifier, reviewSectionId: null, reviewSectionName: null,
  }));
  let partial = true;
  await page.route('**/api/payroll/run/approval-settings', (route) => route.fulfill({
    json: { mode: 'Combined', version: 2, approverId: 'principal', allowSelfFinalization: false },
  }));
  await page.route('**/api/payroll/run/submissions**', (route) => {
    const request = route.request();
    const { pathname, searchParams } = new URL(request.url());
    if (request.method() === 'POST') commands.push(pathname);
    if (pathname.endsWith('/undecided-leave')) return route.fulfill({ json: [] });
    reads.push(pathname);
    if (pathname.endsWith('/page')) {
      if (searchParams.get('latestOnly') === 'true') return route.fulfill({ json: approvalPage(pathname, [submission]) });
      expect(searchParams.get('focusId')).toBe(id);
      return route.fulfill({ json: { items: [submission], offset: 25, summary: { totalCount: 26 } } });
    }
    if (pathname.endsWith('/staff')) {
      const offset = Number(searchParams.get('offset'));
      const size = Number(searchParams.get('size'));
      sizes.push(size);
      return route.fulfill({ json: {
        submission,
        totalCount: staff.length, items: staff.slice(offset, offset + size),
      } });
    }
    if (pathname.endsWith(`/${id}/return-roster`)) {
      rosterReads.push(searchParams.toString());
      const { version, staffCount, state, isStale, allowedActions } = submission;
      return route.fulfill({ json: {
        submission: { id, version, staffCount, state, isStale, allowedActions },
        totalCount: staff.length, items: partial ? roster.slice(0, -1) : roster,
      } });
    }
    return route.fulfill({ status: 404 });
  });
  await page.goto(`/hr/payroll/run-payroll?month=2026-09&actor=principal&submission=${id}`);
  const dialog = page.getByRole('dialog', { name: 'Payroll Approval Progress' });
  await expect(dialog.getByText('Batches 26 to 26 of 26')).toBeVisible();
  await expect(dialog.getByText(/Staff 001/)).toBeVisible();
  await expect(dialog.getByRole('rowheader')).toHaveCount(25);
  await dialog.getByRole('button', { name: 'Go to next page' }).last().click();
  await expect(dialog.getByText(/Staff 026/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Approve and finalize' }).click();
  await expect(page.getByText(/500 staff.*net pay/)).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  expect(rosterReads).toEqual([]);
  const tableReads = sizes.length;
  await dialog.getByRole('button', { name: 'Return to HR' }).click();
  await expect(page.getByText(/Could not verify the full staff list/)).toBeVisible();
  expect(rosterReads).toEqual(['version=2']);
  await page.getByLabel(/Reason/).fill('Check attendance');
  await expect(page.getByRole('button', { name: 'Return to HR' })).toBeDisabled();
  await page.getByRole('button', { name: 'Cancel' }).click();
  partial = false;
  await dialog.getByRole('button', { name: 'Return to HR' }).click();
  await expect(page.getByText(/Return 0 of 500 staff/)).toBeVisible();
  expect(rosterReads).toEqual(['version=2', 'version=2']);
  expect(sizes).toHaveLength(tableReads);
  expect(new Set(sizes)).toEqual(new Set([25]));
  expect(reads.filter((path) => !/\/(page|staff|return-roster)$/.test(path))).toEqual([]);
  expect(commands).toEqual([]);
});

test('approval progress reopens the current decision after another actor resubmits', async ({ page }) => {
  const old = {
    id: 'cycle-1', cycleId: 'cycle-1', staffCount: 1, isStale: false, version: 2, salaryVisible: true,
    netPay: 38400, state: 'Waiting', returnedEmployeeIds: ['fixture-staff-1'], allowedActions: [],
  };
  let replaced = false;
  const next = { ...old, id: 'cycle-2', state: 'Pending', returnedEmployeeIds: [], allowedActions: ['return', 'finalize'] };
  await page.route('**/api/payroll/run/approval-settings', (route) => route.fulfill({
    json: { mode: 'Combined', version: 2, approverId: 'principal', allowSelfFinalization: false },
  }));
  await page.route('**/api/payroll/run/submissions**', (route) => {
    const previous = replaced ? { ...old, state: 'Returned', version: 3 } : old;
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/summary'))
      return route.fulfill({ json: {
        totalCount: replaced ? 2 : 1, pendingSections: 0, pendingApprovals: replaced ? 1 : 0, hasCorrections: !replaced,
      } });
    if (path.endsWith('/staff')) return route.fulfill({ json: approvalStaff(path.endsWith('/cycle-2/staff') ? next : previous) });
    return route.fulfill({ json: approvalPage(path, replaced ? [next, previous] : [previous]) });
  });
  await page.goto('/hr/payroll/run-payroll?month=2026-09&actor=principal');
  await page.getByRole('button', { name: /Approval progress/ }).click();
  await expect(page.getByText(/Waiting for HR to correct and resubmit/)).toBeVisible();
  const closed = page.waitForResponse('**/api/payroll/run/submissions/summary?*');
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await closed;
  await expect(page.getByText(/Corrections needed/)).toBeVisible();
  replaced = true;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.getByRole('button', { name: /Approval progress .*1 pending/ }).click();
  await expect(page.getByRole('button', { name: 'Approve and finalize' })).toBeVisible();
});

test('routes a combined batch through attendance-only review and then principal approval', async ({ page }) => {
  const commands: string[] = [];
  const reviewerRequests: string[] = [];
  await page.goto('/hr/payroll/setting/approval-workflow?actor=manager');
  await page.request.put('/api/payroll/run/approval-settings/workflow', { data: {
    mode: 'Combined', expectedVersion: 0, approverId: 'principal', alternateApproverId: null,
    sectionRoutes: [{ stageId: 'stage-primary', roleId: 'role-primary' }],
    reason: 'Synthetic school workflow', allowSelfFinalization: false,
  } });
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (!path.startsWith('/api/payroll/run/')) return;
    if (page.url().includes('actor=review-only')) reviewerRequests.push(path);
    if (request.method() === 'POST' && !path.endsWith('/section-options'))
      commands.push(path.split('/').at(-1)!);
  });
  await page.goto('/hr/payroll/run-payroll?month=2026-09&actor=section-hr');
  await expect(page.getByRole('button', { name: 'Approval progress' })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Select payroll for Asha Rao' }).check();
  await expect(page.getByRole('button', { name: 'Lock Reviewed' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Send for section review' }).click();
  await page.getByRole('button', { name: 'Confirm and send' }).click();
  await expect(page.getByRole('table', { name: 'Payroll approval progress' })).toContainText('Waiting for sections');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/hr/payroll/run-payroll?month=2026-09&actor=review-only');
  await page.getByRole('button', { name: 'Primary' }).click();
  const detail = page.getByRole('dialog', { name: 'Section Review Batches' });
  await expect(detail.getByRole('table')).toContainText('Leave units');
  await expect(detail.getByText(/₹|Earnings|Net pay/)).toHaveCount(0);
  await detail.getByRole('button', { name: 'Mark section reviewed' }).click();
  await page.getByRole('button', { name: 'Mark section reviewed' }).click();
  await expect(detail.getByText('Batch reviewed.')).toBeVisible();
  expect(reviewerRequests.every((path) => path.startsWith('/api/payroll/run/submissions'))).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto('/hr/payroll/run-payroll?month=2026-09&actor=principal');
  await page.getByRole('button', { name: /Approval progress/ }).click();
  const approval = page.getByRole('dialog', { name: 'Payroll Approval Progress' });
  await expect(approval.getByText('Awaiting principal approval', { exact: true })).toBeVisible();
  await expect(approval.getByRole('button', { name: 'Return to HR' })).toBeEnabled();
  await page.setViewportSize({ width: 1280, height: 720 });
  const exportPdf = approval.getByRole('button', { name: 'Review sheet PDF' });
  await exportPdf.scrollIntoViewIfNeeded();
  await expect(exportPdf).toBeInViewport({ ratio: 1 });
  await expect.poll(() => exportPdf.evaluate((button) => {
    const footer = button.closest('[role="dialog"]')?.querySelector('.MuiDialogActions-root');
    return footer && button.getBoundingClientRect().bottom <= footer.getBoundingClientRect().top;
  })).toBe(true);
  await page.getByRole('button', { name: 'Approve and finalize' }).click();
  let releasePage!: () => void;
  const heldPage = new Promise<void>((resolve) => { releasePage = resolve; });
  await page.route('**/api/payroll/run/submissions/page?*', async (route) => {
    await heldPage;
    await route.continue();
  });
  const refresh = page.waitForRequest((req) =>
    new URL(req.url()).pathname === '/api/payroll/run/submissions/page'
  );
  await page.getByRole('button', { name: 'Confirm finalization' }).click();
  try {
    await refresh;
    await expect(approval.getByText('1 staff finalized.')).toBeVisible();
    await expect(approval.getByText('Finalized', { exact: true })).toBeVisible();
    await expect(approval.getByText('Awaiting principal approval', { exact: true })).toHaveCount(0);
    await expect(approval.getByRole('button', { name: 'Approve and finalize' })).toHaveCount(0);
  } finally {
    releasePage();
  }
  await expect(approval.getByRole('progressbar', { name: 'Loading payroll batches' })).toHaveCount(0);
  await expect(approval.getByText('Finalized', { exact: true })).toBeVisible();
  expect(commands).toEqual(['section-reviews', 'review', 'finalize']);
});

test('routes section payroll for review and requires an HR override after return', async ({ page }) => {
  const workbench = '/hr/payroll/run-payroll?month=2026-09&previewRunId=run-1';
  await page.goto('/hr/payroll/setting/approval-workflow?actor=manager');
  await page.getByRole('radio', { name: /^Section Review Section heads/ }).check();
  await page.getByRole('button', { name: 'Add section' }).click();
  await page.getByRole('combobox', { name: /School section/ }).click();
  await page.getByRole('option', { name: 'Primary', exact: true }).click();
  await page.getByRole('combobox', { name: /Review role/ }).click();
  await page.getByRole('option', { name: 'Primary principal', exact: true }).click();
  await page.getByText('1 eligible reviewer').click();
  await expect(page.getByText('Test Section Principal')).toBeVisible();
  await page.getByRole('textbox', { name: /Reason for change/ }).fill('Enable the synthetic workflow');
  await page.getByRole('button', { name: 'Save workflow' }).click();
  await expect(page.getByRole('radio', { name: /^Section Review Current/ })).toBeChecked();

  await page.goto(`${workbench}&actor=section-hr`);
  await page.getByRole('checkbox', { name: 'Select payroll for Asha Rao' }).check();
  await page.getByRole('button', { name: 'Send for section review' }).click();
  await page.getByRole('button', { name: 'Confirm and send' }).click();
  await expect(page.getByText('Sent 1 batch for section review.')).toBeVisible();
  await page.reload();
  await page.getByRole('checkbox', { name: 'Select payroll for Asha Rao' }).check();
  await expect(page.getByRole('button', { name: 'Lock Reviewed', exact: true })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Unmark', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Send for section review' })).toHaveCount(0);
  await expect(page.getByText('Awaiting section review', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Lock Reviewed', exact: true }).click();
  const pendingLock = page.getByRole('dialog', { name: 'Lock Reviewed Payroll Rows' });
  await expect(pendingLock.getByRole('textbox', { name: /Section review override reason/ })).toHaveAttribute('required');
  await expect(pendingLock.getByRole('button', { name: 'Lock reviewed payroll', exact: true })).toBeDisabled();

  const registerUrl = '**/api/payroll/run/register?*';
  await page.route(registerUrl, async (route) => {
    const response = await route.fetch();
    const result = await response.json();
    result.registerItems = result.registerItems.map((item: { employeeId: string }) =>
      item.employeeId === 'fixture-staff-1' ? { ...item, reviewStatus: 'PENDING' } : item
    );
    await route.fulfill({ response, json: result });
  });
  await page.reload();
  await page.getByRole('checkbox', { name: 'Select payroll for Asha Rao' }).check();
  await expect(page.getByRole('button', { name: 'Mark Reviewed', exact: true })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Lock Reviewed', exact: true })).toBeDisabled();
  await page.unroute(registerUrl);

  await page.goto(`${workbench}&actor=section-reviewer`);
  await page.getByRole('button', { name: /Section review batches/ }).click();
  const reviewerBatch = page.getByRole('dialog', { name: 'Section Review Batches' });
  await expect(reviewerBatch.getByText('Asha Rao (PAY-001)')).toBeVisible();
  await expect(reviewerBatch.getByRole('button', { name: 'Mark section reviewed' })).toBeVisible();
  await expect(reviewerBatch.getByRole('button', { name: 'Finalize batch' })).toHaveCount(0);
  await reviewerBatch.getByRole('button', { name: 'Return to HR' }).click();
  const returnBatch = page.getByRole('dialog', { name: 'Return to HR' });
  await expect(returnBatch.getByRole('button', { name: 'Return to HR' })).toBeDisabled();
  await returnBatch.getByRole('textbox', { name: /Reason/ }).fill('Confirm payable days.');
  await returnBatch.getByRole('button', { name: 'Return to HR' }).click();
  await expect(reviewerBatch.getByText('Confirm payable days.')).toBeVisible();

  await page.goto(`${workbench}&actor=section-hr`);
  await page.getByRole('checkbox', { name: 'Select payroll for Asha Rao' }).check();
  await page.getByRole('button', { name: 'Lock Reviewed', exact: true }).click();
  const lock = page.getByRole('dialog', { name: 'Lock Reviewed Payroll Rows' });
  const confirmLock = lock.getByRole('button', { name: 'Lock reviewed payroll', exact: true });
  await confirmLock.click();
  await expect(lock.getByRole('textbox', { name: /Section review override reason/ })).toHaveAttribute('required');
  await expect(confirmLock).toBeDisabled();
  await lock.getByRole('textbox', { name: /Section review override reason/ }).fill('Approved exception');
  const recorded = page.waitForRequest((request) =>
    request.method() === 'POST' && new URL(request.url()).pathname === '/api/payroll/run'
  );
  await confirmLock.click();
  expect((await recorded).postDataJSON()).toMatchObject({
    employeeIds: ['fixture-staff-1'],
    sectionReviewOverrideReason: 'Approved exception',
  });
  await expect(lock).toHaveCount(0);
  await expect(page.getByRole('row', { name: /Asha Rao/ })).toContainText('Finalized');
});

test('Bank review keeps submission and approval separate on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  for (const actor of ['maker', 'reviewer']) {
    await page.goto(`/hr/payroll/bank-review?actor=${actor}`);
    await expect(page.getByText('0012345678')).toHaveCount(0);
    await page.getByRole('button', { name: 'Review bank change' }).click();
    await expect(page.getByText('0012345678')).toBeVisible();
    const approve = page.getByRole('button', { name: 'Approve bank change' });
    if (actor === 'maker') {
      await expect(approve).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Withdraw request' })).toBeVisible();
    } else {
      await expect(
        page.getByText('Check the proposed account against the bank document before approving.')
      ).toBeVisible();
      const response = page.waitForResponse(/bank-changes\/request-1\/decision/);
      await approve.click();
      expect((await response).status()).toBe(204);
      await expect(page.getByText('0012345678')).toHaveCount(0);
    }
  }
});
