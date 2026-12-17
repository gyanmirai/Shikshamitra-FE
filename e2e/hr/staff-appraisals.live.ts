/* eslint-disable import/no-extraneous-dependencies */
import { randomUUID } from 'node:crypto';
import { test, expect, type Page } from '@playwright/test';

const workspace = '/hr/professional-management/appraisals';

function setting(key: string) {
  const value = process.env[key];
  if (!value) throw new Error(`Set ${key} for the synthetic appraisal school.`);
  return value;
}

function localOrigin(key: string) {
  const url = new URL(setting(key));
  if (!['localhost', '127.0.0.1'].includes(url.hostname)) throw new Error('Loopback only');
  return url.origin;
}

async function login(page: Page, username: string) {
  // Repeat visitors have already completed the optional UI tour.
  await page.addInitScript(() => window.localStorage.setItem('onboarding_completed', 'true'));
  await page.goto('/login');
  await page.getByLabel('School code', { exact: true }).fill(setting('E2E_TENANT'));
  await page.getByLabel('Email or username', { exact: true }).fill(username);
  await page.getByLabel('Password', { exact: true }).fill(setting('E2E_APPRAISAL_PASSWORD'));
  await page.getByRole('button', { name: /Sign in/i }).click();
  await expect
    .poll(async () => {
      const response = await page.request.get('/api/auth/session');
      return response.ok() && Boolean((await response.json())?.accessToken);
    })
    .toBe(true);
}

async function openReview(page: Page, cycle: string) {
  await page.goto(workspace);
  await page.getByRole('textbox', { name: 'Search staff or cycle' }).fill(cycle);
  await page.getByText(cycle, { exact: true }).click();
  await expect(page.getByText('Review History', { exact: true })).toBeVisible();
}

async function submit(page: Page, name: string, endpoint: string, expectedStatus = 200) {
  await page.getByRole('button', { name, exact: true }).click();
  const saved = page.waitForResponse(
    (response) => response.request().method() === 'POST' && response.url().endsWith(`/${endpoint}`)
  );
  await page
    .getByRole('dialog', { name: `${name}?` })
    .getByRole('button', { name, exact: true })
    .click();
  expect((await saved).status()).toBe(expectedStatus);
  if (expectedStatus !== 200) return;
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
  ).toBe(true);
}

async function score(page: Page, value: number, evidence: string) {
  await page.getByRole('combobox', { name: 'Score' }).click();
  await page.getByRole('option', { name: `${value} / 5` }).click();
  await page.getByRole('textbox', { name: 'Evidence' }).fill(evidence);
}

async function launch(manager: Page, cycle: string) {
  const api = localOrigin('E2E_API_URL');
  const staffName = setting('E2E_APPRAISAL_STAFF');
  const reviewerName = setting('E2E_APPRAISAL_REVIEWER');
  await login(manager, setting('E2E_APPRAISAL_MANAGER'));
  const years = manager.waitForResponse(`${api}/api${workspace}/years`);
  await manager.goto(workspace);
  expect((await years).status()).toBe(200);
  await manager.getByRole('button', { name: 'New cycle' }).click();
  await manager.getByRole('textbox', { name: 'Cycle name' }).fill(cycle);
  await manager.getByRole('button', { name: 'Add criterion' }).click();
  await manager.getByRole('textbox', { name: 'Criterion 1' }).fill('વિષયની સમજ');
  await manager.getByRole('combobox', { name: 'Staff member' }).fill(staffName);
  await manager.getByRole('option', { name: staffName }).click();
  await manager.getByRole('combobox', { name: 'Reviewer' }).fill(reviewerName);
  await manager.getByRole('option', { name: reviewerName }).click();
  await manager.getByRole('button', { name: 'Add assignment' }).click();
  await submit(manager, 'Launch cycle', 'cycles');
}

test('four authenticated school accounts complete an appraisal and correct the published result', async ({
  browser,
  baseURL,
}) => {
  expect(baseURL).toBe(localOrigin('E2E_BASE_URL'));
  const cycle = `Live appraisal ${randomUUID()}`;
  const staffName = setting('E2E_APPRAISAL_STAFF');
  const reviewerName = setting('E2E_APPRAISAL_REVIEWER');
  const [manager, staff, reviewer, resolver] = await Promise.all(
    [1440, 390, 768, 1280].map((width) =>
      browser.newPage({ baseURL, viewport: { width, height: 900 } })
    )
  );
  try {
    await launch(manager, cycle);
    await login(staff, staffName);
    await openReview(staff, cycle);
    await expect(staff.getByRole('button', { name: 'New cycle', includeHidden: true })).toHaveCount(
      0
    );
    await staff.getByRole('textbox', { name: 'Reflection' }).fill('Used pair work.');
    await submit(staff, 'Submit reflection', 'reflect');

    await login(reviewer, reviewerName);
    await openReview(reviewer, cycle);
    await score(reviewer, 3, 'Observed participation.');
    await reviewer.getByRole('textbox', { name: 'Feedback' }).fill('Keep the pair work.');
    await reviewer
      .getByRole('textbox', { name: 'Development plan' })
      .fill('Observe a second lesson.');
    await submit(reviewer, 'Submit review', 'review');
    await openReview(staff, cycle);
    await expect(staff.getByText('Keep the pair work.')).toHaveCount(0);
    await expect(staff.getByText(/Observed participation/)).toHaveCount(0);

    await openReview(manager, cycle);
    await expect(manager.getByText('Observe a second lesson.')).toBeVisible();
    await submit(manager, 'Publish', 'publish');
    await openReview(staff, cycle);
    await expect(staff.getByText('Keep the pair work.')).toBeVisible();
    await staff.getByRole('checkbox', { name: 'Dispute this appraisal' }).check();
    await staff.getByRole('textbox', { name: 'Response' }).fill('Consider the second lesson.');
    await submit(staff, 'Dispute', 'respond');

    await login(resolver, setting('E2E_APPRAISAL_RESOLVER'));
    await openReview(resolver, cycle);
    await expect(resolver.getByText('Consider the second lesson.')).toBeVisible();
    await resolver.getByRole('checkbox', { name: 'Correct ratings' }).check();
    await score(resolver, 4, 'Every pair presented.');
    await resolver.getByRole('textbox', { name: 'Resolution' }).fill('Reviewed both lessons.');
    await submit(resolver, 'Resolve', 'resolve');
    await openReview(staff, cycle);
    await expect(staff.getByText('Reviewed both lessons.')).toBeVisible();
    await expect(staff.getByText('3 / 5 · Observed participation.')).toBeVisible();
    await expect(staff.getByText('4 / 5 · Every pair presented.')).toBeVisible();
  } finally {
    await Promise.all([manager, staff, reviewer, resolver].map((page) => page.close()));
  }
});

test('reassignment invalidates a stale reflection and the replacement review can be acknowledged', async ({
  browser,
  baseURL,
}) => {
  expect(baseURL).toBe(localOrigin('E2E_BASE_URL'));
  const cycle = `Reassignment ${randomUUID()}`;
  const alternate = setting('E2E_APPRAISAL_ALTERNATE');
  const [manager, staff, reviewer, replacement] = await Promise.all(
    [1440, 390, 768, 1280].map((width) =>
      browser.newPage({ baseURL, viewport: { width, height: 900 } })
    )
  );
  try {
    await launch(manager, cycle);
    await login(staff, setting('E2E_APPRAISAL_STAFF'));
    await openReview(staff, cycle);
    const reflection = staff.getByRole('textbox', { name: 'Reflection' });
    await reflection.fill('Stale attempt');

    await openReview(manager, cycle);
    await manager.getByRole('combobox', { name: 'New reviewer' }).fill(alternate);
    await manager.getByRole('option', { name: alternate }).click();
    await manager.getByRole('textbox', { name: 'Reason' }).fill('Changed responsibilities.');
    await submit(manager, 'Reassign reviewer', 'reassign');
    await submit(staff, 'Submit reflection', 'reflect', 409);
    await openReview(staff, cycle);
    await expect(staff.getByRole('dialog')).toContainText(alternate);
    await expect(reflection).toHaveValue('');
    await reflection.fill('Used exit tickets.');
    await submit(staff, 'Submit reflection', 'reflect');

    await login(reviewer, setting('E2E_APPRAISAL_REVIEWER'));
    await reviewer.goto(workspace);
    const filtered = reviewer.waitForResponse(
      (response) =>
        response.url().includes(`${workspace}/reviews?`) &&
        new URL(response.url()).searchParams.get('search') === cycle
    );
    await reviewer.getByRole('textbox', { name: 'Search staff or cycle' }).fill(cycle);
    expect(await (await filtered).json()).toMatchObject({ items: [], totalCount: 0 });

    await login(replacement, alternate);
    await openReview(replacement, cycle);
    await expect(replacement.getByText('Used exit tickets.')).toBeVisible();
    await score(replacement, 4, 'Reviewed work samples.');
    await replacement.getByRole('textbox', { name: 'Feedback' }).fill('Clear assessment.');
    await replacement.getByRole('textbox', { name: 'Development plan' }).fill('Share examples.');
    await submit(replacement, 'Submit review', 'review');
    await openReview(manager, cycle);
    await submit(manager, 'Publish', 'publish');
    await openReview(staff, cycle);
    await submit(staff, 'Acknowledge', 'respond');
    await openReview(staff, cycle);
    await expect(
      staff.getByRole('dialog').getByText('Acknowledged', { exact: true })
    ).toBeVisible();
    await expect(staff.getByRole('button', { name: 'Acknowledge', exact: true })).toHaveCount(0);
  } finally {
    await Promise.all([manager, staff, reviewer, replacement].map((page) => page.close()));
  }
});
