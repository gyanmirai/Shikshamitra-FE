import type { Page } from '@playwright/test';

import { test, expect } from '@playwright/test';

const month = {
  id: '11111111-1111-1111-1111-111111111111',
  name: '2026-27',
  startDate: '2026-06-01',
  endDate: '2027-05-31',
};
const file = {
  name: 'staff.csv',
  mimeType: 'text/csv',
  buffer: Buffer.from('Attendance Date,Staff Code\n2026-11-02,S01'),
};

async function mockImport(
  page: Page,
  failure?: 'stale' | 'transient',
  mode: 'full' | 'partial' | 'read-only' = 'full'
) {
  const requests = { previews: 0, confirmations: 0, batchDetails: 0 };
  const batch = {
    id: 'previous-upload',
    fileName: file.name,
    payrollMonth: 'OCTOBER-2026',
    status: 2,
    canOpen: true,
    hasFullBatchScope: mode !== 'partial',
    canDownloadFile: mode !== 'partial',
    invalidRows: 1,
    importedAt: '2026-10-08T09:00:00Z',
    importedByName: 'Import Reviewer',
    totalRows: 1,
  };
  await page.clock.setFixedTime(new Date('2026-10-09T04:00:00Z'));
  await page.addInitScript((year) => {
    localStorage.setItem('onboarding_completed', 'true');
    localStorage.setItem(
      'persist:root',
      JSON.stringify({
        globalState: JSON.stringify({ currentYear: year, currentBoard: {}, currentMedium: {} }),
        _persist: JSON.stringify({ version: -1, rehydrated: true }),
      })
    );
  }, month);
  await page.route('**/api/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    let json: unknown = { items: [], totalCount: 0 };
    if (pathname.endsWith('/auth/session')) {
      json = {
        accessToken: 'attendance-import-fixture',
        expires: '2099-01-01T00:00:00Z',
        profile: { sub: 'attendance-import-reviewer', name: 'Import Reviewer', role: 'admin' },
      };
    } else if (pathname.endsWith('/host/session-context')) {
      json = {
        accountMode: 'tenant',
        tenantId: month.id,
        setupCompleted: true,
        canManageSetup: false,
        canViewTenants: false,
        canCreateTenants: false,
        canUpdateTenants: false,
        canManageTenantStatus: false,
      };
    } else if (pathname.includes('permission-management')) {
      json = {
        groups: [
          {
            name: 'Attendance',
            permissions: [
              'ShikshaMitra.Module.HR',
              'ShikshaMitra.Module.HR.AttendanceManagement',
              'HR.AttendanceAndLeave.BiometricAttendance',
              'HR.AttendanceAndLeave.BiometricAttendance.View',
              'HR.AttendanceAndLeave.BiometricAttendance.Add',
              'HR.AttendanceAndLeave.ImportAttendance',
              'HR.AttendanceAndLeave.ImportAttendance.View',
              'HR.AttendanceAndLeave.ImportAttendance.Add',
            ]
              .filter((name) => mode !== 'read-only' || !name.endsWith('.Add'))
              .map((name) => ({ name, isGranted: true })),
          },
        ],
      };
    } else if (pathname.endsWith('/me/preferences')) {
      json = { toast: { position: 'bottom-end', buttonMode: 'none', displayTimeMs: 5000 } };
    } else if (pathname.includes('academic-year')) {
      json = { items: [month], totalCount: 1 };
    } else if (pathname.endsWith('/hr/attendance/automated-runs')) {
      json = { items: [batch], totalCount: 1 };
    } else if (pathname.endsWith(`/hr/attendance/automated-runs/${batch.id}`)) {
      requests.batchDetails += 1;
      json = batch;
    } else if (pathname.endsWith('/attendance-import/preview')) {
      requests.previews += 1;
      json = {
        previewToken: 'review-token',
        canConfirm: true,
        payrollMonth: '2026-11',
        summary: { totalRows: 3, validRows: 2, invalidRows: 1, createCount: 1, replaceCount: 1 },
        rows: [
          {
            rowNumber: 2,
            employeeCode: 'S01',
            employeeName: 'Alice Test',
            action: 'create',
            attendanceDate: '02-11-2026',
            errors: [],
            warnings: [],
          },
          {
            rowNumber: 3,
            employeeCode: 'S02',
            employeeName: 'Robin Test',
            action: 'replace',
            attendanceDate: '02-11-2026',
            errors: [],
            warnings: [],
          },
          {
            rowNumber: 4,
            employeeCode: 'S03',
            action: 'invalid',
            attendanceDate: '02-11-2026',
            errors: ['Staff Code was not found.'],
            warnings: [],
          },
        ],
      };
    } else if (pathname.endsWith('/attendance-import/confirm')) {
      requests.confirmations += 1;
      if (failure && requests.confirmations === 1) {
        await route.fulfill({
          status: failure === 'stale' ? 409 : 503,
          json: {
            error:
              failure === 'stale'
                ? { code: 'HR:Leave:020218', message: 'Attendance changed after this preview.' }
                : { message: 'The import service is temporarily unavailable.' },
          },
        });
        return;
      }
      json = { processedRows: 2, createdCount: 1, replacedCount: 1 };
    }
    await route.fulfill({ json });
  });
  return requests;
}

test('mixed import retains scoped rows and hides whole-batch actions', async ({ page }) => {
  await mockImport(page, undefined, 'partial');
  await page.goto('/hr/biometric-attendance');
  await page.getByRole('button', { name: 'More actions for staff.csv' }).click();
  await expect(page.getByRole('menuitem', { name: 'View Details' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: /Download/ })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Lock attendance import' })).toHaveCount(0);
});

test('view-only users retain downloads and cannot lock or submit attendance', async ({ page }) => {
  await mockImport(page, undefined, 'read-only');
  await page.goto('/hr/biometric-attendance');
  await page.getByRole('button', { name: 'More actions for staff.csv' }).click();
  await expect(page.getByRole('menuitem', { name: 'Download File' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Download Error Report' })).toBeVisible();
  await page.getByRole('menuitem', { name: 'View Details' }).click();
  await expect(page.getByText('Import Summary', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Submit' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Device Integration', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Lock attendance import' })).toHaveCount(0);
});

test('history loads an import detail only after opening its batch', async ({ page }) => {
  const requests = await mockImport(page);
  await page.goto('/hr/biometric-attendance');
  const batchActions = page.getByRole('button', {
    name: 'More actions for staff.csv',
    exact: true,
  });
  await expect(batchActions).toBeVisible();
  expect(requests.batchDetails).toBe(0);

  await batchActions.click();
  await page.getByRole('menuitem', { name: 'View Details' }).click();
  await expect(page.getByRole('heading', { name: 'Attendance Import Details' })).toBeVisible();
  await expect(page.getByText('Import Summary', { exact: true })).toBeVisible();
  await expect.poll(() => requests.batchDetails).toBe(1);

  await page.getByRole('button', { name: 'Device Integration', exact: true }).click();
  await expect(batchActions).toBeVisible();
});

test('file selection previews attendance and only explicit confirmation saves it', async ({
  page,
}) => {
  const requests = await mockImport(page);
  await page.goto('/hr/biometric-attendance');
  await expect(page.getByText('staff.csv', { exact: true })).toBeVisible();
  const picker = page.locator('input[type="file"]');
  await picker.setInputFiles(file);
  await expect.poll(() => requests.previews).toBe(1);

  const preview = page.getByRole('dialog', { name: 'Review Attendance Import' });
  await expect(preview).toBeVisible();
  expect(requests.confirmations).toBe(0);
  await expect(preview.getByText('November 2026')).toBeVisible();
  await expect(preview.getByRole('row', { name: /Alice Test.*Add/ })).toBeVisible();
  await expect(preview.getByRole('row', { name: /Robin Test.*Replace/ })).toBeVisible();
  await expect(preview.getByText('Staff Code was not found.')).toBeVisible();
  await preview.getByRole('button', { name: 'Cancel' }).click();
  await expect(preview).not.toBeVisible();
  expect(requests.confirmations).toBe(0);

  await picker.setInputFiles(file);
  await expect(preview).toBeVisible();
  await preview.getByRole('button', { name: 'Confirm import' }).click();
  await expect.poll(() => requests.confirmations).toBe(1);
  await expect(preview).not.toBeVisible();
});

test('an old import bookmark uses the same review and history after confirmation', async ({ page }) => {
  const requests = await mockImport(page);
  await page.goto('/hr/biometric-integration');
  await page.locator('input[type="file"]').setInputFiles(file);
  const preview = page.getByRole('dialog', { name: 'Review Attendance Import' });
  await expect(preview.getByText('Staff Code was not found.')).toBeVisible();
  await preview.getByRole('button', { name: 'Confirm import' }).click();
  await expect(preview).not.toBeVisible();
  expect(requests.confirmations).toBe(1);
  await expect(page.getByText('Alice Test', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'More actions for staff.csv' })).toBeVisible();
  await expect(page).toHaveURL(/\/hr\/biometric-attendance\/?$/);
});

test('legacy Excel is blocked after following the direct import bookmark', async ({ page }) => {
  const requests = await mockImport(page);
  await page.goto('/hr/biometric-integration');
  const picker = page.locator('input[type="file"]');
  await expect(picker).toHaveAttribute('accept', '.csv,.xlsx');
  await picker.setInputFiles({
    name: 'staff.xls',
    mimeType: 'application/vnd.ms-excel',
    buffer: Buffer.from('Legacy Excel fixture'),
  });

  await expect(
    page.getByText('Save this .xls file as .xlsx or .csv, then upload the converted file.')
  ).toBeVisible();
  expect(requests.previews).toBe(0);
  expect(requests.confirmations).toBe(0);
});

test('a stale preview stays visible and requires a new review on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const requests = await mockImport(page, 'stale');
  await page.goto('/hr/biometric-attendance');
  const picker = page.locator('input[type="file"]');
  await picker.setInputFiles(file);
  const preview = page.getByRole('dialog', { name: 'Review Attendance Import' });
  const confirm = preview.getByRole('button', { name: 'Confirm import' });
  await confirm.click();

  await expect(preview.getByText('Attendance changed after this preview.')).toBeVisible();
  await expect(confirm).toBeDisabled();
  const width = await preview.evaluate((element) => element.getBoundingClientRect().width);
  expect(width).toBeLessThan(390);
  await preview.getByRole('button', { name: 'Cancel' }).click();
  await picker.setInputFiles(file);
  await expect(confirm).toBeEnabled();
  expect(requests.confirmations).toBe(1);
});

test('a transient failure retains the preview and allows confirmation to be retried', async ({
  page,
}) => {
  const requests = await mockImport(page, 'transient');
  await page.goto('/hr/biometric-attendance');
  await page.locator('input[type="file"]').setInputFiles(file);
  const preview = page.getByRole('dialog', { name: 'Review Attendance Import' });
  const confirm = preview.getByRole('button', { name: 'Confirm import' });
  await confirm.click();

  await expect(preview.getByText('The import service is temporarily unavailable.')).toBeVisible();
  await expect(preview.getByText('Replace 1')).toBeVisible();
  await confirm.click();
  await expect(preview).not.toBeVisible();
  expect(requests.confirmations).toBe(2);
});
