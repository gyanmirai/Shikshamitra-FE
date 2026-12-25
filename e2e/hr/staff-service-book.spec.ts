import { test, expect } from '@playwright/test';

const url = '**/api/employees/synthetic-staff/service-book';
const corrections = '**/api/employees/synthetic-staff/exit-corrections';
const impact = {
  attendanceAfterLastDayCount: 2,
  firstAttendanceAfterLastDay: '2026-12-01',
  lastAttendanceAfterLastDay: '2026-12-02',
  leaves: [{ startDate: '2026-11-30', endDate: '2026-12-04', status: 'APPROVED', action: 'SHORTEN' }],
  paidMonths: [{ month: '2026-11', isPaid: false, paidUntil: '2026-11-30' }],
  openSettlementMonth: null,
  lockedSettlementMonths: [],
};
const entry = {
  id: 'recorded-exit',
  type: 8,
  effectiveDate: '2026-12-02',
  authority: 'School administrator',
  summary: 'Synthetic exit decision',
  recordedAt: '2026-12-02T09:10:00Z',
  superseded: false,
  historical: false,
  paperReference: 'Paper book p. 10',
};
const book = {
  employeeName: 'Synthetic Staff',
  staffCode: 'SB-104',
  staffStatus: 'Active',
  statusEffectiveDate: null,
  probationDueDate: null,
  lastWorkingDay: '2026-12-02',
  today: '2026-12-02',
  entries: [entry],
  hasMore: false,
};

test.beforeEach(async ({ page }) => {
  await page.route('**/api/auth/session', (route) =>
    route.fulfill({ json: { accessToken: 'synthetic' } })
  );
  await page.route(`${url}/clearance`, (route) =>
    route.fulfill({
      json: { loanStatus: 'Limited', outstandingLoans: 0, outstandingCustody: null },
    })
  );
  await page.route(`${url}/documents`, (route) => route.fulfill({ json: [] }));
  await page.route(corrections, (route) => route.fulfill({ json: [] }));
  await page.route(`${corrections}/impact?*`, (route) =>
    route.fulfill({ json: { ...impact, lastDay: new URL(route.request().url()).searchParams.get('lastDay') } })
  );
});

test('opens staff status before an exit has been recorded', async ({ page }) => {
  await page.route(`${url}?*`, (route) =>
    route.fulfill({ json: { ...book, lastWorkingDay: null, entries: [] } })
  );
  await page.goto('/');
  await expect(page.getByText('No service milestones have been recorded yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Open Staff Status' }).click({ timeout: 3000 });
  await expect(page.getByRole('dialog', { name: 'Change Status' })).toBeVisible();
});

test('records the last working day through status and reloads the checklist', async ({ page }) => {
  let exit = '';
  await page.route(`${url}?*`, (route) => route.fulfill({
    json: exit
      ? { ...book, staffStatus: 'Left', lastWorkingDay: exit, statusEffectiveDate: exit }
      : { ...book, lastWorkingDay: null, entries: [] },
  }));
  await page.route('**/api/employees/synthetic-staff/status-deactivation-check', (route) =>
    route.fulfill({ json: { canDeactivate: true, activeDirectReportCount: 0 } })
  );
  await page.route('**/api/employees/synthetic-staff/status', (route) => {
    const body = route.request().postDataJSON();
    expect(body.employeeStatusType).toBe(2);
    exit = body.effectiveDate;
    return route.fulfill({ json: {} });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open Staff Status' }).click();
  await page.getByRole('combobox', { name: 'Select Status' }).click();
  await page.getByRole('option', { name: 'Left' }).click();
  await expect(page.getByText('2 attendance days from 01/12/2026 to 02/12/2026', { exact: false })).toBeVisible();
  await page.getByLabel('Remarks').fill('Approved exit');
  await page.getByRole('button', { name: 'Update' }).click();
  await expect(page.getByText('Saved staff status · Left')).toBeVisible();
  await expect(page.getByText('Clearance checklist')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open Staff Status' })).toHaveCount(0);
});

const exited = { ...book, staffStatus: 'Retired', statusEffectiveDate: book.lastWorkingDay };
const clearance = {
  loanStatus: 'Restricted', outstandingLoans: null, outstandingCustody: null,
  equipmentReviewed: false, settlementReviewed: false,
};

test('shows pending reviews read-only without Edit', async ({ page }) => {
  await page.route(`${url}?*`, (route) => route.fulfill({ json: exited }));
  await page.route(`${url}/clearance`, (route) => route.fulfill({ json: clearance }));
  await page.goto('/?readOnly=1');
  await expect(page.getByText('Pending', { exact: true })).toHaveCount(2);
  await expect(page.getByText('Ask a Library administrator to verify returns.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Record|Correct/ })).toHaveCount(0);
});

[1440, 390].forEach((width) => {
  test(`adds a final settlement to payroll at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const terms = { leaveDays: 2, leaveComponentId: null, notice: 0, noticeDays: 0, noticeComponentId: null };
    const lines = [{ name: 'Laptop', amount: 500, isEarning: false, reason: 'Not returned', earningComponentId: null }];
    let settlement: Record<string, unknown> = {
      lastDay: book.lastWorkingDay, payMonth: '2026-12', paidAfterExitMonth: false, dailyRate: 1000,
      leaveDaysAvailable: 2, suggestedLeaveDays: 2, pendingLeaveDays: 0, leaveYearClosed: false,
      agreedNoticeDays: null, noticeGivenOn: null, noticeDaysShort: null, current: null, payroll: null, locked: [],
    };
    await page.route(`${url}?*`, (route) => route.fulfill({ json: exited }));
    await page.route('**/api/**/earning-options*', (route) => route.fulfill({ json: [] }));
    await page.route('**/api/employees/synthetic-staff/final-settlement', (route) => {
      if (route.request().method() === 'PUT') {
        expect(route.request().postDataJSON()).toEqual({ ...terms, lines, concurrencyStamp: null });
        settlement = {
          ...settlement,
          payroll: { netPay: 1500, blockingIssues: [] },
          current: {
            ...terms, lines, id: 's1', lastDay: book.lastWorkingDay, payMonth: '2026-12',
            leaveAmount: 2000, noticeAmount: 0, total: 1500, concurrencyStamp: 'v1',
          },
        };
      }
      return route.fulfill({ json: settlement });
    });
    await page.goto('/?payroll=1');
    await page.getByRole('button', { name: 'Prepare settlement' }).click();
    const dialog = page.getByRole('dialog', { name: 'Final Settlement' });
    await dialog.getByRole('button', { name: 'Add amount' }).click();
    await dialog.getByRole('combobox', { name: 'Type' }).click();
    await page.getByRole('option', { name: 'Recover from staff' }).click();
    await dialog.getByLabel('Name *').fill('Laptop');
    await dialog.getByLabel('Amount *').fill('500');
    await dialog.getByLabel('Reason *').fill('Not returned');
    await expect(dialog.getByRole('status')).toContainText('₹1,500');
    await expect(dialog.getByRole('button', { name: 'Add to payroll' })).toBeInViewport();
    await dialog.getByRole('button', { name: 'Add to payroll' }).click();
    await expect(page.getByText('Net pay for December 2026 with this settlement')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Remove' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
});

([[11, 'handover', 390], [12, 'settlement', 768]] as const).forEach(([type, action, width]) => {
  test(`records a separate ${action} review at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    let saved = false;
    await page.route(`${url}?*`, (route) => route.fulfill({ json: exited }));
    await page.route(`${url}/clearance`, (route) => route.fulfill({
      json: { ...clearance, equipmentReviewed: saved && type === 11, settlementReviewed: saved && type === 12 },
    }));
    await page.route(`${url}/milestones`, (route) => {
      const body = route.request().postDataJSON();
      expect(body).toMatchObject({ type, effectiveDate: book.today, paperReference: 'HR-1', historical: false });
      saved = true;
      return route.fulfill({ json: { ...entry, ...body } });
    });
    await page.goto('/');
    const review = page.getByRole('button', { name: `Record ${action} review` });
    await expect(review).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await review.click();
    const dialog = page.getByRole('dialog', { name: 'Record clearance review' });
    await expect(dialog.getByLabel('Effective date')).toHaveAttribute('min', book.lastWorkingDay);
    await expect(dialog.getByLabel('Historical record')).toBeDisabled();
    await dialog.getByLabel('School authority').fill('School administrator');
    await dialog.getByLabel('Summary').fill('Review checked');
    await dialog.getByLabel('Paper reference').fill('HR-1');
    await dialog.getByRole('button', { name: 'Record review' }).click();
    await expect(page.getByText('Reviewed', { exact: true })).toBeVisible();
    await expect(page.getByText('Pending', { exact: true })).toHaveCount(1);
    await expect(review).toHaveCount(0);
    await page.getByRole('button', { name: 'Correct', exact: true }).click();
    await expect(page.getByLabel('Agreed last working day')).toBeDisabled();
  });
});

[1440, 390].forEach((width) => {
  test(`requests a corrected exit date at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    let sent: Record<string, unknown> | undefined;
    await page.route(`${url}?*`, (route) => route.fulfill({ json: exited }));
    await page.route(corrections, (route) => {
      if (route.request().method() === 'POST') sent = route.request().postDataJSON();
      return route.fulfill({
        json: sent
          ? [{
              id: 'c1', type: 1, status: 1, previousLastDay: '2026-12-02', newLastDay: '2026-11-30',
              reason: sent.reason, requestedByMe: true, signInOff: false,
            }]
          : [],
      });
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'Correct exit date' }).click();
    const dialog = page.getByRole('dialog', { name: 'Correct Exit Date' });
    await dialog.getByRole('group', { name: 'Correct last working day *' }).click();
    await page.keyboard.type('30112026');
    await expect(dialog.getByText('November 2026 pay is locked up to 30/11/2026', { exact: false })).toBeVisible();
    await dialog.getByLabel('Reason *').fill('Wrong date entered');
    await dialog.screenshot({ path: test.info().outputPath(`exit-correction-${width}.png`) });
    await dialog.getByRole('button', { name: 'Send for approval' }).click();
    await expect(page.getByText('Change the last working day from 02/12/2026 to 30/11/2026', { exact: false })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Withdraw request' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Approve correction' })).toHaveCount(0);
    expect(sent).toEqual({ type: 1, lastDay: '2026-11-30', reason: 'Wrong date entered' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: test.info().outputPath(`exit-pending-${width}.png`), fullPage: true });
  });
});

test('only offers a standalone exit for a historical record', async ({ page }) => {
  await page.route(`${url}?*`, (route) =>
    route.fulfill({ json: { ...book, lastWorkingDay: null, entries: [] } })
  );
  await page.goto('/');
  await page.getByRole('button', { name: 'Record milestone' }).click();
  await page.getByRole('combobox', { name: 'Milestone' }).click();
  const choice = page.getByRole('option', { name: 'Finalized exit' });
  await expect(choice).toHaveCount(0, { timeout: 2000 });
  await page.keyboard.press('Escape');
  await page.getByLabel('Historical record').check();
  await page.getByRole('combobox', { name: 'Milestone' }).click();
  await choice.click();
  await page.getByLabel('Historical record').uncheck();
  await expect(page.getByRole('combobox', { name: 'Milestone' })).not.toContainText('Finalized exit');
});

test('keeps a recorded exit visible when the exit date differs and library scope is limited', async ({ page }) => {
  await page.route(`${url}?*`, (route) => route.fulfill({ json: { ...book, staffStatus: 'Left' } }));
  await page.route(`${url}/inspection?*`, (route) =>
    route.fulfill({ contentType: 'application/pdf', body: '%PDF-synthetic' })
  );
  await page.goto('/');
  await expect(page.getByText('Synthetic exit decision')).toBeVisible();
  await expect(page.getByText('Saved staff status · Left')).toBeVisible();
  await expect(page.getByText('Limited (0 outstanding)', { exact: false })).toBeVisible();
  await expect(page.getByText('Custody · Unavailable', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Inspection summary' }).click();
  await expect(page.getByText('Synthetic Staff · SB-104')).toBeVisible();
  await expect(page.getByText(/Includes 1 milestone from this part/)).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).click();
  expect((await download).suggestedFilename()).toBe('staff-service-summary.pdf');
});

test('records a paper-backed milestone and reloads the chronology on success', async ({ page }) => {
  let saved = false;
  await page.route(`${url}?*`, (route) =>
    route.fulfill({
      json: { ...book, entries: saved ? [entry] : [] },
    })
  );
  await page.route(`${url}/milestones`, async (route) => {
    const body = route.request().postDataJSON();
    expect(body.authority).toBe('School administrator');
    expect(body.paperReference).toBe('Paper book p. 10');
    saved = true;
    await route.fulfill({ json: entry });
  });
  await page.goto('/');
  await expect(page.getByText('No service milestones have been recorded yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Record milestone' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Effective date').fill('2026-12-02');
  await dialog.getByLabel('School authority').fill('School administrator');
  await dialog.getByLabel('Summary').fill('Synthetic exit decision');
  await dialog.getByLabel('Paper reference').fill('Paper book p. 10');
  await dialog.getByRole('button', { name: 'Record milestone' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('Paper reference · Paper book p. 10')).toBeVisible();
});

test('pages a long chronology while keeping the inspection part complete', async ({ page }) => {
  const entries = Array.from({ length: 26 }, (_, index) => ({
    ...entry,
    id: `milestone-${index + 1}`,
    summary: `Synthetic milestone ${index + 1}`,
  }));
  await page.route(`${url}?*`, (route) => route.fulfill({ json: { ...book, entries } }));
  await page.goto('/');

  await expect(page.getByRole('article')).toHaveCount(25);
  await expect(page.getByText('Milestones 1 to 25')).toBeVisible();
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(page.getByText('Synthetic milestone 26')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next page' })).toBeDisabled();

  await page.getByRole('button', { name: 'Inspection summary' }).click();
  await expect(page.getByText(/Includes 26 milestones from this part/)).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'close' }).click();
  await page.getByRole('button', { name: 'Previous page' }).click();
  await expect(page.getByText('Synthetic milestone 1', { exact: true })).toBeVisible();
});

test('protects a milestone draft on Cancel, Escape, and close', async ({ page }) => {
  await page.route(`${url}?*`, (route) => route.fulfill({ json: book }));
  await page.goto('/');
  const record = page.getByRole('button', { name: 'Record milestone' });
  await record.click();
  const form = page.getByRole('dialog', { name: 'Record service milestone' });
  const summary = form.getByLabel('Summary');
  const confirmation = page.getByRole('dialog', { name: 'Discard Unsaved Changes?' });
  await summary.fill('Unsaved appointment note');

  await form.getByRole('button', { name: 'Cancel' }).click();
  await expect(confirmation).toBeVisible({ timeout: 3000 });
  await confirmation.getByRole('button', { name: 'Keep editing' }).click();
  await expect(summary).toHaveValue('Unsaved appointment note');

  await page.keyboard.press('Escape');
  await expect(confirmation).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(confirmation).toHaveCount(0);
  await expect(summary).toHaveValue('Unsaved appointment note');

  await form.getByRole('button', { name: 'close' }).click();
  await confirmation.getByRole('button', { name: 'Discard changes' }).click();
  await expect(form).toHaveCount(0);
  await record.click();
  await expect(summary).toHaveValue('');
  await form.getByRole('button', { name: 'Cancel' }).click();
  await expect(form).toHaveCount(0);
});

test('keeps an unsaved appointment visible after a rejected request on mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(`${url}?*`, (route) =>
    route.fulfill({ json: { ...book, lastWorkingDay: null, entries: [] } })
  );
  await page.route(`${url}/milestones`, (route) =>
    route.fulfill({ status: 400, json: { detail: 'Recording is paused.' } })
  );
  await page.goto('/');
  await page.getByRole('button', { name: 'Record milestone' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Effective date').fill('2026-12-02');
  await dialog.getByLabel('Employment basis').fill('Fixed term');
  await dialog.getByLabel('School authority').fill('School administrator');
  await dialog.getByLabel('Summary').fill('Synthetic appointment');
  await dialog.getByRole('button', { name: 'Record milestone' }).click();
  await expect(dialog.getByText('Recording is paused.')).toBeVisible();
  await expect(dialog.getByLabel('Employment basis')).toHaveValue('Fixed term');
  await expect(dialog.getByLabel('Summary')).toHaveValue('Synthetic appointment');
});
