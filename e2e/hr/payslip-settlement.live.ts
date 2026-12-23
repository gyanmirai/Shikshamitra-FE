/* eslint-disable import/no-extraneous-dependencies */
import type { Page } from '@playwright/test';

import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

const scenario = process.env.PAYSLIP_SCENARIO;
const identity = process.env.PAYSLIP_BROWSER_FIXTURE_OUTPUT ?? '';
if (!identity || (scenario !== 'doc' && scenario !== 'matrix')) {
  throw new Error('Select the doc or matrix fixture and supply its private identity file.');
}
const employee = 'Test_PayslipDocument_';
const today = new Date();
const year = today.getUTCFullYear();
const month = today.getUTCMonth();
const target = new Date(Date.UTC(year, month + 1, 1));
const targetYear = String(target.getUTCFullYear());
const targetMonth = target.toISOString().slice(0, 7);
const firstWeekday = [1, 0, 0, 0, 0, 0, 2][new Date(Date.UTC(year, month, 1)).getUTCDay()];

function button(page: Page, name: string | RegExp) {
  return page.getByRole('button', { name, exact: typeof name === 'string' });
}

async function signIn(page: Page, file: string) {
  const user = JSON.parse(readFileSync(file, 'utf8'));
  if (!/^payslip-browser-[a-f0-9]{32}$/.test(user.userName) || !user.password) {
    throw new Error('Only the disposable payslip operator can run this check.');
  }
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    return url.hostname === 'localhost' ? route.continue() : route.abort();
  });
  await page.goto('/login');
  await page.locator('[name=organization]').fill('DDVS');
  await page.locator('[name=email]').fill(user.userName);
  await page.locator('[name=password]').fill(user.password);
  await page.locator('button[type=submit]').click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
  await page.goto('/hr/payroll/payslip-generation');
  const school = scenario === 'doc' ? 'Updated Synthetic School' : 'Synthetic Payroll Test School';
  await expect(page.getByText(school, { exact: true }).first()).toBeVisible();
  await button(page, 'Skip').click();
}

async function settle(page: Page, restore: boolean) {
  await button(page, 'Correct payroll').click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('textarea:visible').fill('Synthetic attendance correction');
  await button(page, 'Start correction').click();
  const status = dialog.getByRole('combobox').nth(firstWeekday);
  await expect(status).toHaveText(restore ? 'Full-day leave' : 'Present');
  await status.click();
  await page.getByRole('option', { name: restore ? 'Present' : 'Full-day leave', exact: true }).click();
  if (restore) {
    await dialog.locator(`[name="attendance[${firstWeekday}].timeIn"]`).fill('09:00');
    await dialog.locator(`[name="attendance[${firstWeekday}].timeOut"]`).fill('17:00');
  }
  await button(page, 'Recalculate').click();
  await expect(dialog.getByText('Net pay', { exact: true })).toBeVisible();
  await button(page, 'Mark reviewed').click();
  await expect(dialog.locator('input[type=month]')).toHaveValue(targetMonth);
  await button(page, 'Calculate target payroll').click();
  await expect(dialog.getByText('Target payroll: succeeded', { exact: true })).toBeVisible();
  const result = page.waitForResponse((response) =>
    response.request().method() === 'POST' && response.url().endsWith('/settle'));
  await button(page, 'Apply settlement').click();
  expect((await result).ok()).toBeTruthy();
  await expect(dialog).toBeHidden();
}

async function lockTarget(page: Page) {
  await page.goto('/hr/payroll/run-payroll');
  await button(page, /Choose date/).click();
  if (target.getUTCFullYear() !== year) {
    await button(page, /switch to year view/).click();
    await page.getByRole('radio', { name: targetYear }).click();
  }
  const monthName = target.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
  await page.getByRole('dialog').getByText(monthName, { exact: true }).click();
  const preview = page.waitForResponse((response) =>
    response.request().method() === 'POST' && response.url().endsWith('/run/previews'));
  await button(page, 'Recalculate payroll').click();
  expect((await preview).ok()).toBeTruthy();
  await expect(button(page, 'Recalculate payroll')).toBeEnabled();
  await page.locator('input[aria-label="Search table"]').fill(employee);
  const row = page.getByRole('row').filter({ hasText: employee });
  await row.getByRole('checkbox').check();
  await button(page, 'Mark Reviewed').click();
  await expect(row.getByText('Reviewed', { exact: true })).toBeVisible();
  await button(page, 'Lock Reviewed').click();
  await expect(page.getByRole('dialog')).toContainText('finalize salary slips for 1 reviewed row');
  await button(page, 'Yes, lock reviewed').click();
  await expect(row.getByText('Finalized', { exact: true })).toBeVisible();
}

test('settles a paid correction after two document replacements', async ({ page }) => {
  test.skip(scenario !== 'doc');
  await signIn(page, identity);
  await button(page, /View payslip for Test_PayslipHistorySelection_/).click();
  await button(page, 'Delivery history').click();
  await expect(page.getByText(/Revision 1 · Accepted by email provider/)).toBeVisible();
  await button(page, 'Back to payslips').click();
  await button(page, /View payslip for Test_PayslipDocument_/).click();
  const replace = async (revision: number) => {
    await expect(page.getByText(new RegExp(`Revision ${revision - 1} · Current · Paid`))).toBeVisible();
    await button(page, 'Replace document details').click();
    await page.locator('textarea:visible').fill(`Synthetic replacement ${revision}`);
    await button(page, 'Issue replacement').click();
    await expect(page.getByRole('dialog')).toBeHidden();
  };
  await replace(3);
  await replace(4);
  await expect(page.getByText(/Revision 4 · Current · Paid/)).toBeVisible();
  await settle(page, false);
  await lockTarget(page);
});

test('applies arrears before target attendance exists', async ({ page }) => {
  test.skip(scenario !== 'matrix');
  await signIn(page, identity);
  await button(page, /View payslip for Test_PayslipMatrix_partial_/).click();
  await button(page, 'Record payment').click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('[name=description]').fill('Synthetic payment reference');
  await dialog.getByRole('button', { name: 'Record payment' }).click();
  await expect(page.getByText(/Revision 1 · Current · Paid/)).toBeVisible();
  await settle(page, true);
});
