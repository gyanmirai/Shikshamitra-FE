/* eslint-disable import/no-extraneous-dependencies */
import { test, expect, type Page } from '@playwright/test';

test.use({ ignoreHTTPSErrors: false });

const root = '/hr/professional-management/appraisals';
const year = { id: 'year', name: '2026-27', startsOn: '2026-04-01', endsOn: '2027-03-31' };
const staff = [
  { id: 'one', userId: 'staff', name: 'Sample Teacher', code: 'T01' },
  { id: 'two', userId: 'reviewer', name: 'Sample Reviewer', code: 'T02' },
  { id: 'three', userId: 'peer', name: 'Sample Peer', code: 'T03' },
];
const criteria = [{ name: 'Participation', guidance: 'Describe a classroom activity.', weight: 100 }];
const review = {
  id: 'review', cycleId: 'cycle', cycleName: 'Term review',
  employeeId: staff[0].id, employeeName: staff[0].name,
  reviewerId: staff[1].id, reviewerName: staff[1].name,
  startsOn: year.startsOn, endsOn: year.endsOn, revision: 1,
  criteria, history: [], status: 'AwaitingReflection', canReflect: true,
};

async function installFixture(
  page: Page,
  grant: 'Self' | 'Review' | 'Manage' | 'Resolve',
  record: Record<string, unknown> | null,
  reviewCount = 1
) {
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
      json = { permissions: grants.map((name) => ({ name, isGranted: true })),
        accountMode: 'tenant', tenantId: tenant, setupCompleted: true, canManageSetup: false, canViewTenants: false, canCreateTenants: false, canUpdateTenants: false, canManageTenantStatus: false };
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
      if (route.request().method() === 'DELETE' && path.endsWith('/rubrics/school')) {
        commands.push({ path: '/rubrics/school', input: undefined });
        await route.fulfill({ status:204 });
        return;
      }
      if (route.request().method() === 'POST') {
        commands.push({ path: path.slice(4 + root.length), input: route.request().postDataJSON() });
        json = { id: 'review' };
      } else if (path.endsWith('/years')) json = [year];
      else if (path.endsWith('/deadlines')) json = [];
      else if (path.endsWith('/rubrics')) json = [{ id: 'school', name: 'Shared criteria', criteria }];
      else if (path.endsWith('/staff')) {
        const cycle = new URL(route.request().url()).searchParams.get('excludeCycleId');
        const items = cycle === review.cycleId ? [staff[2]] : staff;
        json = { items, totalCount: items.length };
      } else if (path.endsWith('/reviews') && record) json = { items: [record], totalCount: reviewCount };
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

test('manager adds another batch to a cycle with 100 reviews without changing the existing record', async ({ page }) => {
  const commands = await installFixture(page, 'Manage', {
    ...review, isHistorical: true, canAddAssignments: true, canPublish: true,
  }, 100);
  await page.getByText(`${review.employeeName} (read-only)`, { exact: true }).click();
  await expect(page.getByText(/This staff member has left/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Publish' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Add staff to cycle' }).click();
  await expect(page.getByRole('textbox', { name: 'Cycle name' })).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Reviewer' }).click();
  await page.getByRole('option', { name: /Sample Reviewer/ }).click();
  await page.getByRole('button', { name: 'Assign in bulk' }).click();
  await page.getByRole('button', { name: 'Add 1 staff' }).click();
  await confirm(page, 'Add staff');
  expect(commands).toEqual([{ path: '/cycles/cycle/assignments', input: {
    assignments: [{ employeeId: 'three', reviewerId: 'two' }],
  } }]);
});

test('self-service users cannot extend a cycle even if the response includes a manager flag', async ({ page }) => {
  await installFixture(page, 'Self', { ...review, canAddAssignments: true });
  await page.getByText(review.employeeName, { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Submit reflection', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add staff to cycle' })).toHaveCount(0);
});

test('a conflict refreshes eligible staff without losing the draft when review details change', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const commands = await installFixture(page, 'Manage', { ...review, canAddAssignments: true });
  await page.route('**/cycles/cycle/assignments', async (route) => {
    await page.route('**/reviews/review', (detail) =>
      detail.fulfill({ json: { ...review, revision: 2, canAddAssignments: true } }));
    await page.route('**/appraisals/staff?*', (roster) =>
      roster.fulfill({ json: { items: [], totalCount: 0 } }));
    await route.fulfill({ status: 409, json: { error: { code: 'Conflict' } } });
  }, { times: 1 });
  await page.getByText(review.employeeName, { exact: true }).click();
  await page.getByRole('button', { name: 'Add staff to cycle' }).press('Enter');
  await page.getByRole('combobox', { name: 'Staff member' }).click();
  await expect(page.getByRole('option', { name: /Sample Peer/ })).toBeVisible();
  await expect(page.getByRole('option', { name: /Sample Teacher/ })).toHaveCount(0);
  await page.getByRole('option', { name: /Sample Peer/ }).click();
  await page.getByRole('combobox', { name: 'Reviewer' }).click();
  await page.getByRole('option', { name: /Sample Teacher/ }).click();
  await page.getByRole('button', { name: 'Add assignment' }).click();
  await page.getByRole('button', { name: 'Assign in bulk' }).click();
  await page.getByRole('button', { name: 'Add staff', exact: true }).click();
  const refresh = page.waitForResponse((response) => response.url().endsWith('/reviews/review'));
  await page.getByRole('dialog', { name: 'Add staff?' }).getByRole('button', { name: 'Add staff', exact: true }).click();
  await refresh;
  await page.getByRole('button', { name: 'Keep editing' }).click();
  await expect(page.getByText(/Check for staff already assigned/)).toBeVisible();
  await page.getByRole('button', { name: 'Remove Sample Peer' }).click();
  await expect(page.getByText('No eligible staff on this page.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add staff', exact: true })).toBeDisabled();
  expect(commands).toEqual([]);
});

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

test('manager reuses school criteria and previews bulk assignments with peer input', async ({ page }) => {
  const commands = await installFixture(page, 'Manage', null);
  await page.getByRole('button', { name: 'New cycle' }).click();
  await page.getByRole('textbox', { name: 'Cycle name' }).fill('Shared review');
  await page.getByRole('combobox', { name: 'Approval levels' }).click();
  await page.getByRole('option', { name: /2 levels/ }).click();
  await page.getByRole('button', { name: 'School rubric library' }).click();
  await page.getByRole('combobox', { name: 'Saved rubric' }).click();
  await page.getByRole('option', { name: 'Shared criteria' }).click();
  await page.getByRole('button', { name: 'Use rubric' }).click();
  await page.getByRole('button', { name: 'Assign in bulk' }).click();
  await page.getByRole('combobox', { name: 'Reviewer' }).click();
  await page.getByRole('option', { name: /Sample Reviewer/ }).click();
  await page.getByRole('button', { name: 'Add 2 staff' }).click();
  await page.getByRole('button', { name: /Feedback contributors for Sample Teacher/ }).click();
  await page.getByRole('combobox', { name: 'Add contributor' }).click();
  await page.getByRole('option', { name: /Sample Peer/ }).click();
  await confirm(page, 'Launch cycle');
  expect(commands).toMatchObject([{ path: '/cycles', input: {
    approvalLevels: 2, criteria, assignments: [
      { employeeId: 'one', reviewerId: 'two', contributors: [{ employeeId: 'three', relationship: 'Peer' }] },
      { employeeId: 'three', reviewerId: 'two' },
    ],
  } }]);
});

test('contributor sees no history and submits feedback once', async ({ page }) => {
  const commands = await installFixture(page, 'Review', {
    ...review, canReflect: false, isContributorOnly: true, canContribute: true, criteria: [],
  });
  await page.getByText(review.employeeName, { exact: true }).click();
  await expect(page.getByText('Review History')).toHaveCount(0);
  await page.getByRole('textbox', { name: 'Strengths' }).fill('Inclusive activities');
  await expect(page.getByRole('button', { name: 'Submit feedback', exact: true })).toBeDisabled();
  await page.getByRole('textbox', { name: 'Suggestions' }).fill('Try paired tasks');
  await confirm(page, 'Submit feedback');
  expect(commands).toEqual([{ path: '/reviews/review/contribute', input: {
    expectedRevision: 1, strengths: 'Inclusive activities', suggestions: 'Try paired tasks',
  } }]);
});

test('manager records an intermediate decision without publication', async ({ page }) => {
  const commands = await installFixture(page, 'Manage', {
    ...submitted, status: 'AwaitingApproval', canApprove: true, approvals: [], approvalLevels: 2, approvalsCompleted: 0,
  });
  await page.getByText(review.employeeName, { exact: true }).click();
  await page.getByRole('textbox', { name: 'Approval note' }).fill('Evidence checked');
  await expect(page.getByRole('button', { name: 'Publish' })).toHaveCount(0);
  await confirm(page, 'Approve level');
  expect(commands).toEqual([{ path: '/reviews/review/approve', input: {
    expectedRevision: 3, note: 'Evidence checked',
  } }]);
});

test('reviewer closes a plan without submitting a stale next date', async ({ page }) => {
  const commands = await installFixture(page, 'Review', {
    ...submitted, status: 'Published', canFollowUp: true, followUps: [],
    improvementPlan: { objective: 'Participation', successMeasure: 'Weekly check', support: 'Mentoring', dueDate: year.endsOn },
  });
  await page.getByText(review.employeeName, { exact: true }).click();
  await page.getByRole('textbox', { name: 'Progress note' }).fill('Objective achieved');
  await page.getByLabel('Next check-in').fill('2099-01-02');
  await page.getByRole('checkbox', { name: 'Mark improvement plan complete' }).check();
  await confirm(page, 'Record follow-up');
  expect(commands).toEqual([{ path: '/reviews/review/follow-up', input: {
    expectedRevision: 3, note: 'Objective achieved', completed: true,
  } }]);
});

test('managers can archive a template without losing copied criteria and save a new version', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const commands = await installFixture(page, 'Manage', null);
  await page.getByRole('button', { name: 'New cycle' }).click();
  await page.getByRole('button', { name: 'School rubric library' }).click();
  await page.getByRole('combobox', { name: 'Saved rubric' }).click();
  await page.getByRole('option', { name: 'Shared criteria' }).click();
  await page.getByRole('button', { name: 'Use rubric' }).click();
  await page.getByRole('button', { name: 'Archive', exact: true }).click();
  await page.getByRole('dialog', { name: 'Archive rubric?' }).getByRole('button', { name: 'Archive', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Criterion 1' })).toHaveValue('Participation');
  await page.getByRole('textbox', { name: 'New rubric name' }).fill('Second edition');
  await page.getByRole('button', { name: 'Save rubric' }).click();
  await expect.poll(() => commands.length).toBe(2);
  expect(commands).toEqual([
    { path: '/rubrics/school', input: undefined },
    { path: '/rubrics', input: { name: 'Second edition', criteria } },
  ]);
});

test('reviewer adds an improvement plan with a valid target date', async ({ page }) => {
  const commands = await installFixture(page, 'Review', {
    ...review, canReflect: false, canReview: true, status: 'AwaitingReview',
  });
  await page.getByText(review.employeeName, { exact: true }).click();
  await page.getByRole('combobox', { name: 'Score' }).click();
  await page.getByRole('option', { name: '2 / 5' }).click();
  await page.getByRole('textbox', { name: 'Feedback' }).fill('Review methods');
  await page.getByRole('textbox', { name: 'Development plan' }).fill('Coaching');
  await page.getByRole('textbox', { name: 'Evidence' }).fill('Observation notes');
  await page.getByRole('checkbox', { name: 'Track an improvement plan' }).check();
  await page.getByRole('textbox', { name: 'Objective' }).fill('Inclusion');
  await page.getByRole('textbox', { name: 'Success measure' }).fill('More participation');
  await page.getByRole('textbox', { name: 'School support' }).fill('Mentoring');
  await page.getByLabel('Target date').fill('2026-03-01');
  await expect(page.getByRole('button', { name: 'Submit review', exact: true })).toBeDisabled();
  await page.getByLabel('Target date').fill(year.endsOn);
  await confirm(page, 'Submit review');
  expect(commands[0].input).toMatchObject({ improvementPlan: {
    objective: 'Inclusion', successMeasure: 'More participation', support: 'Mentoring', dueDate: year.endsOn,
  } });
});
