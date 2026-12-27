import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';

const screens = [
  { path: '/hr/dashboard', ready: 'Needs Your Attention', read: '/api/hr/dashboard/overview' },
  { path: '/hr/attendance-dashboard', ready: 'Daily Status', read: '/api/hr/dashboard/attendance' },
  {
    path: '/hr/payroll?month=2026-12',
    ready: 'Payroll Progress',
    read: '/api/payroll/run/overview',
  },
  {
    path: '/hr/leave-center',
    ready: 'Requests to Decide',
    read: '/api/leave-management/team-overview',
  },
  { path: '/hr/policies', ready: 'School Defaults', read: null },
];
const withParams = (path: string, params: string) =>
  `${path}${path.includes('?') ? '&' : '?'}${params}`;

const recordRequests = (page: Page) => {
  const requests: { method: string; pathname: string }[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith('/api/')) requests.push({ method: request.method(), pathname });
  });
  return requests;
};
const section = (page: Page, name: string) => page.getByRole('region', { name, exact: true });

screens.forEach(({ path, ready, read }) => {
  [
    [390, 844],
    [768, 1024],
    [1440, 900],
  ].forEach(([width, height]) => {
    ['light', 'dark'].forEach((theme) => {
      test(`${path} is readable at ${width}px in ${theme}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await page.goto(withParams(path, `theme=${theme}`));
        await expect(section(page, ready)).toBeVisible();
        await expect(section(page, ready).locator('.MuiSkeleton-root')).toHaveCount(0);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
        ).toBe(true);
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`)).toEqual([]);
      });
    });
  });

  if (!read) return;
  test(`${path} loads from one dashboard read and never writes`, async ({ page }) => {
    const requests = recordRequests(page);
    await page.goto(path);
    await expect(section(page, ready).locator('.MuiSkeleton-root')).toHaveCount(0);
    await page.waitForLoadState('networkidle');
    expect(requests.filter(({ pathname }) => pathname === read)).toHaveLength(1);
    expect(requests.filter(({ method }) => method !== 'GET')).toEqual([]);
    const otherDashboards = screens.map((screen) => screen.read).filter((other) => other !== read);
    expect(requests.filter(({ pathname }) => otherDashboards.includes(pathname))).toEqual([]);
  });
});

test('policy defaults are keyboard links and checks stay closed on entry', async ({ page }) => {
  const requests = recordRequests(page);
  await page.goto('/hr/policies');
  await expect(page.getByRole('button', { name: 'Review School Policies' })).toHaveAttribute(
    'aria-expanded',
    'false'
  );
  expect(requests).toEqual([]);
  const defaults = section(page, 'School Defaults').getByRole('link');
  await expect(defaults).toHaveCount(4);
  await defaults.first().focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Attendance Policies' })).toBeFocused();
  await expect(page.getByRole('link', { name: 'Staff & Group Exceptions' })).toBeVisible();
});

test('the overview ranks work by urgency and links to where it is done', async ({ page }) => {
  await page.goto('/hr/dashboard');
  const attention = section(page, 'Needs Your Attention');
  const items = attention.getByRole('listitem');
  await expect(items).toHaveCount(9);
  await expect(attention.getByText('9 tasks')).toBeVisible();
  await Promise.all(
    ['Today', 'Soon', 'Open'].map((name) =>
      expect(attention.getByRole('list', { name, exact: true }).getByRole('listitem')).toHaveCount(
        3
      )
    )
  );
  await expect(items.first()).toContainText('Decide 2 leave requests');
  await expect(items.first().getByRole('link')).toHaveAttribute(
    'href',
    '/hr/leave-center?tab=team'
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(items).toHaveCount(6);
  await expect(attention.getByRole('heading', { name: 'Open' })).toBeHidden();
  await attention.getByRole('button', { name: 'Show 3 more' }).press('Enter');
  await expect(items).toHaveCount(9);
  await expect(attention.getByRole('heading', { name: 'Open' })).toBeVisible();
  await attention.getByRole('button', { name: 'Show fewer' }).press('Space');
  await expect(items).toHaveCount(6);
});

test('choosing an earlier day previews it without another read', async ({ page }) => {
  const requests = recordRequests(page);
  await page.goto('/hr/dashboard');
  const days = page.getByRole('list', { name: 'Last seven days' });
  await days.getByRole('button', { name: /^Thu/ }).click();
  await expect(days.getByRole('button', { name: /^Thu/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Present').first()).toBeVisible();
  expect(requests.filter(({ pathname }) => pathname.includes('/hr/dashboard/'))).toHaveLength(1);
});

test('failed areas say so and are never shown as zero or all clear', async ({ page }) => {
  await page.goto('/hr/dashboard?scenario=failed');
  await expect(section(page, 'Needs Your Attention')).toContainText(
    'Could not check attendance, leave and payroll'
  );
  await expect(page.getByText(/all caught up/)).toHaveCount(0);
  await expect(section(page, 'Attendance Today')).toContainText('could not be loaded');
  await expect(section(page, 'Attendance Today').getByText(/\d/)).toHaveCount(0);
});

test('a quiet school is told that nothing is waiting', async ({ page }) => {
  await page.goto('/hr/dashboard?scenario=quiet');
  await expect(page.getByText(/You’re all caught up/)).toBeVisible();
  await page.goto('/hr/payroll?month=2026-12&scenario=quiet');
  await expect(page.getByText('Everyone is paid for this month.')).toBeVisible();
  await expect(page.getByText('Nothing is blocking this month.')).toBeVisible();
});

[
  { device: 'desktop', width: 1440 },
  { device: 'phone', width: 390 },
].forEach(({ device, width }) => {
  test(`the payroll month can be picked from the calendar on a ${device}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/hr/payroll?month=2026-12');
    await page.getByRole('button', { name: /Choose date/ }).click();
    await page.getByRole('radio', { name: 'November' }).click();
    await expect(page).toHaveURL(/month=2026-11/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});

test('each payroll problem opens the staff it affects', async ({ page }) => {
  await page.goto('/hr/payroll?month=2026-12');
  const issues = section(page, 'What’s Blocking Payslips');
  const links = [
    ['No attendance recorded (3)', 'NO_ATTENDANCE'],
    ['Some days not covered (8)', 'PAYROLL_DAY_COVERAGE_REQUIRED'],
    ['See staff: No salary structure', 'MISSING_SALARY_STRUCTURE'],
    ['Review school PF coverage and previous membership', 'PF_MEMBERSHIP_REVIEW_REQUIRED'],
  ];
  await Promise.all(
    links.map(([name, code]) =>
      expect(issues.getByRole('link', { name, exact: true })).toHaveAttribute(
        'href',
        `/hr/payroll/run-payroll?month=2026-12&registerIssueCode=${code}`
      )
    )
  );
  await expect(issues.getByText('Salary structure missing')).toHaveCount(0);

  await page.goto('/hr/payroll?month=2026-12&grants=HR.PayrollManagement.Dashboard.View');
  await expect(issues.getByText('No salary structure (4)')).toBeVisible();
  await expect(issues.getByRole('link')).toHaveCount(0);
});

test('a month outside the academic year moves to one that has payroll', async ({ page }) => {
  await page.goto('/hr/payroll?month=2025-01');
  await expect(page).toHaveURL(/month=20(26|27)-\d\d/);
  await expect(section(page, 'Payroll Progress')).toBeVisible();
});

test('partial access shows only permitted areas and no dead links', async ({ page }) => {
  await page.goto('/hr/dashboard?grants=HR.Dashboard.View,HR.Employee.EmployeeList.View');
  await expect(section(page, 'People')).toBeVisible();
  await expect(page.getByRole('region')).toHaveCount(1);
  await expect(page.getByText(/Payroll/)).toHaveCount(0);

  const requests = recordRequests(page);
  await page.goto('/hr/dashboard?grants=HR.Employee.EmployeeList.View');
  await expect(page.getByText('No permission').or(page.getByRole('alert'))).toBeVisible();
  expect(requests.filter(({ pathname }) => pathname.includes('/hr/dashboard/'))).toEqual([]);
});

test('a failed refresh keeps the last figures and marks them stale', async ({ page }) => {
  await page.goto('/hr/dashboard');
  await expect(page.getByText('124 of 143 expected staff members present')).toBeVisible();
  await page.route('**/api/hr/dashboard/overview*', (route) =>
    route.fulfill({ status: 503, json: { message: 'Synthetic outage' } })
  );
  const refresh = page.getByRole('button', { name: 'Refresh HR dashboard' });
  await refresh.click();
  await expect(page.getByRole('alert')).toContainText('may be stale');
  await expect(page.getByText(/Stale · Updated/)).toBeVisible();
  await expect(page.getByText('124 of 143 expected staff members present')).toBeVisible();
  await page.unroute('**/api/hr/dashboard/overview*');
  await refresh.click();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('revoked access clears figures that were already on screen', async ({ page }) => {
  await page.goto('/hr/dashboard');
  await expect(section(page, 'Attendance Today')).toBeVisible();
  await page.route('**/api/hr/dashboard/overview*', (route) =>
    route.fulfill({ status: 403, json: {} })
  );
  await page.getByRole('button', { name: 'Refresh HR dashboard' }).click();
  await expect(
    page.getByText('You do not have permission to view the HR dashboard.')
  ).toBeVisible();
  await expect(section(page, 'Attendance Today')).toHaveCount(0);
});

test('retired filters are removed from the address with an explanation', async ({ page }) => {
  await page.goto('/hr/dashboard?department=Science&date=2026-12-01');
  await expect(page.getByText(/This dashboard always shows today/)).toBeVisible();
  await expect(page).toHaveURL(/\/hr\/dashboard$/);
});

test('loading keeps the headings in place so content does not jump', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/hr/dashboard/overview*', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/hr/dashboard');
  const heading = page.getByRole('heading', { name: 'Needs Your Attention' });
  await expect(page.locator('.MuiSkeleton-root').first()).toBeVisible();
  const before = await heading.boundingBox();
  release();
  await expect(page.locator('.MuiSkeleton-root')).toHaveCount(0);
  const after = await heading.boundingBox();
  expect(Math.abs((after?.y ?? 0) - (before?.y ?? 0))).toBeLessThanOrEqual(1);
});

test('the phone dashboard keeps Refresh alongside the title', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/hr/dashboard');
  await expect(section(page, 'Needs Your Attention')).toBeVisible();
  const title = page.getByRole('heading', { name: 'HR Dashboard', exact: true });
  const refresh = page.getByRole('button', { name: 'Refresh HR dashboard' });
  const [heading, action] = await Promise.all([title.boundingBox(), refresh.boundingBox()]);
  if (!heading || !action) throw new Error('Missing dashboard title or Refresh button');
  expect(action.x).toBeGreaterThan(heading.x + heading.width);
  expect(Math.abs(action.y + action.height / 2 - (heading.y + heading.height / 2))).toBeLessThan(2);
});

test('a short payroll status fits its content beside six months of history', async ({ page }) => {
  await page.goto('/hr/payroll?month=2026-12&scenario=quiet');
  const issues = section(page, 'What’s Blocking Payslips');
  const history = section(page, 'Net Pay by Month');
  await expect(issues.getByText('Nothing is blocking this month.')).toBeVisible();
  await expect(history.getByRole('listitem')).toHaveCount(6);
  const [status, trend] = await Promise.all([issues.boundingBox(), history.boundingBox()]);
  if (!status || !trend) throw new Error('Missing payroll status or monthly history');
  expect(status.x + status.width).toBeLessThan(trend.x);
  expect(status.height).toBeLessThan(trend.height / 2);
});

[320, 360, 390, 540].forEach((width) => {
  test(`Leave Center scrolls by complete tabs at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/hr/leave-center');
    const tabs = page.getByRole('tab');
    await expect(tabs).toHaveCount(4);
    const perPage = width === 320 ? 1 : 2;
    const expectVisibleTabs = async (first: number) => {
      await Promise.all(
        [0, 1, 2, 3].map((i) =>
          i >= first && i < first + perPage
            ? expect(tabs.nth(i)).toBeInViewport({ ratio: 0.99 })
            : expect(tabs.nth(i)).not.toBeInViewport()
        )
      );
    };
    await expectVisibleTabs(0);
    await page.getByRole('button', { name: 'Scroll leave tabs right' }).click();
    await expectVisibleTabs(perPage);
    await tabs.nth(perPage).press('End');
    await expect(tabs.last()).toBeFocused();
    await expectVisibleTabs(4 - perPage);
    await tabs.last().press('Home');
    await expect(tabs.first()).toBeFocused();
    await expectVisibleTabs(0);
  });
});

test('reviewers open on Team and can reach one request', async ({ page }) => {
  await page.goto('/hr/leave-center');
  await expect(page.getByRole('tab', { name: 'Team' })).toHaveAttribute('aria-selected', 'true');
  await expect(
    page.getByRole('link', { name: 'Review leave request from Vikram Shah' })
  ).toHaveAttribute('href', '/hr/leave-center?tab=approvals&leave=leave-1');
});
