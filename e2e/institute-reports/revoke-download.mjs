import { chromium, expect } from '@playwright/test';

const base = 'http://127.0.0.1:4331/';
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(60000);
  const exportsUrl = base + 'api/app/institute-setup-report/exports';
  const created = await page.request.post(exportsUrl, {
    data: { reportType: 'shift-register', format: 'pdf', filters: {}, columns: [], conditions: [] },
  });
  expect(created.ok()).toBeTruthy();
  const { id } = await created.json();
  const revoke = exportsUrl + '/' + id + '/revoke';
  const requests = [];
  page.on('request', (request) => {
    if (request.url() === revoke) requests.push(request.method());
  });
  await page.goto(base + '?session-test');
  const row = page.getByRole('row').filter({ hasText: 'Institute_Setup_Report.pdf' }).first();
  const action = row.getByRole('button', { name: 'Revoke download' });
  await action.click();
  const dialog = page.getByRole('dialog', { name: 'Revoke download' });
  await expect(dialog).toContainText('Institute_Setup_Report.pdf');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  expect(requests).toEqual([]);
  await action.click();
  await dialog.getByRole('button', { name: 'Revoke download' }).click();
  const revoked = page.getByRole('row').filter({ hasText: 'Revoked' }).first();
  await expect(revoked).toBeVisible();
  await expect(revoked.getByRole('button', { name: 'Download report' })).toHaveCount(0);
  expect(requests).toEqual(['POST']);
  expect((await page.request.get(exportsUrl + '/' + id + '/download')).status()).toBe(403);
  await page.reload();
  await expect(revoked).toBeVisible();
  console.log('PASS cancel, confirm, revoked history and download denial');
} finally {
  await browser.close();
}
