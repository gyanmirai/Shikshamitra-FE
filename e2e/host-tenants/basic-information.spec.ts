import { test, expect, type Page } from '@playwright/test';

import { login, fixture } from './helpers';

const SCHOOL = {
  name: 'SCHOOL_01',
  concurrencyStamp: 'profile-revision',
  extraProperties: {
    InstituteName: 'Synthetic School',
    Email: 'office@example.test',
    Address1: 'Test road',
    ContactNumber: '+919876543210',
    Country: 'India',
    State: 'Gujarat',
    City: 'Ahmedabad',
  },
};

async function openSchoolProfile(page: Page, canUpdate: boolean) {
  await page.addInitScript(() => localStorage.setItem('onboarding_completed', 'true'));
  await page.route('**/api/permission-management/permissions?**', (route) =>
    route.fulfill({
      json: {
        groups: [
          {
            permissions: [
              { name: 'ShikshaMitra.Module.InstituteSetup', isGranted: true },
              { name: 'AbpTenantManagement.Tenants.Update', isGranted: canUpdate },
            ],
          },
        ],
      },
    })
  );
  const tenantReads: string[] = [];
  const updates: Record<string, unknown>[] = [];
  await page.route('**/api/multi-tenancy/tenants**', (route) => {
    const url = new URL(route.request().url());
    if (route.request().method() === 'PUT') {
      updates.push(route.request().postDataJSON());
      return route.fulfill({
        json: {
          ...SCHOOL,
          concurrencyStamp: updates.length === 1 ? 'updated-revision' : undefined,
        },
      });
    }
    const id = url.pathname.split('/').pop();
    if (id === 'tenants') {
      tenantReads.push(url.pathname);
      return route.fulfill({ json: { totalCount: 1, items: [SCHOOL] } });
    }
    return route.fulfill({ json: { ...SCHOOL, id } });
  });
  await login(page, 'SCHOOL_01');
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/setting/basic-information');
  await expect(page.getByLabel(/Institute Name/)).toHaveValue('Synthetic School');
  expect(tenantReads).toEqual([]);
  await expect(page.getByRole('button', { name: 'Institute', exact: true })).toHaveCount(0);
  return updates;
}

test.beforeEach(async ({ request }) => {
  await request.post(fixture, { data: { setupCompleted: true } });
});

test('school updates the displayed name without renaming the school code', async ({ page }) => {
  const updates = await openSchoolProfile(page, true);
  await page.getByLabel(/Institute Name/).fill('Revised school');
  await page.getByRole('button', { name: 'Update & Next' }).click();
  await expect
    .poll(() => updates[0])
    .toMatchObject({
      name: SCHOOL.name,
      concurrencyStamp: SCHOOL.concurrencyStamp,
      extraProperties: {
        InstituteName: 'Revised school',
        Email: 'office@example.test',
        State: 'Gujarat',
        Country: 'India',
      },
    });
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Update & Next' })).toBeEnabled();
  await page.getByLabel(/Institute Name/).fill('Second revision');
  await page.getByRole('button', { name: 'Update & Next' }).click();
  await expect
    .poll(() => updates[1])
    .toMatchObject({
      name: SCHOOL.name,
      concurrencyStamp: 'updated-revision',
      extraProperties: { InstituteName: 'Second revision' },
    });
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await page.getByLabel(/Institute Name/).fill('Third revision');
  await page.getByRole('button', { name: 'Update & Next' }).click();
  await expect
    .poll(() => updates[2])
    .toMatchObject({
      name: SCHOOL.name,
      concurrencyStamp: 'updated-revision',
      extraProperties: { InstituteName: 'Third revision' },
    });
});

test('school user without the update grant can only read the profile', async ({ page }) => {
  const updates = await openSchoolProfile(page, false);
  await expect(page.getByLabel(/Institute Name/)).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Update & Next' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Open School Identity' })).toHaveCount(0);
  expect(updates).toEqual([]);
});
