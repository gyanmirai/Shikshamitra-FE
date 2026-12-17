import { test, expect, type Page, type Locator, type APIResponse } from '@playwright/test';

import { employeeApiRequest } from './hr/employee/employee-api';

type AcademicYear = {
  id: string;
  name: string;
  startDate?: string;
  endDate?: string;
};

type EmployeeListItem = {
  id: string;
  employeeName?: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  employeeIdentifier?: string;
  employeeCode?: string;
  status?: number;
};

const json = async <T>(response: APIResponse, label: string): Promise<T> => {
  const text = await response.text();
  if (!response.ok()) {
    throw new Error(`${label} failed: ${response.status()} ${text}`);
  }
  return text ? (JSON.parse(text) as T) : ({} as T);
};

const api = async <T>(page: Page, path: string, init: RequestInit = {}, label = path) =>
  json<T>(await employeeApiRequest(page, path, init), label);

const randomLetters = () =>
  Array.from({ length: 8 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join(
    ''
  );

const titleCase = (value: string) =>
  value
    .split(' ')
    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : ''))
    .join(' ');

const getAcademicYear = async (page: Page) => {
  const years = await api<{ items: AcademicYear[] }>(
    page,
    '/app/academic-year?Sorting=name',
    {},
    'academic year list'
  );
  const now = Date.now();
  const current =
    years.items.find((year) => {
      const start = year.startDate ? new Date(year.startDate).getTime() : 0;
      const end = year.endDate ? new Date(year.endDate).getTime() : 0;
      return start <= now && now <= end;
    }) || years.items.find((year) => year.name.includes(String(new Date().getFullYear())));

  if (!current?.id) {
    throw new Error('No academic year is available for Calendar Group UI E2E.');
  }

  return current;
};

const getEmployeeDisplayName = (employee: EmployeeListItem) =>
  employee.employeeName ||
  [employee.firstName, employee.middleName, employee.lastName].filter(Boolean).join(' ');

const getActiveEmployee = async (page: Page) => {
  const employees = await api<{ items: EmployeeListItem[] }>(
    page,
    '/employees?page=1&pageSize=25',
    {},
    'employee list for UI group selection'
  );
  const employee = employees.items.find(
    (item) => item.status === 0 && item.firstName && (item.employeeIdentifier || item.employeeCode)
  );

  if (!employee) {
    throw new Error(
      'At least one active employee with a code is required for Calendar Group UI E2E.'
    );
  }

  return employee;
};

const searchGroupTable = async (page: Page, groupName: string) => {
  const search = page.getByPlaceholder('Search...').first();
  await search.fill(groupName);
  await expect(page.getByTestId('calendar-group-row').filter({ hasText: groupName })).toBeVisible({
    timeout: 30_000,
  });
};

async function addPendingFeesRule(page: Page, drawer: Locator, operator: string) {
  const rules = drawer.getByRole('region', { name: 'Student Rules' });
  await rules.getByRole('button', { name: 'Add student rule' }).click();
  await rules.getByRole('combobox', { name: 'Field' }).last().click();
  await rules.getByRole('combobox', { name: 'Field' }).last().fill('Pending');
  await page.getByRole('option', { name: 'Pending Fees', exact: true }).click();
  await rules.getByRole('combobox', { name: 'Operator' }).last().click();
  await page.getByRole('option', { name: operator, exact: true }).click();
  await rules.getByRole('combobox', { name: 'Value' }).last().fill('0');
  await page.getByRole('option', { name: 'Use 0', exact: true }).click();
}

test.describe('Calendar group management UI', () => {
  test.setTimeout(420_000);

  test('creates and reopens a group from an employee rule through the UI', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 90_000 });

    const academicYear = await getAcademicYear(page);
    const employee = await getActiveEmployee(page);
    const employeeName = getEmployeeDisplayName(employee);
    const groupName = titleCase(`Calendar Ui Group ${randomLetters()}`);
    let createdGroupId: string | undefined;

    try {
      await page.goto('/calendar/group-management', {
        waitUntil: 'domcontentloaded',
        timeout: 90_000,
      });
      await expect(page.getByRole('heading', { name: /Group Management/i })).toBeVisible({
        timeout: 60_000,
      });

      await page.getByRole('button', { name: /^Add group$/i }).click();
      const createDrawer = page.getByRole('dialog', { name: 'Add Group' });
      await expect(createDrawer).toBeVisible({
        timeout: 30_000,
      });

      await page.getByTestId('calendar-group-name-input').locator('input').fill(groupName);
      await createDrawer.getByRole('button', { name: 'Next', exact: true }).click();
      await expect(createDrawer.getByRole('region', { name: 'Academic Filters' })).toBeVisible({
        timeout: 30_000,
      });
      await expect(createDrawer.getByLabel('Step 2: Audience Builder')).toBeVisible();
      await expect(createDrawer.getByRole('heading', { name: 'Audience Builder' })).toHaveCount(0);
      await expect(createDrawer.getByText(/Rule-based membership updates/)).toHaveCount(0);

      await expect(createDrawer.getByRole('tab', { name: /rule-based selection|direct selection/i })).toHaveCount(0);
      await expect(createDrawer.getByRole('heading', { name: 'Add Members Directly' })).toHaveCount(0);
      await createDrawer.getByRole('tab', { name: 'Employees' }).click();
      const employeeRules = createDrawer.getByRole('region', { name: 'Employee Rules' });
      await employeeRules.getByRole('button', { name: 'Add employee rule' }).click();
      await employeeRules.getByRole('combobox', { name: 'Field' }).click();
      await employeeRules.getByRole('combobox', { name: 'Field' }).fill('Name');
      await page.getByRole('option', { name: 'Name', exact: true }).click();
      await employeeRules.getByRole('combobox', { name: 'Operator' }).click();
      await page.getByRole('option', { name: 'Equals', exact: true }).click();
      await employeeRules.getByRole('combobox', { name: 'Value' }).fill(employee.firstName!);
      await page.getByRole('option', { name: employee.firstName, exact: true }).click();
      const roster = createDrawer.getByRole('table', { name: 'Matching members' });
      await expect(roster.getByText(employeeName, { exact: true }).first()).toBeVisible({ timeout: 60_000 });

      await createDrawer.getByRole('button', { name: 'Next', exact: true }).click();
      const submit = createDrawer.getByRole('button', { name: 'Submit', exact: true });
      await expect(submit).toBeVisible({
        timeout: 30_000,
      });
      await expect(page.getByText(groupName)).toBeVisible();
      await expect(createDrawer.getByRole('group', { name: 'Employees' })).toBeVisible();
      await expect(createDrawer.getByRole('region', { name: 'Applied Audience Rules' })).toContainText(employee.firstName!);

      await submit.click();

      await expect
        .poll(
          async () => {
            const groups = await api<{ items: Array<{ id: string; name: string }> }>(
              page,
              `/groups?academicYearId=${academicYear.id}&includeDetails=true&filter=${encodeURIComponent(
                groupName
              )}`,
              {},
              'poll created UI group'
            );
            const group = groups.items.find((item) => item.name === groupName);
            createdGroupId = group?.id;
            return Boolean(group?.id);
          },
          { timeout: 60_000 }
        )
        .toBe(true);

      await expect(page.getByRole('heading', { name: /Group Management/i })).toBeVisible({
        timeout: 30_000,
      });
      await searchGroupTable(page, groupName);

      const createdRow = page.getByTestId('calendar-group-row').filter({ hasText: groupName });
      await createdRow.getByTestId('table-action-edit').click();

      const updateDrawer = page.getByRole('dialog', { name: 'Update Group' });
      await expect(updateDrawer).toBeVisible({
        timeout: 30_000,
      });
      await updateDrawer.getByRole('button', { name: 'Next', exact: true }).click();
      await expect(updateDrawer.getByRole('table', { name: 'Matching members' }).getByText(employeeName, { exact: true }).first()).toBeVisible({
        timeout: 60_000,
      });
    } finally {
      if (createdGroupId) {
        await employeeApiRequest(page, `/groups/${createdGroupId}`, { method: 'DELETE' });
      }
    }
  });

  test('previews students with pending fees and recalculates after an additional rule', async ({ page }) => {
    await page.goto('/communication/group-management', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Group Management' })).toBeVisible({ timeout: 60_000 });
    await page.getByRole('button', { name: /^Add group$/i }).click();
    const drawer = page.getByRole('dialog', { name: 'Add Group' });
    const next = drawer.getByRole('button', { name: 'Next', exact: true });
    await drawer.getByRole('textbox', { name: /group name/i }).fill(`Pending fees ${randomLetters()}`);
    const detailsChecked = page.waitForResponse((response) => response.url().includes('/groups/validate-details'));
    await next.click();
    expect((await detailsChecked).status()).toBe(204);

    await addPendingFeesRule(page, drawer, 'Greater than');
    const matchingRoster = drawer.getByRole('table', { name: 'Matching members' });
    await expect(matchingRoster.getByRole('row').nth(1)).toBeVisible({ timeout: 60_000 });
    const firstPreview = page.waitForResponse((response) => new URL(response.url()).pathname.endsWith('/groups/preview-audience'));
    await next.click();
    const response = await firstPreview;
    expect(response.ok()).toBe(true);
    const { studentCount } = await response.json();
    expect(studentCount, 'The local academic year must include a student with pending fees').toBeGreaterThan(0);
    await expect(drawer.getByRole('group', { name: 'Students' })).toContainText(String(studentCount));
    const rules = drawer.getByRole('region', { name: 'Applied Audience Rules' });
    await expect(rules.getByText('Pending Fees')).toBeVisible();
    await expect(rules.getByText('>', { exact: true })).toBeVisible();

    await drawer.getByRole('button', { name: 'Back', exact: true }).click();
    await addPendingFeesRule(page, drawer, 'Less than');
    await expect(matchingRoster.getByText('No members match the current filters.')).toBeVisible({ timeout: 60_000 });
    await next.click();
    await expect(drawer.getByRole('group', { name: 'Students' })).toContainText('0');
    await expect(drawer.getByText(/No one matches the current rules/)).toBeVisible();
    await expect(rules.getByText('<', { exact: true })).toBeVisible();
  });
});
