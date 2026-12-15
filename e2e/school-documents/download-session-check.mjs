import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';

const record = {
  id: 'fixture-document',
  name: 'Synthetic approval',
  category: 0,
  notes: '',
  uploadedBy: 'Synthetic user',
  creationTime: '2026-12-13T00:00:00Z',
  concurrencyStamp: 'fixture-version',
  files: [
    { id: 'fixture-file', fileName: 'synthetic-scan.png', contentType: 'image/png', size: 68 },
  ],
};
const recordPath = `/api/institute-setup/school-documents/${record.id}`;
const filePath = `${recordPath}/files/${record.files[0].id}`;
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aRZkAAAAASUVORK5CYII=',
  'base64'
);
const base = 'http://127.0.0.1:4324/?access=view';
const scenarios = process.argv.slice(2);
const browser = await chromium.launch({ headless: true });
try {
  for (const scenario of scenarios.length
    ? scenarios
    : ['authorized', 'close', 'school', 'account', 'grant', 'denied']) {
    const page = await browser.newPage();
    const downloads = [];
    page.on('download', (download) => downloads.push(download.suggestedFilename()));
    let release;
    const hold = new Promise((resolve) => {
      release = resolve;
    });
    await page.route('**/api/institute-setup/school-documents**', async (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname === recordPath) {
        await route.fulfill({ json: record });
      } else if (pathname === filePath) {
        await hold;
        if (scenario === 'denied') {
          await route.fulfill({ status: 403, json: { title: 'Synthetic denial' } });
        } else {
          await route.fulfill({ contentType: 'image/png', body: png });
        }
      } else {
        await route.fulfill({ json: { items: [record], totalCount: 1 } });
      }
    });
    await page.goto(base);
    await page.getByRole('button', { name: `View ${record.name}`, exact: true }).click();
    const modal = page.getByRole('dialog', { name: 'School Document', exact: true });
    const button = modal.getByRole('button', {
      name: `Download ${record.files[0].fileName}`,
      exact: true,
    });
    const started = page.waitForRequest((request) => new URL(request.url()).pathname === filePath);
    await button.click();
    const request = await started;
    assert.equal(new URL(request.url()).searchParams.get('download'), 'true');
    assert.equal(
      await request.headerValue('authorization'),
      'Bearer synthetic-school-documents-token'
    );
    await expect(button).toBeDisabled();
    const cancelled = ['close', 'school', 'account', 'grant'].includes(scenario)
      ? page.waitForEvent('requestfailed', {
          predicate: (value) => value === request,
          timeout: 5000,
        })
      : null;
    if (scenario === 'close') {
      await modal.getByRole('button', { name: 'Close', exact: true }).click();
      await expect(modal).toHaveCount(0);
    }
    if (scenario === 'school' || scenario === 'account') {
      await page.evaluate((change) => {
        window.dispatchEvent(
          new CustomEvent('fixture:change-school-documents-account', {
            detail: {
              tenantid: change === 'school' ? 'school-b' : 'school-a',
              sub: change === 'account' ? 'account-b' : 'account-a',
            },
          })
        );
      }, scenario);
    }
    if (scenario === 'grant') {
      await page.evaluate(() => {
        window.dispatchEvent(new Event('fixture:clear-school-documents-grants'));
      });
    }
    if (cancelled) await cancelled;
    release();
    if (scenario === 'authorized') {
      await expect.poll(() => downloads).toEqual([record.files[0].fileName]);
    } else if (scenario === 'denied') {
      await expect(
        page.getByText(
          'You do not have permission for this action. Contact your school administrator.'
        )
      ).toBeVisible();
      assert.deepEqual(downloads, []);
    } else {
      if (scenario === 'close' || scenario === 'grant') await expect(modal).toHaveCount(0);
      assert.deepEqual(downloads, [], `late download after ${scenario}`);
    }
    await page.close();
    console.log(`PASS ${scenario} School Documents download`);
  }
} finally {
  await browser.close();
}
