/* eslint-disable import/no-extraneous-dependencies */
import { test, expect, type Page, type Locator } from '@playwright/test';

const root = '/hr/professional-management';
const permissionsPrefix = 'HR.PerformanceManagement.Pilot.';
const backendFixture = 'http://127.0.0.1:4397';
const memberId = '779c7c53-4591-4572-82ab-672c53f47d98';
const initialGoal = {
  memberId,
  teacherName: 'Sample Teacher',
  isTeacher: true,
  revision: 0,
  mentorRevision: 1,
  closed: false,
  status: null as number | null,
  goalPrompt: 'Try one classroom practice.',
  gujaratiPrompt: 'એક ફેરફાર અજમાવો',
  goal: null as string | null,
  action: null as string | null,
  observationShared: false,
  needsHandover: false,
};

type FixtureSession = { tenant: string; user: string; actor: 'teacher' | 'mentor' };

async function installPilotFixture(page: Page, actions: string[], session?: FixtureSession) {
  const grants = ['ShikshaMitra.Module.HR', ...actions.map((name) => `${permissionsPrefix}${name}`)];
  const user = session?.user ?? 'pilot-teacher';
  const tenant = session?.tenant ?? 'pilot-school';
  let goal = { ...initialGoal };
  let claim: Record<string, unknown> | undefined;
  let denied = false;
  await page.addInitScript(() => localStorage.setItem('onboarding_completed', 'true'));
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    if (session && path.startsWith(`/api${root}/pilot/`)) {
      const response = await route.fetch({ url: backendFixture + path + url.search,
        headers: { 'X-Pilot-Test-Actor': session.actor }, maxRedirects: 0 });
      await route.fulfill({ response });
      return;
    }
    let body: unknown = { items: [], totalCount: 0 };
    if (path.endsWith('/auth/session')) {
      body = { accessToken: 'synthetic-pilot-session', expires: '2099-01-01T00:00:00Z',
        profile: { sub: user, tenantid: tenant, name: 'Sample Teacher', role: 'teacher' } };
    } else if (path.endsWith('/host/session-context')) {
      body = { permissions: grants.map((name) => ({ name, isGranted: true })),
        accountMode: 'tenant', tenantId: tenant, setupCompleted: true, canManageSetup: false,
        canViewTenants: false, canCreateTenants: false, canUpdateTenants: false, canManageTenantStatus: false };
    } else if (path.endsWith('/abp/application-configuration')) {
      body = { currentUser: { isAuthenticated: true, id: user, userName: 'pilot-teacher', roles: ['teacher'] },
        auth: { grantedPolicies: Object.fromEntries(grants.map((name) => [name, true])) } };
    } else if (path.includes('permission-management')) {
      body = { groups: [{ name: 'Teacher pilot', permissions: grants.map((name) => ({ name, isGranted: true })) }] };
    } else if (path.endsWith('/user-scope-hierarchy')) {
      body = { userId: user, isAdmin: true, accessibleHierarchy: [] };
    } else if (path.endsWith('/me/preferences')) {
      body = { toast: { position: 'bottom-end', displayTimeMs: 5000, buttonMode: 'ok-and-cancel' } };
    } else if (path.endsWith('/pilot/context')) {
      body = { paused: false, coaching: true, cpd: true, cohortName: 'Synthetic pilot', ownEnrollmentActive: true };
    } else if (path.endsWith('/pilot/cohort')) {
      body = null;
    } else if (path.endsWith('/pilot/growth')) {
      if (denied) {
        await route.fulfill({ status: 403, json: {} });
        return;
      }
      body = { totalCount: 1, items: [goal] };
    } else if (path.endsWith('/pilot/cpd/claims')) {
      if (route.request().method() === 'POST') {
        const input = route.request().postDataJSON();
        expect(input).toMatchObject({ expectedRevision: 0, kind: 1, mode: 3, claimedAttendanceMinutes: null });
        claim = { ...input, id: memberId, revision: 1, status: 0, creditedMinutes: 0 };
        body = { id: memberId, appliedRevision: 1, replayed: false };
      } else if (claim) {
        body = { totalCount: 1, items: [claim] };
      }
    } else if (path.endsWith('/transition')) {
      const input = route.request().postDataJSON();
      expect(input.expectedRevision).toBe(0);
      expect(input.requestId).toEqual(expect.any(String));
      goal = { ...goal, revision: 1, status: 0, goal: input.text, action: input.action };
      body = { id: memberId, appliedRevision: 1, replayed: false };
    }
    await route.fulfill({ json: body });
  });
  return { denyGrowth: () => { denied = true; } };
}

test('staff start a personal plan without setup and continue CPD by period', async ({ page }) => {
  await installPilotFixture(page, ['GrowthSelf', 'CpdSelf']);
  let started = false;
  await page.route('**/pilot/context*', (route) => route.fulfill({ json: {
    coaching: true, cpd: true, schoolCpd: true, paused: false, startsOn: '2026-04-01', endsOn: '2027-03-31',
    canStart: !started, ownEnrollmentActive: started,
  } }));
  await page.route('**/pilot/start', (route) => {
    expect(route.request().method()).toBe('POST');
    expect(route.request().postDataJSON()).toEqual({ requestId: expect.any(String), expectedRevision: 0 });
    started = true;
    return route.fulfill({ json: { id: memberId, appliedRevision: 1, replayed: false } });
  });
  await page.route('**/pilot/growth*', (route) => route.fulfill({ json: started
    ? { totalCount: 1, items: [{ ...initialGoal, selfDirected: true }] }
    : { totalCount: 0, items: [] } }));
  await page.goto(`${root}/my-work`);
  await page.getByRole('button', { name: 'Start my plan' }).click();
  await page.getByRole('button', { name: 'Start plan', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Set growth goal' })).toBeVisible();
  await page.getByRole('tab', { name: 'CPD Claims' }).click();
  await expect(page.getByRole('link', { name: 'My training', exact: true })).toHaveAttribute('href', '/dashboard/my-training');
  await expect(page.getByRole('button', { name: 'Add claim' })).toHaveCount(0);
});

test('teacher enters My Work from a retired route and proposes a growth goal', async ({ page }) => {
  const fixture = await installPilotFixture(page, ['GrowthSelf', 'CpdSelf']);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${root}/reviews`);
  await expect(page).toHaveURL(new RegExp(`${root}/my-work`));
  await expect(page.getByText(initialGoal.gujaratiPrompt)).toBeVisible();
  await page.getByRole('button', { name: 'Propose Growth Goal' }).click();
  const dialog = page.getByRole('dialog', { name: 'Propose Growth Goal' });
  await dialog.getByRole('textbox', { name: 'Goal', exact: true }).fill('Try exit tickets');
  await dialog.getByRole('textbox', { name: 'Practice to try' }).fill('Collect one response each');
  await dialog.getByLabel(/Goal due date/).fill('2026-12-01');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Try exit tickets')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await expect(page.getByRole('tab', { name: 'CPD Claims' })).toBeVisible();
  fixture.denyGrowth();
  await page.reload();
  await expect(page.getByText('This item is unavailable or your assigned access has changed.')).toBeVisible();
  await expect(page.getByText('Try exit tickets')).toHaveCount(0);
});

test('a repeated goal submission sends one command and retries the same draft safely', async ({ page }) => {
  await installPilotFixture(page, ['GrowthSelf']);
  const requestIds: string[] = [];
  let unavailable = true;
  await page.route('**/transition', async (route) => {
    requestIds.push(route.request().postDataJSON().requestId);
    if (unavailable) await route.fulfill({ status: 503, json: {} });
    else await route.fallback();
  });
  await page.goto(`${root}/my-work`);
  await page.getByRole('button', { name: 'Propose Growth Goal' }).click();
  const dialog = page.getByRole('dialog', { name: 'Propose Growth Goal' });
  const goal = dialog.getByRole('textbox', { name: 'Goal', exact: true });
  await goal.fill('Try a class survey');
  await dialog.getByRole('textbox', { name: 'Practice to try' }).fill('Ask for feedback');
  await dialog.getByLabel(/Goal due date/).fill('2026-12-01');
  const save = dialog.getByRole('button', { name: 'Save', exact: true });
  await save.evaluate((button) => {
    const form = (button as HTMLButtonElement).form!;
    form.requestSubmit();
    form.requestSubmit();
  });
  await page.getByRole('button', { name: 'Keep editing' }).click();
  await expect(dialog.getByText(/request could not be confirmed/)).toBeVisible();
  await expect(goal).toHaveValue('Try a class survey');
  expect(requestIds).toHaveLength(1);
  unavailable = false;
  await save.click();
  await expect(page.getByText('Try a class survey')).toBeVisible();
  expect(requestIds).toEqual([requestIds[0], requestIds[0]]);
});

test('teacher records a prescribed CPD contribution without attendance minutes', async ({ page }) => {
  await installPilotFixture(page, ['GrowthSelf', 'CpdSelf']);
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto(`${root}/my-work`);
  await page.getByRole('tab', { name: 'CPD Claims' }).click();
  await expect(page).toHaveURL(/view=cpd/);
  await page.getByRole('button', { name: 'Add claim' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add CPD Claim' });
  await dialog.getByRole('textbox', { name: 'Activity', exact: true }).fill('Board evaluation duty');
  await dialog.getByRole('textbox', { name: 'Provider' }).fill('CBSE');
  await dialog.getByLabel(/Date completed/).fill('2026-11-01');
  await dialog.getByRole('combobox', { name: 'Claim type' }).click();
  await page.getByRole('option', { name: 'Prescribed contribution' }).click();
  await expect(dialog.getByRole('spinbutton', { name: 'Attendance minutes' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText('Board evaluation duty')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test('only the school setup action opens Development Setup', async ({ page }) => {
  await installPilotFixture(page, ['ManageCohort']);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(root);
  await expect(page).toHaveURL(new RegExp(`${root}/pilot-setup`));
  await expect(page.getByRole('button', { name: 'Set up period' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'CPD Claims' })).toHaveCount(0);
});

const pick = async (page: Page, dialog: Locator, field: string, option: string | RegExp) => {
  await dialog.getByRole('combobox', { name: field }).click();
  await page.getByRole('option', { name: option }).click();
};

function pilotDate(today: string, offset: number) {
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

test('school, teacher, and mentor complete the pilot against PostgreSQL', async ({ page: mentor, browser, request, baseURL }) => {
  test.skip(process.env.TEACHER_PILOT_REAL_API !== '1', 'Start the migrated loopback teacher pilot API fixture.');
  test.setTimeout(120_000);
  const fixtureResponse = await request.get(`${backendFixture}/fixture`);
  expect(fixtureResponse.ok()).toBe(true);
  const fixture = await fixtureResponse.json() as {
    tenant: string; today: string; teacher: { user: string }; mentor: { user: string };
  };
  const teacher = await browser.newPage({ baseURL });
  const yearWarnings: string[] = [];
  mentor.on('console', (entry) => {
    if (/out-of-range value.*academicYearId/.test(entry.text())) yearWarnings.push(entry.text());
  });
  const gujaratiPrompt = 'એક ફેરફાર અજમાવો';
  const goal = 'Try one exit ticket';
  const observation = 'Students had time to reflect';
  const activity = 'Board evaluation practice';

  try {
    await installPilotFixture(mentor, ['ManageCohort', 'GrowthMentor', 'CpdVerify', 'CpdWorksheetView'], {
      tenant: fixture.tenant, user: fixture.mentor.user, actor: 'mentor',
    });
    await installPilotFixture(teacher, ['GrowthSelf', 'CpdSelf'], {
      tenant: fixture.tenant, user: fixture.teacher.user, actor: 'teacher',
    });

    await mentor.goto(`${root}/pilot-setup`);
    await mentor.getByRole('button', { name: 'Set up period' }).click();
    const setup = mentor.getByRole('dialog', { name: 'Set Up Development Period' });
    await setup.getByRole('textbox', { name: 'Period name' }).fill('Pilot Qualification Cohort');
    await pick(mentor, setup, 'Academic year', 'Pilot year');
    await setup.getByLabel(/Coaching start date/).fill(pilotDate(fixture.today, -5));
    await setup.getByLabel(/Coaching end date/).fill(pilotDate(fixture.today, 5));
    await setup.getByLabel(/CPD reporting start date/).fill(pilotDate(fixture.today, -30));
    await setup.getByLabel(/CPD reporting end date/).fill(pilotDate(fixture.today, 30));
    await setup.getByRole('textbox', { name: 'School goal prompt' }).fill('Pick one assessed practice');
    await setup.getByRole('textbox', { name: /Gujarati prompt/ }).fill(gujaratiPrompt);
    await setup.getByRole('textbox', { name: 'Approved worksheet reference' }).fill('Pilot approved worksheet');
    await setup.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(setup).toBeHidden();

    await mentor.getByRole('button', { name: 'Edit period' }).click();
    const edit = mentor.getByRole('dialog', { name: 'Edit Development Period' });
    await expect(edit.getByRole('combobox', { name: 'Academic year' })).toContainText('Pilot year');
    expect(yearWarnings).toEqual([]);
    await pick(mentor, edit, 'Worksheet officer', /Mentor Fixture/);
    await edit.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(edit).toBeHidden();

    await mentor.getByRole('button', { name: 'Assign mentor', exact: true }).click();
    const enroll = mentor.getByRole('dialog', { name: 'Assign Mentor' });
    await pick(mentor, enroll, 'Teacher', /Teacher Fixture/);
    await pick(mentor, enroll, 'Mentor', /Mentor Fixture/);
    const [enrolled] = await Promise.all([
      mentor.waitForResponse((response) => response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/pilot/cohort/members')),
      enroll.getByRole('button', { name: 'Assign mentor', exact: true }).click(),
    ]);
    expect(enrolled.status()).toBe(200);
    await expect(enroll).toBeHidden();

    await teacher.goto(`${root}/my-work`);
    await expect(teacher.getByText(gujaratiPrompt)).toBeVisible();
    await teacher.getByRole('button', { name: 'Propose Growth Goal' }).click();
    const propose = teacher.getByRole('dialog', { name: 'Propose Growth Goal' });
    await propose.getByRole('textbox', { name: 'Goal', exact: true }).fill(goal);
    await propose.getByRole('textbox', { name: 'Practice to try' }).fill('Check one response per table');
    await propose.getByLabel(/Goal due date/).fill(fixture.today);
    await propose.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(propose).toBeHidden();

    await mentor.goto(`${root}/my-work`);
    await mentor.getByRole('button', { name: 'Agree goal', exact: true }).click();
    await mentor.getByRole('dialog', { name: 'Agree Goal' }).getByRole('button', { name: 'Agree goal' }).click();
    await mentor.getByRole('button', { name: 'Save draft', exact: true }).click();
    const draft = mentor.getByRole('dialog', { name: 'Draft Observation' });
    await draft.getByRole('textbox', { name: 'Teaching context' }).fill(observation);
    await draft.getByRole('textbox', { name: 'Observed strength' }).fill('Clear prompts');
    await draft.getByRole('textbox', { name: 'Next action' }).fill('Compare responses at the next check-in');
    await draft.getByLabel(/Follow-up due date/).fill(fixture.today);
    await draft.getByRole('button', { name: 'Save draft', exact: true }).click();
    await expect(draft).toBeHidden();
    await teacher.reload();
    await expect(teacher.getByText(goal, { exact: true })).toBeVisible();
    await expect(teacher.getByText(observation, { exact: true })).toHaveCount(0);
    await mentor.getByRole('button', { name: 'Share observation', exact: true }).click();
    const share = mentor.getByRole('dialog', { name: 'Share Observation' });
    await share.getByRole('button', { name: 'Share observation' }).click();
    await expect(share).toBeHidden();
    await teacher.reload();
    await expect(teacher.getByText(observation, { exact: true })).toBeVisible();

    await teacher.getByRole('tab', { name: 'CPD Claims' }).click();
    await teacher.getByRole('button', { name: 'Add claim' }).click();
    const claim = teacher.getByRole('dialog', { name: 'Add CPD Claim' });
    await claim.getByRole('textbox', { name: 'Activity', exact: true }).fill(activity);
    await claim.getByRole('textbox', { name: 'Provider' }).fill('CBSE');
    await claim.getByLabel(/Date completed/).fill(fixture.today);
    await pick(teacher, claim, 'Claim type', 'Prescribed contribution');
    await claim.getByRole('button', { name: 'Save draft' }).click();
    await teacher.getByRole('rowheader', { name: activity, exact: true }).click();
    await teacher.getByRole('button', { name: 'Submit claim' }).click();
    const submit = teacher.getByRole('dialog', { name: 'Submit CPD Claim' });
    await submit.getByRole('button', { name: 'Submit claim' }).click();
    await expect(submit).toBeHidden();

    await mentor.goto(`${root}/cpd-verification`);
    await mentor.getByRole('rowheader', { name: activity, exact: true }).click();
    await mentor.getByRole('button', { name: 'Record decision' }).click();
    const decision = mentor.getByRole('dialog', { name: 'Record CPD Decision' });
    await decision.getByRole('spinbutton', { name: 'Awarded minutes' }).fill('360');
    await pick(mentor, decision, 'Credit source', 'School or school complex');
    await pick(mentor, decision, 'CPD domain', 'Professional growth');
    await decision.getByRole('textbox', { name: /Completion basis/i }).fill('Confirmed against the synthetic worksheet');
    await decision.getByRole('button', { name: 'Record decision' }).click();
    await expect(mentor.getByText('360 minutes', { exact: true })).toBeVisible();
  } finally {
    await teacher.close();
  }
});
