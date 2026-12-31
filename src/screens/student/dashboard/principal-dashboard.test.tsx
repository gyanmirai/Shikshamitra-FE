import type {
  StudentDashboardSectionKey,
  StudentModuleDashboardSection,
} from 'src/redux/student/dashboard/student-module-dashboard-types';

import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { act, screen, waitFor, fireEvent } from '@testing-library/react';

import {
  mountAdmin,
  adminContext,
  adminOptions,
  adminSection,
  adminPermissions,
  deferAdminResponse,
} from './admin-test-harness';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

const principalContext = {
  ...adminContext,
  mode: 'principal',
  links: [
    ...adminContext.links,
    {
      id: 'leave',
      label: 'Leave requests',
      description: '',
      href: '/student/attendance/leave-absent',
      icon: 'mdi:calendar-edit-outline',
      permission: 'Students.Attendance.LeaveAndAbsent.View',
      visibilityPermission: 'ShikshaMitra.Module.Students.Attendance',
    },
  ],
};

const scope = 'board=board-1&medium=medium-1&class=class-5&division=division-a';

function principalSection(key: StudentDashboardSectionKey, query: URLSearchParams) {
  const payload = adminSection(key, 'year-1', 111, query.get('date') ?? undefined);
  const metric = (id: string, value: number, permission: string, path: string, preset: string) => ({
    id,
    label: id,
    value,
    permission,
    tone: 'neutral' as const,
    href: `${path}?dashboard=${preset}&${scope}`,
  });
  if (key === 'records') {
    payload.metrics.push(
      metric(
        'classStrengthActive',
        111,
        'Students.Records.StudentList.View',
        '/student/records/directory',
        'class-strength'
      )
    );
  }
  if (key === 'admissions') {
    payload.metrics.push(
      metric('ready', 6, 'Students.Onboarding.View', '/student/onboarding/setup', 'ready')
    );
    payload.workGroups?.push(
      metric('overdueSetup', 5, 'Students.Onboarding.View', '/student/onboarding/setup', 'overdue')
    );
  }
  if (key === 'attendance' && payload.attendanceToday) {
    payload.workGroups = [
      metric(
        'leave',
        6,
        'Students.Attendance.LeaveAndAbsent.View',
        '/student/attendance/leave-absent',
        'pending'
      ),
    ];
    return {
      ...payload,
      attendanceToday: {
        ...payload.attendanceToday,
        href: `/student/attendance/take-attendance?dashboard=pending-registers&status=all&year=year-1&${scope}&date=${query.get('date') ?? '2026-12-05'}`,
        studentAttendance: { present: 578, absent: 42, onApprovedLeave: 20 },
      },
    };
  }
  return payload;
}

const servePrincipal = (requests: URLSearchParams[] = []) => {
  mswServer.use(
    http.get('*/api/students/dashboard/context', () => HttpResponse.json(principalContext)),
    http.get('*/api/students/dashboard/principal/attendance-insights', ({ request }) => {
      const query = new URL(request.url).searchParams;
      requests.push(query);
      const href = `/student/attendance/reports?${scope}`;
      const empty = query.get('divisionId') === 'division-b';
      return HttpResponse.json({
        generatedAt: '2026-12-05T12:00:00Z',
        schoolDate: query.get('schoolDate'),
        timeZone: 'Asia/Kolkata',
        from: query.get('from') ?? '2026-11-06',
        to: query.get('schoolDate'),
        reportHref: href,
        lowAttendanceClassCount: empty ? 0 : 1,
        lowAttendanceClasses: empty
          ? []
          : [
              {
                standardId: 'class-5',
                className: 'Class 5',
                divisionId: 'division-a',
                divisionName: 'A',
                expectedRegisters: 10,
                submittedRegisters: 10,
                coverage: 100,
                attendanceRate: 85,
                href,
              },
            ],
        repeatedAbsenceDetailsVisible: true,
        repeatedAbsenceStudentCount: empty ? 0 : 1,
        repeatedAbsences: empty
          ? []
          : [
              {
                studentId: 'student-1',
                enrollmentId: 'enrollment-1',
                studentName: 'Arjun Test',
                standardId: 'class-5',
                divisionId: 'division-a',
                className: 'Class 5',
                divisionName: 'A',
                consecutiveDays: 3,
                from: '2026-12-03',
                to: '2026-12-05',
                href,
              },
            ],
      });
    }),
    http.get('*/api/students/dashboard/principal/enrollment-growth', ({ request }) => {
      const query = new URL(request.url).searchParams;
      requests.push(query);
      return HttpResponse.json({
        from: query.get('from'),
        to: query.get('to'),
        groupBy: query.get('groupBy'),
        generatedAt: '2026-12-05T12:00:00Z',
        points: [
          { from: query.get('from'), to: query.get('to'), newEnrollments: 3, activeStudents: 111 },
        ],
        verifiedEnrollmentCount: 3,
        unknownEnrollmentDates: 0,
        currentActiveStudents: 111,
        netGrowth: 3,
        headcountHistoryComplete: true,
        href: `/student/records/directory?${scope}`,
      });
    }),
    http.get('*/api/students/dashboard/admin/tasks', ({ request }) => {
      requests.push(new URL(request.url).searchParams);
      return HttpResponse.json({
        generatedAt: '2026-12-05T12:00:00Z',
        schoolDate: '2026-12-05',
        queues: [
          {
            id: 'setup-overdue',
            module: 'onboarding',
            priority: 'overdue',
            label: 'Overdue student setup',
            count: 5,
            href: `/student/onboarding/setup?dashboard=overdue&${scope}`,
          },
          {
            id: 'admission-decisions',
            module: 'admissions',
            priority: 'pending',
            label: 'Admission decisions',
            count: 4,
            href: `/student/admissions/applications?dashboard=admission-decisions&${scope}`,
          },
          {
            id: 'registers-not-submitted',
            module: 'attendance',
            priority: 'pending',
            label: 'Registers not submitted',
            count: 3,
            href: `/student/attendance/take-attendance?status=not-submitted&${scope}`,
          },
        ],
      });
    }),
    http.get('*/api/students/dashboard/sections/:section', ({ request, params }) => {
      const query = new URL(request.url).searchParams;
      requests.push(query);
      return HttpResponse.json({
        data: principalSection(params.section as StudentModuleDashboardSection['key'], query),
      });
    })
  );
};

const principalPermissions = [
  ...adminPermissions,
  { name: 'Students.Attendance.Reports.View', isGranted: true },
];

it('opens Principal Today, Analytics and Tasks with the same selected scope and birthday list', async () => {
  const requests: URLSearchParams[] = [];
  servePrincipal(requests);
  mountAdmin(principalPermissions, `year=year-1&date=2026-12-05&${scope}`);

  expect(
    await screen.findByRole(
      'button',
      { name: 'Ready for activation: 6. View details' },
      { timeout: 10000 }
    )
  ).toBeVisible();
  expect(await screen.findByRole('heading', { name: "Today's birthdays" })).toBeVisible();
  expect(await screen.findByRole('heading', { name: 'Classes with low attendance' })).toBeVisible();
  expect(await screen.findByText('Arjun Test')).toBeVisible();
  expect(await screen.findByRole('link', { name: 'View registers' })).toHaveAttribute(
    'href',
    `/student/attendance/take-attendance?dashboard=pending-registers&status=all&year=year-1&${scope}&date=2026-12-05`
  );
  expect(screen.queryByText('Attendance corrections')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('tab', { name: 'Analytics' }));
  expect(await screen.findByRole('heading', { name: 'Enrollment growth' })).toBeVisible();
  expect(await screen.findByRole('heading', { name: 'Attendance follow-up' })).toBeVisible();
  expect(await screen.findByRole('heading', { name: 'Class-wise strength' })).toBeVisible();

  fireEvent.click(screen.getByRole('tab', { name: 'Today' }));
  fireEvent.click(await screen.findByRole('button', { name: 'View all repeated absences' }));
  expect(await screen.findByRole('tab', { name: 'Tasks' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  expect(await screen.findByText('1–1 of 1')).toBeVisible();
  expect(screen.getByRole('textbox', { name: 'Search student or class' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Columns' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Export' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Filters' })).not.toBeInTheDocument();
  expect(await screen.findByText('Not started')).toBeVisible();
  expect(
    await screen.findByRole('link', { name: 'View attendance for Arjun Test' })
  ).toHaveAttribute('href', expect.stringContaining('division=division-a'));
  expect(screen.getByRole('combobox', { name: 'Board' })).toHaveTextContent('CBSE');
  expect(screen.getByRole('combobox', { name: 'Medium' })).toHaveTextContent('English');
  expect(screen.getByRole('combobox', { name: 'Class' })).toHaveTextContent('Class 5');
  expect(screen.getByRole('combobox', { name: 'Division' })).toHaveTextContent('A');
  requests.forEach((request) => {
    expect(Object.fromEntries(request)).toMatchObject({
      academicYearId: 'year-1',
      boardId: 'board-1',
      mediumId: 'medium-1',
      standardId: 'class-5',
      divisionId: 'division-a',
    });
  });
  fireEvent.click(screen.getByRole('tab', { name: 'Today' }));
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Division' }));
  fireEvent.click(screen.getByRole('option', { name: 'B' }));
  await waitFor(() =>
    expect(
      requests.some((query) => query.get('schoolDate') && query.get('divisionId') === 'division-b')
    ).toBe(true)
  );
  await waitFor(() => expect(screen.queryByText('Arjun Test')).not.toBeInTheDocument());
  expect(await screen.findByText('No confirmed repeated absences')).toBeVisible();
}, 60000);

it('reapplies all four filters and withholds attendance insights and decisions without grants', async () => {
  const requests: URLSearchParams[] = [];
  servePrincipal(requests);
  mountAdmin(
    adminPermissions.filter(({ name }) => name !== 'Students.Admissions.Applications.Add')
  );

  const select = async (label: string, option: string) => {
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: label }));
    fireEvent.click(await screen.findByRole('option', { name: option }));
  };
  await select('Board', 'CBSE');
  await select('Medium', 'English');
  await select('Class', 'Class 5');
  await select('Division', 'A');

  await waitFor(() =>
    expect(
      requests.some(
        (query) =>
          query.get('boardId') === 'board-1' &&
          query.get('mediumId') === 'medium-1' &&
          query.get('standardId') === 'class-5' &&
          query.get('divisionId') === 'division-a'
      )
    ).toBe(true)
  );
  expect(screen.queryByText('Admission decisions')).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Repeated absences' })).not.toBeInTheDocument();
}, 60000);
it('shows Principal summaries while unfiltered choices load', async () => {
  servePrincipal();
  const filters = deferAdminResponse();
  const requestFilters = vi.fn();
  mswServer.use(
    http.get('*/api/students/dashboard/filters', async () => {
      requestFilters();
      await filters.promise;
      return HttpResponse.json({ data: adminOptions });
    })
  );
  mountAdmin(principalPermissions);
  await waitFor(() => expect(requestFilters).toHaveBeenCalledOnce());
  try {
    expect(
      await screen.findByRole('heading', { name: 'Classes with low attendance' })
    ).toBeVisible();
    expect(
      screen.queryByRole('status', { name: 'Loading student dashboard' })
    ).not.toBeInTheDocument();
  } finally {
    act(() => filters.release());
  }
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: 'Board' })).not.toHaveAttribute(
      'aria-disabled',
      'true'
    )
  );
}, 30000);
