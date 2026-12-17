/* eslint-disable import/no-extraneous-dependencies */
import { test, expect, type Page } from '@playwright/test';

test.use({ ignoreHTTPSErrors: false });

const root = '/hr/professional-management/appraisals';
const year = { id: 'year', name: '2026-27', startsOn: '2026-04-01', endsOn: '2027-03-31' };
const staff = [
  { id: 'one', userId: 'staff', name: 'Sample Teacher', code: 'T01' },
  { id: 'two', userId: 'reviewer', name: 'Sample Reviewer', code: 'T02' },
];
const criteria = [{ name: 'Participation', guidance: 'Describe a classroom activity.', weight: 100 }];
const review = {
  id: 'review', cycleId: 'cycle', cycleName: 'Term review',
  employeeId: staff[0].id, employeeName: staff[0].name,
  reviewerId: staff[1].id, reviewerName: staff[1].name,
  startsOn: year.startsOn, endsOn: year.endsOn, revision: 1,
  criteria, history: [], status: 'AwaitingReflection', canReflect: true,
};

async function installFixture(page: Page, grant: 'Self' | 'Review' | 'Manage' | 'Resolve', record: Record<string, unknown> | null) {
  const grants = ['ShikshaMitra.Module.HR', `HR.PerformanceManagement.Appraisal.${grant}`];
  const user = { Self: 'staff', Review: 'reviewer', Manage: 'manager', Resolve: 'resolver' }[grant];
  const tenant = 'sample-school';
  const commands: { path: string; input: unknown }[] = [];
  await page.addInitScript(() => localStorage.setItem('onboarding_completed', 'true'));
  await page.route('**/api/**', async (route) => {
    const { pathname: path } = new URL(route.request().url());
    let json: unknown = { items: [], totalCount: 0 };
    if (path.endsWith('/auth/session')) {
      json = { accessToken: 'synthetic-appraisals', expires: '2099-01-01T00:00:00Z',
        profile: { sub: user, tenantid: tenant, name: 'Sample user', role: 'teacher' } };
    } else if (path.endsWith('/host/session-context')) {
      json = { accountMode: 'tenant', tenantId: tenant, setupCompleted: true, canManageSetup: false, canViewTenants: false, canCreateTenants: false, canUpdateTenants: false, canManageTenantStatus: false };
    } else if (path.endsWith('/abp/application-configuration')) {
      json = { currentUser: { isAuthenticated: true, id: user, userName: user, roles: ['teacher'] },
        auth: { grantedPolicies: Object.fromEntries(grants.map((name) => [name, true])) } };
    } else if (path.includes('permission-management')) {
      json = { groups: [{ name: 'Staff Appraisals', permissions: grants.map((name) => ({ name, isGranted: true })) }] };
    } else if (path.endsWith('/user-scope-hierarchy')) {
      json = { userId: user, isAdmin: true, accessibleHierarchy: [] };
    } else if (path.endsWith('/me/preferences')) {
      json = { toast: { position: 'bottom-end', displayTimeMs: 5000, buttonMode: 'ok-and-cancel' } };
    } else if (path.startsWith(`/api${root}/`)) {
      if (route.request().method() === 'POST') {
        commands.push({ path: path.slice(4 + root.length), input: route.request().postDataJSON() });
        json = { id: 'review' };
      } else if (path.endsWith('/years')) json = [year];
      else if (path.endsWith('/staff')) json = { items: staff, totalCount: staff.length };
      else if (path.endsWith('/reviews') && record) json = { items: [record], totalCount: 1 };
      else if (path.endsWith('/reviews/review')) json = record;
    }
    await route.fulfill({ json });
  });
  await page.goto(root);
  return commands;
}

async function confirm(page: Page, name: string) {
  await page.getByRole('button', { name, exact: true }).click();
  await page.getByRole('dialog', { name: `${name}?` }).getByRole('button', { name, exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
}

test('manager can adapt Gujarati criteria and launch a cycle with a distinct reviewer', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const commands = await installFixture(page, 'Manage', null);
  await page.getByRole('button', { name: 'New cycle' }).click();
  await page.getByRole('textbox', { name: 'Cycle name' }).fill('Term review');
  await page.getByRole('combobox', { name: 'Starter rubric' }).click();
  await page.getByRole('option', { name: 'GSEB શિક્ષકો' }).click();
  await expect(page.getByRole('textbox', { name: 'Criterion 1' })).toHaveValue('વિષયની સમજ');
  await page.getByRole('textbox', { name: 'Criterion 1' }).fill('વિષયનું જ્ઞાન');
  await page.getByRole('combobox', { name: 'Staff member' }).click();
  await page.getByRole('option', { name: /Sample Teacher/ }).click();
  const reviewer = page.getByRole('combobox', { name: 'Reviewer' });
  await reviewer.click();
  await page.getByRole('option', { name: /Sample Teacher/ }).click();
  const add = page.getByRole('button', { name: 'Add assignment' });
  await expect(add).toBeDisabled();
  await reviewer.click();
  await page.getByRole('option', { name: /Sample Reviewer/ }).click();
  await add.click();
  const weight = page.getByRole('textbox', { name: /Weight/ }).first();
  await weight.fill('24');
  await expect(page.getByRole('button', { name: 'Launch cycle' })).toBeDisabled();
  await weight.fill('25');
  await confirm(page, 'Launch cycle');
  expect(commands).toMatchObject([{ path: '/cycles', input: {
    name: 'Term review', academicYearId: year.id, assignments: [{ employeeId: 'one', reviewerId: 'two' }],
    criteria: expect.arrayContaining([expect.objectContaining({ name: 'વિષયનું જ્ઞાન', weight: 25 })]),
  } }]);
});

test('staff member can reflect on a phone without management access', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const commands = await installFixture(page, 'Self', review);
  await page.getByText(review.employeeName, { exact: true }).click();
  await expect(page.getByRole('button', { name: 'New cycle', includeHidden: true })).toHaveCount(0);
  const reflection = 'More learners contributed when working in pairs.';
  await page.getByRole('textbox', { name: 'Reflection' }).fill(reflection);
  await confirm(page, 'Submit reflection');
  expect(commands).toEqual([{ path: '/reviews/review/reflect', input: { expectedRevision: 1, reflection } }]);
});

test('reviewer gives evidence and a development plan on a tablet', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  const commands = await installFixture(page, 'Review', {
    ...review, revision: 2, status: 'AwaitingReview', canReflect: false, canReview: true, reflection: 'Used pair work.',
  });
  await page.getByText(review.employeeName, { exact: true }).click();
  const feedback = 'Pair work encouraged participation.';
  const developmentPlan = 'Check understanding next week.';
  const evidence = 'Learners shared summaries in pairs.';
  await page.getByRole('combobox', { name: 'Score' }).click();
  await page.getByRole('option', { name: '4 / 5' }).click();
  await page.getByRole('textbox', { name: 'Feedback' }).fill(feedback);
  await page.getByRole('textbox', { name: 'Development plan' }).fill(developmentPlan);
  await expect(page.getByRole('button', { name: 'Submit review', exact: true })).toBeDisabled();
  await page.getByRole('textbox', { name: 'Evidence' }).fill(evidence);
  await confirm(page, 'Submit review');
  expect(commands).toEqual([{ path: '/reviews/review/review', input: {
    expectedRevision: 2, feedback, developmentPlan, ratings: [{ score: 4, evidence }],
  } }]);
});

const submitted = {
  ...review, revision: 3, status: 'AwaitingPublication', canReflect: false,
  ratings: [{ score: 3, evidence: 'Learners responded in pairs.' }], weightedScore: 3,
  reflection: 'Used pair work.', feedback: 'Check participation.', developmentPlan: 'Observe again next week.',
};

test('independent manager checks the outcome and publishes it', async ({ page }) => {
  const commands = await installFixture(page, 'Manage', { ...submitted, canPublish: true });
  await page.getByText(review.employeeName, { exact: true }).click();
  await expect(page.getByText(submitted.developmentPlan)).toBeVisible();
  await confirm(page, 'Publish');
  expect(commands).toEqual([{ path: '/reviews/review/publish', input: { expectedRevision: 3 } }]);
});

const response = 'Please include the follow-up observation.';

test('staff member must explain a dispute before sending it', async ({ page }) => {
  const commands = await installFixture(page, 'Self', { ...submitted, revision: 4, status: 'Published', canRespond: true });
  await page.getByText(review.employeeName, { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Acknowledge', exact: true })).toBeEnabled();
  await page.getByRole('checkbox', { name: 'Dispute this appraisal' }).check();
  await expect(page.getByRole('button', { name: 'Dispute', exact: true })).toBeDisabled();
  await page.getByRole('textbox', { name: 'Response' }).fill(response);
  await confirm(page, 'Dispute');
  expect(commands).toEqual([{ path: '/reviews/review/respond', input: { expectedRevision: 4, dispute: true, response } }]);
});

test('resolver supplies corrected evidence and a reason', async ({ page }) => {
  const commands = await installFixture(page, 'Resolve', { ...submitted, response, revision: 5, status: 'Disputed', canResolve: true });
  await page.getByText(review.employeeName, { exact: true }).click();
  await expect(page.getByText(response)).toBeVisible();
  await page.getByRole('checkbox', { name: 'Correct ratings' }).check();
  const resolution = 'The second observation supports a higher rating.';
  const evidence = 'Every pair presented its solution.';
  await page.getByRole('combobox', { name: 'Score' }).click();
  await page.getByRole('option', { name: '4 / 5' }).click();
  await page.getByRole('textbox', { name: 'Evidence' }).fill(evidence);
  await page.getByRole('textbox', { name: 'Resolution' }).fill(resolution);
  await confirm(page, 'Resolve');
  expect(commands).toEqual([{ path: '/reviews/review/resolve', input: {
    expectedRevision: 5, resolution, ratings: [{ score: 4, evidence }],
  } }]);
});
