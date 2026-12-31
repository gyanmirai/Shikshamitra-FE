import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { studentType } from 'src/redux/tagTypes';
import { setPermissions } from 'src/redux/auth/authSlice';
import { act, screen, within, waitFor, fireEvent } from '@testing-library/react';
import { studentModuleDashboardApi } from 'src/redux/student/dashboard/student-module-dashboard-api';

import {
  mountAdmin,
  adminOptions,
  adminContext,
  getAdminStore,
  adminPermissions,
} from './admin-test-harness';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

const date = '2026-12-08';
const baseRow = {
  boardId: 'board-1',
  mediumId: 'medium-1',
  standardId: 'class-5',
  className: 'Class 5',
};
const firstRegister =
  '/student/attendance/take-attendance?year=year-1&class=class-5&division=division-a&date=2026-12-08';
const rows = [
  {
    ...baseRow,
    divisionId: 'division-a',
    divisionName: 'A',
    studentCount: 25,
    registerStatus: 'draft',
    registerHref: firstRegister,
  },
  {
    ...baseRow,
    divisionId: 'division-b',
    divisionName: 'B',
    studentCount: 26,
    registerStatus: 'review',
    registerHref: null,
  },
];
const attendanceLinks = [
  {
    id: 'attendance',
    label: 'Attendance register',
    description: '',
    href: '/student/attendance/take-attendance',
    icon: 'mdi:calendar-check-outline',
    permission: 'Students.Attendance.MarkAttendance.View',
    visibilityPermission: 'ShikshaMitra.Module.Students.Attendance',
  },
  {
    id: 'leave',
    label: 'Leave requests',
    description: '',
    href: '/student/attendance/leave-absent',
    icon: 'mdi:calendar-edit-outline',
    permission: 'Students.Attendance.LeaveAndAbsent.View',
    visibilityPermission: 'ShikshaMitra.Module.Students.Attendance',
  },
];

function serveStaff(
  requests: URLSearchParams[],
  links = [...adminContext.links.filter(({ id }) => id === 'directory'), ...attendanceLinks],
  waitForDate?: () => Promise<void>,
  tabRequests?: { filters: number; tasks: number; details: number }
) {
  mswServer.use(
    http.get('*/api/students/dashboard/context', () =>
      HttpResponse.json({ ...adminContext, mode: 'leadership', isCommonStaff: true, links })
    ),
    http.get('*/api/students/dashboard/staff/filters', () => {
      if (tabRequests) tabRequests.filters += 1;
      return HttpResponse.json(adminOptions);
    }),
    http.get('*/api/students/dashboard/staff/tasks', ({ request }) => {
      if (tabRequests) tabRequests.tasks += 1;
      const params = new URL(request.url).searchParams;
      const division = params.get('divisionId');
      return HttpResponse.json({
        generatedAt: `${date}T10:00:00Z`,
        schoolDate: date,
        queues: [
          {
            id: 'registers-not-submitted',
            module: 'attendance',
            priority: 'pending',
            label: 'Registers not submitted',
            count: division === 'division-b' ? 0 : 1,
            href: '/student/attendance/take-attendance?workspace=staff',
          },
          {
            id: 'leave-requests',
            module: 'attendance',
            priority: 'pending',
            label: 'Leave requests',
            count: 3,
            href: '/student/attendance/leave-absent?dashboard=pending',
          },
        ],
      });
    }),
    http.get('*/api/students/dashboard/staff/tasks/:queue', ({ params, request }) => {
      if (tabRequests) tabRequests.details += 1;
      const division = new URL(request.url).searchParams.get('divisionId');
      const leave = params.queue === 'leave-requests';
      const href = leave ? '/student/attendance/leave-absent?dashboard=pending' : firstRegister;
      const count = leave ? 3 : division === 'division-b' ? 0 : 1;
      return HttpResponse.json({
        totalCount: count,
        items: count
          ? [
              {
                id: 'register-a',
                name: 'Class 5 A',
                className: 'Class 5',
                divisionName: 'A',
                work: 'Attendance register',
                status: 'Draft',
                href,
              },
            ]
          : [],
        queue: {
          id: params.queue,
          module: 'attendance',
          priority: 'pending',
          label: leave ? 'Leave requests' : 'Registers not submitted',
          count,
          href: leave
            ? href
            : '/student/attendance/take-attendance?workspace=staff&status=not-submitted',
        },
      });
    }),
    http.get('*/api/students/dashboard/staff/activity', () =>
      HttpResponse.json({
        generatedAt: `${date}T10:00:00Z`,
        from: date,
        to: date,
        groupBy: 'day',
        milestones: [{ id: 'newInquiries', label: 'New inquiries', value: 2 }],
        buckets: [],
        recent: [],
        conversion: null,
        workflows: [],
      })
    ),
    http.get('*/api/students/dashboard/staff', async ({ request }) => {
      const params = new URL(request.url).searchParams;
      requests.push(params);
      if (params.has('date')) await waitForDate?.();
      const scopeKeys = ['boardId', 'mediumId', 'standardId', 'divisionId'] as const;
      const matching = rows.filter((row) =>
        scopeKeys.every((key) => !params.has(key) || params.get(key) === row[key])
      );
      const forwarded = new URLSearchParams({ year: 'year-1' });
      scopeKeys.forEach((key, index) => {
        const value = params.get(key);
        if (value) forwarded.set(['board', 'medium', 'class', 'division'][index], value);
      });
      return HttpResponse.json({
        options: adminOptions,
        rows: matching,
        attendance: {
          schoolDate: params.get('date') ?? date,
          schoolToday: date,
          availability: 'available',
          submitted: matching.filter(({ registerStatus }) => registerStatus === 'review').length,
          draft: matching.filter(({ registerStatus }) => registerStatus === 'draft').length,
          missing: 0,
          expected: matching.length,
        },
        activeStudents: matching.reduce((total, row) => total + row.studentCount, 0),
        admissions: params.get('includeAdmissions')
          ? {
              metrics: [
                {
                  id: 'openInquiries',
                  label: 'Open inquiries',
                  value: 2,
                  permission: 'Students.Admissions.Inquiries.View',
                  href: '/student/admissions/inquiries',
                },
              ],
              workGroups: [],
              charts: [],
            }
          : undefined,
        leaveAnalytics: params.has('from')
          ? {
              from: params.get('from'),
              to: params.get('to'),
              pending: 3,
              approved: 1,
              rejected: 0,
              href: '/student/attendance/leave-absent?dashboard=pending',
            }
          : undefined,
        directoryHref: `/student/records/directory?population=Active&${forwarded}`,
        pendingLeave: 3,
        leaveHref: `/student/attendance/leave-absent?dashboard=pending&${forwarded}`,
      });
    })
  );
}

function choose(label: string, option: string) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  fireEvent.click(screen.getByRole('option', { name: option }));
}

it('matches the assigned divisions and pending registers to the same filtered class rows', async () => {
  const requests: URLSearchParams[] = [];
  serveStaff(requests);
  mountAdmin();

  expect(await screen.findByRole('heading', { name: 'Class Attendance' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'View assigned divisions (2)' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'View pending registers (1)' })).toBeVisible();
  expect(screen.getByText('1 / 2')).toBeVisible();
  expect(screen.getAllByRole('link', { name: 'View register for Class 5 A' })).toHaveLength(1);
  expect(
    screen.queryByRole('link', { name: 'View register for Class 5 B' })
  ).not.toBeInTheDocument();

  choose('Board', 'CBSE');
  await screen.findByRole('heading', { name: 'Class Attendance' });
  choose('Medium', 'English');
  await screen.findByRole('heading', { name: 'Class Attendance' });
  choose('Class', 'Class 5');
  await screen.findByRole('heading', { name: 'Class Attendance' });
  choose('Division', 'A');
  expect(await screen.findByRole('button', { name: 'View assigned divisions (1)' })).toBeVisible();
  expect(Object.fromEntries(requests.at(-1) ?? [])).toMatchObject({
    academicYearId: 'year-1',
    boardId: 'board-1',
    mediumId: 'medium-1',
    standardId: 'class-5',
    divisionId: 'division-a',
  });
  expect(screen.getByRole('link', { name: 'View student list' })).toHaveAttribute(
    'href',
    expect.stringContaining('division=division-a')
  );
  expect(await screen.findByRole('button', { name: 'View Leave requests' })).toBeVisible();
  const activeStudents = within(screen.getByRole('group', { name: 'Active students' }));
  expect(activeStudents.getByRole('heading', { name: '25' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'View pending registers (1)' }));
  const dialog = within(await screen.findByRole('dialog', { name: 'Pending registers' }));
  expect(dialog.getAllByRole('row')).toHaveLength(2);
  expect(dialog.getByRole('link', { name: 'View register for Class 5 A' })).toHaveAttribute(
    'href',
    firstRegister
  );
});

it('keeps the attendance picker mounted while a new date loads without showing old counts', async () => {
  const requests: URLSearchParams[] = [];
  let finishDateRequest = () => {};
  const waiting = new Promise<void>((resolve) => {
    finishDateRequest = resolve;
  });
  serveStaff(requests, undefined, () => waiting);
  mountAdmin();

  expect(await screen.findByText('1 / 2')).toBeVisible();
  const picker = screen.getByRole('button', { name: /Choose date/ });
  fireEvent.click(picker);
  fireEvent.click(await screen.findByRole('gridcell', { name: '7' }));
  try {
    expect(await screen.findByLabelText('Loading attendance')).toBeVisible();
    expect(screen.getByRole('button', { name: /Choose date/ })).toBe(picker);
    expect(screen.queryByText('1 / 2')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'View pending registers (1)' })
    ).not.toBeInTheDocument();
    expect(requests.at(-1)?.get('date')).toBe('2026-12-07');
  } finally {
    await act(async () => finishDateRequest());
  }
  expect(await screen.findByText('1 / 2')).toBeVisible();
});

it('keeps independently authorized Activity and Tasks available on a failed staff summary', async () => {
  // The local clock is already on the 9th in India, the school API still reports the 8th.
  vi.setSystemTime(new Date('2026-12-08T19:15:00Z'));
  try {
    serveStaff(
      [],
      [...adminContext.links.filter(({ id }) => id === 'inquiries'), ...attendanceLinks]
    );
    const activityDates: (string | null)[] = [];
    mswServer.use(
      http.get('*/api/students/dashboard/staff', () => HttpResponse.json({}, { status: 503 })),
      http.get('*/api/students/dashboard/staff/activity', ({ request }) => {
        const params = new URL(request.url).searchParams;
        activityDates.push(params.get('from'), params.get('to'));
        return HttpResponse.json({
          generatedAt: '2026-12-07T19:15:00Z',
          from: date,
          to: date,
          groupBy: 'day',
          milestones: [{ id: 'newInquiries', label: 'New inquiries', value: 2 }],
          buckets: [],
          recent: [],
          conversion: null,
          workflows: [],
        });
      })
    );
    mountAdmin();
    expect(await screen.findByText('The student summary could not be loaded.')).toBeVisible();
    expect(await screen.findByRole('button', { name: 'View New inquiries' })).toBeVisible();
    expect(await screen.findByRole('button', { name: 'View Leave requests' })).toBeVisible();
    expect(activityDates).toEqual([date, date]);
  } finally {
    vi.useRealTimers();
  }
});

it('omits cards, columns, and activity links without the existing effective access', async () => {
  const requests: URLSearchParams[] = [];
  serveStaff(requests, [
    ...adminContext.links.filter(({ id }) => ['directory', 'inquiries'].includes(id)),
    ...attendanceLinks,
  ]);
  mountAdmin();

  expect(await screen.findByRole('heading', { name: 'Class Attendance' })).toBeVisible();
  expect(screen.getByRole('link', { name: /Admissions inquiries/ })).toBeVisible();
  act(() => {
    getAdminStore().dispatch(
      setPermissions(
        adminPermissions.filter(
          ({ name }) =>
            ![
              'ShikshaMitra.Module.Students.Attendance',
              'ShikshaMitra.Module.Students.Enrollment',
            ].includes(name)
        )
      )
    );
  });
  expect(screen.queryByRole('group', { name: 'Registers pending' })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Admissions inquiries/ })).not.toBeInTheDocument();

  expect(await screen.findByRole('heading', { name: 'Assigned classes' })).toBeVisible();
  expect(screen.getByRole('group', { name: 'Active students' })).toBeVisible();
  expect(screen.queryByRole('group', { name: 'Registers pending' })).not.toBeInTheDocument();
  expect(screen.queryByRole('group', { name: 'Leave requests pending' })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Needs attention' })).not.toBeInTheDocument();
  expect(screen.queryByRole('columnheader', { name: 'Register status' })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /View register/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Admissions inquiries/ })).not.toBeInTheDocument();
});

it('loads only the permitted inquiries dashboard for admissions-only staff', async () => {
  const requests: URLSearchParams[] = [];
  serveStaff(
    requests,
    adminContext.links.filter(({ id }) => id === 'inquiries')
  );
  mountAdmin();

  expect(await screen.findByRole('group', { name: 'Open inquiries' })).toBeVisible();
  expect(requests.at(-1)?.get('includeAdmissions')).toBe('true');
  expect(screen.getByRole('combobox', { name: 'Board' })).toBeVisible();
  expect(screen.queryByRole('group', { name: 'Assigned divisions' })).not.toBeInTheDocument();
  expect(screen.queryByRole('group', { name: 'Active students' })).not.toBeInTheDocument();
});

it('keeps the selected scope on Analytics and Tasks and opens the assigned register', async () => {
  const requests: URLSearchParams[] = [];
  serveStaff(requests);
  mountAdmin();
  await screen.findByRole('heading', { name: 'Class Attendance' });
  choose('Board', 'CBSE');
  choose('Medium', 'English');
  choose('Class', 'Class 5');
  choose('Division', 'A');
  await screen.findByRole('button', { name: 'View assigned divisions (1)' });
  fireEvent.click(screen.getByRole('tab', { name: 'Analytics' }));
  expect(await screen.findByRole('heading', { name: 'Class-wise strength' })).toBeVisible();
  expect(requests.at(-1)?.get('divisionId')).toBe('division-a');
  fireEvent.click(screen.getByRole('tab', { name: 'Tasks' }));
  expect(await screen.findByRole('heading', { name: 'Registers not submitted' })).toBeVisible();
  expect(await screen.findByText('Class 5 A')).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Task queues' })).toBeVisible();
  expect(screen.getByRole('textbox', { name: 'Search student or reference' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Columns' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Export page' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Filters' })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'View all Registers not submitted' })).toHaveAttribute(
    'href',
    expect.stringContaining('workspace=staff')
  );
});

it('reuses recent scoped results when reopening all three tabs', async () => {
  const requests: URLSearchParams[] = [];
  const tabRequests = { filters: 0, tasks: 0, details: 0 };
  serveStaff(requests, undefined, undefined, tabRequests);
  mountAdmin();

  await screen.findByRole('heading', { name: 'Class Attendance' });
  fireEvent.click(screen.getByRole('tab', { name: 'Analytics' }));
  await screen.findByRole('heading', { name: 'Class-wise strength' });
  fireEvent.click(screen.getByRole('tab', { name: 'Tasks' }));
  await screen.findByText('Class 5 A');
  const firstVisit = { snapshots: requests.length, ...tabRequests };

  fireEvent.click(screen.getByRole('tab', { name: 'Today' }));
  await screen.findByRole('heading', { name: 'Class Attendance' });
  fireEvent.click(screen.getByRole('tab', { name: 'Analytics' }));
  await screen.findByRole('heading', { name: 'Class-wise strength' });
  fireEvent.click(screen.getByRole('tab', { name: 'Tasks' }));
  await screen.findByText('Class 5 A');
  expect({ snapshots: requests.length, ...tabRequests }).toEqual(firstVisit);

  // An owning change must discard inactive cached results and refresh the active tab.
  act(() => {
    getAdminStore().dispatch(
      studentModuleDashboardApi.util.invalidateTags([
        { type: studentType.student, id: 'MODULE-DASHBOARD' },
      ])
    );
  });
  await waitFor(() => expect(tabRequests.tasks).toBeGreaterThan(firstVisit.tasks));
  fireEvent.click(screen.getByRole('tab', { name: 'Today' }));
  await screen.findByRole('heading', { name: 'Class Attendance' });
  expect(requests.length).toBeGreaterThan(firstVisit.snapshots);
});
