import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ request }) => {
  await request.get('/fixture/reset');
});

test('distinguishes two accounts with the same full name in permission actions', async ({
  page,
}) => {
  await page.route('**/api/security/user-directory?*', (route) =>
    route.fulfill({
      json: {
        items: [
          { id: 'qa-1', userName: 'qa-first', name: 'QA', surname: 'Educator' },
          { id: 'qa-2', userName: 'qa-second', name: 'QA', surname: 'Educator' },
        ],
        totalCount: 2,
      },
    })
  );
  await page.goto('/?managePermissions', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('QA Educator', { exact: true })).toHaveCount(2);
  await Promise.all(
    ['qa-first', 'qa-second'].map(async (userName) => {
      await expect(
        page.getByRole('button', { name: `Module Permission for QA Educator (${userName})` })
      ).toBeVisible();
    })
  );
});

test('pages the directory on demand, searches all users, and toggles Role through Columns', async ({
  page,
}) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const table = page.getByRole('table', { name: 'User Management table' });
  await expect(table.getByText('QA User 01', { exact: true })).toBeVisible();
  await expect(table.locator('thead th')).toHaveText([
    'Full Name',
    'Role',
    'Email',
    'Mobile No.',
    'Actions',
  ]);
  await expect(table.getByText('No role assigned')).toBeVisible();
  await expect(table.getByText('QA User 12', { exact: true })).toHaveCount(0);
  const nextRequest = page.waitForRequest(
    (request) =>
      request.url().includes('/user-directory?') &&
      new URL(request.url()).searchParams.get('skipCount') === '10'
  );
  await page.getByRole('button', { name: 'Go to next page' }).click();
  await nextRequest;
  await expect(table.getByText('QA User 12', { exact: true })).toBeVisible();
  await expect(table.getByText('HR Manager', { exact: true })).toBeVisible();
  await expect(table.getByText('QA User 01', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Go to next page' })).toBeDisabled();
  await page
    .getByRole('textbox', { name: 'Search users by name, email, or mobile number' })
    .fill('QA User 01');
  await expect(table.getByText('QA User 01', { exact: true })).toBeVisible();
  await expect(page.getByText('1–1 of 1', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sort by Role', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Columns', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Role', exact: true }).uncheck();
  await expect(table.getByRole('columnheader', { name: /Role/ })).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'Role', exact: true }).check();
  await page.keyboard.press('Escape');
  await expect(table.getByRole('columnheader', { name: /Role/ })).toBeVisible();
});

test('filters by role with search and server pagination', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const role = page.getByRole('combobox', { name: 'Role', exact: true });
  const search = page.getByRole('textbox', {
    name: 'Search users by name, email, or mobile number',
  });
  const next = page.getByRole('button', { name: 'Go to next page' });
  const table = page.getByRole('table', { name: 'User Management table' });

  await expect(role).toHaveText('All Roles');
  await expect(page.getByText('1–10 of 12', { exact: true })).toBeVisible();
  await next.click();
  await expect(table.getByText('QA User 12', { exact: true })).toBeVisible();
  await role.click();
  await expect(page.getByRole('option')).toHaveText([
    'All Roles',
    'Admin',
    'HR Manager',
    'Support',
    'Teacher',
  ]);
  await page.getByRole('option', { name: 'Support', exact: true }).click();
  await expect(page.getByText('1–10 of 11', { exact: true })).toBeVisible();
  await expect(table.getByText('QA User 01', { exact: true })).toHaveCount(0);
  const rolePage = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return (
      url.pathname.endsWith('/user-directory') &&
      url.searchParams.get('roleId') === 'role-support' &&
      url.searchParams.get('skipCount') === '10'
    );
  });
  await next.click();
  await rolePage;
  await expect(page.getByText('11–11 of 11', { exact: true })).toBeVisible();
  await search.fill('QA User 02');
  await expect(table.getByText('QA User 02', { exact: true })).toBeVisible();
  await expect(page.getByText('1–1 of 1', { exact: true })).toBeVisible();
  await role.click();
  await page.getByRole('option', { name: 'Teacher', exact: true }).click();
  await expect(table.getByText('No results found for “QA User 02”')).toBeVisible();
  await expect(table.getByText('QA User 02', { exact: true })).toHaveCount(0);
  await expect(search).toHaveValue('QA User 02');
  await role.click();
  await page.getByRole('option', { name: 'All Roles', exact: true }).click();
  await expect(table.getByText('QA User 02', { exact: true })).toBeVisible();
});

[1440, 390].forEach((width) => {
  test(`role labels wrap and controls remain accessible at ${width}px in both themes`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page
      .getByRole('textbox', { name: 'Search users by name, email, or mobile number' })
      .fill('QA User 12');
    await expect(page.getByText('Teacher', { exact: true })).toBeVisible();
    await page.getByText('Teacher', { exact: true }).scrollIntoViewIfNeeded();
    if (width === 390) {
      await page.locator('.MuiTableContainer-root').evaluate((element) => {
        element.scrollLeft = 220;
      });
      await expect(page.getByText('Teacher', { exact: true })).toBeInViewport();
    }
    const checkTheme = async (theme: string) => {
      await page.locator('.MuiInputLabel-root').evaluateAll(async (elements) => {
        await Promise.all(
          elements.flatMap((element) =>
            element.getAnimations().map((animation) => animation.finished)
          )
        );
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
      ).toBe(true);
      const result = await new AxeBuilder({ page })
        .include('main')
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
      expect(result.violations).toEqual([]);
      await page.screenshot({ path: test.info().outputPath(`roles-${width}-${theme}.png`) });
    };
    await checkTheme('light');
    await page.getByRole('button', { name: 'Switch theme' }).click();
    await checkTheme('dark');
  });
});

test('list errors retry and an empty directory retains its table controls', async ({
  page,
  request,
}) => {
  await request.get('/fixture/control?fail=true');
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('alert')).toContainText('Synthetic user list unavailable');
  await request.get('/fixture/control?empty=true');
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByText('No users are available.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Columns', exact: true })).toBeVisible();
});

test('saves direct academic scope and keeps a stale draft visible until reloading', async ({
  page,
  context,
}) => {
  const otherSession = await context.newPage();
  await otherSession.setViewportSize({ width: 390, height: 844 });
  try {
    await Promise.all(
      [page, otherSession].map(async (session) => {
        await session.goto('/?academic=write', { waitUntil: 'domcontentloaded' });
        await session.getByRole('button', { name: 'Academic Permission for QA User 01' }).click();
        await expect(session.getByRole('dialog', { name: 'Academic Permission' })).toBeVisible();
        await expect(session.getByRole('checkbox', { name: 'Access to CBSE' })).not.toBeChecked();
        await expect(
          session.getByRole('checkbox', { name: 'Access to State Board' })
        ).not.toBeChecked();
        await expect(session.getByRole('button', { name: 'Submit' })).toBeDisabled();
      })
    );

    await page.getByRole('checkbox', { name: 'Access to CBSE' }).check();
    const firstWrite = page.waitForRequest(
      (request) => request.method() === 'PUT' && request.url().endsWith('/manual-academic-scope')
    );
    await page.getByRole('button', { name: 'Submit' }).click();
    expect((await firstWrite).postDataJSON()).toEqual({
      userIds: ['qa-1'],
      academicYearId: 'fixture-year',
      scopes: [{ educationBoardId: 'board-1' }],
      clearExisting: false,
      expectedRevision: '0'.repeat(64),
    });
    await expect(page.getByRole('dialog')).toBeHidden();

    const secondChoice = otherSession.getByRole('checkbox', { name: 'Access to State Board' });
    await secondChoice.check();
    await otherSession.getByRole('button', { name: 'Submit' }).click();
    await expect(otherSession.getByText(/changed after you opened this dialog/)).toBeVisible();
    await expect(secondChoice).toBeChecked();
    await expect(otherSession.getByRole('button', { name: 'Submit' })).toBeDisabled();
    otherSession.once('dialog', (dialog) => dialog.accept());
    await otherSession.getByRole('button', { name: 'Reload assignments' }).click();
    await expect(otherSession.getByRole('checkbox', { name: 'Access to CBSE' })).toBeChecked();
    await expect(secondChoice).not.toBeChecked();
    await expect(otherSession.getByRole('button', { name: 'Submit' })).toBeDisabled();
    await expect(otherSession.getByRole('button', { name: 'Cancel' })).toBeInViewport();
  } finally {
    await otherSession.close();
  }
});
