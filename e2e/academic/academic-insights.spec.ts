/* eslint-disable no-restricted-syntax, no-await-in-loop -- Theme and role cases share a synthetic fixture and execute sequentially. */
import { test, expect } from '@playwright/test';

import {
  login,
  prepare,
  snapshot,
  fixtureApi,
  expectHealthy,
} from './academic-module-setup.helpers';

test.describe('Academic Insights', { tag: ['@module-academic', '@submodule-dashboard'] }, () => {
  test('staff dashboard class and division filters are shared across three tabs', async ({ page, request }) => {
    await request.post(`${fixtureApi}/fixture/reset`, { data: { visited: true, insights: { populated: true } } });
    await prepare(page, request);
    await login(page);
    await page.goto('/academic/dashboard');
    const classFilter = page.getByRole('combobox', { name: 'Class', exact: true });
    const divisionFilter = page.getByRole('combobox', { name: 'Division', exact: true });
    const panel = page.getByRole('tabpanel');
    await expect(page.getByRole('tab')).toHaveCount(3);
    await expect(classFilter).toContainText('All Classes');
    await expect(divisionFilter).toContainText('All Divisions');
    await expect(divisionFilter).toBeDisabled();
    await expect(panel.getByRole('group', { name: 'Academic overview' })).toBeVisible();
    await expect(panel.locator('svg.highcharts-root')).toHaveCount(0);
    await classFilter.click();
    await page.getByRole('option', { name: 'Class 6', exact: true }).click();
    await expect(divisionFilter).toBeEnabled();
    await divisionFilter.click();
    await expect(page.getByRole('option', { name: 'All Divisions', exact: true })).toBeVisible();
    await expect(page.getByRole('option', { name: 'A', exact: true })).toBeVisible();
    await expect(page.getByRole('option', { name: 'B', exact: true })).toBeVisible();
    await page.getByRole('option', { name: 'B', exact: true }).click();
    await expect(panel.getByRole('group', { name: 'Academic overview' })).toContainText('54%');
    await expect(page).toHaveURL(/divisionId=6b/);
    await page.getByRole('tab', { name: 'Analytics', exact: true }).click();
    await expect(panel.getByRole('region', { name: 'Subject Allocation & Syllabus', exact: true })).toBeVisible();
    await expect(panel.locator('svg.highcharts-root').first()).toBeVisible();
    await expect(classFilter).toContainText('Class 6');
    await expect(divisionFilter).toContainText('B');
    await page.getByRole('tab', { name: 'Checklist', exact: true }).click();
    const checklist = panel.getByRole('table', { name: 'Checklist by Class' });
    await expect(checklist).toBeVisible();
    await expect(panel.locator('svg.highcharts-root')).toHaveCount(0);
    await expect(divisionFilter).toContainText('B');
    await classFilter.click();
    await page.getByRole('option', { name: 'All Classes', exact: true }).click();
    await expect(divisionFilter).toBeDisabled();
    await expect(divisionFilter).toContainText('All Divisions');
    await expect(page.getByRole('tab', { name: 'Checklist', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(checklist).toContainText('Class 7');
    const calls = (await snapshot(request)).requests;
    const classReads = calls.filter((entry: { path: string }) => entry.path.endsWith('/insights/class-overview'));
    expect(classReads).toHaveLength(1);
    expect(classReads[0].query).not.toHaveProperty('standardId');
    expect(classReads[0].query).not.toHaveProperty('divisionId');
    expect(calls.some((entry: { path: string; query?: Record<string, string> }) =>
      entry.path.endsWith('/insights') && entry.query?.standardId === 'class-6' && entry.query?.divisionId === '6b'
    )).toBe(true);
    await expectHealthy(page);
  });

  for (const [theme, width, height] of [
    ['light', 1440, 900],
    ['light', 768, 1024],
    ['dark', 390, 844],
  ] as const) {
    test(`staff dashboard displays chart-free summaries and distinct analytics at ${width} in ${theme}`, async ({
      page, request,
    }, testInfo) => {
      await request.post(`${fixtureApi}/fixture/reset`, { data: { visited: true, insights: { populated: true } } });
      await page.setViewportSize({ width, height });
      await prepare(page, request, theme);
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await login(page);
      await page.goto('/academic/dashboard');
      await expect(page.getByRole('heading', { name: 'Academic Dashboard', exact: true })).toBeVisible();
      const panel = page.getByRole('tabpanel');
      await expect(panel.getByRole('group', { name: 'Academic overview' })).toBeVisible();
      await expect(panel.locator('svg.highcharts-root')).toHaveCount(0);
      await expect(panel.getByRole('button', { name: /Mapped divisions details|Mapped divisions information/ })).toBeVisible();
      await expectHealthy(page);
      await page.screenshot({ path: testInfo.outputPath(`overview-${theme}-${width}.png`), fullPage: true });
      await page.getByRole('tab', { name: 'Analytics', exact: true }).click();
      await expect(panel.getByRole('region', { name: 'Subject Allocation & Syllabus', exact: true })).toBeVisible();
      await expect(panel.locator('svg.highcharts-root').first()).toBeVisible();
      await expect(panel.getByRole('button', { name: 'Subject Allocation & Syllabus information' })).toBeVisible();
      await expectHealthy(page);
      await page.screenshot({ path: testInfo.outputPath(`analytics-${theme}-${width}.png`), fullPage: true });
      await page.getByRole('tab', { name: 'Checklist', exact: true }).click();
      await expect(panel.getByRole('table', { name: 'Checklist by Class' })).toBeVisible();
      await expect(panel.locator('svg.highcharts-root')).toHaveCount(0);
      await expectHealthy(page);
      expect(errors).toEqual([]);
      await page.screenshot({ path: testInfo.outputPath(`checklist-${theme}-${width}.png`), fullPage: true });
      const calls = (await snapshot(request)).requests.filter(
        (entry: { path: string }) => entry.path === '/api/academic/dashboard/insights'
      );
      expect(calls.length).toBeGreaterThan(0);
      expect(calls.every((entry: { query: Record<string, string> }) => !('accessKey' in entry.query))).toBe(true);
    });
  }

  test('teacher role never bypasses denied staff workflow permissions', async ({ page, request }) => {
    await request.post(`${fixtureApi}/fixture/reset`, {
      data: { visited: true, insights: { role: 'teacher', populated: true, restricted: true } },
    });
    await prepare(page, request);
    await login(page);
    await page.goto('/academic/dashboard');
    await expect(page.locator('main')).toContainText('Subject Teacher');
    await expect(page.getByRole('tab', { name: 'Overview', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Schedule exam', exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Subject allocation', exact: true })).toHaveCount(0);
    await page.getByRole('tab', { name: 'Analytics', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Subject Allocation & Syllabus', exact: true })).toHaveCount(0);
    await page.getByRole('tab', { name: 'Checklist', exact: true }).click();
    await expect(page.getByRole('link', { name: 'View grade entry', exact: true })).toHaveCount(0);
    await expectHealthy(page);
  });

  test('parent chooses a verified linked student without exposing staff actions', async ({
    page,
    request,
  }, testInfo) => {
    await request.post(`${fixtureApi}/fixture/reset`, {
      data: { visited: true, insights: { role: 'parent', populated: true, restricted: true } },
    });
    await prepare(page, request);
    await login(page);
    await page.goto('/academic/dashboard');
    await expect(
      page.getByText('Choose a linked student to view their academic information.')
    ).toBeVisible();
    await page.getByRole('combobox', { name: 'Student', exact: true }).click();
    await page.getByRole('option', { name: 'Anaya · Class 6 A' }).click();
    await expect(
      page.getByRole('region', { name: 'Attendance & Published Scores', exact: true })
    ).toBeVisible();
    await expect(page.locator('main section[aria-label]')).toHaveCount(6);
    await expect(page.getByRole('region', { name: 'Teacher Feedback', exact: true })).toHaveCount(
      0
    );
    await expect(
      page
        .getByRole('region', { name: 'Attendance & Published Scores', exact: true })
        .locator('.highcharts-markers path.highcharts-point')
    ).toHaveCount(1);
    await expect(page.locator('main').getByText('96%', { exact: true })).toBeVisible();
    await expect(page.locator('main section a')).toHaveCount(0);
    await page.getByRole('combobox', { name: 'Student', exact: true }).click();
    await page.getByRole('option', { name: 'Dev · Class 7 A' }).click();
    await expect(page.locator('main')).toContainText('Dev · Class 7 A · Synthetic school');
    await expect(page.locator('main').getByText('90%', { exact: true })).toBeVisible();
    await expect(page.locator('main').getByText('96%', { exact: true })).toHaveCount(0);
    const calls = (await snapshot(request)).requests.filter((entry: { path: string }) =>
      entry.path.endsWith('/insights')
    );
    expect(calls.at(-1).query.studentId).toBe('student-two');
    await expectHealthy(page);
    await page.screenshot({ path: testInfo.outputPath('parent.png'), fullPage: true });
    await page.route('**/api/academic/dashboard/insights?*', (route) =>
      new URL(route.request().url()).searchParams.get('studentId') === 'student-two'
        ? route.fulfill({ status: 503, json: { title: 'Synthetic student read unavailable' } })
        : route.continue()
    );
    await page.getByRole('button', { name: 'Refresh', exact: true }).click();
    await expect(
      page.getByRole('alert').filter({ hasText: 'Academic insights could not be loaded' })
    ).toBeVisible();
    await page.getByRole('button', { name: 'Choose another student', exact: true }).click();
    await page.getByRole('combobox', { name: 'Student', exact: true }).click();
    await page.getByRole('option', { name: 'Anaya · Class 6 A' }).click();
    await expect(
      page.getByRole('region', { name: 'Attendance & Published Scores', exact: true })
    ).toBeVisible();
  });

  test('changing medium removes old charts while the next context loads', async ({
    page,
    request,
  }) => {
    await request.post(`${fixtureApi}/fixture/reset`, {
      data: { visited: true, insights: { populated: true } },
    });
    const context = await (await request.get(`${fixtureApi}/fixture/context`)).json();
    const otherMediumId = '33333333-3333-4333-8333-444444444444';
    await page.route(/\/api\/app\/education-board(?:\?|$|\/hierarchy)/, (route) =>
      route.fulfill({
        json: {
          items: [
            {
              ...context.board,
              educationMediums: [
                context.medium,
                {
                  ...context.medium,
                  id: otherMediumId,
                  name: 'Gujarati',
                  educationMediumStages: [],
                },
              ],
            },
          ],
          totalCount: 1,
        },
      })
    );
    let release: () => void = () => {};
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/api/academic/dashboard/insights?*', async (route) => {
      if (new URL(route.request().url()).searchParams.get('educationMediumId') === otherMediumId)
        await pending;
      await route.continue();
    });
    await prepare(page, request);
    await login(page);
    await page.goto('/academic/dashboard');
    await page.getByRole('tab', { name: 'Analytics', exact: true }).click();
    await expect(
      page.getByRole('region', { name: 'Subject Allocation & Syllabus', exact: true })
    ).toBeVisible();
    await page.getByRole('combobox', { name: 'Class', exact: true }).click();
    await page.getByRole('option', { name: 'Class 6', exact: true }).click();
    await page.getByRole('combobox', { name: 'Academic Year, Board and Medium' }).click();
    await page.getByRole('option', { name: /Gujarati/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'OK', exact: true }).click();
    await expect(page.getByRole('status', { name: 'Loading academic insights' })).toBeVisible();
    await expect(
      page.getByRole('region', { name: 'Subject Allocation & Syllabus', exact: true })
    ).toHaveCount(0);
    release();
    await expect(
      page.getByRole('region', { name: 'Subject Allocation & Syllabus', exact: true })
    ).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Class', exact: true })).toContainText('All Classes');
    await expect(page.getByRole('combobox', { name: 'Division', exact: true })).toBeDisabled();
    const calls = (await snapshot(request)).requests.filter((entry: { path: string }) =>
      entry.path.endsWith('/insights')
    );
    expect(calls.at(-1).query.educationMediumId).toBe(otherMediumId);
    await expectHealthy(page);
  });
  test('staff roles use the three-tab dashboard while student keeps personal insight access', async ({ page, request }) => {
    await request.post(`${fixtureApi}/fixture/reset`, { data: { visited: true, insights: { populated: true } } });
    await prepare(page, request);
    await login(page);
    await page.goto('/academic/dashboard');
    await expect(page.getByRole('tab', { name: 'Overview', exact: true })).toBeVisible();
    for (const [role, label] of [
      ['director', 'Director'], ['principal', 'Principal'], ['vice', 'Vice Principal'],
      ['coordinator', 'Academic Coordinator'], ['hod', 'Head of Department'],
      ['classTeacher', 'Class Teacher'], ['exam', 'Examination Coordinator'],
      ['timetable', 'Timetable Coordinator'], ['student', 'Student'],
    ]) {
      await request.post(`${fixtureApi}/fixture/reset`, { data: { visited: true, insights: { role, populated: true } } });
      await page.getByRole('button', { name: 'Refresh', exact: true }).click();
      await expect(page.locator('main')).toContainText(`${label} ·`);
      if (role === 'student') {
        await expect(page.getByRole('tab', { name: 'Overview', exact: true })).toHaveCount(0);
        await expect(page.getByRole('combobox', { name: 'Division', exact: true })).toHaveCount(0);
      } else {
        await expect(page.getByRole('tab', { name: 'Overview', exact: true })).toBeVisible();
        await expect(page.getByRole('combobox', { name: 'Class', exact: true })).toBeVisible();
      }
      await expectHealthy(page);
    }
  });
});
