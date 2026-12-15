import { test, expect } from '@playwright/test';

// Start the local fixture with: node node_modules/vite/bin/vite.js --config e2e/fixtures/form-busy-region/vite.config.mts
test('draft saving covers the visible concession fields after scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 520 });
  await page.goto('http://127.0.0.1:4214/');
  const save = page.getByRole('button', { name: 'Save draft', exact: true });
  await expect(save).toBeEnabled();

  const fields = page.getByRole('region', { name: 'Concession request form fields' });
  const scrollTop = await fields.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
    return element.scrollTop;
  });
  expect(scrollTop).toBeGreaterThan(0);
  const viewport = (await fields.boundingBox())!;

  await save.click();
  const overlay = page.getByRole('status', { name: 'Saving concession request…' });
  await expect(overlay).toBeVisible();
  const bounds = (await overlay.boundingBox())!;
  expect(bounds.x).toBeCloseTo(viewport.x, 0);
  expect(bounds.y).toBeCloseTo(viewport.y, 0);
  expect(bounds.width).toBeCloseTo(viewport.width, 0);
  expect(bounds.height).toBeCloseTo(viewport.height, 0);
  await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toBeDisabled();
  await expect(overlay).toHaveCount(0);
});

test('concession form stays populated after opening and cancelling approval confirmation', async ({
  page,
}) => {
  await page.goto('http://127.0.0.1:4214/');
  const student = page.getByRole('combobox', { name: 'Student', exact: true });
  const policy = page.getByRole('combobox', { name: 'Concession policy', exact: true });
  const submit = page.getByRole('button', { name: 'Submit and approve', exact: true });
  await expect(submit).toBeEnabled();

  async function verifyConfirmationCycle(cycle: number) {
    await submit.click();
    const dialog = page.getByRole('dialog', { name: 'Submit and Approve Concession?' });
    await expect(dialog).toBeVisible();
    await expect(page.locator('input[name="studentId"]')).toBeVisible();
    await dialog.getByRole('button', { name: 'Keep editing', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(student, `student field after save cycle ${cycle}`).toBeVisible();
    await expect(policy, `policy field after save cycle ${cycle}`).toBeVisible();
    await expect(student).toHaveValue('Sample Student');
    await expect(policy).toContainText('Sample policy');
    await expect(submit).toBeEnabled();
  }
  await verifyConfirmationCycle(1);
  await verifyConfirmationCycle(2);
});

test('approval confirmation shows progress and blocks dismissal until the request completes', async ({
  page,
}) => {
  await page.goto('http://127.0.0.1:4214/');
  await page.getByRole('button', { name: 'Submit and approve', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Submit and Approve Concession?' });
  const confirm = dialog.getByRole('button', { name: 'Submit and approve', exact: true });
  await confirm.click();

  await expect(confirm.getByRole('progressbar')).toBeVisible();
  await expect(confirm).toBeDisabled();
  await expect(dialog.getByRole('button', { name: 'Keep editing' })).toBeDisabled();
  await expect(dialog.getByRole('button', { name: 'close', exact: true })).toBeDisabled();
  await page.keyboard.press('Escape');
  await page.mouse.click(5, 5);
  await expect(dialog).toBeVisible();
  await expect(page.locator('[role="progressbar"]')).toHaveCount(1);

  await expect(page.getByText('Concession approved.', { exact: true })).toBeVisible();
  await expect(dialog).toHaveCount(0);
});
