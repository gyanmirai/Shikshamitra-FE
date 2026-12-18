/* eslint-disable no-restricted-syntax, no-await-in-loop -- Guide steps are advanced and verified sequentially. */
import { test, expect } from '@playwright/test';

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
