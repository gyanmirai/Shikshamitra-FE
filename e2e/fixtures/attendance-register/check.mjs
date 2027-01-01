import { chromium, expect } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';

const output = path.resolve('.artifacts/attendance-register');
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
const state = () => page.evaluate(() => window.attendanceFixture);
const checks = [];
try {
  await page.goto(process.env.REGISTER_FIXTURE_URL || 'http://localhost:5189/');
  await expect(page.getByRole('status')).toHaveText('65 staff found');
  await expect(page.getByRole('button', { name: /^Expand row / })).toHaveCount(50);
  expect((await state()).query.includeDays).toBe(false);
  expect((await state()).details).toEqual([]);
  await expect(page.getByRole('button', { name: 'Adjust attendance for Synthetic Staff 01' })).toBeDisabled();
  await expect(page.getByRole('region', { name: 'Attendance register filters' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Expand row 1', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Collapse row 1', exact: true })).toBeVisible();
  await expect.poll(async () => (await state()).details).toEqual(['staff-1']);
  // A normal click would silently scroll an offscreen action into view.
  const firstAdjust = page.getByRole('button', { name: 'Adjust', exact: true }).first();
  await expect(firstAdjust).toBeEnabled();
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(firstAdjust).toBeInViewport({ ratio: 1 });
    await expect.poll(() => firstAdjust.evaluate((button) => {
      const { x, y, width: w, height } = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(x + w / 2, y + height / 2));
    })).toBe(true);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  checks.push('first day adjustment is reachable on desktop and mobile without scrolling');
  await page.getByRole('button', { name: 'Go to next page' }).last().click();
  await expect.poll(async () => (await state()).query.skipCount).toBe(50);
  await expect(page.getByText('Synthetic Staff 51', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Expand row 1', exact: true })).toBeVisible();
  checks.push('50-row server paging and staff row expansion identity');
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await page.getByRole('combobox', { name: 'Divisions', exact: true }).click();
  await page.getByRole('option', { name: 'Primary / English', exact: true }).click();
  await page.getByRole('option', { name: 'Secondary / English', exact: true }).click();
  await page.getByRole('listbox', { name: 'Divisions' }).press('Escape');
  await expect.poll(async () => (await state()).query.skipCount).toBe(0);
  await expect(page.getByRole('status')).toHaveText('44 staff found');
  await page.getByRole('textbox', { name: 'Department contains' }).fill('Science');
  await expect(page.getByRole('status')).toHaveText('22 staff found');
  await page.getByRole('combobox', { name: 'Staff group' }).click();
  await page.getByRole('option', { name: 'Teaching', exact: true }).click();
  await page.getByRole('combobox', { name: 'Staff', exact: true }).fill('Synthetic Staff 05');
  await page.getByRole('option', { name: 'Synthetic Staff 05 (S5)' }).click();
  await expect(page.getByRole('status')).toHaveText('1 staff found');
  await page.getByRole('textbox', { name: 'Search table' }).fill('Staff 05');
  await expect.poll(async () => (await state()).query.search).toBe('Staff 05');
  await page.getByRole('button', { name: 'Sort by Staff' }).click();
  await expect.poll(async () => (await state()).query.sorting).toBe('employeeName asc');
  checks.push(
    'multiple divisions AND staff AND group AND department AND search; server sorting; page reset'
  );
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByRole('menuitem', { name: /Excel/i }).click();
  await expect.poll(async () => (await state()).export?.query.employeeId).toBe('staff-5');
  const exported = (await state()).export;
  expect(exported.query.educationMediumStageIds).toEqual(['division-a', 'division-b']);
  expect(exported.query.department).toBe('Science');
  expect(exported.query.sorting).toBe('employeeName asc');
  expect(exported.request.searchTerm).toBe('Staff 05');
  expect(
    exported.request.columns.some((column) => column.id === 'select' || column.id === 'actions')
  ).toBe(false);
  checks.push('export captures composed criteria, sort and ordered data columns');
  await page.getByRole('button', { name: /^Filters \(/ }).click();
  await expect(page.getByRole('region', { name: 'Attendance register filters' })).toHaveCount(0);
  await expect(page.getByLabel('Applied register filters')).toBeVisible();
  await page.screenshot({ path: `${output}/desktop-filtered.png` });
  await page.getByRole('button', { name: 'Expand row 1', exact: true }).click();
  const edit = page.getByRole('button', { name: 'Adjust', exact: true });
  await edit.first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('combobox').click();
  await page.getByRole('option', { name: 'Absent', exact: true }).click();
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(async () => (await state()).adjustments.length).toBe(1);
  expect((await state()).adjustments[0].attendanceId).toBe('staff-5-day');
  checks.push('filtered daily cell edit targets stable attendance ID');
  await page.getByRole('button', { name: /^Filters \(/ }).click();
  await page.getByRole('textbox', { name: 'Department contains' }).fill('No such department');
  await expect(page.getByRole('status')).toHaveText('0 staff found');
  await page.getByRole('button', { name: 'Reset filters', exact: true }).first().click();
  await expect(page.getByRole('status')).toHaveText('65 staff found');
  await expect(page.getByRole('textbox', { name: 'Search table' })).toHaveValue('');
  expect((await state()).query.educationMediumStageIds).toEqual([]);
  expect((await state()).query.employeeId).toBe('');
  checks.push('empty intersection and full filter/search reset');
  const original = (await state()).query.startDate;
  const originalEnd = (await state()).query.endDate;
  await page.getByRole('button', { name: 'Previous month', exact: true }).click();
  await expect.poll(async () => (await state()).query.startDate).not.toBe(original);
  await page.getByRole('button', { name: 'Next month', exact: true }).click();
  await expect.poll(async () => (await state()).query.startDate).toBe(original);
  expect((await state()).query.endDate).toBe(originalEnd);
  const calendar = page.getByRole('button', { name: 'Open calendar for Register period' });
  await calendar.press('Enter');
  await expect(page.getByRole('button', { name: 'Apply', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Apply', exact: true })).toHaveCount(0);
  expect((await state()).query.startDate).toBe(original);
  checks.push('month navigation preserves criteria');
  await expect(page.getByRole('button', { name: 'Collapse row 1', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Expand row 2', exact: true }).click();
  await page
    .getByRole('checkbox', {
      name: 'Select editable attendance for Synthetic Staff 01',
      exact: true,
    })
    .check();
  await page
    .getByRole('button', { name: 'Adjust attendance for Synthetic Staff 02', exact: true })
    .click();
  await dialog.getByRole('combobox').click();
  await page.getByRole('option', { name: 'Absent', exact: true }).click();
  await dialog.getByRole('textbox', { name: 'Reason' }).fill('Synthetic correction');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(async () => (await state()).adjustments.length).toBe(2);
  expect((await state()).adjustments[1].attendanceIds).toEqual(['staff-2-day']);
  await expect(dialog).toHaveCount(0);
  checks.push('row action submits only the named staff member');
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await page.screenshot({ path: `${output}/desktop.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `${output}/mobile.png`, fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Filters', exact: true }).press('Enter');
  await expect(page.getByRole('region', { name: 'Attendance register filters' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Divisions', exact: true }).press('Space');
  await expect(page.getByRole('listbox', { name: 'Divisions' })).toBeVisible();
  await page.getByRole('listbox', { name: 'Divisions' }).press('Escape');
  await page.screenshot({ path: `${output}/mobile-filters.png`, fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  checks.push('390px mobile, keyboard panel/multiselect, no document horizontal overflow');
  await calendar.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Register Period' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Register Period' })).toHaveCount(0);
  checks.push('mobile calendar opens from the keyboard and dismisses');
  const fixtureUrl = new URL(process.env.REGISTER_FIXTURE_URL || 'http://localhost:5189/');
  fixtureUrl.searchParams.set('failFirst', '');
  await page.goto(fixtureUrl.href);
  await expect(page.getByRole('heading', { name: 'Attendance Register' })).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('Loading attendance…');
  await expect(page.getByRole('status')).toHaveText('Attendance could not be loaded');
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('65 staff found');
  checks.push('loading preserves header and a timeout can be retried');
  fixtureUrl.search = '?readOnly';
  await page.goto(fixtureUrl.href);
  await expect(page.getByRole('status')).toHaveText('65 staff found');
  await expect(page.getByRole('button', { name: 'Bulk adjust', exact: true })).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Adjust attendance for Synthetic Staff 01', exact: true })
  ).toBeDisabled();
  checks.push('view-only staff can read the register with adjustment actions disabled');
  fixtureUrl.search = '?timing';
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(fixtureUrl.href);
  await page.getByRole('button', { name: 'Expand row 1', exact: true }).click();
  await expect(page.getByText('00:07:30.123456', { exact: true })).toBeVisible();
  await expect(page.getByText('09:00:00 to 17:00:00', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Adjust', exact: true }).click();
  await dialog.getByRole('combobox', { name: /In punch/ }).click();
  await page.getByRole('option', { name: 'Replace punch', exact: true }).click();
  await dialog.getByRole('textbox', { name: 'In punch school time' }).fill('09:04:45');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(async () => (await state()).adjustments.length).toBe(1);
  const [timingEdit] = (await state()).adjustments;
  expect(timingEdit.inPunchEdit).toEqual({ operation: 'replace', value: '09:04:45' });
  expect(timingEdit.outPunchEdit).toEqual({ operation: 'keep' });
  expect(timingEdit).not.toHaveProperty('outTime');
  checks.push('exact missed time and independent punch intent on the actual register screen');
  expect(errors).toEqual([]);
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ checks, errors }, null, 2));
  console.log(JSON.stringify({ passed: checks.length, checks, errors }, null, 2));
} finally {
  await browser.close();
}
