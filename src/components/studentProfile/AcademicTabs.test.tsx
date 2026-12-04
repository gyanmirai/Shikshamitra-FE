import type { TimetableSlot } from 'src/screens/academic/timetable-schedule-management/timeTable/type';

import { useState } from 'react';
import { mswServer } from 'src/test/mswServer';
import { http, delay, HttpResponse } from 'msw';
import { it, vi, expect, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { screen, within, waitFor } from '@testing-library/react';
import {
  studentProfile,
  profileNavigation,
  renderProfileComponent,
} from 'src/screens/student/studentProfile/student-profile-test-fixture';

import AcademicTabs from './AcademicTabs';

const desktop = vi.hoisted(() => ({ value: true }));
vi.mock('src/hooks/use-responsive', () => ({ useResponsive: () => desktop.value }));
vi.mock(
  'src/screens/academic/timetable-schedule-management/timeTable/component/timeTableView',
  () => ({
    default: ({ timeTableData }: { timeTableData: TimetableSlot[] }) => (
      <div>
        {timeTableData.flatMap((slot) =>
          slot.dayData.map((day) => (
            <span key={`${slot.startTime}:${day.day}`}>
              {day.day}:{' '}
              {day.slotType === 'break'
                ? 'Break'
                : day.subjects.map((subject) => subject.subject).join(', ')}
            </span>
          ))
        )}
      </div>
    ),
  })
);

const base = '*/api/students/records/:studentId/academic';
const timetableGrant = 'Academics.Timetable.TimetableManagement.View';
const tasksGrant = 'Academics.HomeworkAndAssignment.LearningTasks.View';
const dashboardGrant = 'Academics.Dashboard.View';
const scheduleGrant = 'Academics.Examination.ScheduleExam.View';
const resultsGrant = 'Academics.Examination.ResultCreation.View';
const student = {
  ...studentProfile,
  academicYearId: 'selected-year',
  recordsAccess: 'Full' as const,
};

const response = (body: object, year = student.academicYearId) =>
  HttpResponse.json({
    data: {
      studentId: student.studentId,
      academicYearId: year,
      availability: 'available',
      ...body,
    },
  });

const period = (name: string, day = 'Monday') => ({
  day,
  startTime: '09:00:00',
  endTime: '09:40:00',
  isBreak: false,
  subjectName: name,
});

beforeEach(() => {
  desktop.value = true;
  profileNavigation.query = `?student=${student.studentId}&view=academic`;
});

it('requests only the active section, uses the profile year, and keeps deep links keyboard accessible', async () => {
  const reads: string[] = [];
  mswServer.use(
    http.get(`${base}/:section`, ({ params, request }) => {
      reads.push(String(params.section));
      expect(new URL(request.url).searchParams.get('academicYearId')).toBe('selected-year');
      if (params.section === 'timetable') {
        return response({
          periods: [
            period('Art'),
            { ...period('', 'Wednesday'), isBreak: true },
            period('Music', 'Sunday'),
          ],
        });
      }
      return response({
        items: [
          {
            id: 'task-1',
            title: 'Read chapter 2',
            type: 'homework',
            subjectName: 'English',
            status: 'pending',
          },
        ],
        totalCount: 1,
      });
    })
  );
  renderProfileComponent(<AcademicTabs student={student} />, [timetableGrant, tasksGrant]);

  expect(screen.getByRole('tablist', { name: 'Academic sections' })).toHaveAttribute(
    'aria-orientation',
    'vertical'
  );
  expect(await screen.findByText('Sun: Music')).toBeInTheDocument();
  expect(screen.getByText('Wed: Break')).toBeInTheDocument();
  expect(reads).toEqual(['timetable']);
  const tab = screen.getByRole('tab', { name: 'Homework & Assignments' });
  expect(tab).toHaveAttribute('href', expect.stringContaining('academicSection=learning-tasks'));
  expect(tab).toHaveStyle({ whiteSpace: 'nowrap' });
  tab.focus();
  await userEvent.keyboard('{Enter}');
  expect(await screen.findByText('Read chapter 2')).toBeInTheDocument();
  expect(screen.getByRole('tabpanel', { name: 'Homework & Assignments' })).toBeInTheDocument();
  expect(tab).toHaveAttribute('aria-selected', 'true');
  expect(tab).toHaveStyle({ whiteSpace: 'nowrap' });
  expect(reads).toEqual(['timetable', 'learning-tasks']);
});

it('uses horizontal tabs on mobile and blocks requests for a section without its exact grant', async () => {
  desktop.value = false;
  profileNavigation.query += '&academicSection=timetable';
  const request = vi.fn(() => response({ periods: [period('Art')] }));
  mswServer.use(http.get(`${base}/timetable`, request));
  renderProfileComponent(<AcademicTabs student={student} />, [
    'Academics.Timetable.TimetableManagement',
  ]);

  expect(screen.getByRole('tablist', { name: 'Academic sections' })).not.toHaveAttribute(
    'aria-orientation',
    'vertical'
  );
  expect(screen.getByRole('alert')).toHaveTextContent('You don’t have access');
  expect(request).not.toHaveBeenCalled();
});

it('keeps the Homework header filters connected to the table and its clear action', async () => {
  profileNavigation.query += '&academicSection=learning-tasks';
  const filters: { subject: string | null; status: string | null }[] = [];
  mswServer.use(
    http.get(`${base}/learning-tasks`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      filters.push({ subject: params.get('subjectId'), status: params.get('status') });
      return response({ items: [], totalCount: 0, subjects: [{ id: 'english', name: 'English' }] });
    })
  );
  renderProfileComponent(<AcademicTabs student={student} />, [tasksGrant]);

  const panel = screen.getByRole('tabpanel', { name: 'Homework & Assignments' });
  const controls = within(panel).getByRole('group', { name: 'Homework filters' });
  await within(panel).findByText('No published homework or assignments for this student.');
  const subject = within(controls).getByRole('combobox', { name: 'Subject' });
  const status = within(controls).getByRole('combobox', { name: 'Status' });

  await userEvent.click(subject);
  await userEvent.click(screen.getByRole('option', { name: 'English' }));
  await userEvent.click(status);
  await userEvent.click(screen.getByRole('option', { name: 'Pending' }));
  await waitFor(() => expect(filters).toContainEqual({ subject: 'english', status: 'pending' }));

  await userEvent.click(await within(panel).findByRole('button', { name: 'Clear filters' }));
  expect(subject).toHaveTextContent('All subjects');
  expect(status).toHaveTextContent('All statuses');
});

it('offers retry after a failed request and distinguishes an unpublished timetable', async () => {
  const request = vi
    .fn()
    .mockImplementationOnce(() => new HttpResponse(null, { status: 500 }))
    .mockImplementationOnce(() => response({ availability: 'noPublishedTimetable' }));
  mswServer.use(http.get(`${base}/timetable`, request));
  renderProfileComponent(<AcademicTabs student={student} />, [timetableGrant]);

  expect(await screen.findByRole('alert')).toHaveTextContent('couldn’t be loaded');
  await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(
    await screen.findByText('No published timetable for this class and division.')
  ).toBeInTheDocument();
  expect(request).toHaveBeenCalledTimes(2);
});

it('shows a scope restriction when the server denies access to the selected placement', async () => {
  mswServer.use(
    http.get(`${base}/timetable`, () =>
      HttpResponse.json(
        { error: { code: 'UserScope:AccessDenied', message: 'Placement is out of scope' } },
        { status: 400 }
      )
    )
  );
  renderProfileComponent(<AcademicTabs student={student} />, [timetableGrant]);

  expect(await screen.findByRole('alert')).toHaveTextContent('You don’t have access');
  expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
});

it('keeps a previous-year schedule hidden while the selected year loads', async () => {
  mswServer.use(
    http.get(`${base}/timetable`, async ({ request }) => {
      const year = new URL(request.url).searchParams.get('academicYearId')!;
      if (year === 'next-year') await delay(80);
      return response({ periods: [period(year === 'next-year' ? 'Science' : 'Art')] }, year);
    })
  );
  function SelectYear() {
    const [year, setYear] = useState(student.academicYearId);
    return (
      <>
        <button type="button" onClick={() => setYear('next-year')}>
          Change year
        </button>
        <AcademicTabs student={{ ...student, academicYearId: year }} />
      </>
    );
  }
  renderProfileComponent(<SelectYear />, [timetableGrant]);

  expect(await screen.findByText('Mon: Art')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Change year' }));
  expect(screen.queryByText('Mon: Art')).not.toBeInTheDocument();
  expect(await screen.findByText('Mon: Science')).toBeInTheDocument();
});

it('reloads on a same-year division change without sending placement to the API', async () => {
  const read = vi
    .fn()
    .mockImplementationOnce(() => response({ periods: [period('Art')] }))
    .mockImplementationOnce(() => response({ periods: [period('Science')] }));
  mswServer.use(
    http.get(`${base}/timetable`, ({ request }) => {
      expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({
        academicYearId: 'selected-year',
      });
      return read();
    })
  );
  function ChangeDivision() {
    const [divisionId, setDivisionId] = useState(student.divisionId);
    return (
      <>
        <button type="button" onClick={() => setDivisionId('other-division')}>
          Change division
        </button>
        <AcademicTabs student={{ ...student, divisionId }} />
      </>
    );
  }
  renderProfileComponent(<ChangeDivision />, [timetableGrant]);

  expect(await screen.findByText('Mon: Art')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Change division' }));
  expect(screen.queryByText('Mon: Art')).not.toBeInTheDocument();
  expect(await screen.findByText('Mon: Science')).toBeInTheDocument();
  expect(read).toHaveBeenCalledTimes(2);
});

it.each([true, false])(
  'shows released paper marks only with result access (%s)',
  async (canReadResults) => {
    profileNavigation.query += '&academicSection=exams';
    const exam = {
      id: 'exam-1',
      title: 'Midterm',
      status: 'completed',
      resultStatus: 'published',
      examDate: '2026-09-14',
    };
    const detail = vi.fn(() =>
      response({
        item: {
          ...exam,
          papers: [
            {
              id: 'paper-1',
              subjectName: 'English',
              examDate: '2026-09-14',
              totalMarks: 50,
              marksObtained: 0,
              isAbsent: false,
            },
            {
              id: 'paper-2',
              subjectName: 'Art',
              examDate: '2026-09-15',
              totalMarks: 50,
              isAbsent: true,
            },
          ],
        },
      })
    );
    mswServer.use(
      http.get(`${base}/exams`, () => response({ items: [exam], totalCount: 1 })),
      http.get(`${base}/exams/exam-1`, detail)
    );
    renderProfileComponent(<AcademicTabs student={student} />, [
      scheduleGrant,
      ...(canReadResults ? [resultsGrant] : []),
    ]);

    expect(await screen.findByText('Midterm')).toBeInTheDocument();
    expect(detail).not.toHaveBeenCalled();
    await userEvent.click(screen.getByText('Midterm'));
    const dialog = await screen.findByRole('dialog', { name: 'Midterm' });
    expect(await within(dialog).findByText('English')).toBeInTheDocument();
    if (canReadResults) {
      expect(within(dialog).getByText('0 / 50')).toBeInTheDocument();
      expect(within(dialog).getByText('Absent')).toBeInTheDocument();
    } else {
      expect(within(dialog).queryByText('0 / 50')).not.toBeInTheDocument();
      expect(within(dialog).queryByText('Absent')).not.toBeInTheDocument();
    }
    expect(detail).toHaveBeenCalledTimes(1);
  }
);

it('opens Examination filtered to the subject when released marks are accessible', async () => {
  profileNavigation.query += '&academicSection=subject-performance';
  const exams = vi.fn(() => response({ items: [], totalCount: 0 }));
  mswServer.use(
    http.get(`${base}/subject-performance`, () =>
      response({
        items: [
          { subjectId: 'subject-1', subjectName: 'English', examCount: 2, averagePercentage: 75 },
        ],
      })
    ),
    http.get(`${base}/exams`, ({ request }) => {
      expect(new URL(request.url).searchParams.get('subjectId')).toBe('subject-1');
      return exams();
    })
  );
  renderProfileComponent(<AcademicTabs student={student} />, [
    dashboardGrant,
    scheduleGrant,
    resultsGrant,
  ]);
  const view = await screen.findByRole('link', { name: 'View exam marks for English' });
  expect(view).toHaveAttribute('href', expect.stringContaining('academicSubject=subject-1'));
  await userEvent.click(view);
  await waitFor(() => expect(exams).toHaveBeenCalledTimes(1));
});

it('clears a subject drilldown from a different academic year before requesting exams', async () => {
  profileNavigation.query +=
    '&academicSection=exams&academicSubject=old-subject&academicSubjectContext=old-year';
  const exams = vi.fn();
  mswServer.use(
    http.get(`${base}/exams`, ({ request }) => {
      expect(new URL(request.url).searchParams.has('subjectId')).toBe(false);
      exams();
      return response({ items: [], totalCount: 0 });
    })
  );
  renderProfileComponent(<AcademicTabs student={student} />, [scheduleGrant]);

  expect(await screen.findByText('No eligible exams for this student.')).toBeInTheDocument();
  expect(profileNavigation.query).not.toContain('academicSubject');
  expect(exams).toHaveBeenCalledTimes(1);
});
