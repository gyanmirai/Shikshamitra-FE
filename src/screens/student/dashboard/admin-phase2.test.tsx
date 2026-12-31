import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';

import { mountAdmin, adminSection, adminRequests, adminPermissions } from './admin-test-harness';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

it('opens the Admin Today workspace and changes tabs without resetting academic scope', async () => {
  mountAdmin(adminPermissions, 'board=board-1&medium=medium-1&class=class-5&division=division-a');

  const today = await screen.findByRole('tab', { name: 'Today' }, { timeout: 5000 });
  expect(today).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('tab', { name: 'Analytics' })).toBeVisible();
  expect(screen.getByRole('tab', { name: 'Tasks' })).toBeVisible();
  expect(
    await screen.findByRole('combobox', { name: 'Board' }, { timeout: 5000 })
  ).toHaveTextContent('CBSE');

  fireEvent.click(screen.getByRole('tab', { name: 'Analytics' }));
  await waitFor(() =>
    expect(screen.getByRole('tab', { name: 'Analytics' })).toHaveAttribute('aria-selected', 'true')
  );
  expect(screen.getByRole('combobox', { name: 'Board' })).toBeVisible();
  expect(screen.getByRole('combobox', { name: 'Medium' })).toHaveTextContent('English');
  expect(screen.getByRole('combobox', { name: 'Class' })).toHaveTextContent('Class 5');
  expect(screen.getByRole('combobox', { name: 'Division' })).toHaveTextContent('A');
}, 15_000);

it('opens a scoped count preview and the matching owning list', async () => {
  const queue = {
    id: 'snapshot-open-inquiries',
    module: 'admissions',
    priority: 'pending',
    label: 'Open inquiries',
    count: 18,
    href: '/student/admissions/inquiries?dashboard=open-inquiries&board=board-1',
  };
  const calls: URLSearchParams[] = [];
  mswServer.use(
    http.get('*/api/students/dashboard/admin/tasks/snapshot-open-inquiries', ({ request }) => {
      calls.push(new URL(request.url).searchParams);
      return HttpResponse.json({
        totalCount: 18,
        queue,
        items: [
          {
            id: 'inquiry-1',
            name: 'Aarav Shah',
            className: 'Class 5',
            work: 'Open inquiry',
            status: 'New',
            href: '/student/admissions/inquiries?inquiryId=inquiry-1',
          },
        ],
      });
    })
  );
  mountAdmin(adminPermissions, 'board=board-1&medium=medium-1&class=class-5&division=division-a');
  fireEvent.click(await screen.findByRole('button', { name: 'Open inquiries: 18. View details' }));
  const drawer = await screen.findByRole('dialog', { name: 'Open inquiries' });
  expect(await within(drawer).findByText('18 matching records')).toBeVisible();
  expect(within(drawer).getByRole('link', { name: 'View all' })).toHaveAttribute(
    'href',
    queue.href
  );
  expect(calls[0].get('boardId')).toBe('board-1');
  expect(calls[0].get('mediumId')).toBe('medium-1');
  expect(calls[0].get('standardId')).toBe('class-5');
  expect(calls[0].get('divisionId')).toBe('division-a');
  expect(
    adminRequests.some(
      ({ path, query }) => path === 'admissions' && query.get('boardId') === 'board-1'
    )
  ).toBe(true);
}, 15_000);

it('uses the standard task toolbar and searches the owning scoped queue', async () => {
  const queue = {
    id: 'inquiry-followups-overdue',
    module: 'admissions',
    priority: 'overdue',
    label: 'Inquiry follow-ups',
    count: 12,
    href: '/student/admissions/inquiries',
  };
  const reads: URLSearchParams[] = [];
  mswServer.use(
    http.get('*/api/students/dashboard/admin/tasks', () =>
      HttpResponse.json({
        generatedAt: '2026-12-28T12:00:00Z',
        schoolDate: '2026-12-28',
        queues: [queue],
      })
    ),
    http.get('*/api/students/dashboard/admin/tasks/inquiry-followups-overdue', ({ request }) => {
      const params = new URL(request.url).searchParams;
      reads.push(params);
      return HttpResponse.json({
        queue,
        totalCount: params.has('search') ? 1 : 12,
        items: [
          {
            id: 'inquiry-1',
            name: 'Riya Shah',
            className: 'Class 5',
            work: 'Follow-up',
            status: 'Interested',
            href: '/student/admissions/inquiries?inquiryId=inquiry-1',
          },
        ],
      });
    })
  );
  mountAdmin(
    adminPermissions,
    'tab=tasks&board=board-1&medium=medium-1&class=class-5&division=division-a'
  );
  expect(await screen.findByRole('heading', { name: 'Task queues' })).toBeVisible();
  expect(await screen.findByText('Riya Shah')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Columns' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Export page' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Filters' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox', { name: 'Search student or reference' }), {
    target: { value: 'Riya' },
  });
  await waitFor(() => expect(reads.at(-1)?.get('search')).toBe('Riya'));
  expect(reads.at(-1)?.get('divisionId')).toBe('division-a');
  expect(reads.at(-1)?.get('skipCount')).toBe('0');
  expect(await screen.findByText('1–1 of 1')).toBeVisible();
}, 15_000);

it('preserves filtered workflow counts, cohort actions and actionable onboarding bars in Analytics', async () => {
  const calls: URLSearchParams[] = [];
  const stageHref =
    '/student/admissions/pipeline?board=board-1&medium=medium-1&class=class-5&division=division-a&dashboardWorkflowId=workflow-1';
  const queueHref =
    '/student/onboarding/setup?board=board-1&medium=medium-1&class=class-5&division=division-a&dashboard=gr-number';
  const inquiryHref =
    '/student/admissions/inquiries?dashboardActivity=newInquiries&board=board-1&medium=medium-1&class=class-5&division=division-a';
  mswServer.use(
    http.get('*/api/students/dashboard/admin/activity', ({ request }) => {
      const params = new URL(request.url).searchParams;
      calls.push(params);
      const milestones = [
        { id: 'newInquiries', label: 'New inquiries', value: 3, href: inquiryHref },
      ];
      return HttpResponse.json({
        generatedAt: '2026-12-28T12:00:00Z',
        from: params.get('from'),
        to: params.get('to'),
        groupBy: params.get('groupBy'),
        milestones,
        buckets: [{ from: params.get('from'), to: params.get('to'), values: milestones }],
        recent: [],
        conversion: { inquiries: 3, submitted: 2, finalized: 1, rate: 33.3, asOf: '2026-12-28' },
        workflows: [
          {
            id: 'workflow-1',
            name: 'Main Admission Workflow',
            version: 1,
            stages: [{ id: 'stage-1', label: 'Form', value: 2, averageDays: 8.5, href: stageHref }],
          },
        ],
      });
    }),
    http.get('*/api/students/dashboard/admin/activity/:metric', ({ request, params }) => {
      calls.push(new URL(request.url).searchParams);
      return HttpResponse.json({
        totalCount: params.metric === 'cohortSubmitted' ? 2 : 3,
        items: [],
      });
    }),
    http.get('*/api/students/dashboard/admin/tasks/onboarding-gr-number', ({ request }) => {
      calls.push(new URL(request.url).searchParams);
      return HttpResponse.json({
        totalCount: 2,
        queue: {
          id: 'onboarding-gr-number',
          module: 'onboarding',
          priority: 'pending',
          label: 'GR number pending',
          count: 2,
          href: queueHref,
        },
        items: [],
      });
    })
  );
  mountAdmin(
    adminPermissions,
    'tab=analytics&board=board-1&medium=medium-1&class=class-5&division=division-a'
  );
  expect(
    await screen.findByRole('button', { name: '3 New inquiries' }, { timeout: 10000 })
  ).toBeVisible();
  expect(await screen.findByText('33.3%')).toBeVisible();
  const stages = await screen.findByRole('table', { name: 'Applications by stage table' });
  expect(within(stages).getByRole('link', { name: 'View Form applications' })).toHaveAttribute(
    'href',
    stageHref
  );
  expect(within(stages).getByText('8.5 d')).toBeVisible();
  const bar = await screen.findByRole('progressbar', { name: 'GR number pending' });
  expect(bar).toHaveAttribute('aria-valuetext', '2 pending cases');
  fireEvent.click(screen.getByRole('button', { name: 'View GR number pending: 2 cases' }));
  const drawer = await screen.findByRole('dialog', { name: 'GR number pending' });
  expect(await within(drawer).findByText('2 matching records')).toBeVisible();
  expect(within(drawer).getByRole('link', { name: 'View all' })).toHaveAttribute('href', queueHref);
  fireEvent.click(within(drawer).getByRole('button', { name: 'Close preview' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  fireEvent.click(screen.getByRole('button', { name: '3 New inquiries' }));
  const inquiryDrawer = await screen.findByRole('dialog', { name: 'New inquiries' });
  expect(await within(inquiryDrawer).findByText('3 matching records')).toBeVisible();
  expect(within(inquiryDrawer).getByRole('link', { name: 'View all' })).toHaveAttribute(
    'href',
    inquiryHref
  );
  fireEvent.click(within(inquiryDrawer).getByRole('button', { name: 'Close preview' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  fireEvent.click(screen.getByRole('button', { name: '2 Applications submitted' }));
  const cohortDrawer = await screen.findByRole('dialog', { name: 'Applications submitted' });
  expect(await within(cohortDrawer).findByText('2 matching records')).toBeVisible();
  expect(within(cohortDrawer).getByRole('link', { name: 'View all' })).toHaveAttribute(
    'href',
    expect.stringContaining('dashboardActivity=cohortSubmitted')
  );
  expect(calls.length).toBeGreaterThanOrEqual(4);
  calls.forEach((params) =>
    expect(Object.fromEntries(params)).toMatchObject({
      boardId: 'board-1',
      mediumId: 'medium-1',
      standardId: 'class-5',
      divisionId: 'division-a',
    })
  );
}, 30000);

it('refreshes the active dashboard automatically within the configured interval', async () => {
  let reads = 0;
  mswServer.use(
    http.get('*/api/students/dashboard/sections/records', ({ request }) => {
      const year = new URL(request.url).searchParams.get('academicYearId') ?? '';
      reads += 1;
      return HttpResponse.json(adminSection('records', year, reads === 1 ? 111 : 112));
    })
  );
  mountAdmin();
  await screen.findByRole(
    'button',
    { name: 'Active students: 111. View details' },
    { timeout: 5000 }
  );
  await screen.findByRole(
    'button',
    { name: 'Active students: 112. View details' },
    { timeout: 33_000, interval: 250 }
  );
  expect(reads).toBeGreaterThanOrEqual(2);
}, 45_000);
