/* eslint-disable no-restricted-syntax, no-await-in-loop -- Guide steps are advanced and verified sequentially. */
import { test, expect } from '@playwright/test';

test('vehicle document deletion keeps its dialog and actions stable throughout a slow review', async ({ page }) => {
  await page.goto('/setting-deletion-preview');
  await page.getByRole('button', { name: 'Delete test document' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete Vehicle Document?' });
  const loader = dialog.getByRole('status', { name: 'Checking deletion eligibility' });
  const cancel = dialog.getByRole('button', { name: 'Cancel', exact: true });
  const remove = dialog.getByRole('button', { name: 'Delete', exact: true });
  await expect(loader).toBeVisible();
  await expect(cancel).toBeEnabled();
  await expect(remove).toBeDisabled();
  const original = await dialog.elementHandle();
  const initial = await dialog.boundingBox();
  await expect(dialog.getByText('Fixture insurance document')).toBeVisible();
  await expect(loader).toHaveCount(0);
  await expect(remove).toBeEnabled();
  expect(await dialog.evaluate((element, node) => element === node, original)).toBe(true);
  const final = await dialog.boundingBox();
  expect(final).toEqual(initial);
  await cancel.click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Delete test document' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete test document' }).click();
  await expect(remove).toBeEnabled();
  await remove.click();
  await expect(page.getByText('Fixture document deleted')).toBeVisible();
});

const standaloneDeletionCases = [
  { kind: 'finance', trigger: 'Delete', title: 'Delete Charge Category?', loader: 'Checking charge dependencies', remaining: 'Fixture charge category' },
  { kind: 'library', trigger: 'Delete test book', title: 'Delete Book?', loader: 'Checking title deletion', remaining: 'Delete test book' },
  { kind: 'communication', trigger: 'Delete test announcement type', title: 'Delete Fixture announcements?', loader: 'Checking active replacement options', remaining: 'Delete test announcement type' },
] as const;

for (const item of standaloneDeletionCases) {
  test(`${item.kind} deletion keeps its standalone eligibility review in one stable popup`, async ({ page }) => {
    await page.goto(`/async-deletion-preview?kind=${item.kind}`);
    await page.getByRole('button', { name: item.trigger, exact: true }).click();
    const dialog = page.getByRole('dialog', { name: item.title });
    const loader = item.kind === 'library'
      ? dialog.getByRole('progressbar', { name: item.loader })
      : dialog.getByRole('status').filter({ hasText: item.loader });
    const cancel = dialog.getByRole('button', { name: 'Cancel', exact: true });
    const remove = dialog.getByRole('button', { name: 'Delete', exact: true });
    await expect(loader).toBeVisible();
    await expect(cancel).toBeEnabled();
    await expect(remove).toBeDisabled();
    const original = await dialog.elementHandle();
    const initial = await dialog.boundingBox();
    await expect(remove).toBeEnabled();
    await expect(loader).toHaveCount(0);
    expect(await dialog.evaluate((element, node) => element === node, original)).toBe(true);
    expect(await dialog.boundingBox()).toEqual(initial);
    await cancel.click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText(item.remaining, { exact: true })).toBeVisible();
  });
}

test('student-centric transport states fit desktop and mobile', async ({ page }) => {
  await page.goto('/student-transport-preview?state=active');
  await expect(page.getByText('Pickup Journey')).toBeVisible();
  await expect(page.getByText('Drop Journey')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Transfer route' })).toBeVisible();
  await expect(page.getByText('No pending issues')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText('Drop Journey')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.goto('/student-transport-preview?state=pending&light');
  await expect(page.getByText('Estimated Fare')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Review request' })).toBeVisible();
  await expect(page.getByText('Pickup Journey')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.goto('/student-transport-preview?state=empty');
  await expect(page.getByText('No transport assigned')).toBeVisible();
  await expect(page.getByRole('button', { name: 'New transport request' })).toBeVisible();
  await expect(page.getByText('Estimated Fare')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('student profile opens scoped history, reviews a saved request, and creates a request for the selected student', async ({ page }) => {
  await page.goto('/student-transport-preview?state=active');
  await page.getByRole('button', { name: 'Assignments', exact: true }).click();
  const assignments = page.getByRole('dialog', { name: 'Transport Assignments' });
  await expect(assignments.getByText(/Previous school route/)).toBeVisible();
  await expect(assignments.getByText(/Vesu – City Light/)).toBeVisible();
  await expect(assignments.getByText('Pickup attendance')).toHaveCount(0);
  await assignments.getByRole('button', { name: 'Close', exact: true }).last().click();
  await page.getByRole('button', { name: 'Attendance', exact: true }).click();
  const attendance = page.getByRole('dialog', { name: 'Transport Attendance' });
  await expect(attendance.getByText('Pickup attendance')).toBeVisible();
  await expect(attendance.getByText('Dropped off')).toBeVisible();
  await expect(attendance.getByText(/Previous school route/)).toHaveCount(0);
  await attendance.getByRole('button', { name: 'Close', exact: true }).last().click();

  await page.goto('/student-transport-preview?state=pending');
  await page.getByRole('button', { name: 'Review request' }).click();
  const review = page.getByRole('dialog', { name: 'Review Transport Request' });
  await expect(review.getByRole('region', { name: 'Selected member' })).toContainText('Aarav Patel');
  await expect(review.getByRole('combobox', { name: /Search student/ })).toHaveCount(0);
  await expect(review.getByRole('combobox', { name: /Pickup stop/ })).toHaveValue(/City Light Stop/);
  await expect(review.getByRole('combobox', { name: /Drop stop/ })).toHaveValue(/Vesu Circle Stop/);
  await expect(review.getByText('Vesu – City Light · TR-06', { exact: true })).toBeVisible();
  await review.getByRole('button', { name: 'Close Review Transport Request' }).click();

  await page.goto('/student-transport-preview?state=empty');
  await page.getByRole('button', { name: 'New transport request' }).click();
  const request = page.getByRole('dialog', { name: 'New Transport Request' });
  await expect(request.getByRole('region', { name: 'Selected member' })).toContainText('Aarav Patel');
  await expect(request.getByRole('region', { name: 'Selected member' })).toContainText('GR-2045');
  await expect(request.getByRole('combobox', { name: /Search student/ })).toHaveCount(0);
  await request.getByRole('button', { name: 'Save as pending' }).click();
  await expect(request).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Review request' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'New transport request' })).toHaveCount(0);
});

test('student profile rejects mismatched data and hides restricted actions and details', async ({ page }) => {
  await page.goto('/student-transport-preview?state=active&access=restricted');
  await expect(page.getByText('Pickup Journey')).toBeVisible();
  await expect(page.getByText('Transport Fee', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Pickup attendance')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Attendance', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Transfer route' })).toHaveCount(0);

  await page.goto('/student-transport-preview?state=active&access=denied');
  await expect(page.getByText('Transport information is not available with your current access.')).toBeVisible();
  await expect(page.getByText('Pickup Journey')).toHaveCount(0);

  await page.goto('/student-transport-preview?state=mismatch');
  await expect(page.getByText('Transport information could not be loaded.')).toBeVisible();
  await expect(page.getByText('Pickup Journey')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'New transport request' })).toHaveCount(0);
});

test('student profile previews fee cancellation and schedules discontinuation for the selected student', async ({ page }) => {
  await page.goto('/student-transport-preview?state=active&access=finance-view-only');
  await page.getByRole('button', { name: 'More transport service actions' }).click();
  await expect(page.getByRole('menuitem', { name: 'Discontinue transport' })).toBeDisabled();
  await page.goto('/student-transport-preview?state=active');
  await page.getByRole('button', { name: 'More transport service actions' }).click();
  await page.getByRole('menuitem', { name: 'Discontinue transport' }).click();
  const dialog = page.getByRole('dialog', { name: 'Discontinue Transport' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('textbox', { name: 'Reason for discontinuation' }).fill('QA transport discontinuation');
  const date = dialog.getByRole('group', { name: /Last service date/ });
  await date.getByRole('spinbutton', { name: /day/i }).fill('31');
  await date.getByRole('spinbutton', { name: /month/i }).fill('12');
  await date.getByRole('spinbutton', { name: /year/i }).fill('2026');
  await page.keyboard.press('Tab');
  await dialog.getByRole('button', { name: 'Preview discontinuation' }).click();
  await expect(dialog.getByText('Future fees to cancel')).toBeVisible();
  await expect(dialog.getByText('Fees retained for review')).toBeVisible();
  await expect(dialog.getByText(/₹\s*1,600/)).toBeVisible();
  await expect(dialog.getByText(/₹\s*800/)).toBeVisible();
  await expect(dialog.getByText('2 installments', { exact: true })).toBeVisible();
  await expect(dialog.getByText('1 installment', { exact: true })).toBeVisible();
  await expect(dialog.getByText('Paid installment retained for Finance review.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Confirm discontinuation' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('End scheduled', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Last service date', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Transfer route' })).toHaveCount(0);
  await expect(page.getByText('Pickup Journey')).toBeVisible();
});

test('setup guide checks all settings, remembers progress, and fits mobile', async ({ page }) => {
  await page.goto('/transport/setup');
  await expect(page.getByText('6 of 7 settings configured')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open setting' })).toHaveCount(7);
  for (const title of ['School Location', 'Fleet Setup', 'Zones & Areas', 'Pricing Model', 'Notifications', 'Review & Finish']) {
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible();
  }
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Review & Finish', level: 1 })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('heading', { name: 'Review & Finish', level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page).toHaveURL(/\/transport\/dashboard$/);
});

test('creates, previews, publishes, and enables a transport template then reviews history', async ({ page }) => {
  await page.goto('/transport/transport-notification?view=templates&event=Transport.Route.DriverAssigned');
  await page.getByRole('button', { name: 'New template' }).click();
  const dialog = page.getByRole('dialog', { name: 'New Template Draft' });
  await dialog.getByRole('textbox', { name: /Template name/ }).fill('Driver route notice');
  await dialog.getByRole('textbox', { name: /Subject/ }).fill('New route');
  await dialog.getByRole('textbox', { name: /Message/ }).fill('Route assigned by {{school_name}}.');
  await dialog.getByRole('button', { name: 'Preview sample' }).click();
  await expect(dialog.getByText('Route assigned by Example school.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByRole('row', { name: /Driver route notice/ })).toContainText('Draft');
  await page.getByRole('button', { name: 'More actions for Driver route notice' }).click();
  await page.getByRole('menuitem', { name: 'Publish' }).click();
  await page.getByRole('dialog', { name: 'Publish Template' }).getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByRole('row', { name: /Driver route notice/ })).toContainText('Published');
  await page.getByRole('tab', { name: 'Rules' }).click();
  await page.getByRole('button', { name: 'Configure Driver assigned to route' }).click();
  const rule = page.getByRole('dialog', { name: 'Configure Rule' });
  await rule.getByRole('switch', { name: 'Enable rule' }).check();
  await rule.getByRole('combobox', { name: 'Published template' }).click();
  await page.getByRole('option', { name: 'Driver route notice' }).click();
  await rule.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByRole('row', { name: /Driver assigned to route/ })).toContainText('Enabled');
  await page.getByRole('tab', { name: 'Delivery History' }).click();
  await expect(page.getByRole('row', { name: /Driver assigned to route/ })).toContainText('Delivered');
  await page.getByRole('combobox', { name: 'Delivery status' }).click();
  await page.getByRole('option', { name: 'Failed', exact: true }).click();
  await expect(page.getByRole('row', { name: /Driver assigned to route/ })).toHaveCount(0);
  await page.getByRole('region', { name: 'Delivery history filters' }).getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByRole('row', { name: /Driver assigned to route/ })).toContainText('Delivered');
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('tab', { name: 'Rules' }).click();
  await page.getByRole('button', { name: 'Configure Driver assigned to route' }).click();
  await rule.getByRole('switch', { name: 'Enable rule' }).uncheck();
  await rule.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByRole('row', { name: /Driver assigned to route/ })).toContainText('Disabled');
});

test('viewer sees rules without write actions', async ({ page }) => {
  await page.goto('/transport/transport-notification?readonly');
  await expect(page.getByText('Transport request approved')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Configure Driver assigned to route' })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Templates' }).click();
  await expect(page.getByRole('button', { name: 'New template' })).toHaveCount(0);
});

test('adds, edits, views and deletes a starter draft', async ({ page }) => {
  await page.goto('/transport/transport-notification?view=templates&event=Transport.Request.Approved');
  await page.getByRole('button', { name: 'Add starter draft' }).click();
  const row = page.getByRole('row', { name: /Starter notice/ });
  await expect(row).toContainText('Draft');
  await row.getByRole('button', { name: 'Edit draft' }).click();
  const editor = page.getByRole('dialog', { name: 'Edit Template Draft' });
  await editor.getByRole('textbox', { name: /Subject/ }).fill('Updated starter');
  await editor.getByRole('button', { name: 'Save draft' }).click();
  await expect(row).toContainText('Updated starter');
  await row.getByRole('button', { name: 'Versions' }).click();
  const versions = page.getByRole('dialog', { name: 'Template Versions' });
  await expect(versions.getByText('Updated starter')).toBeVisible();
  await versions.getByRole('button', { name: 'Close', exact: true }).last().click();
  await row.getByRole('button', { name: 'More actions for Starter notice' }).click();
  await page.getByRole('menuitem', { name: 'Delete draft' }).click();
  await page.getByRole('dialog', { name: 'Delete Draft' }).getByRole('button', { name: 'Delete draft' }).click();
  await expect(row).toHaveCount(0);
});

test('shows expanded transport events and previews a compliance template', async ({ page }) => {
  await page.goto('/transport/transport-notification');
  await expect(page.getByRole('row', { name: /Conductor assigned to route/ })).toContainText('Assigned conductor');
  await expect(page.getByRole('row', { name: /Student boarded transport/ })).toContainText('Primary guardian');
  await expect(page.getByRole('row', { name: /Vehicle compliance expiring/ })).toContainText('School administrators');
  await expect(page.getByRole('row', { name: /Transport fee needs review/ })).toContainText('School administrators');
  await page.goto('/transport/transport-notification?view=templates&event=Transport.Vehicle.ComplianceExpiring');
  await page.getByRole('button', { name: 'New template' }).click();
  const dialog = page.getByRole('dialog', { name: 'New Template Draft' });
  await dialog.getByRole('textbox', { name: /Template name/ }).fill('Vehicle expiry reminder');
  await dialog.getByRole('textbox', { name: /Subject/ }).fill('Certificate expiry');
  await dialog.getByRole('textbox', { name: /Message/ }).fill('{{certificate_type}} for {{vehicle_number}} expires {{expiry_date}}.');
  await dialog.getByRole('button', { name: 'Preview sample' }).click();
  await expect(dialog.getByText('Insurance for QA-123 expires 2000-01-15.')).toBeVisible();
});
