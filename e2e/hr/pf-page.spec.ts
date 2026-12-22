/* eslint-disable no-restricted-syntax, no-await-in-loop */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ request }) => {
  expect((await request.post('/fixture/reset')).ok()).toBe(true);
});

async function fillRule(page: import('@playwright/test').Page) {
  const dialog = page.getByRole('dialog', { name: 'Create PF Rule', exact: true });
  await dialog.getByRole('textbox', { name: /^Name/ }).fill('Standard Provident Fund');
  await dialog.getByRole('textbox', { name: /^Code/ }).fill('STD_PF');
  await dialog.getByRole('textbox', { name: /^Staff percentage/ }).fill('12.5');
  await dialog.getByRole('textbox', { name: /^Employer percentage/ }).fill('0');
  await dialog.getByRole('textbox', { name: 'Wage ceiling', exact: true }).fill('15000.25');
  return dialog;
}

async function openTemplatePfPicker(
  page: import('@playwright/test').Page,
  request: import('@playwright/test').APIRequestContext
) {
  const created = await request.post('/api/payroll/deduction-components', {
    data: {
      deductionComponentName: 'Retirement contribution',
      deductionType: 'FIXED',
      calculationType: 'AMOUNT',
      amount: 100,
    },
  });
  expect(created.ok()).toBe(true);
  await page.goto('/?scenario=salary-template');
  await page.getByRole('button', { name: 'Add Deduction', exact: true }).click();
  const picker = page.getByRole('dialog', { name: 'Add Deduction Component' });
  await picker.getByRole('combobox', { name: 'Payroll component' }).click();
  await page.getByRole('option', { name: 'Retirement contribution' }).click();
  await picker.getByRole('button', { name: 'Submit' }).click();
  await page.getByRole('combobox', { name: 'Payroll purpose for Retirement contribution' }).click();
  await page.getByRole('option', { name: 'Employee Provident Fund' }).click();
  return page.getByRole('combobox', { name: /Default PF rule/ });
}

test('6976 explains a mid-month start and offers the rule next month', async ({
  page,
  request,
}) => {
  await page.clock.install({ time: new Date('2026-12-20T12:00:00Z') });
  await page.goto('/?scenario=pf-page');
  await page.getByRole('button', { name: 'Add PF rule', exact: true }).first().click();
  const dialog = await fillRule(page);
  await dialog.getByRole('textbox', { name: /^Staff percentage/ }).fill('12');
  await dialog.getByRole('textbox', { name: /^Employer percentage/ }).fill('12');
  await dialog.getByRole('textbox', { name: 'Wage ceiling' }).fill('15000');
  await dialog.getByRole('combobox', { name: /Contribution basis/ }).click();
  await page.getByRole('option', { name: 'Basic + Dearness Allowance' }).click();
  await dialog.getByLabel(/Effective from/).fill('2026-12-17');
  await expect(dialog.getByText(/First eligible payroll month is January 2027/)).toBeVisible();
  await dialog.getByLabel(/Effective to/).fill('2026-12-31');
  await expect(dialog.getByText(/do not include the first day/)).toBeVisible();
  await dialog.getByLabel(/Effective to/).clear();
  await dialog.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'Active', exact: true })).toBeVisible();
  const rule = await openTemplatePfPicker(page, request);
  await rule.click();
  await expect(page.getByText(/No eligible PF rules/)).toBeVisible();
  await expect(page.getByText(/first day of December 2026/)).toBeVisible();
  await rule.press('Escape');
  const month = page.getByRole('group', { name: 'Preview month' });
  await month.getByRole('spinbutton', { name: 'Year' }).press('ArrowUp');
  await month.getByRole('button', { name: /Choose date/ }).click();
  await page.getByRole('radio', { name: 'January' }).click();
  await rule.click();
  await page.getByRole('option', { name: /Standard Provident Fund/ }).click();
  await expect(rule).toHaveValue('Standard Provident Fund');
});

test('6976 can browse past the first page of eligible PF rules and search by code', async ({
  page,
  request,
}) => {
  await page.clock.install({ time: new Date('2026-12-20T12:00:00Z') });
  for (const suffix of 'ABCDEFGHIJKLMNOPQRSTU') {
    const response = await request.post('/api/payroll/pf-rules', {
      data: {
        name: `Eligible fund ${suffix}`,
        code: `CODE_${suffix}`,
        employeePercentage: 0,
        employerPercentage: 12,
        effectiveFrom: '2026-12-01',
        effectiveTo: '2026-12-01',
        isActive: true,
      },
    });
    expect(response.ok()).toBe(true);
  }
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    '**/api/payroll/pf-rules?effectiveMonth=*',
    async (route) => {
      await pending;
      await route.continue();
    },
    { times: 1 }
  );
  const rule = await openTemplatePfPicker(page, request);
  await expect(rule).toBeDisabled();
  release();
  await rule.click();
  await expect(page.getByRole('option', { name: /Eligible fund T/ })).toBeAttached();
  await rule.press('End');
  await expect(page.getByRole('option', { name: /Eligible fund U/ })).toBeAttached();
  await rule.press('ArrowDown');
  await rule.press('Enter');
  await expect(rule).toHaveValue('Eligible fund U');
  await rule.fill('CODE_B');
  await page.getByRole('option', { name: /Eligible fund B/ }).click();
  await expect(rule).toHaveValue('Eligible fund B');
});

test('6976 distinguishes ineligible search matches from network failures without losing the draft', async ({
  page,
  request,
}) => {
  await page.clock.install({ time: new Date('2026-12-20T12:00:00Z') });
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [code, effectiveFrom, employeePercentage, isActive] of [
    ['CURRENT', '2026-12-01', 12, true],
    ['LATER', '2026-12-02', 12, true],
    ['INACTIVE', '2026-12-01', 12, false],
    ['ZERO', '2026-12-01', 0, true],
  ] as const) {
    const result = await request.post('/api/payroll/pf-rules', {
      data: {
        name: `Fund ${code}`,
        code,
        effectiveFrom,
        employeePercentage,
        employerPercentage: 0,
        isActive,
      },
    });
    expect(result.ok()).toBe(true);
  }
  const rule = await openTemplatePfPicker(page, request);
  await rule.click();
  await expect(page.getByRole('option')).toHaveCount(1);
  await page.getByRole('option', { name: /Fund CURRENT/ }).click();
  await rule.fill('LATER');
  await expect(page.getByText(/For a mid-month start/)).toBeVisible();
  await rule.press('Escape');
  await expect(rule).toHaveValue('Fund CURRENT');
  await page.route(
    '**/api/payroll/pf-rules?*search=CUR*',
    (route) => route.fulfill({ status: 503, json: {} }),
    { times: 1 }
  );
  await rule.fill('CUR');
  await expect(page.getByText(/Results are unavailable/)).toBeVisible();
  await page.getByRole('button', { name: 'Retry results' }).click();
  await page.getByRole('option', { name: /Fund CURRENT/ }).click();
  await expect(rule).toHaveValue('Fund CURRENT');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  );
});

test('creates and edits a rule while preserving decimal and zero values', async ({ page }) => {
  await page.goto('/?scenario=pf-page');
  await page.getByRole('button', { name: 'Add PF rule', exact: true }).first().click();
  const dialog = await fillRule(page);
  await expect(dialog.getByRole('heading', { name: 'Rule Details' })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Contribution Rules' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('cell', { name: '12.5%', exact: true })).toBeVisible();
  await expect(page.getByRole('cell', { name: '0%', exact: true })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Active', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Edit Standard Provident Fund', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Edit PF Rule', exact: true });
  await expect(edit.getByRole('textbox', { name: /^Employer percentage/ })).toHaveValue('0%');
  await expect(edit.getByRole('textbox', { name: 'Wage ceiling', exact: true })).toHaveValue(
    /15,000\.25/
  );
  await edit.getByRole('textbox', { name: /^Staff percentage/ }).fill('13.25');
  await edit.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(edit).toHaveCount(0);
  await expect(page.getByRole('cell', { name: '13.25%', exact: true })).toBeVisible();
  await page.screenshot({ path: '.artifacts/pf-page/populated.png' });
  await page.goto('/?scenario=pf-view-only');
  await expect(
    page.getByRole('cell', { name: 'Standard Provident Fund', exact: true })
  ).toBeVisible();
  await expect(
    page.getByRole('button', {
      name: /Add PF rule|Edit Standard|Delete Standard|Set up PF coverage/,
    })
  ).toHaveCount(0);
});

test('retains failed drafts, locks saving controls, and supports safe discard', async ({
  page,
}) => {
  await page.goto('/?scenario=pf-page');
  await page.getByRole('button', { name: 'Add PF rule', exact: true }).first().click();
  const dialog = await fillRule(page);
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/payroll/pf-rules?*', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await pending;
    return route.fulfill({ status: 400, json: { detail: 'Synthetic PF rule save failure.' } });
  });
  await dialog.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Cancel', exact: true })).toBeDisabled();
  await expect(dialog.getByRole('button', { name: 'close', exact: true })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  release();
  await expect(dialog.getByRole('alert')).toContainText('Synthetic PF rule save failure.');
  await expect(dialog.getByRole('textbox', { name: /^Name/ })).toHaveValue(
    'Standard Provident Fund'
  );
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  const confirmation = page.getByRole('dialog', { name: 'Discard Changes?', exact: true });
  await confirmation.getByRole('button', { name: 'Keep editing', exact: true }).click();
  await expect(dialog.getByRole('textbox', { name: /^Name/ })).toHaveValue(
    'Standard Provident Fund'
  );
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await confirmation.getByRole('button', { name: 'Discard changes', exact: true }).click();
  await expect(dialog).toHaveCount(0);
});

for (const theme of ['light', 'dark']) {
  for (const width of [390, 768, 1440]) {
    test(`PF workspace and form at ${width}px in ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/?scenario=pf-page&theme=${theme}`);
      await expect(page.getByRole('heading', { name: 'PF Rule', exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Columns', exact: true })).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
      ).toBe(true);
      await page.screenshot({ path: `.artifacts/pf-page/page-${theme}-${width}.png` });
      await page.getByRole('button', { name: 'Add PF rule', exact: true }).first().click();
      const dialog = page.getByRole('dialog', { name: 'Create PF Rule', exact: true });
      await expect(dialog.getByRole('heading', { name: 'Rule Details', exact: true })).toBeInViewport();
      await expect(dialog.getByRole('button', { name: 'Submit', exact: true })).toBeInViewport();
      await expect(dialog.getByRole('button', { name: 'Cancel', exact: true })).toBeInViewport();
      await expect(
        dialog.getByRole('button', { name: 'Create PF Rule information', exact: true })
      ).toBeVisible();
      await page.screenshot({ path: `.artifacts/pf-page/form-${theme}-${width}.png` });
      await dialog.getByRole('button', { name: 'Submit', exact: true }).click();
      await expect(dialog.getByRole('textbox', { name: /^Name/ })).toBeFocused();
      await expect(dialog.getByText('Name is required', { exact: true })).toBeVisible();
    });
  }
}
