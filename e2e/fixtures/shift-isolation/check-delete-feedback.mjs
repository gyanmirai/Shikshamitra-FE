import { chromium, expect } from '@playwright/test';

const origin = process.env.SHIFT_FIXTURE_ORIGIN ?? 'http://127.0.0.1:4321';
const shift = {
  id: 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa',
  shiftName: 'Morning shift',
  startTime: '08:00:00',
  endTime: '12:00:00',
};

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const failures = [];
  const attempts = [];
  let deleted = false;
  page.on('pageerror', (error) => failures.push(error));
  await page.route('**/fixture/context', (route) => route.fulfill({ json: {} }));
  await page.route(/\/api\/app\/shift-management(?:\/[^/?]+)?(?:\?.*)?$/, (route) => {
    if (route.request().method() === 'GET') {
      return route.fulfill({ json: { items: deleted ? [] : [shift], totalCount: deleted ? 0 : 1 } });
    }
    attempts.push(new URL(route.request().url()).pathname);
    if (attempts.length === 1) {
      return route.fulfill({
        status: 400,
        json: {
          errorCode: 'HR:Attendance:020311',
          detail: 'Attendance Policy Evaluation Invalid Shift.',
        },
      });
    }
    if (attempts.length === 2) {
      return route.fulfill({ status: 409, json: { detail: 'Refresh the shift and try again.' } });
    }
    deleted = true;
    return route.fulfill({ status: 204 });
  });

  await page.goto(origin);
  const row = page.getByRole('row').filter({
    has: page.getByRole('cell', { name: shift.shiftName, exact: true }),
  });
  const dialog = page.getByRole('dialog', { name: 'Delete Shift' });
  const confirm = dialog.getByRole('button', { name: 'Delete', exact: true });
  const cancel = dialog.getByRole('button', { name: 'Cancel' });
  const alert = dialog.getByRole('alert');
  const toasts = page.locator('[data-sonner-toast]');

  await row.getByRole('button', { name: 'Delete', exact: true }).click();
  await confirm.click();
  await expect(alert).toContainText('This shift is assigned to one or more active or archived classes.');
  await expect(toasts).toHaveCount(0);
  await cancel.press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect(row).toBeVisible();

  await row.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(alert).toHaveCount(0);
  await confirm.click();
  await expect(alert).toHaveText('Refresh the shift and try again.');
  await expect(toasts).toHaveCount(0);
  await confirm.click();
  await expect(dialog).toHaveCount(0);
  await expect(row).toHaveCount(0);
  await expect(toasts).toHaveCount(1);
  await expect(toasts.getByText('Shift deleted successfully.', { exact: true })).toBeVisible();
  expect(attempts).toEqual(Array(3).fill(`/api/app/shift-management/${shift.id}`));
  expect(failures).toEqual([]);
} finally {
  await browser.close();
}
