import { test, expect } from '@playwright/test';

[
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
].forEach((viewport) => {
  test(`Bug6560 retains work assignment confirmation at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const confirmation = page.getByRole('checkbox', { name: /I confirm this work assignment/ });
    await confirmation.check();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(confirmation).toBeHidden();
    const aadhaar = page.getByLabel('Aadhaar number', { exact: true });
    const pan = page.getByLabel('PAN number', { exact: true });
    await expect(aadhaar).toHaveAttribute('maxlength', '12');
    await expect(pan).toHaveAttribute('maxlength', '10');
    await expect(pan).toHaveAttribute('inputmode', 'text');
    const bounds = await Promise.all([aadhaar.boundingBox(), pan.boundingBox()]);
    bounds.forEach((rect) => {
      expect(rect).not.toBeNull();
      expect(rect!.x).toBeGreaterThanOrEqual(0);
      expect(rect!.x + rect!.width).toBeLessThanOrEqual(viewport.width);
    });
    await page.getByRole('button', { name: 'Back', exact: true }).last().click();
    await expect(confirmation).toBeChecked();
    await expect(page.getByText('Synthetic organization', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeEnabled();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).toBe(true);
    await page.screenshot({
      path: `.artifacts/onboarding-salary-browser/bug6560-${viewport.width}.png`,
    });
  });
});

test('Bug6564 preserves onboarding salary after context failure and retries the complete draft', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('checkbox', { name: /I confirm this work assignment/ }).check();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.locator('input[maxlength="12"]').fill('123456789012');
  await page.locator('input[maxlength="10"]').fill('ABCDE1234F');
  await page.getByRole('combobox', { name: 'Religion *', exact: true }).click();
  await page.getByRole('option', { name: 'Hinduism', exact: true }).click();
  await page.getByRole('combobox', { name: /^Role(?: \*)?$/ }).click();
  await page.getByRole('option', { name: 'Office staff', exact: true }).click();
  await page.getByRole('combobox', { name: 'Work shift *', exact: true }).click();
  await page.getByRole('option', { name: 'Day shift', exact: true }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  const amount = page.getByLabel('Monthly salary', { exact: true });
  await amount.fill('18000');
  await page.getByRole('combobox', { name: /Professional tax state/ }).click();
  await page.getByPlaceholder('Search state or union territory').fill('Karnataka');
  await page.getByRole('option', { name: /Karnataka/ }).click();
  await page.evaluate(() => {
    (window as any).failNextPreviewContext = true;
  });
  await page.getByRole('button', { name: 'Preview salary', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: /Salary preview needs either a complete onboarding/ })).toHaveCount(1);
  await expect(page.getByRole('region', { name: /Notifications/ }).getByText(/Salary preview needs/)).toHaveCount(0);
  await expect(amount).toHaveValue('₹ 18,000');
  await expect(page.getByRole('button', { name: 'Finalize', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: /^(Preview salary|Refresh preview)$/ }).click();
  await expect(page.getByRole('button', { name: 'Finalize', exact: true })).toBeEnabled();
  const requests = await page.evaluate(() => (window as any).previewRequests);
  expect(requests).toHaveLength(2);
  expect(requests[1]).toMatchObject({
    employeeId: null,
    statutoryProfile: 'IN-KA',
    statutoryProfileUpdatePf: true,
    statutoryProfileUpdateEsic: true,
    statutoryProfileOverride: { applyPf: true, applyEsic: true },
  });
  expect(await page.evaluate(() => (window as any).finalizeRequests || [])).toHaveLength(0);
});

test('salary precedes Finalize; back, cancel, failure and retry preserve the draft', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('checkbox', { name: /I confirm this work assignment/ }).check();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.locator('input[maxlength="12"]').fill('123456789012');
  await page.locator('input[maxlength="10"]').fill('ABCDE1234F');
  await page.getByRole('combobox', { name: 'Religion *', exact: true }).click();
  await page.getByRole('option', { name: 'Hinduism', exact: true }).click();
  await page.getByRole('combobox', { name: /^Role(?: \*)?$/ }).click();
  await page.getByRole('option', { name: 'Office staff', exact: true }).click();
  await page.getByRole('combobox', { name: 'Work shift *', exact: true }).click();
  await page.getByRole('option', { name: 'Day shift', exact: true }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  const finalize = page.getByRole('button', { name: 'Finalize', exact: true });
  await expect(finalize).toBeDisabled();
  await expect(page.getByRole('switch', { name: 'Apply ESIC', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save salary', exact: true })).toHaveCount(0);
  const amount = page.getByLabel('Monthly salary', { exact: true });
  await amount.fill('18000');
  await page.getByRole('combobox', { name: /Professional tax state/ }).click();
  await page.getByPlaceholder('Search state or union territory').fill('Karnataka');
  await page.getByRole('option', { name: /Karnataka/ }).click();
  await page.getByRole('button', { name: 'Preview salary', exact: true }).click();
  await page.getByRole('button', { name: 'Refresh preview', exact: true }).click();
  await expect(finalize).toBeEnabled();
  const totals = page.locator('[data-salary-preview] dl').first().locator('dd');
  await expect(totals).toHaveCount(4);
  expect(
    await totals.evaluateAll((cells) =>
      cells.every((cell) => {
        const range = document.createRange();
        range.selectNodeContents(cell);
        return range.getClientRects().length === 1;
      })
    )
  ).toBe(true);
  await page.screenshot({
    path: '.artifacts/onboarding-salary-browser/salary-before-finalize.png',
  });
  await page.getByRole('button', { name: 'Back', exact: true }).last().click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(amount).toHaveValue('₹ 18,000');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByText('Discard unsaved changes?', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Keep editing', exact: true }).click();
  await expect(amount).toHaveValue('₹ 18,000');
  const reloadWarning = page.waitForEvent('dialog');
  const reload = page.reload({ timeout: 5000 }).catch(() => null);
  const warning = await reloadWarning;
  expect(warning.type()).toBe('beforeunload');
  await warning.dismiss();
  await reload;
  await expect(amount).toHaveValue('₹ 18,000');
  await page.evaluate(() => {
    (window as any).failNextFinalize = true;
  });
  await Promise.all([finalize.dispatchEvent('click'), finalize.dispatchEvent('click')]);
  const failureAlert = page.getByRole('alert').filter({
    hasText: 'Synthetic salary save failed. Retry finalization.',
  });
  await expect(failureAlert).toBeVisible();
  await expect(failureAlert).toContainText('Your entries are retained.');
  await expect(amount).toHaveValue('₹ 18,000');
  await expect(finalize).toBeEnabled();
  await finalize.click();
  await expect(
    page.getByText('Staff and salary saved. Staff remains inactive.', { exact: true }).first()
  ).toBeVisible();
  const requests = await page.evaluate(() => (window as any).finalizeRequests);
  expect(requests).toHaveLength(2);
  expect(requests[1].body.salary.monthlyAmount).toBe(18000);
  expect(requests[1].body.statutoryProfile.applyEsic).toBe(true);
  await page.screenshot({ path: '.artifacts/onboarding-salary-browser/success.png' });
});
