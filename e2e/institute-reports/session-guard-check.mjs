import { chromium, expect } from '@playwright/test';

const base = process.argv[2] ?? 'http://127.0.0.1:4331/';
const browser = await chromium.launch();
const root = '**/api/app/institute-setup-report';
const request = {
  reportType: 'shift-register',
  format: 'pdf',
  page: 1,
  pageSize: 25,
  filters: {},
  columns: [],
  conditions: [],
  descending: false,
};
const row = {
  id: 'synthetic-shift-job',
  reportTypeId: request.reportType,
  reportType: 'Shift register',
  format: request.format,
  fileName: 'Synthetic_Shift_Report.pdf',
  creationTime: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
};

async function verifyAction({ action, transition }) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const saved = { ...row, status: action === 'Download report' ? 'Completed' : 'Failed' };
  const apiPath = `${root}/exports/${row.id}${action === 'Download report' ? '/download' : ''}`;
  const queue = [];
  const downloads = [];
  const exceptions = [];
  let release;
  let finish;
  const hold = new Promise((resolve) => { release = resolve; });
  const delivered = new Promise((resolve) => { finish = resolve; });
  try {
    await page.route(`${root}/history?*`, async (route) => {
      const items = route.request().headers().authorization === 'Bearer fixture-synthetic-school-one'
        ? [saved]
        : [];
      await route.fulfill({ json: { items, totalCount: items.length } });
    });
    await page.route(`${root}/exports`, (route) =>
      route.fulfill({ json: { ...saved, status: 'Queued', request } })
    );
    await page.route(apiPath, async (route) => {
      await hold;
      try {
        if (action === 'Download report') {
          await route.fulfill({ contentType: 'application/pdf', body: 'Synthetic report bytes' });
        } else {
          await route.fulfill({ json: { ...saved, request } });
        }
      } finally {
        finish();
      }
    });
    page.on('download', (download) => downloads.push(download.suggestedFilename()));
    page.on('request', (candidate) => {
      if (candidate.method() === 'POST' && candidate.url().endsWith('/exports'))
        queue.push(candidate.headers().authorization);
    });
    page.on('pageerror', (error) => exceptions.push(error.message));
    await page.goto(new URL('?session-test', base).href);
    const oldRow = page.getByRole('row').filter({ hasText: 'Shift register' });
    const started = page.waitForRequest((candidate) => candidate.url().endsWith(apiPath.split('**')[1]));
    await oldRow.getByRole('button', { name: action, exact: true }).click();
    await started;
    if (transition) {
      await page.getByRole('button', { name: transition, exact: true }).click();
      await expect(oldRow).toHaveCount(0);
    }
    release();
    await delivered;
    if (transition) {
      // Wait briefly for any unintended download or follow-up request after the response.
      await Promise.race([
        page.waitForEvent('download', { timeout: 750 }),
        page.waitForRequest((candidate) => candidate.method() === 'POST' && candidate.url().endsWith('/exports'), { timeout: 750 }),
      ]).catch(() => undefined);
      expect(downloads, `${action} after ${transition}`).toEqual([]);
      expect(queue, `${action} after ${transition}`).toEqual([]);
    } else if (action === 'Download report') {
      await expect.poll(() => downloads).toEqual([saved.fileName]);
    } else {
      await expect.poll(() => queue).toEqual(['Bearer fixture-synthetic-school-one']);
    }
    expect(exceptions).toEqual([]);
    console.log(transition ? `PASS ${action} cancelled after ${transition}` : `PASS ${action} in the current session`);
  } finally {
    release();
    await page.close();
  }
}

try {
  const cases = [
    { action: 'Download report' },
    { action: 'Generate again' },
    { action: 'Download report', transition: 'Switch school' },
    { action: 'Generate again', transition: 'Switch school' },
    { action: 'Download report', transition: 'Revoke shift report access' },
    { action: 'Generate again', transition: 'Revoke shift report access' },
    { action: 'Download report', transition: 'Leave reports' },
  ];
  const results = [];
  for (const scenario of cases) {
    try {
      await verifyAction(scenario);
    } catch (error) {
      results.push(error);
    }
  }
  if (results.length) throw new AggregateError(results, 'Report session guard regressions failed');
} finally {
  await browser.close();
}
