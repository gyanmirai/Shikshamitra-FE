import { test, expect } from '@playwright/test';

test('mobile salary receipt stays in the footer without covering navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('combobox', { name: /Professional tax state/ }).click();
  await page.getByRole('option', { name: /Karnataka/ }).click();
  const amount = page.getByLabel('Monthly salary', { exact: true });
  const next = page.getByRole('button', { name: 'Next', exact: true });
  const footer = page.getByTestId('salary-editor-footer');
  await amount.fill('100000001');
  await amount.blur();
  await expect(next).toBeDisabled();
  await expect(footer).toContainText('Monthly amount must not exceed 100,000,000');
  await amount.fill('18000.005');
  await amount.blur();
  await expect(next).toBeDisabled();
  await expect(footer).toContainText('Use up to two decimal places');
  await amount.fill('18000.01');
  await expect(next).toBeEnabled();
  await amount.fill('18000');
  await next.click();
  await next.click();
  await page.getByRole('button', { name: 'Preview salary', exact: true }).click();
  await page.getByRole('button', { name: 'Save salary', exact: true }).click();
  await expect(footer.getByRole('status')).toHaveText('Salary revision 1 is effective.');
  await expect(footer).toBeInViewport({ ratio: 1 });
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
  await footer.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Statutory Setup' })).toBeVisible();
});

test('guided salary setup retains drafts, invalidates previews and recovers from a failed save', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => {
    errors.push(error.message);
    console.error('Harness error:', error.message);
  });
  await page.goto('/');
  await page.getByRole('combobox', { name: /Professional tax state/ }).click();
  await page.getByRole('option', { name: /Karnataka/ }).click();
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeDisabled();
  await page.getByLabel('Monthly salary', { exact: true }).fill('18000');
  await page.screenshot({
    path: '.artifacts/salary-setup-browser/details-desktop.png',
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Statutory Setup', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save salary', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Preview salary', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save salary', exact: true })).toBeEnabled();
  await expect(page.getByText('Statutory deduction details are unavailable.')).toBeVisible();
  await page.getByRole('button', { name: 'Salary Details', exact: true }).click();
  await expect(page.getByLabel('Monthly salary', { exact: true })).toHaveValue('₹ 18,000');
  await page.getByLabel('Monthly salary', { exact: true }).fill('19000');
  await page.getByRole('button', { name: 'Review & Save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save salary', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Refresh preview', exact: true }).click();
  await page.evaluate(() => {
    (window as typeof window & { failNextSalarySave?: boolean }).failNextSalarySave = true;
  });
  await page.getByRole('button', { name: 'Save salary', exact: true }).click();
  await expect(page.getByText('The request did not finish with a confirmed result.')).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        (window as typeof window & { salarySaveRequests?: unknown[] }).salarySaveRequests?.length
    )
  ).toBe(1);
  await expect(page.getByRole('button', { name: 'Save salary', exact: true })).toBeEnabled();
  await page.screenshot({ path: '.artifacts/salary-setup-browser/desktop.png', fullPage: true });
  await page.getByRole('button', { name: 'Save salary', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save salary', exact: true })).toBeDisabled();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.screenshot({
    path: '.artifacts/salary-setup-browser/desktop-saved.png',
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: '.artifacts/salary-setup-browser/mobile.png', fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  );
  const footer = page.getByTestId('salary-editor-footer');
  await expect(footer).toBeInViewport();
  expect(errors).toEqual([]);
});

test('routes a failed school PF settings read back to its retry in guided salary setup', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: /Professional tax state/ }).click();
  await page.getByRole('option', { name: /Karnataka/ }).click();
  const next = page.getByRole('button', { name: 'Next', exact: true });
  await page.getByLabel('Monthly salary', { exact: true }).fill('18000');
  await next.click();
  await next.click();
  await expect(page.getByRole('button', { name: 'Preview salary', exact: true })).toBeEnabled();
  await page.evaluate(() => window.dispatchEvent(new Event('fixture:school-pf-error')));
  await expect(page.getByRole('button', { name: 'Preview salary', exact: true })).toBeDisabled();
  await expect(
    page.getByRole('status').filter({ hasText: 'School PF settings could not be loaded' })
  ).toBeVisible();
  await page.getByRole('button', { name: 'Review statutory deductions', exact: true }).click();
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByText('School PF settings could not be loaded.')).toHaveCount(0);
  await next.click();
  await page.getByRole('button', { name: 'Preview salary', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save salary', exact: true })).toBeEnabled();
});

test('template basis choices invalidate the server preview and settings explain task ownership', async ({
  page,
}) => {
  await page.goto('/?view=template');
  await page.getByRole('combobox', { name: /Professional tax state/ }).click();
  await page.getByRole('option', { name: /Karnataka/ }).click();
  const basis = page.getByRole('radiogroup', { name: 'Default salary basis' });
  await expect(basis.getByRole('radio').first()).toHaveAccessibleName(/^Monthly cost to school/);
  await expect(basis.getByText('Recommended', { exact: true })).toBeVisible();
  await expect(basis.getByRole('radio', { name: /^Monthly cost to school/ })).toBeChecked();
  await page.getByRole('button', { name: 'Preview salary', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save Changes', exact: true })).toBeEnabled();
  await basis.getByRole('radio', { name: /^Monthly salary/ }).check();
  await expect(page.getByRole('button', { name: 'Save Changes', exact: true })).toBeDisabled();
  await expect(page.getByRole('textbox', { name: 'Monthly salary', exact: true })).toBeVisible();
  await page.screenshot({
    path: '.artifacts/salary-setup-browser/template-desktop.png',
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  );
  await page.screenshot({
    path: '.artifacts/salary-setup-browser/template-mobile.png',
    fullPage: true,
  });
  await page.goto('/?view=settings');
  await expect(page.getByRole('heading', { name: 'Component Library', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open salary templates' })).toHaveAttribute(
    'href',
    '/hr/payroll/setting/salary-templates'
  );
  await expect(page.getByRole('link', { name: 'Earning components' })).toHaveAttribute(
    'href',
    '/hr/payroll/setting/earning-component'
  );
});

test('template preview explains the amounts and follows the PF deduction', async ({ page }) => {
  await page.goto('/?view=template');
  await page.getByRole('combobox', { name: /Professional tax state/ }).click();
  await page.getByRole('option', { name: /Karnataka/ }).click();
  await expect(page.getByRole('switch', { name: 'PF applicable by default' })).toHaveCount(0);
  const pfRule = page.getByRole('combobox', { name: /Default PF rule/ });
  await expect(pfRule).toHaveValue('Standard PF');
  await pfRule.fill('Later');
  await page.getByRole('option', { name: /Later PF rule/ }).click();
  await expect(pfRule).toHaveValue('Later PF rule');
  await page.getByRole('radio', { name: /^Monthly salary/ }).check();
  await page.getByRole('textbox', { name: 'Monthly salary', exact: true }).fill('20000');
  await page.getByRole('button', { name: 'Preview salary', exact: true }).click();
  const breakdown = page.getByRole('region', { name: 'Salary calculation breakdown' });
  const totals = page.getByRole('region', { name: 'Monthly salary preview results' });
  await expect(breakdown.getByText(/80% of gross salary .*20,000/)).toBeVisible();
  await expect(breakdown.getByText(/12% of capped PF wages .*15,000/)).toHaveCount(2);
  await expect(breakdown.getByText(/Wage cap .*15,000 applied/)).toHaveCount(2);
  await expect(breakdown.getByText(/Tax slab.*12,000\.01/)).toBeVisible();
  await expect(totals).toBeFocused();
  await expect(totals.getByText('109% of monthly salary', { exact: true })).toBeVisible();
  await expect(breakdown.getByText('9% of monthly salary', { exact: true })).toHaveCount(2);

  await page.getByRole('radio', { name: /^Monthly cost to school/ }).check();
  await expect(breakdown).toHaveCount(0);
  await page
    .getByRole('textbox', { name: 'Monthly cost to school (CTC)', exact: true })
    .fill('21800');
  const refresh = page.getByRole('button', { name: 'Refresh preview', exact: true });
  await refresh.click();
  await expect(totals.getByText('91.74% of CTC', { exact: true })).toBeVisible();
  await expect(totals.getByText('100% of CTC', { exact: true })).toBeVisible();
  await expect(breakdown.getByText('8.26% of CTC', { exact: true })).toHaveCount(2);
  await expect(breakdown.getByText(/12% of capped PF wages/)).toHaveCount(2);

  const checkWidth = async (width: number) => {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() => breakdown.evaluate((node) => node.scrollWidth <= node.clientWidth))
      .toBe(true);
    const rightInset = await refresh.evaluate((button) => {
      const right = button.closest('section')?.getBoundingClientRect().right ?? 0;
      return right - button.getBoundingClientRect().right;
    });
    expect(rightInset).toBeGreaterThan(0);
    expect(rightInset).toBeLessThanOrEqual(24);
  };
  await checkWidth(1440);
  await checkWidth(768);
  await checkWidth(390);

  await page.getByRole('button', { name: 'Expand Staff Provident Fund' }).click();
  await page.getByRole('button', { name: 'Remove Staff Provident Fund' }).click();
  await expect(page.getByRole('combobox', { name: /Default PF rule/ })).toHaveCount(0);
  await expect(breakdown).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Save Changes', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Refresh preview', exact: true }).click();
  await expect(breakdown.getByText('Professional Tax', { exact: true })).toBeVisible();
  await expect(breakdown.getByText(/Provident Fund/)).toHaveCount(0);
});

test('staff salary finds an eligible PF rule by code', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: /Professional tax state/ }).click();
  await page.getByRole('option', { name: /Karnataka/ }).click();
  await page.getByRole('textbox', { name: 'Monthly salary', exact: true }).fill('18000');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('switch', { name: 'Apply PF', exact: true }).click();
  const pfRule = page.getByRole('combobox', { name: 'PF rule', exact: true });
  await expect(pfRule).toHaveValue('Standard PF');
  await pfRule.fill('LATER');
  await page.getByRole('option', { name: /Later PF rule/ }).click();
  await expect(pfRule).toHaveValue('Later PF rule');
});

test('failed template reload preserves edits when the query returns cached data', async ({
  page,
}) => {
  await page.goto('/?view=template&failTemplateReload');
  await page.getByRole('combobox', { name: /Professional tax state/ }).click();
  await page.getByRole('option', { name: /Karnataka/ }).click();
  const name = page.getByRole('textbox', { name: 'Template name' });
  await name.fill('Revised salary');
  await page.getByRole('button', { name: 'Preview salary', exact: true }).click();
  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await page.getByRole('button', { name: 'Reload', exact: true }).click();
  await page.getByRole('button', { name: 'Discard changes' }).click();
  await expect(page.getByText(/Another administrator changed this template/)).toBeVisible();
  await expect(name).toHaveValue('Revised salary');
});
