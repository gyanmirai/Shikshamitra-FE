import type { ReactNode } from 'react';
import type { StudentRecordProfile } from 'src/redux/student/student-profile-types';

import { it, vi, expect, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { act, screen, render, within, fireEvent } from '@testing-library/react';

import Attendance from './attendance';

const state = vi.hoisted(() => ({
  push: vi.fn(),
  dispatch: vi.fn(),
  query: vi.fn(),
  calendar: vi.fn(),
  isWide: true,
  year: 'year-1',
  params: new URLSearchParams(),
  daily: [
    { date: '2026-12-02', expected: false, status: 1, late: true, halfDay: false },
    { date: '2026-12-03T00:00:00', expected: true, status: 0, late: false, halfDay: false },
    { date: '2026-12-04', expected: false, status: 2, late: false, halfDay: false },
    { date: '2026-12-05', expected: true, status: 2, late: false, halfDay: false },
    { date: '2026-12-06', expected: true, status: 1, late: false, halfDay: true },
    {
      date: '2026-12-07',
      expected: true,
      status: 2,
      late: false,
      halfDay: false,
      hasApprovedLeave: true,
    },
    {
      date: '2026-12-08',
      expected: false,
      status: 2,
      late: false,
      halfDay: false,
      exclusionReason: 'Approved leave excluded by recorded policy',
    },
  ],
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/student/profile',
  useSearchParams: () => state.params,
  useRouter: () => ({ push: state.push }),
}));

vi.mock('react-redux', () => ({
  useSelector: () => (state.year ? { id: state.year } : undefined),
  useDispatch: () => state.dispatch,
}));

vi.mock('src/hooks/use-responsive', () => ({
  useResponsive: () => state.isWide,
}));

vi.mock('src/redux/student/attendance-management/api', () => ({
  useGetAttendanceSummaryQuery: (args: unknown, options: { skip: boolean }) => {
    state.query(args, options);
    return {
      currentData: options.skip
        ? undefined
        : {
            daily: state.daily,
            percentage: 100,
            recordedDays: 1,
            expectedDays: 2,
            missingDays: 1,
            isProvisional: true,
          },
    };
  },
}));

vi.mock('src/components/calender', () => ({
  default: (props: {
    data: { id: string; start: string; title: string }[];
    initialView: string;
    dateClick?: (arg: { dateStr: string }) => void;
    eventContent: (arg: {
      event: { id: string; startStr: string; title: string };
      view: { type: string };
    }) => ReactNode;
  }) => {
    state.calendar(props);
    return (
      <div>
        Shared calendar
        <button type="button" onClick={() => props.dateClick?.({ dateStr: '2026-12-03' })}>
          December 3
        </button>
        {props.data.map(({ id, start, title }) => (
          <div key={id}>
            {props.eventContent({
              event: { id, startStr: start, title },
              view: { type: props.initialView },
            })}
          </div>
        ))}
      </div>
    );
  },
}));

vi.mock('src/sections/calendar/calendar-date-navigator', () => ({
  CalendarDateNavigator: ({ onNextDate }: { onNextDate: () => void }) => (
    <button type="button" onClick={onNextDate}>
      Next month
    </button>
  ),
}));

vi.mock('src/components/customizabaleTable', () => ({
  default: ({ data }: { data: { date: string; detail: string; statusLabel: string }[] }) => (
    <table aria-label="Daily attendance history">
      <tbody>
        {data.map((row) => (
          <tr key={row.date}>
            <td>{row.statusLabel}</td>
            <td>{row.detail}</td>
          </tr>
        ))}
      </tbody>
    </table>
  ),
}));

const student = { studentId: 'student-1' } as StudentRecordProfile;

beforeEach(() => {
  vi.clearAllMocks();
  state.params = new URLSearchParams('student=student-1&view=attendance&attendanceMonth=2026-12');
  state.year = 'year-1';
  state.isWide = true;
});

it('shows only supported attendance labels in the default calendar', () => {
  render(<Attendance student={student} />);

  expect(screen.getByRole('button', { name: 'Calendar' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText('Shared calendar', { exact: true })).toBeVisible();
  expect(screen.getByText('Present')).toHaveStyle({ lineHeight: 'normal' });
  expect(state.calendar).toHaveBeenLastCalledWith(
    expect.objectContaining({
      initialDate: '2026-12-01',
      initialView: 'dayGridMonth',
      editable: false,
      selectable: false,
      data: [
        expect.objectContaining({ start: '2026-12-02', allDay: true, title: 'Present' }),
        expect.objectContaining({ start: '2026-12-05', allDay: true, title: 'Absent' }),
        expect.objectContaining({ start: '2026-12-06', allDay: true, title: 'Half-day' }),
        expect.objectContaining({ start: '2026-12-07', allDay: true, title: 'Leave' }),
        expect.objectContaining({ start: '2026-12-08', allDay: true, title: 'Leave' }),
      ],
    })
  );
});

it('opens the day details from a keyboard-focused agenda entry', async () => {
  state.isWide = false;
  render(<Attendance student={student} />);

  const entry = screen.getByRole('button', { name: '02 Dec 2026: Present' });
  act(() => entry.focus());
  await userEvent.keyboard('{Enter}');

  const dialog = within(screen.getByRole('dialog', { name: 'Attendance Details' }));
  const help = dialog.getByRole('button', { name: 'Attendance Details information' });
  const status = dialog.getByText('Present', { exact: true });
  expect(help.compareDocumentPosition(status)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(dialog.getByRole('heading', { name: 'Daily record' })).toBeVisible();
  expect(dialog.getByText('Late')).toBeVisible();
});

it('opens details when a date without a status badge is clicked', async () => {
  render(<Attendance student={student} />);

  await userEvent.click(screen.getByRole('button', { name: 'December 3' }));

  const dialog = within(screen.getByRole('dialog', { name: 'Attendance Details' }));
  expect(dialog.getByText('03/12/2026')).toBeVisible();
  expect(dialog.getByText('No attendance mark recorded.')).toBeVisible();
});

it('keeps the monthly summary out of both attendance views', () => {
  render(<Attendance student={student} />);

  expect(screen.queryByText(/Recorded\s+1\/2/)).not.toBeInTheDocument();
  expect(screen.queryByText('Provisional')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Table' }));
  expect(screen.queryByText(/Recorded\s+1\/2/)).not.toBeInTheDocument();
  expect(screen.queryByText('Provisional')).not.toBeInTheDocument();
});

it('shares the month and attendance data when switching views and navigating', () => {
  render(<Attendance student={student} />);
  fireEvent.click(screen.getByRole('button', { name: 'Table' }));

  expect(screen.getByRole('table', { name: 'Daily attendance history' })).toBeVisible();
  expect(screen.getAllByText('Not expected')).toHaveLength(3);
  expect(screen.getByText('Unmarked')).toBeVisible();
  expect(screen.getByText('Late')).toBeVisible();
  expect(state.query).toHaveBeenLastCalledWith(
    {
      studentId: 'student-1',
      academicYearId: 'year-1',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
    },
    { skip: false }
  );
  expect(state.push).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
  expect(state.push).toHaveBeenCalledWith(
    '/student/profile?student=student-1&view=attendance&attendanceMonth=2027-01',
    { scroll: false }
  );
});

it('withholds the attendance workspace before an academic year is selected', () => {
  state.year = '';
  render(<Attendance student={student} />);

  expect(
    screen.getByText('Select an academic year to view this student’s attendance.')
  ).toBeVisible();
  expect(state.query).toHaveBeenLastCalledWith(expect.anything(), { skip: true });
  expect(state.calendar).not.toHaveBeenCalled();
});
