import { it, vi, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { screen, within, fireEvent } from '@testing-library/react';

import { mountAdmin, adminContext } from './admin-test-harness';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

it('shows the merged work card and keeps the birthday card and its roster link on the same assignment', async () => {
  const birthdayReads: URLSearchParams[] = [];
  const assignedClass = {
    boardId: 'board-1',
    mediumId: 'medium-1',
    boardName: 'CBSE',
    mediumName: 'English',
    standardId: 'class-5',
    divisionId: 'division-a',
    className: 'Class 5',
    divisionName: 'A',
  };
  mswServer.use(
    http.get('*/api/students/dashboard/context', () =>
      HttpResponse.json({ ...adminContext, mode: 'teacher' })
    ),
    http.get('*/api/students/dashboard/teacher', () =>
      HttpResponse.json({
        classes: [assignedClass],
        registers: [{ ...assignedClass, status: 'missing', canMark: true }],
        schoolDate: '2026-12-04',
        schoolToday: '2026-12-04',
        pendingLeaveCount: 1,
        absentCount: 1,
        absences: [
          { studentId: 'student-1', name: 'Riya Shah', className: 'Class 5', divisionName: 'A' },
        ],
        canViewBirthdays: true,
      })
    ),
    http.get('*/api/students/records/birthdays', ({ request }) => {
      const query = new URL(request.url).searchParams;
      birthdayReads.push(query);
      return HttpResponse.json({
        data: {
          schoolDate: '2026-12-04',
          startDate: '2026-12-05',
          endDate: '2026-12-11',
          items: [
            {
              studentId: 'birthday-student',
              studentName: 'Mira Joshi',
              standardName: 'Class 5',
              divisionName: 'A',
              occurrenceDate: query.get('divisionId') ? '2026-12-08' : '2026-12-09',
            },
          ],
          totalCount: 1,
        },
      });
    })
  );

  mountAdmin();
  await screen.findByRole('heading', { name: 'Needs Attention' });
  expect(screen.getByRole('heading', { name: 'Absent today' })).toBeVisible();
  expect(screen.getByText('Riya Shah')).toBeVisible();
  expect(screen.getByText('Pending leave requests')).toBeVisible();
  expect(await screen.findByText('Mira Joshi')).toBeVisible();
  expect(birthdayReads.at(-1)?.get('assignedOnly')).toBe('true');
  expect(birthdayReads.at(-1)?.has('divisionId')).toBe(false);
  expect(screen.getByRole('link', { name: 'View birthdays' })).toHaveAttribute(
    'href',
    expect.stringContaining('dashboard=birthdays&assignedOnly=1&year=year-1&period=next7Days')
  );

  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'My Classes' }));
  fireEvent.click(await screen.findByRole('option', { name: 'Class 5 · A' }));
  expect(await screen.findByText('8 Dec')).toBeVisible();
  expect(birthdayReads.at(-1)?.get('divisionId')).toBe('division-a');
  expect(screen.getByRole('link', { name: 'View birthdays' })).toHaveAttribute(
    'href',
    expect.stringContaining('division=division-a')
  );

  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Birthday period' }));
  fireEvent.click(
    within(await screen.findByRole('listbox')).getByRole('option', { name: 'Today' })
  );
  expect(await screen.findByRole('link', { name: 'View birthdays' })).toHaveAttribute(
    'href',
    expect.stringContaining('period=today&division=division-a')
  );
  expect(birthdayReads.at(-1)?.get('period')).toBe('today');
});
