import type { Page } from '@playwright/test';
import type {
  ScheduleDetail,
  ScheduleInput,
  ScheduleScope,
  ScheduleSlot,
} from '../../src/redux/communication/schoolScheduleApi';

import { expect, test } from '@playwright/test';

type SaveRequest = {
  form: ScheduleInput;
  schedule: boolean;
  audienceVersion?: string;
  scope: ScheduleScope;
  occurrenceKey?: string;
};
const yearId = '00000000-0000-0000-0000-000000000026';
const roomId = '00000000-0000-0000-0000-000000000014';
const categoryId = '00000000-0000-0000-0000-000000000001';
const groupId = '00000000-0000-0000-0000-000000000002';
const studentId = '00000000-0000-0000-0000-000000000003';
const staffId = '00000000-0000-0000-0000-000000000004';
const fixture = '/e2e/fixtures/school-schedule/index.html';

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => console.error(error.message));
});

function firstDate(form: ScheduleInput): ScheduleSlot | null {
  if (!form.startLocal || !form.endLocal) return null;
  const start = form.startLocal.length === 10 ? `${form.startLocal}T00:00:00` : form.startLocal;
  const end = form.endLocal.length === 10 ? `${form.endLocal}T00:00:00` : form.endLocal;
  return { key: start.slice(0, 10), start: `${start}+05:30`, end: `${end}+05:30` };
}

function slots(form: ScheduleInput) {
  const first = firstDate(form);
  if (!first) return [];
  if (!form.repeat) return [first];
  return Array.from({ length: Math.min(form.repeat.count || 3, 10) }, (_, index) => {
    const shift = index * 7 * 86_400_000;
    return {
      key: new Date(Date.parse(first.key) + shift).toISOString().slice(0, 10),
      start: new Date(Date.parse(first.start) + shift).toISOString(),
      end: new Date(Date.parse(first.end) + shift).toISOString(),
    };
  });
}

async function workspace(page: Page) {
  const rows = new Map<string, ScheduleDetail>();
  const saved: SaveRequest[] = [];
  const responses: Array<{ response: string; guests?: number; entireSeries?: boolean }> = [];
  const cancellations: Array<{ scope: string }> = [];
  const pageQueries: URL[] = [];
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const fulfill = (json: unknown, status = 200) => route.fulfill({ json, status });
    if (path.endsWith('/manage-access')) return fulfill({ canManage: true });
    if (path.endsWith('/categories')) return fulfill([{ id: categoryId, name: 'School activity' }]);
    if (path.endsWith('/staff')) return fulfill([{ id: staffId, name: 'Anita Teacher' }]);
    if (path.endsWith('/audience/groups'))
      return fulfill({ items: [{ id: groupId, name: 'Staff invitees' }], totalCount: 1 });
    if (path.endsWith('/audience/students'))
      return fulfill({ items: [{ id: studentId, name: 'Sample Student' }], totalCount: 1 });
    if (path.includes('hierarchy')) return fulfill({ items: [] });
    if (path.includes('channels')) return fulfill([{ id: '3', name: 'InApp', label: 'In-App' }]);
    if (path.endsWith('/rooms'))
      return fulfill([{ id: roomId, name: 'Seminar Hall', status: 'available' }]);
    if (path.endsWith('/suggest'))
      return fulfill([
        {
          startLocal: '2027-01-04T11:30:00',
          endLocal: '2027-01-04T12:00:00',
          conflicts: 0,
          unknown: 0,
        },
      ]);
    if (path.endsWith('/preview')) {
      const form = route.request().postDataJSON() as ScheduleInput;
      if (!form.audienceMode && !form.people.length)
        return fulfill({ error: { message: 'Choose at least one eligible invitee.' } }, 400);
      return fulfill({
        recipients: 2,
        required: 1,
        optional: 1,
        audienceVersion: 'roster-reviewed',
        dates: slots(form),
        occurrenceCount: form.repeat?.endMode === 'Never' ? null : slots(form).length,
        warnings: [],
        conflicts: [],
      });
    }
    if (path.endsWith('/save')) {
      const input = route.request().postDataJSON() as SaveRequest;
      saved.push(input);
      const form = { ...input.form, version: `record-${saved.length}` };
      const detail: ScheduleDetail = {
        form,
        seriesForm: form,
        state: input.schedule ? 'Scheduled' : 'Draft',
        canManage: true,
        dates: slots(form),
        occurrence: firstDate(form),
        invitees: 2,
        myResponse: null,
        accepted: 0,
        tentative: 0,
        declined: 0,
        registered: 0,
        canRespond: input.schedule && form.responseMode !== 'CalendarOnly',
        resources: null,
        resourceFiles: [],
      };
      rows.set(form.id, detail);
      return fulfill(detail);
    }
    if (path === '/api/communication/schedules') {
      pageQueries.push(url);
      const status = url.searchParams.get('status') || 'All';
      const search = url.searchParams.get('search')?.toLowerCase() || '';
      const all = [...rows.values()];
      const counts: Record<string, number> = { All: all.length };
      all.forEach((item) => {
        counts[item.state] = (counts[item.state] ?? 0) + 1;
      });
      const items = all
        .filter(
          (item) =>
            (status === 'All' || item.state === status) &&
            item.form.title.toLowerCase().includes(search)
        )
        .map((item) => ({
          id: item.form.id,
          title: item.form.title,
          kind: item.form.kind,
          state: item.state,
          date: item.occurrence,
          recurring: Boolean(item.form.repeat),
          canManage: true,
          version: item.form.version,
          invitees: item.invitees,
          location: item.form.venue,
          timeZone: item.form.timeZone,
          allDay: item.form.allDay,
        }));
      return fulfill({ items, totalCount: items.length, counts });
    }
    const match = /^\/api\/communication\/schedules\/([^/]+)(?:\/(\w+))?$/.exec(path);
    const entry = match && rows.get(match[1]);
    if (match && entry) {
      if (match[2] === 'cancel') {
        cancellations.push(route.request().postDataJSON());
        if (entry.state === 'Draft') rows.delete(match[1]);
        else entry.state = 'Cancelled';
        return fulfill({});
      }
      if (match[2] === 'respond') {
        const response = route.request().postDataJSON();
        responses.push(response);
        entry.myResponse = response.response;
        return fulfill({});
      }
      if (match[2] === 'resources') {
        entry.resources = route.request().postDataJSON().text;
        return fulfill({});
      }
      const occurrence =
        entry.dates.find((date) => date.key === url.searchParams.get('occurrenceKey')) ??
        entry.occurrence;
      return fulfill({ ...entry, occurrence });
    }
    return fulfill({ items: [] });
  });
  await page.goto(fixture, { waitUntil: 'commit' });
  await expect(page.getByRole('button', { name: 'Meeting or event', exact: true })).toBeVisible({
    timeout: 90_000,
  });
  return { saved, responses, cancellations, pageQueries, rows };
}

async function pick(page: Page, label: string | RegExp, option: string | RegExp) {
  const name = typeof label === 'string' ? new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\s|$)`) : label;
  await page.getByRole('combobox', { name }).click();
  await page.getByRole('option', { name: option, exact: typeof option === 'string' }).click();
}

async function openForm(page: Page, kind: 'Meeting' | 'Event', title: string) {
  await page.getByRole('button', { name: 'Meeting or event', exact: true }).click();
  await expect(page.getByLabel('Title', { exact: true })).toHaveCount(0);
  await pick(page, /^Type/, new RegExp(`^${kind}$`));
  await page.getByLabel('Title', { exact: true }).fill(title);
  await pick(page, new RegExp(`^${kind} type`), 'School activity');
}

async function group(page: Page) {
  await page.getByRole('radio', { name: 'Custom Group' }).check();
  await page.getByRole('combobox', { name: 'Saved groups' }).click();
  await page.getByRole('option', { name: 'Staff invitees' }).click();
  await page.keyboard.press('Escape');
}

async function times(page: Page, start = '2027-01-04T10:00', end = '2027-01-04T10:30') {
  await page.getByLabel('Start', { exact: true }).fill(start);
  await page.getByLabel('End', { exact: true }).fill(end);
}

async function venue(page: Page) {
  await page.getByLabel('Venue', { exact: true }).fill('School hall');
}

async function schedule(page: Page) {
  await page.getByRole('button', { name: 'Review & schedule' }).click();
  const dialog = page.getByRole('dialog', { name: 'Review schedule' });
  await expect(dialog.getByText(/unique invitees/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Schedule', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Back', exact: true })).toBeVisible();
}

async function backToTable(page: Page, status: RegExp) {
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('tab', { name: status }).click();
}

test('01 staff briefing appears in the Announcements-style Scheduled tab', async ({ page }) => {
  const flow = await workspace(page);
  await expect(page.getByRole('tab', { name: /^Draft/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^(List|Calendar)$/ })).toHaveCount(0);
  await openForm(page, 'Meeting', 'Staff briefing');
  await page.getByRole('radio', { name: 'Auto Group' }).check();
  await page.getByRole('combobox', { name: 'Recipients' }).click();
  await page.getByRole('option', { name: 'Staff', exact: true }).click();
  await page.keyboard.press('Escape');
  await pick(page, 'Staff type', 'Teaching staff');
  await times(page);
  await venue(page);
  await schedule(page);
  expect(flow.saved[0].form.autoGroup).toMatchObject({ roles: ['Staff'], staffType: 'Teaching' });
  await backToTable(page, /^Scheduled/);
  await expect(page.getByText('Staff briefing', { exact: true })).toBeVisible();
});

test('02 online parent meeting validates join link and persists a draft', async ({ page }) => {
  const flow = await workspace(page);
  await openForm(page, 'Meeting', 'Parent–teacher appointment');
  await pick(page, 'Invite as', 'Parent or guardian');
  await page.getByRole('combobox', { name: 'Find people' }).fill('Sample');
  await page.getByRole('option', { name: 'Sample Student' }).click();
  await times(page);
  await pick(page, 'Location mode', 'Online');
  await page.getByRole('button', { name: 'Review & schedule' }).click();
  await expect(page.getByLabel('Online join link')).toHaveAttribute('aria-invalid', 'true');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await backToTable(page, /^Draft/);
  await expect(page.getByText('Parent–teacher appointment', { exact: true })).toBeVisible();
  expect(flow.saved[0]).toMatchObject({
    schedule: false,
    form: { locationMode: 'Online', people: [{ id: studentId, kind: 'Parents' }] },
  });
});

test('03 weekly hybrid meeting previews a finite series and edits one occurrence', async ({
  page,
}) => {
  const flow = await workspace(page);
  await openForm(page, 'Meeting', 'Weekly hybrid training');
  await group(page);
  await times(page);
  await venue(page);
  await pick(page, 'Location mode', 'Hybrid');
  await page.getByLabel('Online join link').fill('https://meet.example.test/training');
  await pick(page, 'Repeat', 'Weekly');
  await pick(page, 'Repeat ends', 'After a number of occurrences');
  await page.getByLabel('Occurrences', { exact: true }).fill('3');
  await schedule(page);
  expect(flow.saved[0].form.repeat).toMatchObject({ frequency: 'Weekly', days: [1], count: 3 });
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('combobox', { name: /^Repeat(?:\s|$)/ })).toHaveCount(0);
  await times(page, '2027-01-04T11:00', '2027-01-04T11:30');
  await page.getByRole('button', { name: 'Review changes' }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect.poll(() => flow.saved.length).toBe(2);
  expect(flow.saved[1]).toMatchObject({
    scope: 'Occurrence',
    occurrenceKey: '2027-01-04',
    form: { repeat: null },
  });
});

test('04 a fortnightly meeting keeps custom weekdays and optional audience', async ({ page }) => {
  const flow = await workspace(page);
  await openForm(page, 'Meeting', 'Fortnightly curriculum review');
  await group(page);
  await page.getByRole('checkbox', { name: 'Group attendance is optional' }).check();
  await times(page);
  await venue(page);
  await pick(page, 'Repeat', 'Custom');
  await page.getByLabel('Repeat every').fill('2');
  await page.getByRole('checkbox', { name: 'Wednesday' }).check();
  await pick(page, 'Repeat ends', 'No end date');
  await schedule(page);
  expect(flow.saved[0].form).toMatchObject({
    optionalGroup: true,
    groupIds: [groupId],
    repeat: { interval: 2, days: [1, 3], endMode: 'Never' },
  });
});

test('05 one-to-one staff meeting applies a scheduler suggestion and records RSVP', async ({
  page,
}) => {
  const flow = await workspace(page);
  await openForm(page, 'Meeting', 'Admission interview');
  await pick(page, 'Invite as', 'Staff');
  await page.getByRole('combobox', { name: 'Find people' }).fill('Anita');
  await page.getByRole('option', { name: 'Anita Teacher' }).click();
  await times(page);
  await venue(page);
  await page.getByRole('button', { name: 'Open Scheduler' }).click();
  await page.getByRole('button', { name: 'Use time' }).click();
  await pick(page, 'Response', 'RSVP');
  await schedule(page);
  expect(flow.saved[0].form).toMatchObject({
    startLocal: '2027-01-04T11:30',
    people: [{ id: staffId, kind: 'Staff' }],
    responseMode: 'Rsvp',
  });
  await page.getByRole('button', { name: 'Accept', exact: true }).click();
  await expect.poll(() => flow.responses[0]?.response).toBe('Accepted');
});

test('06 Annual Day registration submits one occurrence with guests', async ({ page }) => {
  const flow = await workspace(page);
  await openForm(page, 'Event', 'Annual Day');
  await group(page);
  await times(page);
  await venue(page);
  await pick(page, 'Response', 'Registration');
  await page.getByLabel('Capacity per occurrence').fill('200');
  await page.getByLabel('Registration closes this many minutes before start').fill('1440');
  await page.getByRole('checkbox', { name: 'Collect guest count' }).check();
  await page.getByLabel('Maximum guests per invitee').fill('2');
  await schedule(page);
  await page.getByLabel('Guests', { exact: true }).fill('2');
  await page.getByRole('button', { name: 'Register', exact: true }).click();
  expect(flow.saved[0].form).toMatchObject({
    responseMode: 'Registration',
    capacity: 200,
    maximumGuests: 2,
    registrationClosesMinutesBefore: 1440,
  });
  await expect.poll(() => flow.responses[0]).toMatchObject({ response: 'Registered', guests: 2 });
});

test('07 a multi-day sports event publishes date-only entries', async ({ page }) => {
  const flow = await workspace(page);
  await openForm(page, 'Event', 'Sports festival');
  await group(page);
  await page.getByRole('checkbox', { name: 'All day' }).check();
  await times(page, '2027-01-04', '2027-01-06');
  await venue(page);
  await schedule(page);
  expect(flow.saved[0].form).toMatchObject({
    allDay: true,
    startLocal: '2027-01-04T00:00:00',
    endLocal: '2027-01-06T00:00:00',
  });
  await backToTable(page, /^Scheduled/);
  await expect(page.getByText('Sports festival', { exact: true })).toBeVisible();
});

test('08 a monthly workshop supports last-day recurrence and a date cutoff', async ({ page }) => {
  const flow = await workspace(page);
  await openForm(page, 'Event', 'Monthly club workshop');
  await group(page);
  await times(page, '2027-01-31T10:00', '2027-01-31T10:30');
  await pick(page, 'Location mode', 'Online');
  await page.getByLabel('Online join link').fill('https://meet.example.test/workshop');
  await pick(page, 'Repeat', 'Custom');
  await pick(page, 'Frequency', 'Monthly');
  await pick(page, 'Repeat on', 'Last day of the month');
  await page.getByLabel('Last date').fill('2027-04-30');
  await schedule(page);
  expect(flow.saved[0].form.repeat).toMatchObject({
    monthPattern: 'LastDay',
    frequency: 'Monthly',
    endMode: 'OnDate',
    until: '2027-04-30T00:00:00',
  });
});

test('09 switching a draft to Event keeps the audience and clears the agenda', async ({ page }) => {
  const flow = await workspace(page);
  await openForm(page, 'Meeting', 'Teacher development day');
  await group(page);
  await times(page);
  await venue(page);
  await page.getByLabel('Agenda').fill('Review teaching plans');
  await pick(page, /^Type/, /^Event$/);
  await page.getByRole('button', { name: 'Change type', exact: true }).click();
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Teacher development day');
  await expect(page.getByLabel('Agenda')).toHaveCount(0);
  await pick(page, /^Event type/, 'School activity');
  await page.getByLabel('Programme and arrival information').fill('Arrive at 9 AM.');
  await schedule(page);
  expect(flow.saved[0].form).toMatchObject({
    kind: 'Event',
    agenda: '',
    programme: 'Arrive at 9 AM.',
    groupIds: [groupId],
  });
});

test('10 a recurring school fair can be cancelled from the shared table workflow', async ({
  page,
}) => {
  const flow = await workspace(page);
  await openForm(page, 'Event', 'School fair');
  await group(page);
  await times(page);
  await venue(page);
  await pick(page, 'Repeat', 'Weekly');
  await pick(page, 'Repeat ends', 'After a number of occurrences');
  await page.getByLabel('Occurrences', { exact: true }).fill('4');
  await schedule(page);
  await page.getByRole('button', { name: 'Cancel schedule' }).click();
  await pick(page, 'Apply to', 'This and following');
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await page.getByRole('tab', { name: /^Cancelled/ }).click();
  await expect(page.getByRole('row').filter({ hasText: 'School fair' })).toBeVisible();
  expect(flow.cancellations[0]).toMatchObject({ scope: 'Following' });
  expect(flow.pageQueries.some((query) => query.searchParams.get('status') === 'Cancelled')).toBe(
    true
  );
});
