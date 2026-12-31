import { Provider } from 'react-redux';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import userEvent from '@testing-library/user-event';
import { createTheme } from 'src/theme/create-theme';
import { ThemeProvider } from '@mui/material/styles';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { render, screen, within, waitFor } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';
import { notificationSelfApi } from 'src/redux/communication/notification-self-api';

import { NotificationInbox } from './notification-inbox';

vi.hoisted(() => { process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000'; });

const tenant = 'school-a';
const originalOwner = 'school-a:user-a';
const switchedOwner = 'school-a:user-b';
const notice = {
  id: 'item-a', title: 'Mathematics homework', body: 'Read chapter one.',
  relativeLink: '//outside.example.test', creationTime: '2026-11-19T09:00:00Z',
  readAt: null, acknowledgedAt: null,
};

function createStore() {
  return configureStore({
    reducer: { [notificationSelfApi.reducerPath]: notificationSelfApi.reducer },
    middleware: (defaults) => defaults().concat(notificationSelfApi.middleware),
  });
}

function inbox(
  store: ReturnType<typeof createStore>,
  owner: string,
  onOpenDocuments?: (id: string) => void,
  unreadOnly = false
) {
  return (
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <NotificationInbox owner={owner} unreadOnly={unreadOnly} onOpen={vi.fn()} onOpenDocuments={onOpenDocuments} />
      </ThemeProvider>
    </Provider>
  );
}

describe('signed-in notification inbox', () => {
  let userId: string;

  beforeEach(() => {
    userId = 'user-a';
    clearCachedAuthSession();
    mswServer.use(http.get('*/api/auth/session', () => HttpResponse.json({
      accessToken: userId, profile: { sub: userId, tenantid: tenant },
    })));
  });

  it('keeps reading and acknowledging distinct and suppresses unsafe links', async () => {
    const commands: string[] = [];
    let item: { readAt: string | null; acknowledgedAt: string | null } & Omit<typeof notice, 'readAt' | 'acknowledgedAt'> = notice;
    mswServer.use(
      http.get('*/api/communication/notifications/me/inbox', () => HttpResponse.json({ totalCount: 1, items: [item] })),
      http.post('*/api/communication/notifications/me/inbox/item-a/:action', ({ params }) => {
        const action = String(params.action);
        commands.push(action);
        item = { ...item, readAt: notice.creationTime, acknowledgedAt: action === 'acknowledge' ? notice.creationTime : null };
        return HttpResponse.json(item);
      })
    );
    const user = userEvent.setup();
    render(inbox(createStore(), originalOwner));
    await screen.findByRole('heading', { name: notice.title });
    expect(screen.queryByRole('link', { name: 'Open record' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Mathematics homework/ }));
    await user.click(screen.getByRole('button', { name: 'Mark as read' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Mark as read' })).not.toBeInTheDocument());
    expect(screen.queryByText('Acknowledged')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Acknowledge' }));
    expect(await screen.findByText('Acknowledged')).toBeVisible();
    expect(commands).toEqual(['read', 'acknowledge']);
  });

  it('groups explicitly actionable items once and keeps browser links out of notification copy', async () => {
    const review = {
      ...notice, title: 'LessonPlan: Changes Requested', requiresReview: true,
      body: 'Hello Teacher,\nChanges have been requested for your lesson plan.\nView details: https://app.example.test/dashboard?openNotifications=1\nDemo School',
      relativeLink: '/dashboard?openNotifications=1',
    };
    const receipt = { ...notice, id: 'receipt', title: 'Staff circular', requiresAcknowledgement: true, readAt: notice.creationTime };
    const normal = { ...notice, id: 'general' };
    mswServer.use(http.get('*/api/communication/notifications/me/inbox', () =>
      HttpResponse.json({ totalCount: 3, items: [review, receipt, normal] })
    ));
    const user = userEvent.setup();
    render(inbox(createStore(), originalOwner));
    const priority = await screen.findByRole('region', { name: 'Needs your attention' });
    expect(priority).toHaveTextContent('Changes requested');
    expect(priority).toHaveTextContent('Staff circular');
    expect(priority).not.toHaveTextContent(normal.title);
    expect(screen.getAllByRole('heading', { name: 'Staff circular' })).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Review feedback' }));
    expect(screen.getByRole('button', { name: 'Hide feedback' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.queryByText(/https:\/\/app.example.test/)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Open record' })).not.toBeInTheDocument();
  });

  it('orders announcements by priority within each date while retaining the positions of other notifications', async () => {
    const today = new Date();
    const time = (hour: number, daysAgo = 0) =>
      new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysAgo, hour).toISOString();
    const announcement = { ...notice, sourceType: 'Communication.Announcement', category: 'Communication.Announcement' };
    const updates = [
      { ...announcement, id: 'normal', title: 'Library reading week', creationTime: time(17), announcementPriority: 'Normal' },
      { ...notice, id: 'meeting', title: 'Staff meeting cancelled', creationTime: time(16), category: 'Academic.SchoolSchedule' },
      { ...announcement, id: 'urgent', title: 'Assembly tomorrow', creationTime: time(15), announcementPriority: 'Urgent' },
      { ...notice, id: 'homework', title: 'English homework', creationTime: time(14), category: 'Academic.Homework' },
      { ...announcement, id: 'critical', title: 'Early school closure', creationTime: time(13), announcementPriority: 'Critical' },
      { ...notice, id: 'attendance', title: 'Attendance update', creationTime: time(12), category: 'Student.Attendance' },
      { ...announcement, id: 'second-critical', title: 'Closure transport arrangements', creationTime: time(11), announcementPriority: 'Critical' },
      { ...announcement, id: 'legacy', title: 'Archived circular', creationTime: time(10), announcementPriority: null },
      { ...notice, id: 'unknown', title: 'School update', creationTime: time(9) },
      { ...announcement, id: 'older-critical', title: 'Yesterday closure', creationTime: time(18, 1), announcementPriority: 'Critical' },
    ];
    mswServer.use(http.get('*/api/communication/notifications/me/inbox', () =>
      HttpResponse.json({ totalCount: updates.length, items: updates })
    ));

    render(inbox(createStore(), originalOwner));
    const todayList = within(await screen.findByRole('list', { name: 'Today' }));
    const rows = todayList.getAllByRole('listitem');
    const titles = rows.map(row => within(row).getByRole('heading').textContent);
    expect(titles).toEqual([
      'Early school closure', 'Staff meeting cancelled', 'Closure transport arrangements',
      'English homework', 'Assembly tomorrow', 'Attendance update', 'Library reading week',
      'Archived circular', 'School update',
    ]);
    expect(rows[0]).toHaveTextContent(/Communication\s*·\s*Announcement/);
    expect(within(rows[0]).getByText('Critical')).toBeVisible();
    expect(rows[1]).toHaveTextContent(/Communication\s*·\s*Meetings & Events/);
    expect(rows[3]).toHaveTextContent(/Academic\s*·\s*Homework/);
    expect(within(rows[4]).getByText('Urgent')).toBeVisible();
    expect(rows[5]).toHaveTextContent(/Student\s*·\s*Attendance/);
    expect(within(rows[6]).getByText('Normal')).toBeVisible();
    expect(rows[7]).toHaveTextContent(/Communication\s*·\s*Announcement/);
    expect(rows[8]).toHaveTextContent('School notification');
    [rows[1], rows[3], rows[5], rows[7], rows[8]].forEach((row) => {
      expect(within(row).queryByText(/^(Critical|Urgent|Normal)$/)).not.toBeInTheDocument();
    });
    const yesterdayList = within(screen.getByRole('list', { name: 'Yesterday' }));
    expect(yesterdayList.getByRole('heading', { name: 'Yesterday closure' })).toBeVisible();
    expect(yesterdayList.getByText('Critical')).toBeVisible();
  });

  it.each([
    [false, 'You have no notifications yet.'],
    [true, 'You have no unread notifications.'],
  ] as const)('shows a loading state before the successful empty inbox (unread only: %s)', async (unreadOnly, emptyMessage) => {
    const response = Promise.withResolvers<void>();
    mswServer.use(http.get('*/api/communication/notifications/me/inbox', async () => {
      await response.promise;
      return HttpResponse.json({ totalCount: 0, items: [] });
    }));

    render(inbox(createStore(), originalOwner, undefined, unreadOnly));
    try {
      expect(await screen.findByRole('status', { name: 'Loading notifications' })).toBeVisible();
      expect(screen.queryByText(emptyMessage)).not.toBeInTheDocument();
    } finally {
      response.resolve();
    }
    expect(await screen.findByText(emptyMessage)).toBeVisible();
    expect(screen.queryByRole('status', { name: 'Loading notifications' })).not.toBeInTheDocument();
  });

  it('keeps a failed inbox load distinct from the empty state and retries successfully', async () => {
    let failed = true;
    mswServer.use(http.get('*/api/communication/notifications/me/inbox', () =>
      failed ? new HttpResponse(null, { status: 500 }) : HttpResponse.json({ totalCount: 1, items: [notice] })
    ));

    const user = userEvent.setup();
    render(inbox(createStore(), originalOwner));
    expect(await screen.findByRole('alert')).toHaveTextContent('Your notifications could not be loaded.');
    expect(screen.queryByText('You have no notifications yet.')).not.toBeInTheDocument();
    failed = false;
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('heading', { name: notice.title })).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('opens the announcement documents from the notification link', async () => {
    const link = '/dashboard?openNotifications=1&announcementDocuments=item-a';
    mswServer.use(http.get('*/api/communication/notifications/me/inbox', () => HttpResponse.json({
      totalCount: 1,
      items: [{ ...notice, relativeLink: link, hasAnnouncementDocuments: true }],
    })));
    const openDocuments = vi.fn();
    const user = userEvent.setup();
    render(inbox(createStore(), originalOwner, openDocuments));
    const action = await screen.findByRole('link', { name: 'View documents' });
    expect(action).toHaveAttribute('href', link);
    await user.click(action);
    expect(openDocuments).toHaveBeenCalledWith(notice.id);
  });

  it('appends older pages when loading more', async () => {
    const older = { ...notice, id: 'older', title: 'Older circular' };
    const fillers = Array.from({ length: 9 }, (_, index) => ({ ...notice, id: `item-${index}`, title: `Circular ${index}` }));
    mswServer.use(http.get('*/api/communication/notifications/me/inbox', ({ request }) =>
      HttpResponse.json({ totalCount: 11, items: new URL(request.url).searchParams.get('skipCount') === '10' ? [older] : [notice, ...fillers] })
    ));
    const user = userEvent.setup();
    render(inbox(createStore(), originalOwner));
    await user.click(await screen.findByRole('button', { name: 'Load more' }));
    expect(await screen.findByRole('heading', { name: older.title })).toBeVisible();
    expect(screen.getByRole('heading', { name: notice.title })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
  });

  it('lets both notification groups grow beyond the shared menu list height', async () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const updates = [
      { ...notice, requiresReview: true },
      { ...notice, id: 'older', creationTime: yesterday.toISOString() },
    ];
    mswServer.use(http.get('*/api/communication/notifications/me/inbox', () =>
      HttpResponse.json({ totalCount: updates.length, items: updates })
    ));

    render(inbox(createStore(), originalOwner));

    expect(getComputedStyle(await screen.findByRole('list', { name: 'Actionable notifications' })).maxHeight).toBe('none');
    expect(getComputedStyle(screen.getByRole('list', { name: 'Yesterday' })).maxHeight).toBe('none');
  });

  it('clears the previous owner’s visible rows and blocks stale reads and writes before they reach the API', async () => {
    const writes: string[] = [];
    const recordReads: string[] = [];
    mswServer.use(
      http.get('*/api/communication/notifications/me/inbox', ({ request }) => HttpResponse.json(
        request.headers.get('authorization') === 'Bearer user-a' ? { totalCount: 1, items: [notice] } : { totalCount: 0, items: [] }
      )),
      http.post('*/api/communication/notifications/me/inbox/item-a/read', () => {
        writes.push('read');
        return HttpResponse.json(notice);
      }),
      http.get('*/api/communication/notifications/me/inbox/item-a/student-record', () => {
        recordReads.push('student-record');
        return HttpResponse.json({});
      })
    );
    const store = createStore();
    const { rerender } = render(inbox(store, originalOwner));
    expect(await screen.findByRole('heading', { name: notice.title })).toBeVisible();
    userId = 'user-b';
    clearCachedAuthSession();
    rerender(inbox(store, switchedOwner));
    expect(screen.queryByRole('heading', { name: notice.title })).not.toBeInTheDocument();
    expect(await screen.findByText('You have no notifications yet.')).toBeVisible();
    await expect(store.dispatch(notificationSelfApi.endpoints.changePersonalNotificationItem.initiate({
      owner: originalOwner, id: notice.id, action: 'read',
    })).unwrap()).rejects.toMatchObject({ status: 'CUSTOM_ERROR' });
    await expect(store.dispatch(notificationSelfApi.endpoints.personalNotificationStudentRecord.initiate({
      owner: originalOwner, id: notice.id,
    }, { subscribe: false })).unwrap()).rejects.toMatchObject({ status: 'CUSTOM_ERROR' });
    expect(writes).toEqual([]);
    expect(recordReads).toEqual([]);
  });

  it('offers a native download for an authenticated academic report link', async () => {
    const relativeLink = '/api/academic-reports/93ed784c-f9c2-4703-8745-752a15a3ac34/download';
    mswServer.use(
      http.get('*/api/communication/notifications/me/inbox', () => HttpResponse.json({
        totalCount: 1,
        items: [{ ...notice, title: 'Report export ready', relativeLink }],
      }))
    );

    render(inbox(createStore(), originalOwner));
    const download = await screen.findByRole('link', { name: 'Download report' });
    expect(download).toHaveAttribute('href', relativeLink);
    expect(download).not.toHaveAttribute('download');
    expect(screen.queryByRole('link', { name: 'Open record' })).not.toBeInTheDocument();
  });

  it.each([
    ['AbsenceRecorded', 'View absence', 'Student.Attendance', 'Absent'],
    ['AbsenceUpdated', 'View corrected attendance', 'Student.Attendance', 'Present'],
    ['LeaveApproved', 'View approved request', 'Student.Leave', 'Approved'],
    ['LeaveRejected', 'View decision', 'Student.Leave', 'Rejected'],
  ])('loads the exact record for %s from the inbox', async (event, label, sourceType, status) => {
    const item = {
      ...notice, title: 'Attendance update', eventKey: `Student.Attendance.${event}`,
      relativeLink: '/dashboard?openNotifications=1',
    };
    const requests: string[] = [];
    const response = Promise.withResolvers<void>();
    const leave = sourceType === 'Student.Leave';
    mswServer.use(
      http.get('*/api/communication/notifications/me/inbox', () =>
        HttpResponse.json({ totalCount: 1, items: [item] })
      ),
      http.get('*/api/communication/notifications/me/inbox/item-a/student-record', async ({ request }) => {
        requests.push(request.headers.get('authorization') ?? '');
        await response.promise;
        return HttpResponse.json({
          sourceType, status, studentName: 'Anika Patel', date: '2026-11-18',
          ...(leave && { endDate: '2026-11-19', decisionReason: 'School event' }),
        });
      })
    );

    const user = userEvent.setup();
    render(inbox(createStore(), originalOwner));
    const action = await screen.findByRole('button', { name: label });
    expect(action).toHaveAttribute('aria-expanded', 'false');
    expect(requests).toEqual([]);
    await user.click(action);
    expect(action).toHaveAttribute('aria-expanded', 'true');
    const details = within(screen.getByRole('region', { name: label }));
    try {
      expect(await details.findByRole('status', { name: 'Loading student record' })).toBeVisible();
    } finally {
      response.resolve();
    }
    expect(await details.findByText('Anika Patel')).toBeVisible();
    expect(details.getByText('18 Nov 2026')).toBeVisible();
    expect(details.getByText(status, { exact: true })).toBeVisible();
    if (leave) {
      expect(details.getByText('19 Nov 2026')).toBeVisible();
      expect(details.getByText('School event')).toBeVisible();
    }
    expect(requests).toEqual(['Bearer user-a']);
    await user.click(screen.getByRole('button', { name: item.title }));
    expect(screen.queryByRole('link', { name: 'Open record' })).not.toBeInTheDocument();
    await user.click(action);
    expect(screen.queryByText('Anika Patel')).not.toBeInTheDocument();
  });

  it('retries a failed record read and clears the details when access is revoked', async () => {
    const item = { ...notice, eventKey: 'Student.Attendance.AbsenceRecorded' };
    let status = 500;
    mswServer.use(
      http.get('*/api/communication/notifications/me/inbox', () =>
        HttpResponse.json({ totalCount: 1, items: [item] })
      ),
      http.get('*/api/communication/notifications/me/inbox/item-a/student-record', () => status === 200
        ? HttpResponse.json({ sourceType: 'Student.Attendance', studentName: 'Anika Patel', date: '2026-11-18', status: 'Absent' })
        : new HttpResponse(null, { status })
      )
    );

    const user = userEvent.setup();
    render(inbox(createStore(), originalOwner));
    const action = await screen.findByRole('button', { name: 'View absence' });
    await user.click(action);
    expect(await screen.findByText('The student record could not be loaded.')).toBeVisible();
    status = 200;
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Anika Patel')).toBeVisible();
    await user.click(action);
    status = 404;
    await user.click(action);
    expect(await screen.findByText('This student record is no longer available.')).toBeVisible();
    expect(screen.queryByText('Anika Patel')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  });

  it('links a low attendance digest directly to the live register with the same report scope', async () => {
    const relativeLink = '/student/attendance/reports?year=year&class=class&division=division&from=2026-11-16&to=2026-11-22';
    mswServer.use(http.get('*/api/communication/notifications/me/inbox', () => HttpResponse.json({
      totalCount: 1,
      items: [{ ...notice, eventKey: 'Student.Attendance.LowAttendanceDigest', relativeLink }],
    })));

    render(inbox(createStore(), originalOwner));
    const action = await screen.findByRole('link', { name: 'Review below-target students' });
    expect(action).toHaveAttribute('href', `${relativeLink}&belowTarget=1&view=picker&report=EligibleRegister`);
  });

  it('loads Finance receipt details only on request and clears them when access is revoked', async () => {
    let allowed = true;
    const requests: (string | null)[] = [];
    mswServer.use(
      http.get('*/api/communication/notifications/me/inbox', () => HttpResponse.json({
        totalCount: 1, items: [{ ...notice, title: 'Fee receipt available', sourceType: 'Finance.Payment',
          eventKey: 'Finance.Receipt.Issued', relativeLink: '/dashboard?openNotifications=1' }],
      })),
      http.get('*/api/communication/notifications/me/inbox/item-a/finance-record', ({ request }) => {
        requests.push(request.headers.get('Authorization'));
        return allowed ? HttpResponse.json({ studentId: 'child', academicYearId: 'year', studentName: 'Sample Pupil',
          status: 'Finance.Receipt.Issued', receipts: [{ id: 'receipt', receiptNumber: 'FIN-0001', isProvisional: false }] })
          : new HttpResponse(null, { status: 404 });
      })
    );

    const user = userEvent.setup();
    render(inbox(createStore(), originalOwner));
    const action = await screen.findByRole('button', { name: 'View payment details' });
    expect(requests).toEqual([]);
    await user.click(action);
    expect(await screen.findByRole('button', { name: 'Download receipt FIN-0001' })).toBeVisible();
    expect(requests).toEqual(['Bearer user-a']);
    await user.click(screen.getByRole('button', { name: 'Hide payment details' }));
    allowed = false;
    await user.click(screen.getByRole('button', { name: 'View payment details' }));
    expect(await screen.findByText('Payment details are unavailable.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Download receipt FIN-0001' })).not.toBeInTheDocument();
  });

  it('loads the current installment balance when the guardian opens a fee reminder', async () => {
    let outstandingAmount = 74.75;
    mswServer.use(
      http.get('*/api/communication/notifications/me/inbox', () => HttpResponse.json({
        totalCount: 1, items: [{ ...notice, title: 'Upcoming fee payment', sourceType: 'Finance.Fee',
          eventKey: 'Finance.Fee.DueSoon', relativeLink: '/dashboard?openNotifications=1' }],
      })),
      http.get('*/api/communication/notifications/me/inbox/item-a/finance-record', () => HttpResponse.json({
        studentId: 'child', academicYearId: 'year', studentName: 'Sample Pupil', status: 'Finance.Fee.DueSoon',
        receipts: [], due: { dueDate: '2026-12-10', outstandingAmount },
      }))
    );
    const user = userEvent.setup();
    render(inbox(createStore(), originalOwner));
    const action = await screen.findByRole('button', { name: 'View fee details' });
    expect(screen.queryByText(/Current balance/)).not.toBeInTheDocument();
    await user.click(action);
    expect(await screen.findByText('Due 10 Dec 2026')).toBeVisible();
    expect(screen.getByText('Current balance ₹74.75')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Hide fee details' }));
    outstandingAmount = 0;
    await user.click(screen.getByRole('button', { name: 'View fee details' }));
    expect(await screen.findByText('Current balance ₹0.00')).toBeVisible();
  });

  const applicationId = 'd180f28f-8155-4abc-8709-7f70bb4cfbce';
  const caseId = 'c4707293-806a-46a2-9292-5b7c06c443d2';
  const setupLink = `/student/onboarding/setup?case=${caseId}`;
  const lifecycleActions = [
    {
      eventKey: 'Student.Admissions.ParentRegistrationReadyForReview',
      sourceType: 'Student.Admissions.ParentRegistration',
      label: 'Review Registration',
      relativeLink: `/student/admissions/applications/${applicationId}`,
    },
    { eventKey: 'Student.Onboarding.CaseReady', sourceType: null, label: 'Open Student Enrollment', relativeLink: setupLink },
    {
      eventKey: 'Student.Onboarding.LoginDeliveryFailed',
      sourceType: 'Student.Onboarding.LoginDelivery',
      label: 'Review Login Delivery',
      relativeLink: `${setupLink}&view=credentials`,
    },
  ];

  it.each(lifecycleActions)('opens the exact record from $label', async ({ eventKey, sourceType, label, relativeLink }) => {
    mswServer.use(http.get('*/api/communication/notifications/me/inbox', () => HttpResponse.json({
      totalCount: 1,
      items: [{ ...notice, eventKey, sourceType, relativeLink }],
    })));

    render(inbox(createStore(), originalOwner));
    expect(await screen.findByRole('link', { name: label })).toHaveAttribute('href', relativeLink);
  });

  it.each([
    { ...lifecycleActions[0], relativeLink: '/student/admissions/applications' },
    { ...lifecycleActions[0], relativeLink: `//example.test/student/admissions/applications/${applicationId}` },
    { ...lifecycleActions[1], relativeLink: '/student/onboarding/setup?case=invalid' },
    { ...lifecycleActions[1], relativeLink: `${setupLink}&case=${applicationId}` },
    { ...lifecycleActions[2], relativeLink: setupLink },
    { ...lifecycleActions[2], relativeLink: `${setupLink}&view=credentials&returnTo=/student/dashboard` },
    { ...lifecycleActions[2], sourceType: 'Student.Onboarding.Case' },
  ])('withholds $label and the generic record action for $relativeLink', async ({ eventKey, sourceType, label, relativeLink }) => {
    mswServer.use(http.get('*/api/communication/notifications/me/inbox', () => HttpResponse.json({
      totalCount: 1,
      items: [{ ...notice, eventKey, sourceType, relativeLink }],
    })));

    render(inbox(createStore(), originalOwner));
    await userEvent.click(await screen.findByRole('button', { name: notice.title }));
    expect(screen.queryByRole('link', { name: label })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Open record' })).not.toBeInTheDocument();
  });

  it('withholds the digest action when the link points to a different route', async () => {
    mswServer.use(http.get('*/api/communication/notifications/me/inbox', () => HttpResponse.json({
      totalCount: 1,
      items: [{ ...notice, eventKey: 'Student.Attendance.LowAttendanceDigest', relativeLink: '/student/dashboard' }],
    })));

    render(inbox(createStore(), originalOwner));
    await userEvent.click(await screen.findByRole('button', { name: notice.title }));
    expect(screen.queryByRole('link', { name: 'Review below-target students' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Open record' })).not.toBeInTheDocument();
  });
});
