import { chromium, expect } from '@playwright/test';

const base = 'http://127.0.0.1:4324/';
const document = {
  id: 'fixture-document',
  name: 'Synthetic approval',
  category: 0,
  notes: 'Synthetic private notes',
  uploadedBy: 'Synthetic user',
  creationTime: '2026-12-13T00:00:00Z',
  concurrencyStamp: 'fixture-version',
  files: [{ id: 'fixture-file', fileName: 'private-scan.png', contentType: 'image/png', size: 68 }],
};
const recordRoute = `/api/institute-setup/school-documents/${document.id}`;
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aRZkAAAAASUVORK5CYII=',
  'base64'
);

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  let detailStatus = 500;
  await page.route('**/api/institute-setup/school-documents**', async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === recordRoute) {
      if (detailStatus === 404) {
        await route.fulfill({ status: detailStatus, contentType: 'text/html', body: 'Not found' });
        return;
      }
      await route.fulfill({
        status: detailStatus,
        json: detailStatus === 200 ? document : { title: 'Synthetic failure' },
      });
    } else if (pathname === `${recordRoute}/files/${document.files[0].id}`) {
      await route.fulfill({ contentType: 'image/png', body: png });
    } else {
      await route.fulfill({ json: { items: [document], totalCount: 1 } });
    }
  });
  await page.goto(`${base}?access=view`);
  const openRecord = () =>
    page.getByRole('button', { name: `View ${document.name}`, exact: true }).click();
  const notes = page.getByText(document.notes, { exact: true });
  const preview = page.getByRole('img', { name: document.files[0].fileName });
  const retry = page.getByRole('button', { name: 'Retry', exact: true });
  const refresh = async (status) => {
    detailStatus = status;
    const response = page.waitForResponse(
      (value) => new URL(value.url()).pathname === recordRoute && value.status() === status
    );
    await page.evaluate(() => window.dispatchEvent(new Event('fixture:refresh-school-documents')));
    await response;
  };

  await openRecord();
  await expect(retry).toBeVisible();
  detailStatus = 200;
  await retry.click();
  await expect(notes).toBeVisible();
  console.log('PASS cold transient failure retries normally');

  for (const status of [403, 404]) {
    await page.getByRole('button', { name: `Preview ${document.files[0].fileName}` }).click();
    await expect(preview).toBeVisible();
    const previewUrl = await preview.getAttribute('src');
    await refresh(status);
    await expect(notes).toHaveCount(0);
    await expect(preview).toHaveCount(0);
    await expect
      .poll(() =>
        page.evaluate(
          async (url) =>
            fetch(url).then(
              () => false,
              () => true
            ),
          previewUrl
        )
      )
      .toBe(true);
    await expect(
      page.getByRole('alert').filter({ hasText: /permission|no longer available/i })
    ).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(page.locator('[role="dialog"] :focus')).toHaveCount(1);
    await refresh(500);
    await expect(notes).toHaveCount(0);
    await expect(retry).toBeVisible();
    detailStatus = 200;
    await retry.press('Enter');
    await expect(notes).toBeVisible();
    console.log(
      `PASS ${status} conceals previously loaded details and preview until an authorized response`
    );
  }
} finally {
  await browser.close();
}
