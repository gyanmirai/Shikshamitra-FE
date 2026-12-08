import type {
  StudentDashboardSectionKey,
  StudentModuleDashboardSection,
} from 'src/redux/student/dashboard/student-module-dashboard-types';

import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { act, screen, within, waitFor, fireEvent } from '@testing-library/react';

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
    http.get('*/api/students/dashboard/sections/:section', ({ request, params }) => {
      const query = new URL(request.url).searchParams;
      requests.push(query);
      return HttpResponse.json({
        data: principalSection(params.section as StudentModuleDashboardSection['key'], query),
      });
    })
  );
};

it('uses the approved Principal layout and sends the selected hierarchy to its summary queries', async () => {
  const requests: URLSearchParams[] = [];
  servePrincipal(requests);
  mountAdmin(adminPermissions, `year=year-1&${scope}`);

  const board = await screen.findByRole('combobox', { name: 'Board' });
  const totals = await screen.findByRole('link', {
    name: 'Ready for activation: 6. Open workspace',
  });
  const attendance = await screen.findByRole('heading', { name: 'Today’s Attendance' });
  const dashboard = screen.getByRole('region', { name: 'Student dashboard' });
  const positions = Array.from(dashboard.querySelectorAll('*'));
  expect(
    positions.filter((element) => [board, totals, attendance].includes(element as HTMLElement))
  ).toEqual([board, totals, attendance]);
  expect(totals).toHaveAttribute('href', `/student/onboarding/setup?dashboard=ready&${scope}`);
  expect(await screen.findByText('640 students in submitted registers')).toBeVisible();
  expect(screen.getByRole('progressbar', { name: 'Registers submitted' })).toHaveAttribute(
    'aria-valuetext',
    expect.stringMatching(/\d+ of \d+ registers submitted/)
  );
  expect(await screen.findByRole('link', { name: 'View registers' })).toHaveAttribute(
    'href',
    `/student/attendance/take-attendance?dashboard=pending-registers&status=all&year=year-1&${scope}&date=2026-12-05`
  );
  expect(await screen.findByText('111 active students')).toBeVisible();
  const strength = within(await screen.findByRole('table', { name: 'Class-wise strength table' }));
  expect(strength.getAllByRole('columnheader').map((cell) => cell.textContent?.trim())).toEqual([
    'Class',
    'Boys',
    'Girls',
    'Not recorded',
    'Total students',
    'Action',
  ]);
  const attention = within(await screen.findByRole('list', { name: 'Work needing attention' }));
  expect(attention.getAllByRole('listitem')).toHaveLength(3);
  expect(attention.getByRole('link', { name: 'View overdue student setup' })).toHaveAttribute(
    'href',
    `/student/onboarding/setup?dashboard=overdue&${scope}`
  );
  expect(attention.queryByText('Attendance corrections')).not.toBeInTheDocument();
  expect(
    screen.queryByRole('heading', { name: /birthdays|admission stages/i })
  ).not.toBeInTheDocument();
  expect(requests).toHaveLength(3);
  requests.forEach((request) => {
    expect(Object.fromEntries(request)).toMatchObject({
      academicYearId: 'year-1',
      boardId: 'board-1',
      mediumId: 'medium-1',
      standardId: 'class-5',
      divisionId: 'division-a',
    });
  });
});

it('reapplies the four filters from the UI and hides decisions without the owning action grant', async () => {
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

  const filters = {
    boardId: 'board-1',
    mediumId: 'medium-1',
    standardId: 'class-5',
    divisionId: 'division-a',
  };
  await waitFor(() => {
    expect(
      requests.filter((query) =>
        Object.entries(filters).every(([key, value]) => query.get(key) === value)
      )
    ).toHaveLength(3);
  });
  const attention = within(await screen.findByRole('list', { name: 'Work needing attention' }));
  expect(attention.queryByText('Admission decisions')).not.toBeInTheDocument();
  expect(await screen.findByRole('link', { name: 'View students in Class 5' })).toHaveAttribute(
    'href',
    expect.stringContaining('division=division-a')
  );
});

it('shows one startup skeleton while Principal filters load', async () => {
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
  mountAdmin();
  await waitFor(() => expect(requestFilters).toHaveBeenCalledOnce());
  expect(screen.getAllByRole('status', { name: 'Loading student dashboard' })).toHaveLength(1);
  expect(screen.queryByRole('combobox', { name: 'Board' })).not.toBeInTheDocument();
  act(() => filters.release());
  expect(await screen.findByRole('combobox', { name: 'Board' })).toBeVisible();
});
