import { randomUUID } from 'node:crypto';
import { test, expect, type Page, type Locator } from '@playwright/test';

const apiURL = process.env.SECURITY_API_URL!;

async function localRequest(
  page: Page,
  endpoint: string,
  options?: Parameters<Page['request']['fetch']>[1]
) {
  try {
    return await page.request.fetch(endpoint, options);
  } catch {
    // Playwright transport errors can include the raw Authorization and Cookie headers.
    throw new Error(
      `Local Security API ${options?.method ?? 'GET'} ${new URL(endpoint, apiURL).pathname} did not return a response.`
    );
  }
}

async function activate(target: Locator) {
  if (test.info().project.use.hasTouch) await target.tap();
  else await target.click();
}

async function login(page: Page) {
  if (!process.env.SECURITY_ADMIN_PASSWORD)
    throw new Error('Set the local synthetic admin password.');
  await page.addInitScript(() => localStorage.setItem('onboarding_completed', 'true'));
  await page.goto('/login');
  await page.getByLabel('School code').fill('DDVS');
  await page.getByLabel('Email or username').fill('admin-ddvs');
  await page.getByLabel('Password', { exact: true }).fill(process.env.SECURITY_ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login(?:\?|$)/, { timeout: 60_000 });
  if (await page.getByRole('button', { name: 'Skip', exact: true }).isVisible()) {
    await page.getByRole('button', { name: 'Skip', exact: true }).click();
  }
  // Session is only used in memory for local fixture setup. Never write tokens or auth state to reports.
  const session = await (await localRequest(page, '/api/auth/session')).json();
  expect(Boolean(session.accessToken)).toBe(true);
  return { Authorization: `Bearer ${session.accessToken}`, __tenant: 'DDVS' };
}

test('saves and reads back a direct academic assignment for a synthetic user', async ({ page }) => {
  const headers = await login(page);
  const userName = `qa-academic-${randomUUID().slice(0, 8)}`;
  const created = await localRequest(page, `${apiURL}/api/identity/users`, {
    method: 'POST',
    headers,
    data: {
      userName,
      name: 'QA Academic',
      email: `${userName}@example.invalid`,
      password: `Zz9!${randomUUID().replaceAll('-', '')}`,
      isActive: true,
      lockoutEnabled: true,
      roleNames: [],
    },
  });
  expect(created.ok()).toBe(true);
  const user = await created.json();

  await page.goto('/security/user');
  await page
    .getByRole('textbox', { name: 'Search users by name, email, or mobile number' })
    .fill(userName);
  const row = page.getByRole('row').filter({ hasText: userName });
  await activate(row.getByRole('button', { name: /More actions/ }));
  await activate(page.getByRole('menuitem', { name: 'Academic Permission', exact: true }));
  const dialog = page.getByRole('dialog', { name: 'Academic Permission' });
  await activate(dialog.getByRole('combobox', { name: 'Academic year' }));
  await activate(page.getByRole('option').first());

  const board = dialog.getByRole('checkbox', { name: /^Access to / }).first();
  await expect(board).not.toBeChecked();
  const submit = dialog.getByRole('button', { name: 'Submit', exact: true });
  await expect(submit).toBeDisabled();
  await board.check();
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === 'PUT' &&
      new URL(response.url()).pathname.endsWith('/manual-academic-scope')
  );
  await activate(submit);
  const write = await saved;
  expect(write.ok()).toBe(true);
  const submitted = write.request().postDataJSON();
  expect(submitted.userIds).toEqual([user.id]);
  expect(submitted.scopes).toHaveLength(1);

  const query = new URLSearchParams({ userId: user.id, academicYearId: submitted.academicYearId });
  const readback = await localRequest(
    page,
    `${apiURL}/api/app/user-scope/manual-academic-scope?${query}`,
    {
      headers,
    }
  );
  expect(readback.ok()).toBe(true);
  const persisted = await readback.json();
  expect(persisted.scopes).toHaveLength(1);
  expect(persisted.scopes[0].educationBoardId).toBe(submitted.scopes[0].educationBoardId);
  expect(persisted.revision).not.toBe(submitted.expectedRevision);
});

type Headers = Record<string, string>;
type Grant = {
  name: string;
  isGranted: boolean;
  grantedProviders: { providerName: string; providerKey: string }[];
};
type Override = 'allow' | 'deny' | 'inherit';
type Catalogue = { groups: { permissions: Grant[] }[]; overrides?: Record<string, Override> };

const statutoryPrefix = 'HR.PayrollManagement.Settings.StatutorySchemes.';
const statutoryEdit = [
  'Edit',
  'Activate',
  'ManageEnrollment',
  'ApproveOverride',
  'ConfigureCalculation',
].map((action) => statutoryPrefix + action);
const statutoryNames = [`${statutoryPrefix}View`, ...statutoryEdit];
const applicationPrefix = 'Students.Admissions.Applications.';
const unrelated = 'Finance.Settings.FeeStructure.View';
const statutoryVisibility = [
  'ShikshaMitra.Module.HR',
  'ShikshaMitra.Module.HR.Payroll',
  'ShikshaMitra.Module.HR.Payroll.Settings',
];
const applicationVisibility = [
  'ShikshaMitra.Module.Students',
  'ShikshaMitra.Module.Students.Enrollment',
];
const unrelatedVisibility = [
  'ShikshaMitra.Module.Finance',
  'ShikshaMitra.Module.Finance.Fees',
  'ShikshaMitra.Module.Finance.Fees.Settings',
];

function roleEndpoint(name: string) {
  return `${apiURL}/api/permission-management/permissions?${new URLSearchParams({
    providerName: 'R',
    providerKey: name,
  })}`;
}

function overrideEndpoint(id: string) {
  return `${apiURL}/api/shikshamitra-permissions/users/${encodeURIComponent(id)}/permissions`;
}

async function readCatalogue(page: Page, headers: Headers, endpoint: string) {
  const response = await localRequest(page, endpoint, { headers });
  expect(response.ok()).toBe(true);
  return (await response.json()) as Catalogue;
}

function grants(catalogue: Catalogue) {
  return catalogue.groups.flatMap((group) => group.permissions);
}

function enabledNames(catalogue: Catalogue, names: string[]) {
  return grants(catalogue)
    .filter((grant) => names.includes(grant.name) && grant.isGranted)
    .map((grant) => grant.name)
    .sort();
}

async function readRole(page: Page, headers: Headers, name: string) {
  return readCatalogue(page, headers, roleEndpoint(name));
}

async function createRole(page: Page, headers: Headers) {
  const name = `security-browser-${randomUUID().slice(0, 8)}`;
  const response = await localRequest(page, `${apiURL}/api/identity/roles`, {
    method: 'POST',
    headers,
    data: {
      name,
      isDefault: false,
      isPublic: false,
      extraProperties: {
        color: '#456789',
        roleAudience: 'Employee',
        employeeGroupAudience: 'Both',
        employeeOnboardingAssignable: false,
      },
    },
  });
  expect(response.ok()).toBe(true);
  return name;
}

async function createInheritedUser(page: Page, headers: Headers) {
  const userName = `qa-permissions-${randomUUID().slice(0, 8)}`;
  const response = await localRequest(page, `${apiURL}/api/identity/users`, {
    method: 'POST',
    headers,
    data: {
      userName,
      name: userName,
      email: `${userName}@example.invalid`,
      password: `Zz9!${randomUUID().replaceAll('-', '')}`,
      isActive: true,
      lockoutEnabled: true,
      roleNames: ['HR Manager'],
    },
  });
  expect(response.ok()).toBe(true);
  return (await response.json()) as { id: string; userName: string };
}

async function seededRoleGrants(page: Page, headers: Headers, name: string, permissions: string[]) {
  const reply = await localRequest(page, roleEndpoint(name), {
    method: 'PUT',
    headers,
    data: { permissions: permissions.map((permission) => ({ name: permission, isGranted: true })) },
  });
  expect(reply.ok()).toBe(true);
}

async function writeOverrides(
  page: Page,
  headers: Headers,
  id: string,
  names: string[],
  state: Override
) {
  const reply = await localRequest(page, overrideEndpoint(id), {
    method: 'PUT',
    headers,
    data: { permissions: names.map((name) => ({ name, state })) },
  });
  expect(reply.ok()).toBe(true);
}

function readOverrides(page: Page, headers: Headers, id: string) {
  return readCatalogue(page, headers, overrideEndpoint(id));
}

type Subject = { kind: 'role' | 'user'; search: string };

function directorySearch(url: string, subject: Subject) {
  const { pathname, searchParams } = new URL(url);
  const endpoint = subject.kind === 'role' ? '/api/identity/roles' : '/api/security/user-directory';
  return pathname === endpoint && searchParams.get('filter') === subject.search;
}

async function openEditor(
  page: Page,
  subject: Subject,
  mode: 'actions' | 'visibility' = 'actions',
  keyboard = false
) {
  const { kind, search } = subject;
  await page.goto(`/security/${kind}`, { waitUntil: 'domcontentloaded' });
  const field = page.getByRole('textbox', {
    name:
      kind === 'role' ? 'Search roles by name' : 'Search users by name, email, or mobile number',
    exact: true,
  });
  await Promise.all([
    page.waitForResponse((response) => response.ok() && directorySearch(response.url(), subject)),
    field.fill(search),
  ]);
  const buttonName =
    mode === 'visibility'
      ? /^Set Module Visibility for /
      : kind === 'role'
        ? /^Manage Permissions for /
        : /^Module Permission for /;
  const table = page.getByRole('table', {
    name: kind === 'role' ? 'Role Management table' : 'User Management table',
    exact: true,
  });
  const row = table.locator('tbody tr').filter({ hasText: search });
  const opener = row.getByRole('button', { name: buttonName });
  if (keyboard) {
    await opener.focus();
    await expect(opener).toBeFocused();
    await opener.press('Enter');
  } else {
    await activate(opener);
  }
  const dialog = page.getByRole('dialog', {
    name: mode === 'visibility' ? /^Set Visibility for / : /^Permissions of /,
  });
  await expect(dialog).toBeVisible();
  return { dialog, opener };
}

async function selectPayroll(dialog: Locator) {
  const navigation = dialog.getByRole('navigation', { name: 'Permission modules' });
  await activate(navigation.getByRole('button', { name: 'HR/Staff', exact: true }));
  await activate(navigation.getByRole('button', { name: 'Payroll Management', exact: true }));
  const row = dialog.getByTestId('permission-Statutory Schemes');
  await expect(row).toBeVisible();
  return row;
}

async function openApplications(page: Page, search: string) {
  const { dialog } = await openEditor(page, { kind: 'role', search });
  const navigation = dialog.getByRole('navigation', { name: 'Permission modules' });
  await activate(navigation.getByRole('button', { name: 'Student', exact: true }));
  await activate(navigation.getByRole('button', { name: 'Admissions', exact: true }));
  // Admissions includes the top-level Applications page and its alternate entry inside Pipeline.
  const rows = dialog.getByTestId('permission-Applications');
  await expect(rows).toHaveCount(2);
  return { dialog, row: rows.last() };
}

function rule(row: Locator, feature: string, action: string, name: string) {
  return row
    .getByRole('radiogroup', { name: `${feature} ${action} permission`, exact: true })
    .getByRole('radio', { name, exact: true });
}

function bulk(
  container: Locator,
  scope: string,
  action: 'Grant all' | 'Revoke all' | 'Follow role'
) {
  return container.getByRole('button', {
    name: `${action} ${scope} permissions`,
    exact: true,
  });
}

function reviewButton(dialog: Locator) {
  return dialog.getByRole('button', { name: 'Review changes', exact: true });
}

async function openReview(page: Page, dialog: Locator) {
  await activate(reviewButton(dialog));
  const review = page.getByRole('dialog', { name: 'Review permission changes', exact: true });
  await expect(review).toBeVisible();
  return review;
}

async function save(page: Page, dialog: Locator) {
  const review = await openReview(page, dialog);
  await activate(review.getByRole('button', { name: 'Save changes', exact: true }));
  await expect(dialog).toBeHidden();
  await expect(review).toBeHidden();
}

async function cancel(page: Page, dialog: Locator, dirty = false) {
  await activate(dialog.getByRole('button', { name: 'Cancel', exact: true }));
  if (dirty) {
    const confirm = page.getByRole('dialog', { name: 'Discard permission changes?' });
    await expect(confirm).toBeVisible();
    return confirm;
  }
  await expect(dialog).toBeHidden();
  return dialog;
}

async function verifyBounds(page: Page, dialog: Locator) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  );
  const { height, width } = page.viewportSize()!;
  await Promise.all(
    ['Review changes', 'Cancel'].map(async (label) => {
      const box = await dialog.getByRole('button', { name: label, exact: true }).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThanOrEqual(width < 900 ? 44 : 32);
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      expect(box!.y + box!.height).toBeLessThanOrEqual(height);
    })
  );
}

test('statutory scheme grouped editing and complete direct revocation', async ({ page }) => {
  const headers = await login(page);
  const search = await createRole(page, headers);
  const subject = { kind: 'role', search } as const;
  const before = await readRole(page, headers, search);
  expect(
    grants(before)
      .filter((grant) => grant.name.startsWith(statutoryPrefix))
      .map(({ name }) => name)
      .sort()
  ).toEqual([...statutoryNames].sort());
  await seededRoleGrants(page, headers, search, [
    ...statutoryVisibility,
    ...unrelatedVisibility,
    unrelated,
    `${statutoryPrefix}Activate`,
  ]);

  let { dialog } = await openEditor(page, subject);
  let row = await selectPayroll(dialog);
  await verifyBounds(page, dialog);
  await expect(row.getByRole('radiogroup')).toHaveCount(3);
  await expect(
    row.getByRole('radiogroup', { name: 'Statutory Schemes Edit permission' })
  ).toHaveAccessibleDescription(/Mixed access/);
  await expect(rule(row, 'Statutory Schemes', 'Delete', 'Allow')).toBeDisabled();
  await expect(rule(row, 'Statutory Schemes', 'View', 'Revoke')).toBeChecked();
  await Promise.all(
    (['Grant all', 'Revoke all'] as const).map(async (label) => {
      const box = await bulk(dialog, 'Payroll Management', label).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    })
  );
  await activate(bulk(row, 'Statutory Schemes', 'Revoke all'));
  await save(page, dialog);
  let saved = await readRole(page, headers, search);
  expect(enabledNames(saved, statutoryNames)).toEqual([]);
  expect(enabledNames(saved, [unrelated])).toEqual([unrelated]);

  ({ dialog } = await openEditor(page, subject));
  row = await selectPayroll(dialog);
  await activate(rule(row, 'Statutory Schemes', 'Edit', 'Allow'));
  await save(page, dialog);
  saved = await readRole(page, headers, search);
  expect(enabledNames(saved, statutoryNames)).toEqual([...statutoryEdit].sort());

  ({ dialog } = await openEditor(page, subject));
  row = await selectPayroll(dialog);
  await expect(rule(row, 'Statutory Schemes', 'Edit', 'Allow')).toBeChecked();
  await activate(bulk(row, 'Statutory Schemes', 'Grant all'));
  await save(page, dialog);
  saved = await readRole(page, headers, search);
  expect(enabledNames(saved, statutoryNames)).toEqual([...statutoryNames].sort());

  ({ dialog } = await openEditor(page, subject));
  row = await selectPayroll(dialog);
  await activate(rule(row, 'Statutory Schemes', 'Edit', 'Revoke'));
  await save(page, dialog);
  saved = await readRole(page, headers, search);
  expect(enabledNames(saved, statutoryNames)).toEqual([`${statutoryPrefix}View`]);
  expect(enabledNames(saved, [unrelated])).toEqual([unrelated]);

  ({ dialog } = await openEditor(page, subject));
  row = await selectPayroll(dialog);
  await activate(bulk(row, 'Statutory Schemes', 'Revoke all'));
  await save(page, dialog);
  ({ dialog } = await openEditor(page, subject));
  row = await selectPayroll(dialog);
  await expect(rule(row, 'Statutory Schemes', 'View', 'Revoke')).toBeChecked();
  await expect(rule(row, 'Statutory Schemes', 'Edit', 'Revoke')).toBeChecked();
});

test('statutory user Revoke all denies inherited access and Follow role restores it', async ({
  page,
}) => {
  const headers = await login(page);
  const user = await createInheritedUser(page, headers);
  const subject = { kind: 'user', search: user.userName } as const;
  const before = await readOverrides(page, headers, user.id);
  const target = `${statutoryPrefix}View`;
  const inherited = grants(before).find((grant) => grant.name === target)!;
  expect(inherited.isGranted).toBe(true);
  expect(inherited.grantedProviders).toContainEqual({
    providerName: 'R',
    providerKey: 'HR Manager',
  });
  await writeOverrides(page, headers, user.id, statutoryNames, 'allow');

  let { dialog } = await openEditor(page, subject);
  let row = await selectPayroll(dialog);
  await expect(rule(row, 'Statutory Schemes', 'Edit', 'Allow')).toBeChecked();
  await activate(bulk(row, 'Statutory Schemes', 'Revoke all'));
  await save(page, dialog);
  const denied = await readOverrides(page, headers, user.id);
  expect(denied.overrides).toEqual(
    Object.fromEntries(statutoryNames.map((name) => [name, 'deny']))
  );
  expect(enabledNames(denied, statutoryNames)).toEqual([]);
  expect(grants(denied).find((grant) => grant.name === target)?.grantedProviders).toContainEqual({
    providerName: 'R',
    providerKey: 'HR Manager',
  });
  expect(grants(denied).filter((grant) => !statutoryNames.includes(grant.name))).toEqual(
    grants(before).filter((grant) => !statutoryNames.includes(grant.name))
  );

  ({ dialog } = await openEditor(page, subject));
  row = await selectPayroll(dialog);
  await expect(rule(row, 'Statutory Schemes', 'View', 'Deny')).toBeChecked();
  await expect(rule(row, 'Statutory Schemes', 'Edit', 'Deny')).toBeChecked();
  await expect(bulk(row, 'Statutory Schemes', 'Grant all')).toBeVisible();
  await activate(bulk(row, 'Statutory Schemes', 'Follow role'));
  await save(page, dialog);
  expect(await readOverrides(page, headers, user.id)).toEqual(before);
});

[[], ['View']].forEach((availableActions) => {
  test(`limited catalogue supports ${
    availableActions.length ? 'View-only revocation' : 'no-action disabling'
  }`, async ({ page }) => {
    const headers = await login(page);
    const search = await createRole(page, headers);
    await seededRoleGrants(page, headers, search, applicationVisibility);
    // Reduce only browser catalogue reads. Writes and independent readback still use the local API.
    await page.route('**/api/permission-management/permissions?**', async (route) => {
      const request = route.request();
      if (
        request.method() !== 'GET' ||
        new URL(request.url()).searchParams.get('providerKey') !== search
      ) {
        await route.continue();
        return;
      }
      const response = await route.fetch().catch(() => null);
      if (!response) {
        await route.abort();
        return;
      }
      const catalogue = (await response.json()) as Catalogue;
      catalogue.groups.forEach((group) => {
        group.permissions = group.permissions.filter(
          ({ name }) =>
            !name.startsWith(applicationPrefix) ||
            availableActions.includes(name.slice(applicationPrefix.length))
        );
      });
      await route.fulfill({ response, json: catalogue });
    });

    let { dialog, row } = await openApplications(page, search);
    await expect(rule(row, 'Applications', 'Delete', 'Allow')).toBeDisabled();
    await expect(rule(row, 'Applications', 'Add/Update', 'Allow')).toBeDisabled();
    await expect(reviewButton(dialog)).toBeDisabled();
    if (!availableActions.length) {
      await expect(rule(row, 'Applications', 'View', 'Allow')).toBeDisabled();
      await expect(bulk(row, 'Applications', 'Grant all')).toBeDisabled();
      return;
    }
    await activate(bulk(row, 'Applications', 'Grant all'));
    await expect(bulk(row, 'Applications', 'Revoke all')).toBeEnabled();
    await save(page, dialog);
    const expected = [`${applicationPrefix}View`];
    expect(enabledNames(await readRole(page, headers, search), expected)).toEqual(expected);
    ({ dialog, row } = await openApplications(page, search));
    await activate(bulk(row, 'Applications', 'Revoke all'));
    await save(page, dialog);
    expect(
      grants(await readRole(page, headers, search)).filter(
        (grant) => grant.name.startsWith(applicationPrefix) && grant.isGranted
      )
    ).toEqual([]);
    ({ row } = await openApplications(page, search));
    await expect(rule(row, 'Applications', 'View', 'Revoke')).toBeChecked();
  });
});

async function verifySeparateDialogs(page: Page, subject: Subject) {
  const { dialog } = await openEditor(page, subject);
  await expect(dialog.getByText('Select a Sub-module', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('navigation', { name: 'Permission modules' })).toBeVisible();
  await expect(dialog.getByRole('combobox', { name: 'Permission group' })).toHaveCount(0);
  await expect(reviewButton(dialog)).toBeDisabled();
  await cancel(page, dialog);

  const { dialog: visibility } = await openEditor(page, subject, 'visibility');
  await expect(
    visibility.getByText('Choose a module to manage its navigation visibility.', { exact: true })
  ).toBeVisible();
  await expect(visibility.getByRole('combobox', { name: 'Permission group' })).toHaveCount(0);
  await expect(reviewButton(visibility)).toBeDisabled();
  await cancel(page, visibility);
}

const viewports = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];
viewports.forEach((viewport) => {
  test(`local grouped role and inherited-user round trips at ${viewport.width}px`, async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await page.setViewportSize(viewport);
    const headers = await login(page);
    const search = await createRole(page, headers);
    const before = await readRole(page, headers, search);
    const applicationNames = grants(before)
      .filter(({ name }) => /^Students\.Admissions\.Applications\.[^.]+$/.test(name))
      .map(({ name }) => name)
      .sort();
    expect(applicationNames.length).toBeGreaterThanOrEqual(3);
    await seededRoleGrants(page, headers, search, applicationVisibility);
    let { dialog, row } = await openApplications(page, search);
    await verifyBounds(page, dialog);
    await expect(row.getByRole('radiogroup')).toHaveCount(3);
    await expect(dialog.getByRole('textbox', { name: 'Search permissions' })).toBeVisible();
    await activate(dialog.getByRole('button', { name: 'Collapse Pipeline', exact: true }));
    await activate(dialog.getByRole('button', { name: 'Expand Pipeline', exact: true }));
    await expect(reviewButton(dialog)).toBeDisabled();
    await activate(bulk(row, 'Applications', 'Grant all'));
    const confirm = await cancel(page, dialog, true);
    await activate(confirm.getByRole('button', { name: 'Keep editing', exact: true }));
    await expect(rule(row, 'Applications', 'Add/Update', 'Allow')).toBeChecked();
    await save(page, dialog);
    expect(enabledNames(await readRole(page, headers, search), applicationNames)).toEqual(
      applicationNames
    );
    ({ dialog, row } = await openApplications(page, search));
    await expect(rule(row, 'Applications', 'Add/Update', 'Allow')).toBeChecked();
    await activate(bulk(row, 'Applications', 'Revoke all'));
    await save(page, dialog);
    expect(enabledNames(await readRole(page, headers, search), applicationNames)).toEqual([]);
    ({ dialog, row } = await openApplications(page, search));
    await expect(rule(row, 'Applications', 'View', 'Revoke')).toBeChecked();
    await cancel(page, dialog);

    const user = await createInheritedUser(page, headers);
    const subject = { kind: 'user', search: user.userName } as const;
    const inherited = await readOverrides(page, headers, user.id);
    const target = `${statutoryPrefix}View`;
    expect(grants(inherited).find(({ name }) => name === target)?.grantedProviders).toContainEqual({
      providerName: 'R',
      providerKey: 'HR Manager',
    });
    ({ dialog } = await openEditor(page, subject));
    row = await selectPayroll(dialog);
    const view = rule(row, 'Statutory Schemes', 'View', 'Follow role');
    await expect(view).toBeChecked();
    await activate(rule(row, 'Statutory Schemes', 'View', 'Allow'));
    await save(page, dialog);
    const changed = await readOverrides(page, headers, user.id);
    expect(changed.overrides).toEqual({ [target]: 'allow' });
    expect(grants(changed).find(({ name }) => name === target)).toMatchObject({
      isGranted: true,
      grantedProviders: expect.arrayContaining([
        { providerName: 'R', providerKey: 'HR Manager' },
        { providerName: 'U', providerKey: user.id },
      ]),
    });
    ({ dialog } = await openEditor(page, subject));
    row = await selectPayroll(dialog);
    await expect(rule(row, 'Statutory Schemes', 'View', 'Allow')).toBeChecked();
    await activate(rule(row, 'Statutory Schemes', 'View', 'Follow role'));
    await save(page, dialog);
    expect(await readOverrides(page, headers, user.id)).toEqual(inherited);
  });

  test(`role and user dialogs remain separate at ${viewport.width}px without writes`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const headers = await login(page);
    const users = await localRequest(page, `${apiURL}/api/identity/users?filter=hr-manager`, {
      headers,
    });
    expect(users.ok()).toBe(true);
    const user = (await users.json()).items.find(
      (item: { userName: string }) => item.userName === 'hr-manager'
    );
    expect(user).toBeTruthy();
    const writes: string[] = [];
    page.on('request', (request) => {
      if (
        !['GET', 'HEAD', 'OPTIONS'].includes(request.method()) &&
        /\/(permission-management|shikshamitra-permissions|identity)\//.test(
          new URL(request.url()).pathname
        )
      ) {
        writes.push(`${request.method()} ${new URL(request.url()).pathname}`);
      }
    });
    await verifySeparateDialogs(page, { kind: 'role', search: 'HR Manager' });
    await verifySeparateDialogs(page, { kind: 'user', search: user.userName });
    expect(writes).toEqual([]);
  });
});

test('collapsed bulk removal preserves unrelated module grants', async ({ page }) => {
  const headers = await login(page);
  const search = await createRole(page, headers);
  const applicationNames = grants(await readRole(page, headers, search))
    .filter(({ name }) => /^Students\.Admissions\.Applications\.[^.]+$/.test(name))
    .map(({ name }) => name);
  expect(applicationNames.length).toBeGreaterThanOrEqual(3);
  await seededRoleGrants(page, headers, search, [
    ...applicationVisibility,
    ...unrelatedVisibility,
    ...applicationNames,
    unrelated,
  ]);

  let { dialog, row } = await openApplications(page, search);
  await activate(dialog.getByRole('button', { name: 'Collapse Pipeline', exact: true }));
  await expect(dialog.getByTestId('permission-Applications')).toHaveCount(1);
  await expect(reviewButton(dialog)).toBeDisabled();
  await activate(bulk(dialog.getByTestId('permission-Pipeline'), 'Pipeline', 'Revoke all'));
  await save(page, dialog);
  const saved = await readRole(page, headers, search);
  expect(enabledNames(saved, applicationNames)).toEqual([]);
  expect(enabledNames(saved, [unrelated])).toEqual([unrelated]);
  ({ dialog, row } = await openApplications(page, search));
  await Promise.all(
    ['View', 'Add/Update', 'Delete'].map((action) =>
      expect(rule(row, 'Applications', action, 'Revoke')).toBeChecked()
    )
  );
  await cancel(page, dialog);
});

async function verifyDialogFocus(page: Page, subject: Subject, keyboard: boolean) {
  const { dialog, opener } = await openEditor(page, subject, 'actions', keyboard);
  const row = await selectPayroll(dialog);
  const choice = rule(
    row,
    'Statutory Schemes',
    'View',
    subject.kind === 'role' ? 'Revoke' : 'Deny'
  );
  await activate(choice);
  await expect(choice).toBeChecked();

  const confirmation = await cancel(page, dialog, true);
  await activate(confirmation.getByRole('button', { name: 'Discard changes', exact: true }));
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();

  const visibility = await openEditor(page, subject, 'visibility', keyboard);
  await cancel(page, visibility.dialog);
  await expect(visibility.opener).toBeFocused();
}

[false, true].forEach((keyboard) => {
  test(`permission dialog focus returns to ${keyboard ? 'keyboard' : 'pointer'} role and user launchers`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await login(page);
    await verifyDialogFocus(page, { kind: 'role', search: 'HR Manager' }, keyboard);
    await verifyDialogFocus(page, { kind: 'user', search: 'hr-manager' }, keyboard);
  });
});

test('permission dialog focus stays on search when dismissal precedes the debounced result', async ({
  page,
}) => {
  const subject = { kind: 'role', search: 'HR Manager' } as const;
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  let releaseSearch!: () => void;
  const pendingSearch = new Promise<void>((resolve) => {
    releaseSearch = resolve;
  });
  await page.route('**/api/identity/roles?**', async (route) => {
    if (directorySearch(route.request().url(), subject)) await pendingSearch;
    await route.continue();
  });
  await page.goto('/security/role', { waitUntil: 'domcontentloaded' });
  const field = page.getByRole('textbox', { name: 'Search roles by name', exact: true });
  const opener = page.getByRole('button', {
    name: 'Set Module Visibility for HR Manager',
    exact: true,
  });
  const original = await opener.elementHandle();
  try {
    // Queue the input and launch in one browser turn to exercise the unsettled search.
    await field.evaluate(
      (input, details) => {
        const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
        setValue.call(input, details.search);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        (details.opener as HTMLButtonElement).click();
      },
      { search: subject.search, opener: original }
    );
    const dialog = page.getByRole('dialog', { name: 'Set Visibility for HR Manager', exact: true });
    await cancel(page, dialog);
    await expect(field).toBeFocused();

    const response = page.waitForResponse(
      (result) => result.ok() && directorySearch(result.url(), subject)
    );
    releaseSearch();
    await response;
    await expect.poll(() => original!.evaluate((button) => button.isConnected)).toBe(false);
    await expect(opener).toBeVisible();
    await expect(field).toBeFocused();
  } finally {
    releaseSearch();
  }
});

test('permission dialog focus follows replaced role rows and falls back when a row is absent', async ({
  page,
}) => {
  const subject = { kind: 'role', search: 'HR Manager' } as const;
  await login(page);
  let emptyDirectory = false;
  await page.route('**/api/identity/roles?**', (route) => {
    if (emptyDirectory && directorySearch(route.request().url(), subject)) {
      return route.fulfill({ json: { totalCount: 0, items: [] } });
    }
    return route.continue();
  });
  const refreshDirectory = async (empty: boolean) => {
    emptyDirectory = empty;
    await Promise.all([
      page.waitForResponse((response) => response.ok() && directorySearch(response.url(), subject)),
      page.evaluate(() => window.dispatchEvent(new Event('online'))),
    ]);
  };
  const filteredAction = page.getByRole('button', {
    name: 'Manage Permissions for HR Manager',
    exact: true,
    includeHidden: true,
  });
  const field = page.getByRole('textbox', { name: 'Search roles by name', exact: true });

  let { dialog, opener } = await openEditor(page, subject);
  await refreshDirectory(true);
  await expect(filteredAction).toHaveCount(0);
  await cancel(page, dialog);
  await expect(field).toBeFocused();

  emptyDirectory = false;
  ({ dialog, opener } = await openEditor(page, subject));
  const original = await filteredAction.elementHandle();
  await refreshDirectory(true);
  await expect(filteredAction).toHaveCount(0);
  await refreshDirectory(false);
  await expect(filteredAction).toHaveCount(1);
  await expect.poll(() => original!.evaluate((button) => button.isConnected)).toBe(false);
  await cancel(page, dialog);
  await expect(opener).toBeFocused();
});

test('loading, failed saves, dirty navigation, and visibility remain usable without server mutations', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const headers = await login(page);
  const subject = { kind: 'role', search: 'HR Manager' } as const;
  const original = await readRole(page, headers, subject.search);
  let failReads = true;
  let submitted = 0;
  let releaseWrite!: () => void;
  await page.route('**/api/permission-management/permissions?**', async (route) => {
    const url = new URL(route.request().url());
    if (
      url.searchParams.get('providerName') !== 'R' ||
      url.searchParams.get('providerKey') !== subject.search
    ) {
      await route.continue();
      return;
    }
    if (route.request().method() === 'PUT') {
      submitted += 1;
      await new Promise<void>((resolveWrite) => {
        releaseWrite = resolveWrite;
      });
      await route.fulfill({
        status: 403,
        json: { error: { message: 'Synthetic permission denial' } },
      });
      return;
    }
    if (failReads) {
      await route.fulfill({
        status: 503,
        json: { error: { message: 'Synthetic unavailable read' } },
      });
      return;
    }
    await route.continue();
  });

  const { dialog, opener } = await openEditor(page, subject, 'actions', true);
  await expect(dialog.getByText(/Permissions could not be loaded/)).toBeVisible();
  await expect(reviewButton(dialog)).toBeDisabled();
  failReads = false;
  await activate(dialog.getByRole('button', { name: 'Reload', exact: true }));
  const row = await selectPayroll(dialog);
  const revoked = rule(row, 'Statutory Schemes', 'View', 'Revoke');
  await expect(revoked).not.toBeChecked();
  await activate(revoked);
  await expect(revoked).toBeChecked();
  const escapeGuard = page.waitForEvent('dialog').then((confirmation) => confirmation.dismiss());
  await page.keyboard.press('Escape');
  await escapeGuard;
  await expect(revoked).toBeChecked();
  const backGuard = page.waitForEvent('dialog').then((confirmation) => confirmation.dismiss());
  await page.evaluate(() => window.history.back());
  await backGuard;
  await expect(page).toHaveURL(/\/security\/role$/);
  await expect(revoked).toBeChecked();

  const review = await openReview(page, dialog);
  const saveButton = review.getByRole('button', { name: 'Save changes', exact: true });
  try {
    await activate(saveButton);
    await expect.poll(() => submitted).toBe(1);
    await expect(saveButton).toBeDisabled();
    await expect(
      review.getByRole('button', { name: 'Back to editing', exact: true })
    ).toBeDisabled();
    await expect(review.getByRole('button', { name: 'close', exact: true })).toBeDisabled();
  } finally {
    releaseWrite?.();
  }
  await expect(review.getByText(/Could not save or verify permissions/)).toBeVisible();
  await activate(review.getByRole('button', { name: 'Back to editing', exact: true }));
  await expect(revoked).toBeChecked();
  const confirm = await cancel(page, dialog, true);
  await activate(confirm.getByRole('button', { name: 'Discard changes', exact: true }));
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();

  const { dialog: visibility } = await openEditor(page, subject, 'visibility');
  await activate(visibility.getByRole('button', { name: 'HR/Staff', exact: true }));
  await verifyBounds(page, visibility);
  const payroll = visibility.getByTestId('permission-Payroll Management');
  await expect(
    payroll.getByRole('radiogroup', { name: 'Payroll Management Visible permission' })
  ).toBeVisible();
  await cancel(page, visibility);
  expect(await readRole(page, headers, subject.search)).toEqual(original);
});
