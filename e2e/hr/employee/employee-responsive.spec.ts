/* eslint-disable import/no-extraneous-dependencies */
import { test, expect } from '@playwright/test';

import { clickAddEmployee, gotoEmployeeList } from './employee-page';

test.use({ ignoreHTTPSErrors: false });

[
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
].forEach((viewport) => {
  test(`staff creation keeps labels and actions reachable at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await gotoEmployeeList(page);
    await clickAddEmployee(page);
    const next = page.getByRole('button', { name: 'Save & Next', exact: true });
    await expect(next).toBeInViewport({ ratio: 0.99 });
    if (viewport.width < 1200) {
      const progress = page.getByRole('combobox', { name: 'Step 1 of 8' });
      await expect(progress).toBeInViewport({ ratio: 0.99 });
      await expect(progress).toHaveValue('0');
      await expect(progress.locator('option:checked')).toHaveText('Personal Information');
      await expect(progress.getByRole('option', { name: 'Family Information' })).toBeDisabled();
      expect(
        await progress.evaluate((node) => node.getBoundingClientRect().height)
      ).toBeGreaterThanOrEqual(44);
    } else {
      await expect(
        page.getByRole('button', { name: 'Step 1: Personal Information' })
      ).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      viewport.width
    );
  });
});
