import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/auth/session', (route) => route.fulfill({ json: null }));
});

test('shows the shared denial page and only requests the Department tree', async ({ page }) => {
  const requests: string[] = [];
  let releaseRead!: () => void;
  const pendingRead = new Promise<void>((resolve) => {
    releaseRead = resolve;
  });
  await page.route('**/api/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/api/auth/session') return route.fallback();
    requests.push(pathname);
    await pendingRead;
    return route.fulfill({ status: 403, json: {} });
  });

  await page.goto('/', { waitUntil: 'domcontentloaded' });

  try {
    await expect(page.getByRole('progressbar', { name: 'Loading departments' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Department', exact: true })).toHaveCount(0);
  } finally {
    releaseRead();
  }
  await expect(page.getByRole('heading', { name: 'No permission' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Department', exact: true })).toHaveCount(0);
  await expect(page.getByText('No Department Created')).toHaveCount(0);
  expect(requests).toEqual(['/api/organization-units/tree']);
});

test('retries a temporary failure and shows authorized empty and populated results', async ({
  page,
}) => {
  let attempts = 0;
  await page.route('**/api/organization-units/tree', (route) => {
    attempts += 1;
    if (attempts === 1) return route.fulfill({ status: 503, json: {} });
    return route.fulfill({
      json: attempts === 2 ? [] : [{ key: 'test-department', title: 'Curriculum', children: [] }],
    });
  });

  await page.goto('/', { waitUntil: 'domcontentloaded' });

  await expect(page.getByText('Departments could not be loaded.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Department', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByText('No Department Created')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Department', exact: true })).toBeVisible();

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Curriculum')).toBeVisible();
  expect(attempts).toBe(3);
});
