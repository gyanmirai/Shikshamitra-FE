/* eslint-disable import/no-extraneous-dependencies -- Playwright is a test dependency. */
import { expect, test } from '@playwright/test';

declare global {
  interface Window {
    paymentTermWrites?: unknown[];
  }
}

for (const viewport of ['desktop', 'mobile']) {
  test(`creates a version for future use on ${viewport}`, async ({ page }) => {
    if (viewport === 'mobile') await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page
      .getByRole('table', { name: 'Payment terms table' })
      .getByRole('button', { name: 'Edit monthly', exact: true })
      .click();
    await page.getByRole('textbox', { name: /payment term name/i }).fill('Monthly revised');
    const submit = page.getByRole('button', { name: 'Submit', exact: true });
    await submit.click();

    const dialog = page.getByRole('dialog', { name: 'Create a New Version?' });
    await expect(dialog.getByText('1 eligible published fee structure')).toBeVisible();
    await expect(dialog.getByText(/eligible draft fee head mapping/)).toHaveCount(0);
    await expect(
      dialog.getByRole('button', { name: 'Create version and update existing uses' })
    ).toHaveCount(0);
    await expect(dialog.getByRole('textbox', { name: /reason for updating/i })).toHaveCount(0);
    expect(await dialog.evaluate((element) => element.scrollWidth === element.clientWidth)).toBe(
      true
    );
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(dialog).toBeHidden();
    expect(await page.evaluate(() => window.paymentTermWrites ?? [])).toHaveLength(0);

    await submit.click();
    await dialog.getByRole('button', { name: 'Create version for future use' }).click();
    await expect(page.getByText('Payment term saved after confirmation')).toBeVisible();
    if (viewport === 'mobile') {
      const notification = page
        .getByRole('alert')
        .filter({ hasText: 'published as a new revision' });
      await expect(notification.getByRole('button', { name: 'OK', exact: true })).toBeVisible();
      await expect(notification.getByRole('button', { name: 'Cancel', exact: true })).toBeVisible();
      const iconOffset = await notification.evaluate((alert) => {
        const icon = alert.querySelector('.MuiAlert-icon svg')!.getBoundingClientRect();
        const message = alert.querySelector('.MuiAlert-message')!.getBoundingClientRect();
        return Math.abs(icon.top + icon.height / 2 - (message.top + message.height / 2));
      });
      expect(iconOffset).toBeLessThanOrEqual(1);
    }
    expect(await page.evaluate(() => window.paymentTermWrites)).toEqual([
      expect.objectContaining({
        paymentTermId: 'monthly',
        body: expect.objectContaining({
          name: 'Monthly revised',
          expectedPublishedVersionId: 'v1',
          expectedEditableDraftMappingCount: 0,
          updateExistingUses: false,
        }),
      }),
    ]);
  });
}
