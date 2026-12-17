/* eslint-disable import/no-extraneous-dependencies -- Playwright is a test dependency. */
import { test, expect } from '@playwright/test';

test('reuses the original publication to create separate draft revisions', async ({ page }) => {
  await page.goto('/?revision-name&published-revision');
  const workspace = page.getByRole('dialog', { name: /^Manage Fee Structure/ });
  const navigation = workspace.getByRole('list', { name: 'Fee structures' });
  const source = navigation
    .getByRole('button', { name: 'Class 5 Annual Fees', exact: true })
    .filter({ hasText: 'Published' });
  const create = workspace.getByRole('button', { name: 'Create Revision', exact: true });
  const confirm = page
    .getByRole('dialog', { name: 'Create Draft Revision' })
    .getByRole('button', { name: 'Create Revision' });
  for (const count of [1, 2]) {
    await source.click();
    await create.click();
    await confirm.click();
    await expect(navigation.getByText('Draft', { exact: true })).toHaveCount(count);
    const name = workspace.getByRole('textbox', { name: 'Structure name' });
    await expect(name).toBeEditable();
    await expect(name).toHaveValue('Class 5 Annual Fees');
    await expect(name).not.toHaveAttribute('aria-invalid', 'true');
    await expect(
      navigation.locator('[aria-current="true"]').getByText(`v${count + 2}`, { exact: true })
    ).toBeVisible();
  }
  await expect(navigation.getByText('Published', { exact: true })).toHaveCount(2);
});

test('keeps the fee structure workspace read-only while browsing saved drafts', async ({ page }) => {
  await page.goto('/?view-only');
  const workspace = page.getByRole('dialog', { name: /^View Fee Structure/ });
  await expect(workspace.getByText('View only', { exact: true })).toBeVisible();
  const heads = workspace.getByRole('region', { name: 'Fee heads & terms' });
  await expect(heads.getByText('Structure name', { exact: true })).toBeVisible();
  await expect(heads.getByText('Class 5 Annual Fees', { exact: true })).toBeVisible();
  await expect(heads.getByRole('textbox', { name: 'Structure name' })).toHaveCount(0);
  await expect(workspace.getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0);
  await expect(workspace.getByRole('button', { name: 'Fee Head', exact: true })).toHaveCount(0);
  await expect(workspace.getByRole('button', { name: 'Add Structure', exact: true })).toHaveCount(0);
  await expect(workspace.getByRole('button', { name: 'Copy Structure' })).toHaveCount(0);
  await expect(workspace.getByRole('button', { name: 'Delete Draft' })).toHaveCount(0);
  await workspace.getByRole('button', { name: 'Step 2: Policies' }).click();
  await expect(workspace.getByRole('button', { name: 'Change Collection Policy' })).toHaveCount(0);
  await workspace.getByRole('button', { name: 'Step 3: Review', exact: true }).click();
  await expect(workspace.getByText('Structure Summary', { exact: true })).toBeVisible();
  await expect(workspace.getByRole('button', { name: 'Publish', exact: true })).toBeHidden();

  await workspace.getByRole('tab', { name: 'Class 6', exact: true }).click();
  await expect(heads.getByText('Class 6 Annual Fees', { exact: true })).toBeVisible();
  await expect(workspace.getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0);
  await workspace.getByRole('button', { name: 'close' }).click();
  await expect(workspace).toHaveCount(0);
});

test('creates a missing collection policy and returns to the current structure draft', async ({
  page,
}) => {
  await page.goto('/?empty-policy-catalogues');
  const workspace = page.getByRole('dialog', { name: /^Manage Fee Structure/ });
  await workspace.getByRole('textbox', { name: 'Structure name' }).fill('Preserved draft');
  await workspace.getByRole('button', { name: 'Step 2: Policies' }).click();
  for (const family of ['Refund', 'Proration']) {
    const name = `Create ${family} Policy`;
    await workspace.getByRole('button', { name }).click();
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { name, exact: true })).toHaveCount(0);
  }
  await workspace.getByRole('button', { name: 'Create Collection Policy' }).click();
  await page.getByRole('textbox', { name: /Policy name/ }).fill('Browser collection policy');
  await page.getByRole('combobox', { name: /Status/ }).click();
  await page.getByRole('option', { name: 'Active', exact: true }).click();
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(workspace.getByRole('button', { name: 'Step 2: Policies' })).toHaveAttribute(
    'aria-current', 'step'
  );
  await workspace.getByRole('button', { name: 'Select Collection Policy' }).click();
  await page
    .getByRole('button', { name: 'Select Browser Collection Policy version 1', exact: true })
    .click();
  await expect(workspace.getByText('Browser Collection Policy', { exact: true })).toBeVisible();
  await workspace.getByRole('button', { name: 'Back' }).click();
  await expect(workspace.getByRole('textbox', { name: 'Structure name' })).toHaveValue(
    'Preserved draft'
  );
});

test('keeps publish loading in the confirmation button', async ({ page }) => {
  await page.goto('/?slow-publish');
  const workspace = page.getByRole('dialog', { name: /^Manage Fee Structure/ });
  await workspace.getByRole('button', { name: 'Step 3: Review & publish' }).click();
  await workspace.getByRole('button', { name: 'Publish', exact: true }).click();
  const confirmation = page.getByRole('dialog', { name: 'Publish Fee Structure' });
  await expect(confirmation.locator('.MuiDialogTitle-root svg')).toHaveCount(0);
  const publish = confirmation.getByRole('button', { name: 'Publish', exact: true });
  await publish.click();
  await expect(publish).toBeDisabled();
  await expect(confirmation.getByRole('progressbar')).toBeVisible();
  await expect(page.getByText('Saving...', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Fee Structure Published' })).toBeVisible();
});

test('centers the empty fee heads and stretches the workspace divider', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.getByText('Fixture controls', { exact: true }).click();
  await page.getByRole('button', { name: 'Light theme', exact: true }).click();
  await page.getByRole('button', { name: 'Open full-screen workspace', exact: true }).click();
  const workspace = page.getByRole('dialog').filter({ hasText: 'Manage Fee Structure' });
  await expect(workspace.getByRole('tab', { selected: true })).toHaveCSS(
    'border-top-width',
    '0px'
  );
  await workspace.getByRole('button', { name: 'Add Structure', exact: true }).click();

  const stepper = workspace.locator('.MuiStepper-vertical:visible');
  const divider = await stepper.evaluate((element) => ({
    height: element.getBoundingClientRect().height,
    workspaceHeight: element.parentElement!.getBoundingClientRect().height,
    borderWidth: getComputedStyle(element).borderRightWidth,
  }));
  expect(divider.borderWidth).toBe('1px');
  expect(divider.height).toBeCloseTo(divider.workspaceHeight, 0);

  const empty = workspace.getByText('No fee heads added.', { exact: true });
  await expect(empty).toBeVisible();
  const center = await empty.evaluate((element) => {
    const illustration = element.previousElementSibling!.getBoundingClientRect();
    const label = element.getBoundingClientRect();
    const tableHeader = element.closest('table')!.tHead!.getBoundingClientRect();
    const viewport = element.closest('.simplebar-content-wrapper')!.getBoundingClientRect();
    return {
      content: (illustration.top + label.bottom) / 2,
      tableBody: (tableHeader.bottom + viewport.bottom) / 2,
    };
  });
  expect(Math.abs(center.content - center.tableBody)).toBeLessThan(4);
  await workspace.getByRole('textbox', { name: 'Structure name', exact: true }).fill('Annual fees');
  await workspace.getByRole('button', { name: 'Draft', exact: true }).click();
  await expect(
    workspace.getByRole('alert').filter({ hasText: 'Add at least one fee head.' })
  ).toBeVisible();
});

[
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
].forEach((viewport) => {
  (['light', 'dark'] as const).forEach((mode) => {
    test(`${viewport.width}px ${mode}: proration chooser preview, search and focus`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await page.getByText('Fixture controls', { exact: true }).click();
      await page
        .getByRole('button', { name: mode === 'light' ? 'Light theme' : 'Dark theme', exact: true })
        .click();
      await page.getByRole('button', { name: 'Open full-screen workspace' }).click();
      const workspace = page.getByRole('dialog', { name: /^Manage Fee Structure/ });
      await workspace.getByRole('button', { name: 'Step 2: Policies' }).click();
      const chooserButton = workspace.getByRole('button', {
        name: /^(Change|Select) Proration Policy$/,
      });
      await chooserButton.click();
      const chooser = page.getByRole('dialog', { name: 'Choose Proration Policy' });
      const table = chooser.getByRole('table', { name: 'Fee head configuration' });
      await expect(table.getByRole('columnheader', { name: 'Early withdrawal' })).toBeVisible();
      const tableBounds = await table.evaluate((element) => ({
        width: element.parentElement!.clientWidth,
        scrollWidth: element.parentElement!.scrollWidth,
      }));
      expect(tableBounds.scrollWidth).toBeLessThanOrEqual(tableBounds.width + 1);

      await table.scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath('proration-chooser.png') });

      const alternate = chooser.getByRole('button', {
        name: 'Preview Proration Alternate Policy version 2',
      });
      await alternate.press('Space');
      await expect(alternate).toHaveAttribute('aria-pressed', 'true');
      await expect(
        chooser.getByRole('heading', { name: 'Proration Alternate Policy' })
      ).toBeVisible();
      const search = chooser.getByRole('textbox', { name: 'Search proration policy choices' });
      await search.fill('unknown policy');
      await chooser.getByRole('button', { name: 'Clear search' }).click();
      await expect(search).toBeFocused();
      await expect(search).toHaveValue('');
      await chooser.getByRole('button', { name: 'Close', exact: true }).click();
      await expect(chooser).toHaveCount(0);
      await expect(chooserButton).toBeFocused();
    });

    test(`${viewport.width}px ${mode}: structure layout, navigation and help`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await page.getByText('Fixture controls', { exact: true }).click();
      await page
        .getByRole('button', { name: `${mode === 'light' ? 'Light' : 'Dark'} theme`, exact: true })
        .click();
      await page.getByRole('button', { name: 'Open full-screen workspace', exact: true }).click();
      const workspace = page.getByRole('dialog').filter({ hasText: 'Manage Fee Structure' });
      const activeStepAppearance = () =>
        workspace.locator('[aria-current="step"]').evaluate((step) => {
          const labelStyle = getComputedStyle(step.querySelector('.MuiStepLabel-label')!);
          return {
            color: labelStyle.color,
            weight: labelStyle.fontWeight,
            highlight: getComputedStyle(step).backgroundColor,
          };
        });
      await expect(
        workspace.getByRole('button', { name: 'Step 1: Fee heads & terms' })
      ).toBeVisible();
      const firstStepAppearance = await activeStepAppearance();
      await expect(
        workspace.getByRole('columnheader', { name: 'Annual amount', exact: true })
      ).toHaveCSS('text-align', 'left');
      const amount = workspace.getByRole('group', {
        name: 'Annual amount for Tuition Fee',
        exact: true,
      });
      await expect(amount).toHaveText(/24,000/);
      const header = workspace.getByRole('columnheader', { name: 'Annual amount', exact: true });
      const headerBounds = await header.boundingBox();
      const cellBounds = await amount.locator('..').boundingBox();
      expect(Math.abs(headerBounds!.x - cellBounds!.x)).toBeLessThan(1);
      expect(Math.abs(headerBounds!.width - cellBounds!.width)).toBeLessThan(1);
      await expect(workspace.getByRole('columnheader', { name: 'Actions', exact: true })).toHaveCSS(
        'text-align',
        'left'
      );
      const stepper = workspace.locator('.MuiStepper-root:visible');
      const stepMetrics = await stepper.evaluate((element) => ({
        width: element.clientWidth,
        scroll: element.scrollWidth,
        overflow: getComputedStyle(element).overflowX,
      }));
      expect(stepMetrics.scroll).toBeLessThanOrEqual(stepMetrics.width + 1);
      expect(stepMetrics.overflow).not.toBe('auto');
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
      ).toBe(true);
      await expect(workspace.getByRole('button', { name: 'Edit Draft', exact: true })).toHaveCount(
        0
      );
      await expect(
        workspace.getByRole('button', { name: 'Edit Tuition Fee', exact: true })
      ).toBeVisible();
      await expect(
        workspace.getByRole('button', { name: 'Delete Tuition Fee', exact: true })
      ).toBeVisible();
      await expect(
        workspace
          .getByRole('heading', { name: 'Fee Heads', exact: true })
          .locator('xpath=ancestor::section')
          .getByRole('button', { name: 'Fee Head', exact: true })
      ).toBeVisible();
      const longName = '8th Fee Structure GSEB Annual Tuition Transport and Activities'.repeat(3);
      const name = longName.slice(0, 60);
      const nameField = workspace.getByRole('textbox', { name: 'Structure name', exact: true });
      await nameField.fill(longName);
      await expect(nameField).toHaveValue(name);
      await expect(nameField).toHaveAccessibleDescription('60 / 60 characters');
      if (viewport.width < 1200)
        await workspace.getByRole('button', { name: /^Structures ·/ }).click();
      const list = page.getByRole('list', { name: 'Fee structures', exact: true });
      const selected = list.locator('[aria-current="true"]');
      await expect(selected).toContainText(name);
      const nameMetrics = await selected.locator('.MuiTypography-root').evaluate((element) => ({
        wrapping: getComputedStyle(element).whiteSpace,
        width: element.clientWidth,
        scroll: element.scrollWidth,
      }));
      expect(nameMetrics.wrapping).not.toBe('nowrap');
      expect(nameMetrics.scroll).toBeLessThanOrEqual(nameMetrics.width + 1);
      await selected.press('Tab');
      await page.keyboard.press('Shift+Tab');
      await expect(selected).toBeFocused();
      await selected.hover();
      await expect(page.getByRole('tooltip').filter({ hasText: name })).toHaveCount(0);
      await expect(list.getByRole('img', { name: 'Unsaved changes' })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Add Structure', exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Copy Structure', exact: true })).toBeVisible();
      if (viewport.width < 1200)
        await page.getByRole('button', { name: 'Close Structures', exact: true }).click();
      await workspace
        .getByRole('button', { name: 'General Information information', exact: true })
        .hover();
      await expect(
        page.getByRole('tooltip').filter({ hasText: "Name this class's fee structure" })
      ).toBeVisible();
      await workspace.getByRole('button', { name: 'Step 2: Policies', exact: true }).click();
      expect(await activeStepAppearance()).toEqual(firstStepAppearance);

      await expect(
        workspace.getByRole('button', { name: 'Collection Policy information', exact: true })
      ).toBeVisible();
      await workspace
        .getByRole('button', { name: 'Step 3: Review & publish', exact: true })
        .click();
      expect(await activeStepAppearance()).toEqual(firstStepAppearance);
      await expect(
        workspace.getByRole('button', { name: 'Check Readiness', exact: true })
      ).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath('review.png') });
      await workspace
        .getByRole('button', { name: 'Step 1: Fee heads & terms', exact: true })
        .click();
      await expect(
        workspace.getByRole('textbox', { name: 'Structure name', exact: true })
      ).toHaveValue(name);
      await page.screenshot({ path: testInfo.outputPath('fee-heads.png') });
    });
  });
});
