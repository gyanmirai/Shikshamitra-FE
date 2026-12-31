import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect } from '@playwright/test';
import { chromium } from 'playwright';

const url = process.env.ACADEMIC_DASHBOARD_PREVIEW_URL ?? 'http://127.0.0.1:4641/';
const output = fileURLToPath(new URL('../../../.artifacts/academic-dashboard-balanced/', import.meta.url));
await mkdir(output, { recursive: true });

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));

const tab = (name) => page.getByRole('tab', { name, exact: true });
const panel = page.getByRole('tabpanel');
const classSelect = page.getByRole('combobox', { name: 'Class', exact: true });
const divisionSelect = page.getByRole('combobox', { name: 'Division', exact: true });
const overview = panel.getByRole('group', { name: 'Academic overview', exact: true });
const charts = panel.locator('svg.highcharts-root');
const noOverflow = async () => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
};
const verifyChartVariants = async (treePointCount) => {
  await expect(charts).toHaveCount(10, { timeout: 120_000 });
  const expected = [
    ['Recorded progress chart', 'bar'],
    ['Weekly planned and taught periods chart', 'line'],
    ['Class teacher assignments distribution chart', 'pie'],
    ['Exam stages distribution chart', 'pie'],
    ['Enrolled students chart', 'column'],
    ['Weekly entries chart', 'column'],
    ['Published task schedules distribution chart', 'treemap'],
    ['No recorded review chart', 'bar'],
    ['Saved plans chart', 'column'],
    ['Subject / division review batches chart', 'scatter'],
  ];
  for (const [name, type] of expected) {
    const region = panel.getByRole('region', { name, exact: true });
    await expect(region).toBeVisible();
    // A zero-valued column has no visible height, but the chart and series remain valid.
    await expect(region.locator(`.highcharts-${type}-series`).first()).toBeAttached();
  }
  const tiles = panel.getByRole('region', { name: 'Published task schedules distribution chart', exact: true })
    .locator('.highcharts-series.highcharts-treemap-series .highcharts-point');
  await expect(tiles).toHaveCount(treePointCount);
  const bounds = await tiles.evaluateAll((elements) => elements.map((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x, y, width, height };
  }));
  expect(bounds.every(({ width, height }) => width > 0 && height > 0)).toBe(true);
  if (bounds.length === 2) {
    const [first, second] = bounds;
    const overlapWidth = Math.min(first.x + first.width, second.x + second.width) - Math.max(first.x, second.x);
    const overlapHeight = Math.min(first.y + first.height, second.y + second.height) - Math.max(first.y, second.y);
    expect(overlapWidth <= 2 || overlapHeight <= 2).toBe(true);
  }
};
const verifyChecklistLayout = async (sideBySide) => {
  const classCard = panel.getByRole('region', { name: 'Checklist by Class', exact: true });
  const reviewCard = panel.getByRole('region', { name: 'Marks Awaiting Review', exact: true });
  await expect(classCard).toBeVisible();
  await expect(reviewCard).toBeVisible();
  const classBox = await classCard.boundingBox();
  const reviewBox = await reviewCard.boundingBox();
  if (sideBySide) {
    expect(Math.abs(classBox.y - reviewBox.y)).toBeLessThan(2);
    expect(reviewBox.x).toBeGreaterThanOrEqual(classBox.x + classBox.width);
  } else {
    expect(reviewBox.y).toBeGreaterThanOrEqual(classBox.y + classBox.height);
    expect(Math.abs(classBox.x - reviewBox.x)).toBeLessThan(2);
  }
};
const verifyTypography = async () => {
  const label = panel.getByText('Enrolled students', { exact: true });
  const metricLabel = overview.getByText('Mapped divisions', { exact: true });
  const metricValue = overview.getByText('2 / 3', { exact: true });
  const style = (locator) => locator.evaluate((element) => {
    const { color, fontFamily, fontWeight } = getComputedStyle(element);
    return { color, fontFamily, fontWeight: Number(fontWeight) };
  });
  const valueStyle = await style(metricValue);
  for (const name of [label, metricLabel]) {
    const nameStyle = await style(name);
    expect(nameStyle.color).toBe(valueStyle.color);
    expect(nameStyle.fontFamily).toBe(valueStyle.fontFamily);
    expect(nameStyle.fontWeight).toBeGreaterThanOrEqual(600);
  }
};
const choose = async (control, option) => {
  await control.click();
  await page.getByRole('option', { name: option, exact: true }).click();
};
const screenshot = (name) =>
  page.screenshot({ path: `${output}/${name}.png`, fullPage: true, animations: 'disabled', timeout: 60_000 });

try {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await expect(overview).toContainText('66.3%', { timeout: 120_000 });
  await expect(page.getByText(/School Administrator ·/)).toHaveCount(0);
  await expect(page.getByText(/^Updated /)).toBeVisible();
  await expect(classSelect).toContainText('All Classes');
  await expect(divisionSelect).toContainText('All Divisions');
  await expect(divisionSelect).toBeDisabled();
  await expect(charts).toHaveCount(0);
  await expect(overview.getByRole('button', { name: 'Mapped divisions details' })).toBeVisible();
  await verifyTypography();
  await expect(panel.getByRole('link', { name: 'View calendar' }).locator('.MuiButton-endIcon')).toBeVisible();
  await noOverflow();
  await screenshot('overview');

  await choose(classSelect, 'Class 6');
  await expect(divisionSelect).toBeEnabled();
  await divisionSelect.click();
  await expect(page.getByRole('option', { name: 'All Divisions', exact: true })).toBeVisible();
  await expect(page.getByRole('option', { name: 'A', exact: true })).toBeVisible();
  await page.getByRole('option', { name: 'B', exact: true }).click();
  await expect(overview).toContainText('54%');

  await tab('Analytics').click();
  await verifyChartVariants(1);
  await expect(classSelect).toContainText('Class 6');
  await expect(divisionSelect).toContainText('B');
  await expect(panel.getByRole('region', { name: 'Subject Allocation & Syllabus' })).toBeVisible();
  await noOverflow();
  await screenshot('analytics');

  await tab('Checklist').click();
  await expect(panel.getByRole('table', { name: 'Checklist by Class' })).toBeVisible();
  await expect(panel.getByRole('table', { name: 'Marks awaiting review' })).toContainText('Class 6 B');
  await verifyChecklistLayout(true);
  await expect(charts).toHaveCount(0);
  await screenshot('checklist');

  await choose(classSelect, 'All Classes');
  await expect(divisionSelect).toContainText('All Divisions');
  await expect(divisionSelect).toBeDisabled();
  await tab('Overview').click();
  await expect(overview).toContainText('66.3%');
  await expect(overview).toContainText('2 / 3');

  await tab('Analytics').click();
  await verifyChartVariants(2);
  await noOverflow();
  await screenshot('analytics');
  await tab('Checklist').click();
  await verifyChecklistLayout(true);
  await noOverflow();
  await screenshot('checklist');
  await tab('Overview').click();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Dark theme' }).click();
  await verifyTypography();
  await noOverflow();
  await screenshot('mobile-overview');
  await tab('Analytics').click();
  await verifyChartVariants(2);
  await noOverflow();
  await screenshot('mobile-analytics');
  await tab('Checklist').click();
  await expect(panel.getByRole('table', { name: 'Checklist by Class' })).toBeVisible();
  await verifyChecklistLayout(false);
  await expect(charts).toHaveCount(0);
  await noOverflow();
  await screenshot('mobile-checklist');

  expect(errors).toEqual([]);
  console.log('Balanced Academic Dashboard: scope selection, charts, checklist, tooltips, arrows and desktop/mobile layout verified.');
} finally {
  await browser.close();
}
