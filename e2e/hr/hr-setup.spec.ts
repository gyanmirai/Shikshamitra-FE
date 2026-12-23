/* eslint-disable no-restricted-syntax, no-await-in-loop */
import { test, expect } from '@playwright/test';

test.describe.serial('HR setup wizard with disposable SQLite and real backend APIs', () => {
  test.beforeEach(async ({ request }) => {
    expect((await request.post('/fixture/reset')).ok()).toBe(true);
  });

  for (const kind of ['earning', 'deduction']) {
    test(`duplicate ${kind} names preserve the percentage draft and allow correction`, async ({
      page,
      request,
    }) => {
      const label = kind === 'earning' ? 'Earning' : 'Deduction';
      const path = `/api/payroll/${kind}-components`;
      const seed = async (type: string, name: string) => {
        const response = await request.post(`/api/payroll/${type}-components`, {
          data: {
            [`${type}ComponentName`]: name,
            [`${type}Type`]: 'FIXED',
            calculationType: 'AMOUNT',
            amount: 1000,
            visibleInPayslip: true,
          },
        });
        expect(response.status()).toBe(201);
      };
      await seed('earning', 'Basic Pay');
      await seed(kind, 'Existing');
      await page.goto(
        `/hr/payroll/setting/${kind}-component?scenario=${kind}-components&recovery=1`
      );
      await page.getByRole('button', { name: `Add ${kind}`, exact: true }).click();
      const form = page.getByRole('dialog', { name: `Add ${label} Component`, exact: true });
      const name = form.getByLabel(`${label} Name *`, { exact: true });
      await name.fill('  Existing  ');
      await form.getByRole('combobox', { name: 'Calculation Type *', exact: true }).click();
      await page.getByRole('option', { name: 'Percentage Based', exact: true }).click();
      const base = form.getByRole('combobox', { name: 'Calculation base *', exact: true });
      await base.click();
      await page.getByRole('option', { name: 'Basic Pay', exact: true }).click();
      const percentage = form.getByRole('spinbutton', { name: /^Percentage/ });
      await percentage.fill('20');
      const save = form.getByRole('button', { name: 'Submit', exact: true });
      const rejected = page.waitForResponse(
        (response) => response.url().endsWith(path) && response.request().method() === 'POST'
      );
      await save.click();
      const response = await rejected;
      expect(response.status()).toBe(400);
      expect(await response.json()).toMatchObject({
        errorCode: `ShikshaMitra:${label}ComponentNameAlreadyExists`,
      });
      await expect(name).toHaveAccessibleDescription(/already uses this name/i);
      await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
      await expect(name).toBeFocused();
      await expect(page.getByRole('dialog')).toHaveCount(1);
      await expect(base).toHaveValue('Basic Pay');
      await expect(percentage).toHaveValue('20');
      await name.fill('Revised');
      await save.click();
      await expect(form).toHaveCount(0);
      await expect(page.getByText('Revised', { exact: true })).toBeVisible();
    });
  }

  test('lists missing PF coverage as required salary setup', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Check HR setup', exact: true }).click();
    const wizard = page.getByRole('dialog', { name: 'Let’s Complete Your HR Setup', exact: true });
    await wizard.getByRole('button', { name: 'Salary Template', exact: true }).click();
    await expect(wizard.getByTestId('hr-setup-check-pf-coverage')).toContainText('Needs setup');
    await wizard
      .getByTestId('hr-setup-check-pf-coverage')
      .getByRole('button', { name: /^Configure / })
      .click();
    await expect(wizard.getByRole('group', { name: 'PF coverage effective month' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await page.screenshot({ path: '.artifacts/hr-setup/pf-coverage-wizard.png' });
    await wizard.getByRole('combobox', { name: /School PF coverage/ }).click();
    await page.getByRole('option', { name: 'Covered under PF', exact: true }).click();
    await wizard.getByLabel(/PF establishment number/).fill('Unsaved coverage evidence');
    await wizard.getByRole('button', { name: 'Back', exact: true }).click();
    const confirmation = page.getByRole('dialog', { name: 'Discard Unsaved Changes?' });
    await confirmation.getByRole('button', { name: 'Keep Editing', exact: true }).click();
    await expect(wizard.getByLabel(/PF establishment number/)).toHaveValue(
      'Unsaved coverage evidence'
    );
    await wizard.getByRole('button', { name: 'Back', exact: true }).click();
    await confirmation.getByRole('button', { name: 'Discard Changes', exact: true }).click();
    await expect(wizard.getByTestId('hr-setup-check-pf-coverage')).toContainText('Needs setup');
  });
  test('only requests the setup checklist after an explicit check, including after reload', async ({
    page,
  }) => {
    const requests: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/api/hr/setup-readiness')
        requests.push(request.url());
    });
    await page.goto('/hr/dashboard');
    const wizard = page.getByRole('dialog', { name: 'Let’s Complete Your HR Setup', exact: true });
    const launcher = page.getByRole('button', { name: 'Check HR setup', exact: true });
    await expect(launcher).toBeVisible();
    await expect(wizard).toHaveCount(0);
    expect(requests).toHaveLength(0);
    await launcher.click();
    await expect(wizard.getByTestId('hr-setup-check-shift')).toBeVisible();
    await wizard.getByRole('button', { name: 'Close for now' }).click();
    await expect(page.getByText('Your school has HR setup items remaining.')).toBeVisible();
    await expect(wizard).toHaveCount(0);
    await page.reload();
    await expect(launcher).toBeVisible();
    await expect(page.getByText('Your school has HR setup items remaining.')).toBeVisible();
    await expect(wizard).toHaveCount(0);
    await page.goto('/hr/payroll/run-payroll');
    await expect(page.getByRole('heading', { name: 'Run Payroll', exact: true })).toBeVisible();
    await expect(launcher).toHaveCount(0);
    await expect(wizard).toHaveCount(0);
    expect(requests).toHaveLength(1);
  });

  test('self-service users do not receive the reminder or request setup', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/hr/setup-readiness')) requests.push(request.url());
    });
    await page.goto('/?scenario=self-service');
    await expect(page.getByRole('heading', { name: 'HR Workspace' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(requests).toEqual([]);
  });

  test('failed readiness reads remain dismissible and distinguish failures', async ({ page }) => {
    await page.route('**/api/hr/setup-readiness?*', (route) =>
      route.fulfill({ status: 503, json: { error: { message: 'Synthetic service outage' } } })
    );
    await page.goto('/');
    await page.getByRole('button', { name: 'Check HR setup', exact: true }).click();
    await expect(
      page.getByText('Unable to check HR setup. Retry or close this window and continue working.')
    ).toBeVisible();
    await page.getByRole('button', { name: 'Close for now' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('keeps actions reachable at supported viewports in light and dark themes', async ({
    page,
  }) => {
    for (const theme of ['light', 'dark']) {
      for (const viewport of [
        { width: 390, height: 844 },
        { width: 768, height: 1024 },
        { width: 1440, height: 900 },
      ]) {
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme: theme as 'light' | 'dark' });
        await page.goto(`/?theme=${theme}`);
        await page.getByRole('button', { name: 'Check HR setup', exact: true }).click();
        const wizard = page.getByRole('dialog', {
          name: 'Let’s Complete Your HR Setup',
          exact: true,
        });
        await expect(wizard).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute('data-mui-color-scheme', theme);
        await expect(wizard.getByRole('button', { name: 'Close for now' })).toBeInViewport();
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
        ).toBe(true);
        await page.keyboard.press('Tab');
        await expect(wizard.locator(':focus')).toHaveCount(1);
        await page.screenshot({ path: `.artifacts/hr-setup/${theme}-${viewport.width}.png` });
        await wizard.getByTestId('hr-setup-next').click();
        await wizard.getByTestId('hr-setup-next').click();
        await wizard.getByTestId('hr-setup-next').click();
        await wizard
          .getByTestId('hr-setup-check-pf-coverage')
          .getByRole('button', { name: /^Configure / })
          .click();
        await expect(
          wizard.getByRole('group', { name: 'PF coverage effective month' })
        ).toBeInViewport();
        await expect(wizard.getByRole('combobox', { name: /School PF coverage/ })).toBeInViewport();
        await expect(
          wizard.getByRole('button', { name: 'Save and next', exact: true })
        ).toBeInViewport();
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
        ).toBe(true);
        await page.screenshot({ path: `.artifacts/hr-setup/pf-${theme}-${viewport.width}.png` });
      }
    }
  });

  test('protects an unsaved step and preserves saved setup when dismissed', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Check HR setup', exact: true }).click();
    const wizard = page.getByRole('dialog', { name: 'Let’s Complete Your HR Setup', exact: true });
    await wizard
      .getByTestId('hr-setup-check-shift')
      .getByRole('button', { name: /^Configure / })
      .click();
    await wizard.getByLabel('Shift Name *', { exact: true }).fill('Unsaved shift');
    await wizard.getByRole('button', { name: 'Close for now' }).click();
    const confirmation = page.getByRole('dialog', { name: 'Discard Unsaved Changes?' });
    await confirmation.getByRole('button', { name: 'Keep Editing' }).click();
    await expect(wizard.getByLabel('Shift Name *', { exact: true })).toHaveValue('Unsaved shift');
    await wizard.getByRole('button', { name: 'Close for now' }).click();
    await confirmation.getByRole('button', { name: 'Discard Changes' }).click();
    await expect(wizard).toHaveCount(0);
    await page.reload();
    await page.getByRole('button', { name: 'Check HR setup', exact: true }).click();
    await expect(
      wizard.getByTestId('hr-setup-check-shift').getByText('Needs setup', { exact: true })
    ).toBeVisible();
  });

  test('protects an unsaved setup step during browser Back navigation', async ({ page }) => {
    await page.goto('/?entry=before-hr');
    await page.getByRole('button', { name: 'Check HR setup', exact: true }).click();
    await expect(
      page.getByRole('dialog', { name: 'Let’s Complete Your HR Setup', exact: true })
    ).toBeVisible();
    await page.evaluate(() => window.history.pushState({}, '', '/'));
    const wizard = page.getByRole('dialog', { name: 'Let’s Complete Your HR Setup', exact: true });
    await wizard
      .getByTestId('hr-setup-check-shift')
      .getByRole('button', { name: /^Configure / })
      .click();
    await wizard.getByLabel('Shift Name *', { exact: true }).fill('Navigation draft');
    await page.evaluate(() => window.history.back());
    const confirmation = page.getByRole('dialog', { name: 'Discard Unsaved Changes?' });
    await expect(confirmation).toBeVisible();
    await confirmation.getByRole('button', { name: 'Keep Editing' }).click();
    await expect(wizard.getByLabel('Shift Name *', { exact: true })).toHaveValue(
      'Navigation draft'
    );
    await page.evaluate(() => window.history.back());
    await confirmation.getByRole('button', { name: 'Discard Changes' }).click();
    await expect(page).toHaveURL(/entry=before-hr/);
  });

  test('helps an edit-only operator if the default disappears after the check', async ({
    page,
  }) => {
    await page.route('**/api/leave-policies?*', (route) =>
      route.fulfill({ json: { items: [], totalCount: 0 } })
    );
    await page.goto('/?scenario=leave-edit-only');
    await page.getByRole('button', { name: 'Check HR setup', exact: true }).click();
    const wizard = page.getByRole('dialog', { name: 'Let’s Complete Your HR Setup', exact: true });
    await wizard.getByRole('button', { name: 'Policies and Calendar', exact: true }).click();
    await wizard.getByRole('button', { name: 'Review Default Leave Policy' }).click();
    await expect(wizard.getByText(/No leave policy is available to edit/)).toBeVisible();
    await expect(wizard.getByRole('combobox', { name: 'Leave policy' })).toHaveCount(0);
    await expect(wizard.getByRole('textbox', { name: 'Policy Name *' })).toHaveCount(0);
  });

  test('reuses the policy editor inside the popup without treating review as completion', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Check HR setup', exact: true }).click();
    const wizard = page.getByRole('dialog', { name: 'Let’s Complete Your HR Setup', exact: true });
    await wizard.getByRole('button', { name: 'Policies and Calendar', exact: true }).click();
    const leave = wizard.getByTestId('hr-setup-check-leave-policy');
    await expect(leave.getByRole('status')).toContainText('zero days');
    await leave.getByRole('button', { name: 'Review Default Leave Policy' }).click();
    await expect(wizard.getByRole('textbox', { name: 'Policy Name *', exact: true })).toHaveValue(
      'Starter Leave Policy (configure entitlements)'
    );
    await wizard.getByRole('button', { name: 'Back', exact: true }).click();
    await wizard.getByText(/^View completed setup/).click();
    await wizard
      .getByTestId('hr-setup-check-calendar')
      .getByRole('button', { name: 'Review Work Calendar' })
      .click();
    await wizard.getByRole('combobox', { name: /^Policy to configure/ }).click();
    await page
      .getByRole('option', { name: 'Starter School Calendar (editable)', exact: true })
      .click();
    await expect(wizard.getByRole('textbox', { name: 'Name *', exact: true })).toHaveValue(
      'Starter School Calendar (editable)'
    );
    await wizard.getByRole('button', { name: 'Back', exact: true }).click();
    await wizard.getByText(/^View completed setup/).click();
    await expect(wizard.getByTestId('hr-setup-check-calendar')).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Discard Unsaved Changes?' })).toHaveCount(0);
  });

  test('saves a shift, earning component and previewed salary template, then stops prompting', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Check HR setup', exact: true }).click();
    const wizard = page.getByRole('dialog', { name: 'Let’s Complete Your HR Setup', exact: true });
    await wizard.getByRole('button', { name: /^Configure / }).click();
    await wizard.getByLabel('Shift Name *', { exact: true }).fill('Browser Morning Shift');
    await wizard.getByRole('button', { name: 'Save and next', exact: true }).click();
    await expect(
      wizard.getByRole('button', { name: 'Earning Components', exact: true })
    ).toHaveAttribute('aria-current', 'step');
    await wizard.getByRole('button', { name: /^Configure / }).click();
    await wizard.getByLabel('Earning Name *', { exact: true }).fill('Browser Basic');
    await wizard.getByRole('combobox', { name: 'Calculation Type *', exact: true }).click();
    await page.getByRole('option', { name: 'Percentage Based', exact: true }).click();
    await wizard.getByRole('combobox', { name: 'Calculation base *', exact: true }).click();
    await page.getByRole('option', { name: /Gross Salary/ }).click();
    await wizard.getByRole('spinbutton', { name: /^Percentage/ }).fill('100');
    await wizard.getByRole('button', { name: 'Save and next', exact: true }).click();
    await expect(
      wizard.getByRole('button', { name: 'Salary Template', exact: true })
    ).toHaveAttribute('aria-current', 'step');
    await wizard
      .getByTestId('hr-setup-check-salary-template')
      .getByRole('button', { name: /^Configure / })
      .click();
    await wizard.getByLabel(/^Template name/).fill('Browser Staff Salary');
    await wizard.getByRole('combobox', { name: /^ESIC management/ }).click();
    await page.getByRole('option', { name: 'Handled outside ShikshaMitra', exact: true }).click();
    await wizard
      .getByLabel(/reason/i)
      .fill('Synthetic browser fixture uses externally managed ESIC.');
    await wizard.getByRole('button', { name: 'Add Earning', exact: true }).click();
    const earningPicker = page.getByRole('dialog', { name: 'Add Earning Component', exact: true });
    await earningPicker.getByRole('combobox', { name: 'Payroll component', exact: true }).click();
    await page.getByRole('option', { name: 'Browser Basic', exact: true }).click();
    await earningPicker.getByRole('button', { name: 'Submit', exact: true }).click();
    await wizard
      .getByRole('combobox', { name: 'Payroll purpose for Browser Basic', exact: true })
      .click();
    await page.getByRole('option', { name: 'Basic', exact: true }).click();
    await wizard.getByRole('button', { name: 'Add Deduction', exact: true }).click();
    const deductionPicker = page.getByRole('dialog', {
      name: 'Add Deduction Component',
      exact: true,
    });
    await deductionPicker
      .getByRole('button', { name: 'Create deduction component', exact: true })
      .click();
    await wizard.getByLabel('Deduction Name *', { exact: true }).fill('Browser Optional Deduction');
    await wizard.getByRole('combobox', { name: 'Calculation Type *', exact: true }).click();
    await page.getByRole('option', { name: 'Amount Based', exact: true }).click();
    await wizard.getByLabel('Amount *', { exact: true }).fill('1');
    await wizard.getByRole('button', { name: 'Save and next', exact: true }).click();
    await expect(wizard.getByLabel(/^Template name/)).toHaveValue('Browser Staff Salary');
    await expect(wizard.getByLabel(/reason/i)).toHaveValue(
      'Synthetic browser fixture uses externally managed ESIC.'
    );
    await expect(
      wizard.getByRole('combobox', { name: 'Payroll purpose for Browser Basic', exact: true })
    ).toContainText('Basic');
    await wizard.getByRole('button', { name: 'Add Deduction', exact: true }).click();
    await deductionPicker.getByRole('combobox', { name: 'Payroll component', exact: true }).click();
    await expect(
      page.getByRole('option', { name: 'Browser Optional Deduction', exact: true })
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await deductionPicker.getByRole('button', { name: 'Cancel', exact: true }).click();
    await wizard.getByRole('button', { name: 'Preview salary', exact: true }).click();
    await expect(wizard.getByText('Preview ready', { exact: true }).first()).toBeVisible();
    await wizard.getByRole('button', { name: 'Save and next', exact: true }).click();
    await expect(wizard.getByTestId('hr-setup-check-pf-coverage')).toContainText('Needs setup');
    await wizard
      .locator('[data-sonner-toast]')
      .filter({ hasText: 'Salary template is active for new salary setups.' })
      .getByRole('button', { name: 'OK', exact: true })
      .click();
    await wizard.getByTestId('hr-setup-next').click();
    await expect(
      wizard.getByText(
        'Some setup still needs attention. Complete the unresolved steps, then check again.'
      )
    ).toBeVisible();
    await wizard.getByRole('button', { name: 'Return to remaining setup', exact: true }).click();
    await wizard
      .getByTestId('hr-setup-check-pf-coverage')
      .getByRole('button', { name: /^Configure / })
      .click();
    await wizard.getByRole('combobox', { name: /School PF coverage/ }).click();
    await page.getByRole('option', { name: 'Handled outside ShikshaMitra', exact: true }).click();
    await expect(wizard.getByLabel(/PF establishment number/)).toHaveCount(0);
    await wizard.getByRole('button', { name: 'Save and next', exact: true }).click();
    await expect(
      wizard.getByText(
        'Your school’s HR setup is ready. Set up salary for each staff member before activation.'
      )
    ).toBeVisible();
    await expect(wizard.getByRole('status').filter({ hasText: 'zero days' })).toBeVisible();
    await wizard
      .locator('[data-sonner-toast]')
      .filter({ hasText: 'School PF coverage saved.' })
      .getByRole('button', { name: 'OK', exact: true })
      .click();
    await wizard.getByRole('button', { name: 'Explore HR', exact: true }).click();
    await expect(wizard).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'HR Workspace' })).toBeVisible();
    await expect(wizard).toHaveCount(0);
  });
});
