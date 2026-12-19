/* eslint-disable no-restricted-syntax -- Each viewport/theme combination is an independent browser test. */
import { test, expect } from '@playwright/test';

// Real feature components and clients with an in-page synthetic transport. This proves UI and
// request composition only, not authenticated backend document acceptance or upload persistence.
test('recovers from an HTML response during document upload', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?uploadHtmlError');
  await page.getByRole('button', { name: /upload document for address proof/i }).click();
  const dialog = page.getByRole('dialog', { name: 'Upload Document', exact: true });
  await dialog.locator('input[type="file"]').setInputFiles({
    name: 'qa-address-proof.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7'),
  });
  const submit = dialog.getByRole('button', { name: 'Upload Document', exact: true });
  await submit.click();
  const message =
    'The server is temporarily unavailable. Refresh and check whether your changes were saved before trying again.';
  await expect(page.getByText(message, { exact: true })).toBeVisible();
  await expect(dialog.getByText(message, { exact: true })).toHaveCount(0);
  await expect(dialog.getByText(/SyntaxError|Unexpected token|<html/i)).toHaveCount(0);
  await expect(dialog.getByText('qa-address-proof.pdf', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Uploaded files')).toHaveText('None');
  await expect(submit).toBeEnabled();
  const notice = page.locator('[data-sonner-toast]').filter({ hasText: message });
  await notice.getByText('OK', { exact: true }).click();
  await expect(notice).toBeHidden();
  await submit.click();
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel('Uploaded files')).toHaveText('qa-address-proof.pdf');
});

test('shows a recorded physical copy in checklist and history across desktop and mobile', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/?physicalReceipt');
  const table = page.getByRole('table', { name: 'Document Requirements table' });
  const birth = table.getByRole('row', { name: /Birth certificate/i });
  const actions = birth.getByRole('button', { name: 'More Actions For Birth certificate' });
  await expect(table.getByRole('columnheader', { name: 'Physical Copy' })).toBeVisible();
  await expect(birth.getByText('Not received', { exact: true })).toBeVisible();
  await birth.getByRole('button', { name: 'Mark physical copy received' }).click();
  const confirmation = page.getByRole('dialog', { name: 'Mark Physical Copy Received' });
  await confirmation.getByRole('button', { name: 'Mark received' }).click();
  await expect(birth.getByText('Received', { exact: true })).toBeVisible();
  await expect(birth.getByText('Pending Review', { exact: true })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(table.getByRole('columnheader', { name: 'Physical Copy' })).toHaveCount(0);
  await expect(birth.getByText('Received', { exact: true })).toBeVisible();
  await expect(birth.getByRole('button', { name: 'Mark physical copy received' })).toHaveCount(0);
  await actions.click();
  await expect(page.getByRole('menuitem', { name: 'Mark physical copy received' })).toHaveCount(0);
  await page.getByRole('menuitem', { name: 'History' }).click();
  const history = page.getByRole('dialog', { name: 'Birth certificate · History' });
  await expect(history.getByText('Physical copy received', { exact: true })).toBeVisible();
  await expect(history.getByText(/QA Office Staff/)).toBeVisible();
});

for (const theme of ['light', 'dark']) {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
  ]) {
    test(`document review at ${viewport.width}px in ${theme}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');
      if (theme === 'dark') await page.getByRole('button', { name: 'Change theme' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-mui-color-scheme', theme);
      const upload = page.getByRole('button', { name: /^upload document for address proof$/i });
      await expect(upload).toBeEnabled();
      await expect(
        page.getByRole('button', { name: /^view document for address proof$/i })
      ).toBeDisabled();
      await upload.click();
      const uploadDialog = page.getByRole('dialog');
      await expect(uploadDialog.getByRole('group', { name: 'Document', exact: true })).toBeVisible();
      await uploadDialog.getByRole('button', { name: 'Cancel' }).click();
      const openPreview = page.getByRole('button', { name: /^view document for birth certificate$/i });
      await openPreview.click();
      const preview = page.getByRole('dialog', { name: 'Birth certificate · Document Review' });
      await expect(preview).toBeVisible();
      await expect(preview.getByRole('textbox')).toHaveCount(0);
      const image = preview.getByRole('img', { name: 'Birth certificate Document Preview' });
      await expect(image).toBeVisible();
      // Compare the actual preview region with the body's content box, not the image's
      // object-fit/padded bounds with the whole dialog (which is misleading on phones).
      const viewer = image.locator('..').locator('..');
      const viewerBox = (await viewer.boundingBox())!;
      const contentWidth = await preview.locator('.MuiDialogContent-root').evaluate((element) => {
        const style = getComputedStyle(element);
        return element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      });
      expect(viewerBox.width).toBeCloseTo(contentWidth, 0);
      if (viewport.width === 1440 && theme === 'dark') {
        await page.screenshot({
          path: '.artifacts/document-review-20261028/preview-dark.png',
          fullPage: true,
        });
      }
      await expect(preview.getByRole('button', { name: 'Approve', exact: true })).toBeInViewport();
      await expect(preview.getByRole('button', { name: 'Reject', exact: true })).toBeInViewport();
      const approveBox = (await preview
        .getByRole('button', { name: 'Approve', exact: true })
        .boundingBox())!;
      const rejectBox = (await preview
        .getByRole('button', { name: 'Reject', exact: true })
        .boundingBox())!;
      expect(approveBox.height).toBeCloseTo(30, 0);
      expect(rejectBox.y).toBeCloseTo(approveBox.y, 0);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
      ).toBeTruthy();
      await preview.getByRole('button', { name: 'Reject', exact: true }).click();
      const rejection = page.getByRole('dialog', { name: 'Reject Document', exact: true });
      await expect(rejection.getByRole('textbox', { name: 'Rejection Reason' })).toBeVisible();
      await rejection.getByRole('button', { name: 'Reject', exact: true }).click();
      await expect(rejection.getByText('Give a reason for this decision')).toBeVisible();
      if (viewport.width === 390 && theme === 'dark') {
        await page.screenshot({
          path: '.artifacts/document-review-20261028/rejection-mobile-dark.png',
          fullPage: true,
        });
      }
      await rejection.getByRole('button', { name: 'Cancel' }).click();
      await expect(preview.getByRole('button', { name: 'Reject', exact: true })).toBeFocused();
      await expect(image).toBeVisible();
      await expect(preview.getByRole('button', { name: 'Approve', exact: true })).toBeInViewport();
      const closePreview = preview.getByRole('button', { name: 'close', exact: true });
      await expect(closePreview).toBeInViewport();
      await expect(
        preview.locator('.MuiDialogActions-root').getByRole('button', { name: /^close$/i })
      ).toHaveCount(0);
      await closePreview.click();
      await expect(preview).toBeHidden();
      await expect(openPreview).toBeFocused();
      await openPreview.click();
      await preview.getByRole('button', { name: 'Approve', exact: true }).dblclick();
      await expect(preview).not.toBeVisible();
      await expect(page.getByLabel('Review requests')).toHaveText(
        '[{"concurrencyStamp":"application-stamp","decision":"accepted"}]'
      );
      if (viewport.width === 1440 && theme === 'dark') {
        await page.screenshot({
          path: '.artifacts/document-review-20261028/table-dark.png',
          fullPage: true,
        });
      }
    });
  }
}

test('rejects the pinned evidence with a trimmed reason', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^view document for birth certificate$/i }).click();
  await page
    .getByRole('dialog', { name: 'Birth certificate · Document Review' })
    .getByRole('button', { name: 'Reject', exact: true })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Reject Document', exact: true });
  await dialog
    .getByRole('textbox', { name: 'Rejection Reason' })
    .fill('  Provide a clearer scan  ');
  await dialog.getByRole('button', { name: 'Reject', exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(
    page.getByRole('dialog', { name: 'Birth certificate · Document Review' })
  ).not.toBeVisible();
  await expect(page.getByLabel('Review requests')).toHaveText(
    '[{"concurrencyStamp":"application-stamp","decision":"rejected","reason":"Provide a clearer scan"}]'
  );
});

for (const action of ['Upload Document', 'Reject Document'] as const) {
  test(`keeps ${action} fitted while a request is pending`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/?holdWrites', { waitUntil: 'domcontentloaded' });
    const dialog = page.getByRole('dialog', { name: action, exact: true });
    if (action === 'Upload Document') {
      await page.getByRole('button', { name: /upload document for address proof/i }).click();
      await dialog.locator('input[type="file"]').setInputFiles({
        name: 'address-proof.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.7'),
      });
      await expect(dialog.getByText('address-proof.pdf', { exact: true })).toBeVisible();
    } else {
      await page.getByRole('button', { name: /view document for birth certificate/i }).click();
      await page.getByRole('button', { name: 'Reject', exact: true }).click();
      await dialog.getByRole('textbox', { name: /rejection reason/i }).fill('Provide a clearer scan.');
    }

    const body = dialog.locator('.simplebar-content-wrapper');
    const overflow = () => body.evaluate((element) => element.scrollHeight - element.clientHeight);
    const height = () => dialog.evaluate((element: HTMLElement) => element.offsetHeight);
    const initialHeight = await height();
    await expect.poll(overflow).toBeLessThanOrEqual(1);
    const submit = dialog.locator('button[type="submit"]');
    await submit.click();
    try {
      await expect(submit.getByRole('progressbar')).toBeVisible();
      await expect(dialog.locator('[role="progressbar"]')).toHaveCount(1);
      await expect.poll(overflow).toBeLessThanOrEqual(1);
      expect(await height()).toBe(initialHeight);
      const status = dialog.getByRole('status', {
        name: action === 'Upload Document' ? 'Uploading document…' : 'Saving document decision…',
      });
      const statusBox = (await status.boundingBox())!;
      expect(statusBox.width).toBeLessThanOrEqual(1);
      expect(statusBox.height).toBeLessThanOrEqual(1);
    } finally {
      await page.evaluate(() => window.dispatchEvent(new Event('fixture-release-document-write')));
    }
    await expect(dialog).toBeHidden();
  });
}
