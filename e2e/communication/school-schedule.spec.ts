import type { Page } from '@playwright/test';
import type {
  ScheduleDetail,
  ScheduleInput,
  ScheduleScope,
  ScheduleSlot,
  ScheduleState,
  ScheduleAttachment,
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
const boardId = '00000000-0000-0000-0000-000000000005';
const mediumId = '00000000-0000-0000-0000-000000000006';
const classId = '00000000-0000-0000-0000-000000000007';
const divisionId = '00000000-0000-0000-0000-000000000008';
const fixture = '/e2e/fixtures/school-schedule/index.html';
const testPhoto = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+kvFkAAAAASUVORK5CYII=',
  'base64'
);

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-16T07:00:30Z'));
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

async function workspace(
  page: Page,
  waitForRequest?: (path: string, url: URL) => Promise<void>,
  initialRows: ScheduleDetail[] = []
) {
  const rows = new Map(initialRows.map((item) => [item.form.id, item]));
  const saved: SaveRequest[] = [];
  const responses: Array<{ response: string; guests?: number; entireSeries?: boolean }> = [];
  const cancellations: Array<{ scope: string }> = [];
  const pageQueries: URL[] = [];
  const calendarQueries: URL[] = [];
  const detailQueries: URL[] = [];
  const cancelledOccurrences = new Set<string>();
  const uploaded: string[] = [];
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    await waitForRequest?.(path, url);
    const fulfill = (json: unknown, status = 200) => route.fulfill({ json, status });
    if (path.endsWith('/manage-access')) return fulfill({ canManage: true });
    if (path.endsWith('/categories')) return fulfill([{ id: categoryId, name: 'School activity' }]);
    if (path.endsWith('/staff')) return fulfill([{ id: staffId, name: 'Anita Teacher' }]);
    if (path.endsWith('/audience/groups'))
      return fulfill({ items: [{ id: groupId, name: 'Staff invitees' }], totalCount: 1 });
    if (path.endsWith('/audience/students'))
      return fulfill({ items: [{ id: studentId, name: 'Sample Student' }], totalCount: 1 });
    if (path.includes('hierarchy'))
      return fulfill({
        items: [
          {
            id: boardId,
            name: 'CBSE',
            educationMediums: [
              {
                id: mediumId,
                name: 'English',
                educationMediumStages: [
                  {
                    id: 'primary',
                    standards: [
                      {
                        id: classId,
                        name: 'Class 1',
                        divisions: [{ id: divisionId, name: 'A' }],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      });
    if (path.includes('channels')) return fulfill([{ id: '3', name: 'InApp', label: 'In-App' }]);
    if (path.endsWith('/rooms'))
      return fulfill([{ id: roomId, name: 'Seminar Hall', status: 'available' }]);
    if (path.endsWith('/files')) {
      const body = route.request().postDataBuffer()?.toString() ?? '';
      uploaded.push(body);
      return fulfill({
        id: crypto.randomUUID(),
        name: /filename="([^"]+)"/.exec(body)?.[1] ?? 'meeting-notes.pdf',
        size: 14,
        contentType: /Content-Type: ([^\r\n]+)/i.exec(body)?.[1] ?? 'application/pdf',
        token: 'file-grant',
      });
    }
    if (/\/schedules\/[^/]+\/files\/[^/]+$/.test(path)) {
      return route.fulfill({ body: testPhoto, contentType: 'image/png' });
    }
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
    if (path === '/api/communication/schedules/calendar') {
      calendarQueries.push(url);
      const from = Date.parse(url.searchParams.get('from') ?? '');
      const to = Date.parse(url.searchParams.get('to') ?? '');
      const status = url.searchParams.get('status') || 'All';
      const items = url.searchParams.get('divisionId')
        ? []
        : [...rows.values()].flatMap((item) =>
            item.dates
              .filter((date) => Date.parse(date.end) > from && Date.parse(date.start) < to)
              .map((date) => ({
                id: item.form.id,
                title: item.form.title,
                kind: item.form.kind,
                state: cancelledOccurrences.has(`${item.form.id}:${date.key}`)
                  ? 'Cancelled'
                  : item.state,
                date,
                recurring: Boolean(item.form.repeat),
                canManage: item.canManage,
                version: item.form.version,
                invitees: item.invitees,
                groupNames: item.form.groupIds.includes(groupId) ? ['Staff invitees'] : [],
                location: item.form.venue,
                timeZone: item.form.timeZone,
                allDay: item.form.allDay,
              }))
              .filter((item) => status === 'All' || item.state === status)
          );
      return fulfill(items);
    }
    if (path === '/api/communication/schedules') {
      pageQueries.push(url);
      const status = url.searchParams.get('status') || 'All';
      const search = url.searchParams.get('search')?.toLowerCase() || '';
      const division = url.searchParams.get('divisionId');
      const criteria = JSON.parse(url.searchParams.get('columnFilters') ?? '[]') as Array<{
        column: string;
        type: string;
        value: string;
      }>;
      const all = division
        ? []
        : [...rows.values()].filter((item) =>
            criteria.every(
              (filter) =>
                filter.column !== 'title' ||
                item.form.title.toLowerCase().includes(filter.value.toLowerCase())
            )
          );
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
          canManage: item.canManage,
          version: item.form.version,
          invitees: item.invitees,
          groupNames: item.form.groupIds.includes(groupId) ? ['Staff invitees'] : [],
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
        const cancellation = route.request().postDataJSON() as {
          scope: ScheduleScope;
          occurrenceKey?: string;
        };
        cancellations.push(cancellation);
        if (entry.state === 'Draft' || cancellation.scope === 'Series') entry.state = 'Cancelled';
        else {
          entry.dates
            .filter((date) =>
              cancellation.scope === 'Following'
                ? date.key >= (cancellation.occurrenceKey ?? '')
                : date.key === cancellation.occurrenceKey
            )
            .forEach((date) => cancelledOccurrences.add(`${entry.form.id}:${date.key}`));
        }
        return fulfill({});
      }
      if (match[2] === 'respond') {
        const response = route.request().postDataJSON();
        responses.push(response);
        entry.myResponse = response.response;
        return fulfill({});
      }
      if (match[2] === 'resources') {
        const input = route.request().postDataJSON() as {
          text: string;
          files: ScheduleAttachment[];
          occurrenceKey: string;
        };
        if (entry.occurrence?.key !== input.occurrenceKey) {
          return fulfill({ error: { message: 'Choose the completed occurrence.' } }, 400);
        }
        entry.resources = input.text;
        entry.resourceFiles = input.files;
        return fulfill({});
      }
      const occurrence =
        entry.dates.find((date) => date.key === url.searchParams.get('occurrenceKey')) ??
        entry.occurrence;
      detailQueries.push(url);
      return fulfill({
        ...entry,
        occurrence,
        state:
          occurrence && cancelledOccurrences.has(`${entry.form.id}:${occurrence.key}`)
            ? 'Cancelled'
            : entry.state,
      });
    }
    return fulfill({ items: [] });
  });
  await page.goto(fixture, { waitUntil: 'commit' });
  await expect(
    page.getByRole('banner').getByRole('button', { name: 'Add meeting/event', exact: true })
  ).toBeVisible({
    timeout: 90_000,
  });
  return {
    saved,
    responses,
    cancellations,
    pageQueries,
    calendarQueries,
    detailQueries,
    rows,
    uploaded,
  };
}

async function pick(page: Page, label: string | RegExp, option: string | RegExp) {
  const name =
    typeof label === 'string'
      ? new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\s|$)`)
      : label;
  await page.getByRole('combobox', { name }).click();
  await page.getByRole('option', { name: option, exact: typeof option === 'string' }).click();
}

async function openRepeat(page: Page, frequency: string) {
  await pick(page, /^Repeat$/, 'Repeat');
  await pick(page, 'Repeat frequency', frequency);
  await expect(page.getByRole('dialog', { name: 'Repeat Settings' })).toBeVisible();
}

async function saveRepeat(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Repeat Settings' });
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog).toBeHidden();
}

async function openForm(page: Page, kind: 'Meeting' | 'Event', title: string) {
  await page
    .getByRole('banner')
    .getByRole('button', { name: 'Add meeting/event', exact: true })
    .click();
  await expect(page.getByRole('textbox', { name: /^Title/ })).toHaveCount(0);
  await pick(page, /^Type/, new RegExp(`^${kind}$`));
  await page.getByRole('textbox', { name: /^Title/ }).fill(title);
  await pick(page, new RegExp(`^${kind} type`), 'School activity');
}

async function group(page: Page) {
  await page.getByRole('radio', { name: 'Custom Group' }).check();
  await page.getByRole('combobox', { name: 'Saved groups' }).click();
  await page.getByRole('option', { name: 'Staff invitees' }).click();
  await page.keyboard.press('Escape');
}

async function pickerDate(page: Page, label: string, localDate: string) {
  const [date, time] =
    localDate.includes(':') && !localDate.includes('T') ? ['', localDate] : localDate.split('T');
  const [year, month, day] = date.split('-');
  const field = page.getByRole('group', { name: new RegExp(`^${label}`) });
  const sections = date
    ? [
        ['Day', day],
        ['Month', month],
        ['Year', year],
      ]
    : [];
  if (time) {
    const [hours, minutes] = time.split(':');
    sections.push(['Hours', hours], ['Minutes', minutes]);
  }
  for (const [name, value] of sections) {
    const section = field.getByRole('spinbutton', { name, exact: true });
    await section.click();
    await page.keyboard.type(value);
    await expect(section).toHaveText(value);
  }
}

async function times(page: Page, start = '2027-01-04T10:00', end = '2027-01-04T10:30') {
  if (await page.getByRole('group', { name: /^Meeting date/ }).count()) {
    await pickerDate(page, 'Meeting date', start.slice(0, 10));
    await pickerDate(page, 'Start time', start.slice(11));
    await pickerDate(page, 'End time', end.slice(11));
  } else {
    await pickerDate(page, 'Start date and time', start);
    await pickerDate(page, 'End date and time', end);
  }
}

async function venue(page: Page) {
  await pick(page, /^Venue$/, 'Other venue');
  await page.getByRole('textbox', { name: /^Venue name/ }).fill('School hall');
}

async function schedule(page: Page, edit = false) {
  await page.getByRole('checkbox', { name: 'In-App' }).check();
  await page.getByRole('button', { name: edit ? 'Review changes' : 'Review & schedule' }).click();
  const dialog = page.getByRole('dialog', { name: edit ? 'Confirm Changes' : 'Review Schedule' });
  await expect(dialog.getByText(/unique invitees/)).toBeVisible();
  await expect(dialog.getByRole('table', { name: 'Occurrence dates and times' })).toBeVisible();
  await dialog
    .getByRole('button', { name: edit ? 'Save changes' : 'Schedule', exact: true })
    .click();
  await expect(page.getByRole('tab', { name: /^Scheduled/ })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  await expect(page.getByRole('button', { name: 'Close schedule details' })).toHaveCount(0);
}

async function backToTable(page: Page, status: RegExp) {
  await expect(page.getByRole('button', { name: 'Close schedule details' })).toHaveCount(0);
  await page.getByRole('tab', { name: status }).click();
}

test('01 staff briefing appears in the Announcements-style Scheduled tab', async ({ page }) => {
  const flow = await workspace(page);
  await expect(page.getByRole('tab', { name: /^Draft/ })).toBeVisible();
  await expect(page.getByRole('tab', { name: /^All\b/ })).toHaveCount(0);
  await expect(page.getByRole('tab', { name: /^Draft/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: 'List View' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  await expect(page.getByRole('tab', { name: 'Calendar View' })).toBeVisible();
  await openForm(page, 'Meeting', 'Staff briefing');
  await expect(page.getByRole('heading', { name: 'Add Event & Meeting' })).toBeVisible();
  await page.getByRole('button', { name: 'Review & schedule' }).click();
  await expect(page.getByText('Choose an audience mode.')).toHaveCSS('clip-path', 'inset(50%)');
  await expect(page.getByText('Select at least one delivery channel.')).toBeVisible();
  await page.getByRole('radio', { name: 'Auto Group' }).check();
  await page.getByRole('combobox', { name: 'Recipients' }).click();
  await page.getByRole('option', { name: 'Staff', exact: true }).click();
  await page.keyboard.press('Escape');
  await pick(page, 'Staff type', 'Teaching staff');
  await times(page);
  await page.getByRole('button', { name: /Choose time.*10:00/ }).click();
  await expect(
    page.getByRole('listbox', { name: /Select hours/i }).getByRole('option', { name: '10 hours' })
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await pick(page, /^Venue$/, 'Seminar Hall');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'meeting-notes.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\n%%EOF'),
  });
  await expect(page.getByText('meeting-notes.pdf', { exact: true })).toBeVisible();
  await schedule(page);
  expect(flow.uploaded[0]).toContain('%PDF-1.4');
  expect(flow.saved[0].form).toMatchObject({
    roomId,
    venue: 'Seminar Hall',
    attachments: [{ name: 'meeting-notes.pdf', token: 'file-grant' }],
  });
  expect(flow.saved[0].form.autoGroup).toMatchObject({ roles: ['Staff'], staffType: 'Teaching' });
  const row = page.getByRole('row', { name: 'View Staff briefing' });
  await expect(row.getByRole('button', { name: 'View Staff briefing' })).toHaveCount(0);
  await row.press('Enter');
  const details = page.getByRole('dialog', { name: 'Staff briefing' });
  await expect(details.getByText('Scheduled', { exact: true })).toBeVisible();
  await expect(details.getByRole('heading', { name: 'Date and Time' })).toBeVisible();
  const basic = details.locator('section').filter({
    has: page.getByRole('heading', { name: 'Basic Information', exact: true }),
  });
  await expect(basic.getByText('Invitees')).toBeVisible();
  await expect(basic.getByText('Seminar Hall')).toBeVisible();
  await expect(basic.getByText('Delivery channels')).toBeVisible();
  await expect(details.getByText('Time zone', { exact: true })).toHaveCount(0);
  for (const action of ['Print', 'Edit', 'Cancel schedule']) {
    await expect(details.getByRole('button', { name: action, exact: true })).toHaveCount(0);
  }
  await expect(details.getByRole('button', { name: 'Close', exact: true })).toHaveCount(0);
  await expect(
    details.getByRole('heading', { name: 'Responses and Calendar Options' })
  ).toHaveCount(0);
  await details.getByRole('button', { name: 'Close schedule details' }).click();
  await expect(row).toBeVisible();
  await expect(page.getByRole('button', { name: 'Filter Actions' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Filter Meeting or event', exact: true }).click();
  const filter = page.getByRole('dialog', { name: 'Filter Meeting or event' });
  await filter.getByRole('combobox', { name: /Filter Type/ }).click();
  await page.getByRole('option', { name: 'Contains', exact: true }).click();
  await filter.getByRole('textbox', { name: /^Meeting or event/ }).fill('Missing briefing');
  await filter.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(row).toHaveCount(0);
  const request = flow.pageQueries.at(-1)!.searchParams;
  expect(request.get('skipCount')).toBe('0');
  expect(JSON.parse(request.get('columnFilters')!)).toEqual([
    { column: 'title', type: 'contains', value: 'Missing briefing' },
  ]);
  await page.getByRole('button', { name: 'Clear (1)', exact: true }).click();
  await expect(row).toBeVisible();
  await pick(page, 'Board', 'CBSE');
  await pick(page, 'Medium', 'English');
  await pick(page, 'Class', 'Class 1');
  await pick(page, 'Division', 'A');
  await expect(page.getByText('Staff briefing', { exact: true })).toHaveCount(0);
  await expect.poll(() => flow.pageQueries.at(-1)?.searchParams.get('divisionId')).toBe(divisionId);
  expect(Object.fromEntries(flow.pageQueries.at(-1)!.searchParams)).toMatchObject({
    boardId,
    mediumId,
    classId,
    divisionId,
    skipCount: '0',
  });
  await pick(page, 'Board', 'All boards');
  await expect(page.getByText('Staff briefing', { exact: true })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Board' })).toHaveText('All boards');
  await expect(page.getByRole('combobox', { name: 'Division' })).toBeDisabled();
});

test('02 online parent meeting validates, saves a draft, and cancels with a silent refresh', async ({
  page,
}) => {
  const refresh = Promise.withResolvers<void>();
  let delayRefresh = false;
  const flow = await workspace(page, async (path) => {
    if (delayRefresh && path === '/api/communication/schedules') await refresh.promise;
  });
  await openForm(page, 'Meeting', 'Parent–teacher appointment');
  await page.getByRole('radio', { name: 'Auto Group' }).check();
  await page.getByRole('combobox', { name: 'Recipients' }).click();
  await page.getByRole('option', { name: /Parents/ }).click();
  await page.keyboard.press('Escape');
  await times(page);
  await pick(page, 'Location mode', 'Online');
  await page.getByRole('button', { name: 'Review & schedule' }).click();
  await expect(page.getByLabel('Online join link')).toHaveAttribute('aria-invalid', 'true');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await backToTable(page, /^Draft/);
  await expect(page.getByText('Parent–teacher appointment', { exact: true })).toBeVisible();
  expect(flow.saved[0]).toMatchObject({
    schedule: false,
    form: { locationMode: 'Online', audienceMode: 'AutoGroup', autoGroup: { roles: ['Parents'] } },
  });

  await page.getByRole('button', { name: 'Cancel draft Parent–teacher appointment' }).click();
  const dialog = page.getByRole('dialog', { name: 'Cancel Draft?' });
  await expect(dialog.getByRole('heading', { name: 'Draft Details' })).toHaveCount(0);
  await expect(dialog.getByText('Parent–teacher appointment', { exact: true })).toBeVisible();
  const table = page.getByRole('table', { name: 'Meetings and events table' });
  delayRefresh = true;
  try {
    await dialog.getByRole('button', { name: 'Cancel draft', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(table).toHaveAttribute('aria-busy', 'true');
    await expect(table.getByText('Parent–teacher appointment', { exact: true })).toBeVisible();
  } finally {
    refresh.resolve();
  }
  await expect(page.getByRole('tab', { name: 'Cancelled 1' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  await expect(table.getByText('Parent–teacher appointment', { exact: true })).toBeVisible();
  await expect(table.getByRole('cell', { name: 'Cancelled' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Draft 0' })).toBeVisible();
});

test('03 a saved weekly meeting opens review and saves edits to the series', async ({ page }) => {
  const flow = await workspace(page);
  await openForm(page, 'Meeting', 'Weekly training');
  await group(page);
  await times(page);
  await venue(page);
  await openRepeat(page, 'Weekly');
  await pick(page, 'Repeat ends', 'After a number of occurrences');
  await page.getByLabel(/^Occurrences/).fill('3');
  await saveRepeat(page);
  await schedule(page);
  expect(flow.saved[0].form.repeat).toMatchObject({ frequency: 'Weekly', days: [1], count: 3 });
  const stored = flow.rows.get(flow.saved[0].form.id)!;
  // The API returns null for the unused online link on in-person meetings.
  Object.assign(stored.form, { joinLink: null });
  await backToTable(page, /^Scheduled/);
  await page.getByRole('button', { name: 'Edit Weekly training', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Edit Meeting' })).toBeVisible();
  const title = page.getByRole('textbox', { name: /^Title/ });
  await expect(title).toHaveValue('Weekly training');
  await expect(page.getByRole('button', { name: 'Edit scope' })).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: /^Repeat frequency/ })).toHaveText('Weekly');
  await expect(page.getByLabel('Channel Format information')).toBeVisible();
  const formatPanel = page.locator('#schedule-channel-format');
  await expect(formatPanel.getByRole('group', { name: 'Attachments' })).toHaveCount(0);
  await formatPanel.getByRole('button', { name: 'Document' }).click();
  await expect(formatPanel.getByRole('region', { name: 'Recipient preview' })).toContainText(
    'View documents'
  );
  await expect(
    page.getByText('Personalize the title and message for each delivery channel.', { exact: true })
  ).toHaveCount(0);

  const review = page.getByRole('button', { name: 'Review changes' });
  await title.clear();
  await review.click();
  await expect(page.getByText('Check the highlighted fields and try again.')).toBeInViewport();
  await expect(title).toBeFocused();
  await title.fill('Updated weekly training');

  await page.route(
    '**/schedules/preview',
    (route) =>
      route.fulfill({ status: 400, json: { detail: 'The audience could not be reviewed.' } }),
    { times: 1 }
  );
  await review.click();
  await expect(page.getByText('The audience could not be reviewed.')).toBeInViewport();

  const finishPreview = Promise.withResolvers<void>();
  await page.route(
    '**/schedules/preview',
    async (route) => {
      await finishPreview.promise;
      await route.fallback();
    },
    { times: 1 }
  );
  const formCancel = page.getByRole('button', { name: 'Cancel', exact: true });
  try {
    await review.click();
    await expect(review).toBeDisabled();
    await expect(review.getByRole('progressbar')).toBeVisible();
    await expect(formCancel).toBeDisabled();
    const buttonGap = await review.evaluate((button) => {
      const cancelBounds = button.previousElementSibling!.getBoundingClientRect();
      return button.getBoundingClientRect().left - cancelBounds.right;
    });
    expect(buttonGap).toBeCloseTo(12);
  } finally {
    finishPreview.resolve();
  }

  const dialog = page.getByRole('dialog', { name: 'Confirm Changes' });
  const finishSave = Promise.withResolvers<void>();
  await page.route(
    '**/schedules/save',
    async (route) => {
      await finishSave.promise;
      await route.fallback();
    },
    { times: 1 }
  );
  try {
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    const saving = dialog.getByRole('button', { name: /Saving changes/ });
    await expect(saving).toBeDisabled();
    await expect(saving.getByRole('progressbar')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  } finally {
    finishSave.resolve();
  }
  await expect.poll(() => flow.saved.length).toBe(2);
  expect(flow.saved[1]).toMatchObject({
    scope: 'Series',
    form: {
      title: 'Updated weekly training',
      repeat: { frequency: 'Weekly', days: [1], count: 3 },
    },
  });
  expect(flow.saved[1].occurrenceKey).toBeUndefined();
});

test('04 a fortnightly meeting keeps multiple weekdays and the selected audience', async ({
  page,
}) => {
  const flow = await workspace(page);
  await openForm(page, 'Meeting', 'Fortnightly curriculum review');
  await group(page);
  await times(page);
  await venue(page);
  await openRepeat(page, 'Weekly');
  await page.getByLabel('Repeat every').fill('2');
  await page.getByRole('button', { name: 'Wednesday' }).click();
  await pick(page, 'Repeat ends', 'End of academic year');
  await saveRepeat(page);
  await schedule(page);
  expect(flow.saved[0].form).toMatchObject({
    groupIds: [groupId],
    repeat: { interval: 2, days: [1, 3], endMode: 'AcademicYear' },
  });
});

test('05 repeat settings can be saved, edited, and removed without the scheduler', async ({
  page,
}) => {
  const flow = await workspace(page);
  await openForm(page, 'Meeting', 'Admission interview');
  await group(page);
  await times(page);
  await venue(page);
  await expect(page.getByRole('button', { name: 'Open Scheduler' })).toHaveCount(0);
  await openRepeat(page, 'Daily');
  await pick(page, 'Repeat ends', 'After a number of occurrences');
  const dialog = page.getByRole('dialog', { name: 'Repeat Settings' });
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog.getByText('Enter the number of occurrences.')).toBeVisible();
  await dialog.getByLabel(/^Occurrences/).fill('3');
  await saveRepeat(page);
  await expect(page.getByText('Daily · 3 occurrences')).toBeVisible();

  await page.getByRole('button', { name: 'Edit repeat' }).click();
  await expect(dialog.getByLabel(/^Occurrences/)).toHaveValue('3');
  await dialog.getByLabel(/^Occurrences/).fill('4');
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Discard changes' }).click();
  await expect(page.getByText('Daily · 3 occurrences')).toBeVisible();

  await page.getByRole('button', { name: 'Edit repeat' }).click();
  await dialog.getByLabel(/^Occurrences/).fill('5');
  await saveRepeat(page);
  await expect(page.getByText('Daily · 5 occurrences')).toBeVisible();
  await pick(page, /^Repeat$/, 'Does not repeat');
  await expect(page.getByRole('combobox', { name: /^Repeat frequency/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Edit repeat' })).toHaveCount(0);
  await schedule(page);
  expect(flow.saved[0].form).toMatchObject({
    startLocal: '2027-01-04T10:00',
    groupIds: [groupId],
    repeat: null,
  });
});

test('06 Annual Day saves one event with its rich message and In-App channel', async ({ page }) => {
  const flow = await workspace(page);
  await openForm(page, 'Event', 'Annual Day');
  await group(page);
  await times(page, '2027-01-19T10:00', '2027-01-19T10:30');
  await venue(page);
  await expect(page.getByRole('combobox', { name: /^Repeat/ })).toHaveCount(0);
  await expect(page.getByRole('group', { name: /^Meeting date/ })).toHaveCount(0);
  await page.getByRole('textbox', { name: 'Description and programme' }).fill('Arrive early.');
  await page.getByRole('checkbox', { name: 'In-App' }).check();
  await page.getByRole('button', { name: 'Document' }).click();
  await expect(page.getByRole('region', { name: 'Recipient preview' })).toContainText(
    'View documents'
  );
  await page.getByRole('textbox', { name: 'Notification title' }).fill('Annual Day invitation');
  await expect(page.getByRole('region', { name: 'Recipient preview' })).toContainText(
    'Annual Day invitation'
  );
  await schedule(page);
  expect(flow.saved[0].form).toMatchObject({
    inboxFormat: {
      channel: 3,
      subject: 'Annual Day invitation',
      body: expect.stringContaining('{{document_link}}'),
    },
    repeat: null,
    description: '<p>Arrive early.</p>',
    channels: [3],
    responseMode: 'CalendarOnly',
  });
  const row = page.getByRole('row', { name: 'View Annual Day' });
  await expect(row.getByRole('cell', { name: 'Staff invitees' })).toBeVisible();
  await row.getByRole('button', { name: 'Edit Annual Day' }).click();
  await expect(page.getByRole('region', { name: 'Recipient preview' })).toContainText(
    'View documents'
  );
  const notificationTitle = page.getByRole('textbox', { name: 'Notification title' });
  await expect(notificationTitle).toHaveText('Annual Day invitation');
  await notificationTitle.press('ControlOrMeta+a');
  await page.keyboard.insertText('Updated Annual Day invitation');
  await expect(notificationTitle).toHaveText('Updated Annual Day invitation');
  await schedule(page, true);
  expect(flow.saved[1].form).toMatchObject({
    id: flow.saved[0].form.id,
    inboxFormat: { channel: 3, subject: 'Updated Annual Day invitation' },
  });
  await row.click();
  await expect(page.getByRole('dialog', { name: 'Annual Day' })).toContainText('Arrive early.');
});

test('07 a sports event saves attachments and shows photos uploaded after completion', async ({
  page,
}) => {
  const flow = await workspace(page);
  await openForm(page, 'Event', 'Sports festival');
  await group(page);
  await times(page, '2027-01-04T09:00', '2027-01-06T17:00');
  await venue(page);
  await page.locator('input[type="file"]').setInputFiles({
    name: 'programme.png',
    mimeType: 'image/png',
    buffer: testPhoto,
  });
  await page.getByRole('button', { name: 'Preview programme.png' }).click();
  await expect(page.getByRole('img', { name: 'programme.png' })).toBeVisible();
  await page.getByRole('button', { name: 'Close file preview' }).click();
  await schedule(page);
  expect(flow.saved[0].form).toMatchObject({
    allDay: false,
    startLocal: '2027-01-04T09:00',
    endLocal: '2027-01-06T17:00',
    attachments: [{ name: 'programme.png' }],
  });
  await backToTable(page, /^Scheduled/);
  const row = page.getByRole('row', { name: 'View Sports festival' });
  await expect(row).toBeVisible();
  await expect(row.getByRole('button', { name: /Upload event photos/ })).toHaveCount(0);

  const event = flow.rows.get(flow.saved[0].form.id)!;
  event.state = 'Completed';
  event.resources = 'Existing private notes';
  event.resourceFiles = [
    {
      id: crypto.randomUUID(),
      name: 'existing recap.pdf',
      size: 14,
      contentType: 'application/pdf',
      token: 'file-grant',
    },
  ];
  const meetingId = crypto.randomUUID();
  flow.rows.set(meetingId, {
    ...event,
    form: { ...event.form, id: meetingId, kind: 'Meeting', title: 'Completed staff meeting' },
    resourceFiles: [],
  });
  await backToTable(page, /^Completed/);
  await expect(page.getByRole('row', { name: 'View Completed staff meeting' })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Upload event photos Completed staff meeting' })
  ).toHaveCount(0);
  await row.getByRole('button', { name: 'Upload event photos Sports festival' }).click();
  const photos = page.getByRole('dialog', { name: 'Sports festival' });
  await expect(photos.getByText('Sports festival', { exact: true })).toHaveCount(1);
  await expect(photos.getByText('Event photos', { exact: true })).toHaveCount(0);
  await expect(photos.getByText(/Up to \d+ photos?\./)).toHaveCount(0);
  const input = photos.locator('input[type="file"]');
  await input.setInputFiles({
    name: 'not-a-photo.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4'),
  });
  await expect(photos.getByRole('alert')).toContainText('Choose PNG or JPG.');
  await input.setInputFiles([
    { name: 'team.png', mimeType: 'image/png', buffer: testPhoto },
    { name: 'awards.png', mimeType: 'image/png', buffer: testPhoto },
  ]);
  await expect(photos.getByRole('button', { name: 'Preview awards.png' })).toBeVisible();
  await photos.getByRole('button', { name: 'Save photos' }).click();
  await expect(photos).toBeHidden();
  expect(event.resources).toBe('Existing private notes');
  expect(event.resourceFiles.map((file) => file.name)).toEqual([
    'existing recap.pdf',
    'team.png',
    'awards.png',
  ]);

  await row.click();
  const details = page.getByRole('dialog', { name: 'Sports festival' });
  await expect(details.getByRole('heading', { name: 'Attachments', exact: true })).toBeVisible();
  await expect(details.getByRole('button', { name: 'Preview programme.png' })).toBeVisible();
  await expect(details.getByRole('button', { name: 'Preview existing recap.pdf' })).toBeVisible();
  await expect(details.getByRole('heading', { name: 'Event Photos', exact: true })).toBeVisible();
  await expect(details.getByText('Existing private notes')).toHaveCount(0);
  await expect(details.getByRole('heading', { name: /Follow-up/ })).toHaveCount(0);
  await expect(details.getByRole('button', { name: 'Remove team.png' })).toHaveCount(0);
  const downloaded = page.waitForEvent('download');
  await details.getByRole('button', { name: 'Download team.png' }).click();
  expect((await downloaded).suggestedFilename()).toBe('team.png');
  await details.getByRole('button', { name: 'Preview awards.png' }).click();
  await expect(page.getByRole('img', { name: 'awards.png' })).toHaveAttribute('src', /^blob:/);
});

test('08 a monthly workshop supports last-day recurrence and a date cutoff', async ({ page }) => {
  const flow = await workspace(page);
  await openForm(page, 'Meeting', 'Monthly club workshop');
  await group(page);
  await times(page, '2027-01-31T10:00', '2027-01-31T10:30');
  await pick(page, 'Location mode', 'Online');
  await page.getByLabel('Online join link').fill('https://meet.example.test/workshop');
  await openRepeat(page, 'Custom');
  await pick(page, 'Frequency', 'Monthly');
  await pick(page, 'Repeat on', 'Last day of the month');
  await pick(page, 'Repeat ends', 'On a date');
  await pickerDate(page, 'Last date', '2027-03-31');
  await saveRepeat(page);
  await schedule(page);
  expect(flow.saved[0].form.repeat).toMatchObject({
    monthPattern: 'LastDay',
    frequency: 'Monthly',
    endMode: 'OnDate',
    until: '2027-03-31T00:00:00',
  });
});

test('schedule review keeps the actions reachable for a long series with a conflict', async ({
  page,
}) => {
  const flow = await workspace(page);
  await page.setViewportSize({ width: 390, height: 800 });
  await page.route('**/schedules/preview', (route) =>
    route.fulfill({
      json: {
        recipients: 27,
        required: 27,
        optional: 0,
        audienceVersion: 'roster-reviewed',
        dates: Array.from({ length: 40 }, (_, index) => {
          const date = new Date(Date.UTC(2027, 0, 4 + index)).toISOString().slice(0, 10);
          return { key: date, start: `${date}T10:00:00+05:30`, end: `${date}T10:30:00+05:30` };
        }),
        occurrenceCount: 87,
        warnings: [],
        conflicts: ['School hall is already booked.'],
      },
    })
  );
  await openForm(page, 'Meeting', 'Daily staff check-in');
  await group(page);
  await times(page);
  await venue(page);
  await openRepeat(page, 'Daily');
  await saveRepeat(page);
  await page.getByRole('checkbox', { name: 'In-App' }).check();
  await page.getByRole('button', { name: 'Review & schedule' }).click();

  const dialog = page.getByRole('dialog', { name: 'Review Schedule' });
  await expect(dialog.getByText('School hall is already booked.')).toBeVisible();
  await expect(dialog.getByText('Showing the first 40 of 87 occurrences.')).toBeVisible();
  const confirm = dialog.getByRole('button', { name: 'Schedule', exact: true });
  await expect(confirm).toBeDisabled();
  await expect(confirm).toBeInViewport();
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('textbox', { name: /^Title/ })).toHaveValue('Daily staff check-in');
  expect(flow.saved).toHaveLength(0);
});

test('09 switching a draft to Event keeps its audience and message', async ({ page }) => {
  const flow = await workspace(page);
  await openForm(page, 'Meeting', 'Teacher development day');
  await group(page);
  await times(page);
  await venue(page);
  await page.getByRole('textbox', { name: 'Description and agenda' }).fill('Review teaching plans');
  await pick(page, /^Type/, /^Event$/);
  await page.getByRole('button', { name: 'Change type', exact: true }).click();
  await expect(page.getByRole('textbox', { name: /^Title/ })).toHaveValue(
    'Teacher development day'
  );
  await expect(page.getByRole('textbox', { name: 'Description and programme' })).toHaveText(
    'Review teaching plans'
  );
  await pick(page, /^Event type/, 'School activity');
  await schedule(page);
  expect(flow.saved[0].form).toMatchObject({
    kind: 'Event',
    agenda: '',
    description: '<p>Review teaching plans</p>',
    programme: '',
    groupIds: [groupId],
  });
});

test('10 a recurring school fair can be cancelled from the shared table workflow', async ({
  page,
}) => {
  const deletion = Promise.withResolvers<void>();
  const flow = await workspace(page, async (path) => {
    if (path.endsWith('/cancel')) await deletion.promise;
  });
  await openForm(page, 'Meeting', 'School fair planning');
  await group(page);
  await times(page);
  await venue(page);
  await openRepeat(page, 'Weekly');
  await pick(page, 'Repeat ends', 'After a number of occurrences');
  await page.getByLabel(/^Occurrences/).fill('4');
  await saveRepeat(page);
  await schedule(page);
  await backToTable(page, /^Scheduled/);
  await page
    .getByRole('button', { name: 'Cancel schedule School fair planning', exact: true })
    .click();
  await pick(page, 'Apply to', 'Entire series');
  const dialog = page.getByRole('dialog', { name: 'Cancel Schedule?' });
  await expect(dialog.getByRole('heading', { name: 'Cancellation Details' })).toHaveCount(0);
  await expect(dialog.getByText('School fair planning', { exact: true })).toBeVisible();
  try {
    await dialog.getByRole('button', { name: 'Cancel schedule', exact: true }).click();
    await expect(dialog.getByRole('button', { name: 'Cancelling…' })).toBeDisabled();
    await expect(dialog.getByRole('progressbar')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Cancel', exact: true })).toBeDisabled();
    await expect(dialog.getByRole('button', { name: 'Close cancellation dialog' })).toBeDisabled();
  } finally {
    deletion.resolve();
  }
  await expect(page.getByRole('tab', { name: /^Cancelled/ })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  await expect(page.getByRole('row').filter({ hasText: 'School fair' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Actions', exact: true })).toHaveCount(0);
  expect(flow.cancellations[0]).toMatchObject({ scope: 'Series' });
  expect(flow.pageQueries.some((query) => query.searchParams.get('status') === 'Cancelled')).toBe(
    true
  );
});

test('calendar edits the series, displays every occurrence, and cancels the selected occurrence', async ({
  page,
}) => {
  const form: ScheduleInput = {
    id: '00000000-0000-0000-0000-000000000041',
    academicYearId: yearId,
    version: 'calendar-v1',
    kind: 'Meeting',
    title: 'Weekly staff coordination',
    category: categoryId,
    audienceMode: 'CustomGroup',
    groupIds: [groupId],
    people: [],
    coOrganizerIds: [],
    optionalGroup: false,
    startLocal: '2026-12-20T09:00',
    endLocal: '2026-12-20T10:00',
    timeZone: 'Asia/Kolkata',
    allDay: false,
    repeat: {
      frequency: 'Weekly',
      interval: 1,
      days: [0],
      monthPattern: 'Date',
      ordinal: 1,
      weekday: 0,
      endMode: 'After',
      count: 3,
    },
    locationMode: 'InPerson',
    venue: 'Seminar Hall',
    joinLink: '',
    description: '',
    agenda: '',
    programme: '',
    responseMode: 'CalendarOnly',
    collectGuests: false,
    showAs: 'Busy',
    private: false,
    reminders: [],
    channels: [],
    attachments: [],
  };
  const record = (
    input: ScheduleInput,
    state: ScheduleState,
    canManage = true
  ): ScheduleDetail => ({
    form: input,
    seriesForm: input,
    state,
    canManage,
    dates: slots(input),
    occurrence: firstDate(input),
    invitees: 2,
    myResponse: null,
    accepted: 0,
    tentative: 0,
    declined: 0,
    registered: 0,
    canRespond: false,
    resources: null,
    resourceFiles: [],
  });
  const completed = record(
    {
      ...form,
      id: '00000000-0000-0000-0000-000000000042',
      title: 'Annual sports day',
      kind: 'Event',
      startLocal: '2026-12-09T09:00',
      endLocal: '2026-12-09T10:00',
      repeat: null,
    },
    'Completed',
    false
  );
  const draft = record(
    {
      ...form,
      id: '00000000-0000-0000-0000-000000000043',
      title: 'Workshop draft',
      kind: 'Event',
      startLocal: '2026-12-22T09:00',
      endLocal: '2026-12-22T10:00',
      repeat: null,
    },
    'Draft'
  );
  const initialCalendarLoad = Promise.withResolvers<void>();
  const flow = await workspace(
    page,
    async (path) => {
      if (path === '/api/communication/schedules/calendar') await initialCalendarLoad.promise;
    },
    [record({ ...form, channels: [3] }, 'Scheduled'), completed, draft]
  );
  const listView = page.getByRole('tab', { name: 'List View' });
  const calendarView = page.getByRole('tab', { name: 'Calendar View' });
  await expect(listView).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('tab', { name: /^Completed/ }).click();
  const completedRow = page.getByRole('row', { name: `View ${completed.form.title}` });
  await expect(completedRow.getByText('09/12/2026 9:00 am', { exact: true })).toBeVisible();
  await expect(completedRow.getByText('09/12/2026 10:00 am', { exact: true })).toBeVisible();
  await calendarView.click();
  await expect(page.getByRole('tab', { name: /^All\b/ })).toHaveAttribute('aria-selected', 'true');
  try {
    await expect(page.getByRole('status', { name: 'Loading calendar events' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Next month' })).toBeVisible();
    await expect(page.getByRole('progressbar')).toHaveCount(0);
  } finally {
    initialCalendarLoad.resolve();
  }
  const day = (date: string) => page.locator(`.fc-daygrid-day[data-date="${date}"]`);
  await expect(day('2026-12-20')).toContainText(form.title);
  await expect(day('2026-12-27')).toContainText(form.title);
  await expect(day('2026-12-09')).toContainText(completed.form.title);
  await expect(day('2026-12-22')).toContainText(draft.form.title);
  await expect(
    day('2026-12-09').getByRole('button', { name: /^Edit|^Cancel schedule/ })
  ).toHaveCount(0);
  await expect(
    day('2026-12-22').getByRole('button', { name: 'Cancel draft Workshop draft' })
  ).toBeVisible();
  await expect.poll(() => flow.calendarQueries.at(-1)?.searchParams.get('status')).toBe('All');
  expect(flow.calendarQueries[0].searchParams.get('academicYearId')).toBe(yearId);
  const firstRange = flow.calendarQueries[0].searchParams;
  expect(
    Date.parse(firstRange.get('to')!) - Date.parse(firstRange.get('from')!)
  ).toBeLessThanOrEqual(93 * 86_400_000);

  await day('2026-12-27')
    .getByLabel(/^View Weekly staff coordination/)
    .click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect
    .poll(() => flow.detailQueries.at(-1)?.searchParams.get('occurrenceKey'))
    .toBe('2026-12-27');
  const calendarDetails = page.getByRole('dialog', { name: form.title });
  await expect(calendarDetails).toBeVisible();
  await expect(
    calendarDetails.getByRole('button', { name: /^Edit|^Cancel schedule/ })
  ).toHaveCount(0);
  await expect(calendarDetails.getByRole('button', { name: 'Close', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Close schedule details' }).click();

  await day('2026-12-27').getByRole('button', { name: 'Edit Weekly staff coordination' }).click();
  await expect(page.getByRole('heading', { name: 'Edit Meeting' })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Edit recurring schedule' })).toHaveCount(0);
  const titleField = page.getByRole('textbox', { name: /^Title/ });
  await expect(titleField).toHaveValue(form.title);
  await expect.poll(() => flow.detailQueries.at(-1)?.searchParams.get('occurrenceKey')).toBeNull();
  const updatedTitle = 'Updated staff coordination';
  await titleField.fill(updatedTitle);
  await page.getByRole('button', { name: 'Review changes' }).click();
  await page
    .getByRole('dialog', { name: 'Confirm Changes' })
    .getByRole('button', { name: 'Save changes', exact: true })
    .click();
  await expect.poll(() => flow.saved.at(-1)?.scope).toBe('Series');
  expect(flow.saved.at(-1)?.occurrenceKey).toBeUndefined();
  await expect(calendarView).toHaveAttribute('aria-selected', 'true');
  await expect(day('2026-12-20')).toContainText(updatedTitle);
  await expect(day('2026-12-27')).toContainText(updatedTitle);

  await day('2026-12-27')
    .getByRole('button', { name: `Cancel schedule ${updatedTitle}` })
    .click();
  const cancellation = page.getByRole('dialog', { name: 'Cancel Schedule?' });
  await expect(cancellation).toBeVisible();
  await expect(cancellation.getByRole('combobox', { name: 'Apply to' })).toHaveText(
    /This occurrence/
  );
  await cancellation.getByRole('button', { name: 'Cancel schedule', exact: true }).click();
  await expect
    .poll(() => flow.cancellations.at(-1))
    .toMatchObject({ scope: 'Occurrence', occurrenceKey: '2026-12-27' });
  await expect(
    day('2026-12-27').getByRole('button', { name: `Cancel schedule ${updatedTitle}` })
  ).toHaveCount(0);
  await expect(
    day('2026-12-20').getByRole('button', { name: `Cancel schedule ${updatedTitle}` })
  ).toBeVisible();
  await page.getByRole('button', { name: 'Next month' }).click();
  await expect(day('2027-01-03')).toContainText(updatedTitle);

  await pick(page, 'Board', 'CBSE');
  await pick(page, 'Medium', 'English');
  await pick(page, 'Class', 'Class 1');
  await pick(page, 'Division', 'A');
  await expect
    .poll(() => flow.calendarQueries.at(-1)?.searchParams.get('divisionId'))
    .toBe(divisionId);
  await expect(page.getByLabel(`View ${updatedTitle}`, { exact: false })).toHaveCount(0);
  await listView.click();
  await expect(page.getByRole('tab', { name: /^Completed/ })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  await expect.poll(() => flow.pageQueries.at(-1)?.searchParams.get('divisionId')).toBe(divisionId);
});

test('calendar fullscreen preserves the selected date, view and filters without an empty alert', async ({
  page,
}) => {
  const flow = await workspace(page);
  await page.getByRole('tab', { name: 'Calendar View' }).click();
  await expect(page.getByRole('tab', { name: 'All 0' })).toBeVisible();
  await expect(page.getByText('No meetings or events in this date range.')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add meeting/event' })).toHaveCount(1);

  await pick(page, 'Board', 'CBSE');
  await page.getByRole('tab', { name: 'Scheduled 0' }).click();
  await page.getByRole('button', { name: 'Next month' }).click();
  const date = page.getByRole('button', { name: 'Choose date, January 2027' });
  await expect(date).toBeVisible();

  const expand = page.getByRole('button', { name: 'Full screen', exact: true });
  await expand.click();
  const fullscreen = page.getByRole('dialog', { name: 'Meetings & Events Calendar' });
  await expect(fullscreen).toBeVisible();
  await expect(fullscreen.getByRole('button', { name: 'Choose date, January 2027' })).toBeVisible();
  await expect(fullscreen.getByRole('tab', { name: 'Scheduled 0' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  await expect(fullscreen.getByRole('button', { name: 'Month', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await expect(page.locator('.fc')).toHaveCount(1);

  await fullscreen.getByRole('button', { name: 'Week', exact: true }).click();
  const dateControl = fullscreen.getByRole('button', { name: /^Choose date,/ });
  await expect(dateControl).toHaveAttribute('aria-label', /[–-]/);
  const previousHeading = await dateControl.getAttribute('aria-label');
  await fullscreen.getByRole('button', { name: 'Next week' }).click();
  await expect(dateControl).not.toHaveAttribute('aria-label', previousHeading!);
  const heading = await dateControl.getAttribute('aria-label');
  await page.keyboard.press('Escape');
  await expect(fullscreen).toBeHidden();
  await expect(page.getByRole('button', { name: heading! })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Week', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await expect(expand).toBeFocused();
  await expect(page.getByRole('tab', { name: 'Scheduled 0' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  await expect(page.getByRole('combobox', { name: 'Board' })).toHaveText('CBSE');
  await expect.poll(() => flow.calendarQueries.at(-1)?.searchParams.get('boardId')).toBe(boardId);

  await expand.click();
  await fullscreen.getByRole('button', { name: 'Exit full screen' }).click();
  await expect(fullscreen).toBeHidden();
  await expect(page.getByRole('button', { name: heading! })).toBeVisible();
});

test('cancellation confirms seeded schedules without a section and preserves the requested scope', async ({
  page,
}) => {
  const form: ScheduleInput = {
    id: '00000000-0000-0000-0000-000000000044',
    academicYearId: yearId,
    version: 'cancel-v1',
    kind: 'Meeting',
    title: 'Weekly planning',
    category: categoryId,
    audienceMode: 'CustomGroup',
    groupIds: [groupId],
    people: [],
    coOrganizerIds: [],
    optionalGroup: false,
    startLocal: '2026-12-20T09:00',
    endLocal: '2026-12-20T10:00',
    timeZone: 'Asia/Kolkata',
    allDay: false,
    repeat: {
      frequency: 'Weekly',
      interval: 1,
      days: [0],
      monthPattern: 'Date',
      ordinal: 1,
      weekday: 0,
      endMode: 'After',
      count: 3,
    },
    locationMode: 'InPerson',
    venue: 'Seminar Hall',
    joinLink: '',
    description: '',
    agenda: '',
    programme: '',
    responseMode: 'CalendarOnly',
    collectGuests: false,
    showAs: 'Busy',
    private: false,
    reminders: [],
    channels: [],
    attachments: [],
  };
  const record: ScheduleDetail = {
    form,
    seriesForm: form,
    state: 'Scheduled',
    canManage: true,
    dates: slots(form),
    occurrence: firstDate(form),
    invitees: 2,
    myResponse: null,
    accepted: 0,
    tentative: 0,
    declined: 0,
    registered: 0,
    canRespond: false,
    resources: null,
    resourceFiles: [],
  };
  const draftForm = {
    ...form,
    id: '00000000-0000-0000-0000-000000000045',
    title: 'Planning draft',
    repeat: null,
  };
  const draft: ScheduleDetail = {
    ...record,
    form: draftForm,
    seriesForm: draftForm,
    state: 'Draft',
    dates: slots(draftForm),
    occurrence: firstDate(draftForm),
  };
  const flow = await workspace(page, undefined, [record, draft]);

  await page.getByRole('button', { name: 'Cancel draft Planning draft' }).click();
  const draftDialog = page.getByRole('dialog', { name: 'Cancel Draft?' });
  await expect(draftDialog.getByText(draftForm.title, { exact: true })).toBeVisible();
  await expect(draftDialog.getByRole('heading', { name: 'Draft Details' })).toHaveCount(0);
  await draftDialog.getByRole('button', { name: 'Cancel draft', exact: true }).click();
  await expect(draftDialog).toBeHidden();
  await expect(page.getByRole('tab', { name: 'Cancelled 1' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  await expect(page.getByRole('row', { name: `View ${draftForm.title}` })).toBeVisible();
  expect(flow.cancellations[0]).toMatchObject({ version: form.version, scope: 'Series' });

  await page.getByRole('tab', { name: 'Calendar View' }).click();
  await expect(page.getByRole('tab', { name: 'Scheduled 3' })).toBeVisible();
  await expect(
    page
      .locator('.fc-daygrid-day[data-date="2026-12-27"]')
      .getByRole('button', { name: 'Cancel schedule Weekly planning' })
  ).toBeVisible();
  await page.getByRole('button', { name: 'Full screen', exact: true }).click();
  const fullscreen = page.getByRole('dialog', { name: 'Meetings & Events Calendar' });
  await expect(fullscreen).toBeVisible();
  const occurrence = fullscreen.locator('.fc-daygrid-day[data-date="2026-12-27"]');
  await occurrence.getByRole('button', { name: 'Cancel schedule Weekly planning' }).click();
  const dialog = page.getByRole('dialog', { name: 'Cancel Schedule?' });
  await expect(dialog.getByText(form.title, { exact: true })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Cancellation Details' })).toHaveCount(0);
  await expect(dialog.getByRole('combobox', { name: 'Apply to' })).toHaveText(/This occurrence/);
  await dialog.getByRole('button', { name: 'Cancel schedule', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(fullscreen).toBeVisible();
  await expect.poll(() => flow.cancellations.at(-1)).toMatchObject({
    version: form.version,
    scope: 'Occurrence',
    occurrenceKey: '2026-12-27',
  });
  await expect(occurrence.getByRole('button', { name: 'Cancel schedule Weekly planning' })).toHaveCount(
    0
  );
});

test('status tabs keep the newest counts when returning to a cached tab', async ({ page }) => {
  const refresh = Promise.withResolvers<void>();
  let delayScheduled = false;
  const flow = await workspace(page, async (path, url) => {
    if (
      delayScheduled &&
      path === '/api/communication/schedules' &&
      url.searchParams.get('status') === 'Scheduled'
    ) {
      await refresh.promise;
    }
  });
  await openForm(page, 'Meeting', 'Status timeline');
  await group(page);
  await times(page);
  await venue(page);
  await schedule(page);
  const saved = flow.rows.get(flow.saved[0].form.id)!;
  await expect(page.getByRole('tab', { name: 'Scheduled 1' })).toBeVisible();

  await page.clock.setFixedTime(new Date('2026-12-16T07:01:30Z'));
  saved.state = 'Ongoing';
  await page.getByRole('tab', { name: /^Ongoing/ }).click();
  await expect(page.getByRole('row', { name: 'View Status timeline' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Ongoing 1' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Actions' })).toHaveCount(0);

  delayScheduled = true;
  await page.getByRole('tab', { name: /^Scheduled/ }).click();
  await expect(page.getByRole('tab', { name: 'Ongoing 1' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Scheduled 0' })).toBeVisible();
  refresh.resolve();
  await expect(page.getByRole('row', { name: 'View Status timeline' })).toHaveCount(0);

  saved.state = 'Completed';
  await page.getByRole('tab', { name: /^Completed/ }).click();
  await expect(page.getByRole('tab', { name: 'Completed 1' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Ongoing 0' })).toBeVisible();
});

test('start, end and repeat date are bounded by the global academic year', async ({ page }) => {
  const flow = await workspace(page);
  await openForm(page, 'Meeting', 'Academic year date limits');
  await times(page, '2026-12-17T10:00', '2026-12-17T10:30');
  await openRepeat(page, 'Monthly');
  await pick(page, 'Repeat ends', 'On a date');
  await pickerDate(page, 'Last date', '2027-03-31');
  await saveRepeat(page);

  for (const field of ['Meeting date', 'Last date']) {
    if (field === 'Last date') await page.getByRole('button', { name: 'Edit repeat' }).click();
    const input = page.getByRole('group', { name: new RegExp(`^${field}\\b`) });
    await input
      .locator('..')
      .getByRole('button', { name: /choose date/i })
      .click();
    await page.getByRole('button', { name: /switch to year view/i }).click();
    await expect(page.getByRole('radio', { name: '2026', exact: true })).toBeVisible();
    await expect(page.getByRole('radio', { name: '2027', exact: true })).toBeVisible();
    await expect(page.getByRole('radio', { name: '2025', exact: true })).toHaveCount(0);
    await expect(page.getByRole('radio', { name: '2028', exact: true })).toHaveCount(0);
    await page.keyboard.press('Escape');
  }

  await page.getByRole('button', { name: 'Close repeat settings' }).click();
  await pickerDate(page, 'Meeting date', '2026-03-31');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText(/within the academic year/).first()).toBeVisible();
  expect(flow.saved).toHaveLength(0);
});

test('past meeting dates and same-day start times cannot be saved', async ({ page }) => {
  const flow = await workspace(page);
  await openForm(page, 'Meeting', 'Future timing only');
  await expect(page.getByRole('group', { name: /^End date/ })).toHaveCount(0);
  await openRepeat(page, 'Monthly');
  await pick(page, 'Repeat ends', 'On a date');
  await pickerDate(page, 'Last date', '2026-12-15');
  await expect(page.getByText('Choose an available future date or time.')).toBeVisible();
  await pickerDate(page, 'Last date', '2027-03-01');
  await saveRepeat(page);
  await times(page, '2026-12-16T12:30', '2026-12-16T13:00');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText('Choose a start time in the future.', { exact: true })).toBeVisible();
  expect(flow.saved).toHaveLength(0);

  await pickerDate(page, 'Meeting date', '2026-12-15');
  await expect(page.getByRole('group', { name: 'Meeting date' })).toBeVisible();
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText('Choose a meeting date in the future.')).toBeVisible();
  expect(flow.saved).toHaveLength(0);
});

test('edit and cancel open immediately with skeletons while the selected schedule loads', async ({
  page,
}) => {
  const form: ScheduleInput = {
    id: '00000000-0000-0000-0000-000000000029',
    academicYearId: yearId,
    version: 'record-1',
    kind: 'Meeting',
    title: 'Weekly staff meeting',
    category: categoryId,
    audienceMode: 'CustomGroup',
    groupIds: [groupId],
    people: [],
    coOrganizerIds: [],
    optionalGroup: false,
    startLocal: '2026-12-20T09:00',
    endLocal: '2026-12-20T10:00',
    timeZone: 'Asia/Kolkata',
    allDay: false,
    repeat: {
      frequency: 'Weekly',
      interval: 1,
      days: [0],
      monthPattern: 'Date',
      ordinal: 1,
      weekday: 0,
      endMode: 'After',
      count: 3,
    },
    locationMode: 'InPerson',
    venue: 'Seminar Hall',
    joinLink: '',
    description: '',
    agenda: '',
    programme: '',
    responseMode: 'CalendarOnly',
    collectGuests: false,
    showAs: 'Busy',
    private: false,
    reminders: [],
    channels: [],
    attachments: [],
  };
  const record: ScheduleDetail = {
    form,
    seriesForm: form,
    state: 'Scheduled',
    canManage: true,
    dates: slots(form),
    occurrence: firstDate(form),
    invitees: 2,
    myResponse: null,
    accepted: 0,
    tentative: 0,
    declined: 0,
    registered: 0,
    canRespond: false,
    resources: null,
    resourceFiles: [],
  };
  const cancelDetails = Promise.withResolvers<void>();
  const editDetails = Promise.withResolvers<void>();
  let requests = 0;
  await workspace(
    page,
    async (path) => {
      if (path === `/api/communication/schedules/${form.id}`) {
        requests += 1;
        await (requests === 1 ? cancelDetails.promise : editDetails.promise);
      }
    },
    [record]
  );
  await page.getByRole('tab', { name: 'Scheduled 1' }).click();

  try {
    await page.getByRole('button', { name: 'Cancel schedule Weekly staff meeting' }).click();
    const dialog = page.getByRole('dialog', { name: 'Cancel Schedule?' });
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole('status', { name: 'Loading schedule for cancellation' })
    ).toBeVisible();
    await expect(
      dialog.getByRole('button', { name: 'Cancel schedule', exact: true })
    ).toBeDisabled();
    await expect(dialog.getByRole('button', { name: 'Cancel', exact: true })).toBeEnabled();
    await expect(page.getByRole('progressbar')).toHaveCount(0);
    cancelDetails.resolve();
    await expect(dialog.getByText(form.title, { exact: true })).toBeVisible();
    await expect(dialog.getByRole('combobox', { name: 'Apply to' })).toBeVisible();
    await expect(
      dialog.getByRole('button', { name: 'Cancel schedule', exact: true })
    ).toBeEnabled();
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();

    await page.getByRole('button', { name: 'Edit Weekly staff meeting', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Edit Meeting' })).toBeVisible();
    await expect(page.getByRole('status', { name: 'Loading schedule for editing' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Review changes' })).toBeDisabled();
    await expect(page.getByRole('progressbar')).toHaveCount(0);
    editDetails.resolve();
    await expect(page.getByRole('textbox', { name: /^Title/ })).toHaveValue(form.title);
    await expect(page.getByRole('status', { name: 'Loading schedule for editing' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Review changes' })).toBeEnabled();
  } finally {
    cancelDetails.resolve();
    editDetails.resolve();
  }
  expect(requests).toBe(2);
});

test('loading shows skeletons and keeps form actions in view at supported widths', async ({
  page,
}) => {
  const list = Promise.withResolvers<void>();
  const categories = Promise.withResolvers<void>();
  const detail = Promise.withResolvers<void>();
  await workspace(page, async (path) => {
    if (path === '/api/communication/schedules') await list.promise;
    if (path.endsWith('/categories')) await categories.promise;
    if (/\/schedules\/[0-9a-f-]{36}$/i.test(path)) await detail.promise;
  });
  const table = page.getByRole('table', { name: 'Meetings and events table' });
  await expect(table).toHaveAttribute('aria-busy', 'true');
  await expect(table.locator('tbody .MuiSkeleton-root').first()).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  list.resolve();

  await page.getByRole('banner').getByRole('button', { name: 'Add meeting/event' }).click();
  await page.getByRole('radio', { name: 'Meeting', exact: true }).check();
  await expect(page.getByRole('status', { name: 'Loading meeting types' })).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  categories.resolve();
  await pick(page, /^Meeting type/, 'School activity');
  await page.getByRole('textbox', { name: /^Title/ }).fill('Layout check');

  for (const [width, height] of [
    [390, 844],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(page.getByRole('button', { name: 'Review & schedule' })).toBeInViewport();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }

  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByRole('button', { name: 'Close schedule details' })).toHaveCount(0);
  await page.getByRole('row', { name: 'View Layout check' }).click();
  await expect(page.getByRole('status', { name: 'Loading schedule details' })).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  detail.resolve();
  await expect(page.getByRole('heading', { name: 'Layout check' })).toBeVisible();

  await page.getByRole('button', { name: 'Close schedule details' }).click();
  const exportPage = Promise.withResolvers<void>();
  await page.route(
    (url) =>
      url.pathname === '/api/communication/schedules' &&
      url.searchParams.get('maxResultCount') === '100',
    async (route) => {
      await exportPage.promise;
      await route.fallback();
    }
  );
  try {
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Excel', exact: true }).click();
    const exporting = page.getByRole('button', { name: 'Preparing export' });
    await expect(exporting).toBeVisible();
    await expect(table.locator('tbody .MuiSkeleton-root')).toHaveCount(0);
    await page.getByRole('button', { name: 'Cancel export' }).click();
    await expect(page.getByRole('button', { name: 'Export', exact: true })).toBeEnabled();
  } finally {
    exportPage.resolve();
  }
});
