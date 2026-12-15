import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { setPermissions } from 'src/redux/auth/authSlice';
import { act, screen, within, fireEvent } from '@testing-library/react';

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
  waitForDate?: () => Promise<void>
) {
  mswServer.use(
    http.get('*/api/students/dashboard/context', () =>
      HttpResponse.json({ ...adminContext, mode: 'leadership', isCommonStaff: true, links })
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
  expect(screen.getByRole('link', { name: 'View requests' })).toHaveAttribute(
    'href',
    expect.stringContaining('dashboard=pending')
  );
  expect(
    within(screen.getByRole('group', { name: 'Active students' })).getByText('25')
  ).toBeVisible();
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
  expect(screen.queryByRole('heading', { name: 'Needs Attention' })).not.toBeInTheDocument();
  expect(screen.queryByRole('columnheader', { name: 'Register status' })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /View register/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Admissions inquiries/ })).not.toBeInTheDocument();
});

it('keeps the permitted workspace reachable for staff without the core dashboard permissions', async () => {
  const requests: URLSearchParams[] = [];
  serveStaff(
    requests,
    adminContext.links.filter(({ id }) => id === 'inquiries')
  );
  mountAdmin();

  expect(await screen.findByRole('link', { name: /Admissions inquiries/ })).toHaveAttribute(
    'href',
    '/student/admissions/inquiries'
  );
  expect(requests).toHaveLength(0);
  expect(screen.queryByRole('combobox', { name: 'Board' })).not.toBeInTheDocument();
  expect(screen.queryByRole('group', { name: 'Assigned divisions' })).not.toBeInTheDocument();
});
