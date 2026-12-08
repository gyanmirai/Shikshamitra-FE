/* eslint-disable import/no-extraneous-dependencies -- Playwright is a test dependency. */
import { expect, test } from '@playwright/test';

declare global {
  interface Window {
    paymentTermWrites?: unknown[];
  }
}

for (const updateExisting of [false, true]) {
  test(`creates a version with published use updates set to ${updateExisting}`, async ({
    page,
  }) => {
    if (updateExisting) await page.setViewportSize({ width: 390, height: 844 });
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
    expect(await dialog.evaluate((element) => element.scrollWidth === element.clientWidth)).toBe(
      true
    );
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(dialog).toBeHidden();
    expect(await page.evaluate(() => window.paymentTermWrites ?? [])).toHaveLength(0);

    await submit.click();
    if (updateExisting) {
      await dialog
        .getByRole('textbox', { name: /reason for updating published uses/i })
        .fill('Correct the published schedule.');
    }
    await dialog
      .getByRole('button', {
        name: updateExisting
          ? 'Create version and update existing uses'
          : 'Create version for future use',
      })
      .click();
    await expect(page.getByText('Payment term saved after confirmation')).toBeVisible();
    expect(await page.evaluate(() => window.paymentTermWrites)).toEqual([
      expect.objectContaining({
        paymentTermId: 'monthly',
        body: expect.objectContaining({
          name: 'Monthly revised',
          expectedPublishedVersionId: 'v1',
          expectedEditableDraftMappingCount: 0,
          expectedPublishedUseCount: updateExisting ? 1 : undefined,
          existingUsesChangeReason: updateExisting ? 'Correct the published schedule.' : undefined,
          updateExistingUses: updateExisting,
        }),
      }),
    ]);
  });
}
