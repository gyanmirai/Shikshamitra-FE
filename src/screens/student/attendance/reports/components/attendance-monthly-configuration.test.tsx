import dayjs from 'dayjs';
import { it, vi, expect } from 'vitest';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { render, screen, fireEvent, within } from '@testing-library/react';

import AttendanceRegisterConfiguration from './attendance-register-configuration';

const { update, changeCriteria, resetCriteria } = vi.hoisted(() => ({ update: vi.fn(), changeCriteria: vi.fn(), resetCriteria: vi.fn() }));

vi.mock('../use-attendance-register-scope', () => ({
  useAttendanceRegisterScope: () => ({
    context: {
      params: new URLSearchParams('gender=NotRecorded&format=excel'),
      currentYear: { name: '2026–2027' },
      standards: [{ id: 'class-1', name: 'Class 1' }],
      divisions: [],
      standardId: 'class-1',
      update,
    },
    range: { fromValue: dayjs('2026-11-20'), toValue: dayjs('2026-12-05') },
    request: {
      academicYearId: 'year',
      startDate: '2026-11-20',
      endDate: '2026-12-05',
      belowTargetOnly: false,
      standardId: 'class-1',
    },
    hasScope: true,
    valid: true,
    criteria: { boardIds: [], mediumIds: [], classIds: ['class-1'], divisionIds: [], genders: ['NotRecorded'], attendanceStatuses: [], recordingStatuses: [] },
    options: { boardIds: [{ value: 'board', label: 'GSEB' }], mediumIds: [], classIds: [{ value: 'class-1', label: 'Class 1' }], divisionIds: [] },
    changeCriteria,
    resetCriteria,
  }),
}));
vi.mock('../../setting/attendance-context', () => ({ AttendanceClassFilters: () => null }));
vi.mock('./attendance-register-preview', () => ({ default: () => null }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

it('uses inclusive From and To and never sends an Attendance Type in the Date Range report', () => {
  const queue = vi.fn();
  render(
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <AttendanceRegisterConfiguration
        owner="tenant:staff"
        reportType="MonthlyStrengthSummaryDateRange"
        busy={false}
        onQueue={queue}
      />
    </LocalizationProvider>
  );

  expect(screen.getByRole('group', { name: 'From' })).toBeVisible();
  expect(screen.getByRole('group', { name: 'To' })).toBeVisible();
  expect(screen.getByRole('combobox', { name: 'Gender' })).toHaveTextContent('Not Recorded');
  expect(screen.queryByRole('combobox', { name: 'Attendance Type' })).not.toBeInTheDocument();
  const settings = screen.getByRole('region', { name: 'Report settings' });
  const preview = screen.getByRole('button', { name: 'Preview' });
  const queueAction = screen.getByRole('button', { name: 'Queue export' });
  expect(settings).toContainElement(screen.getByRole('combobox', { name: 'Format' }));
  expect(settings).not.toContainElement(preview);
  expect(settings).not.toContainElement(queueAction);
  fireEvent.click(queueAction);
  expect(queue).toHaveBeenCalledWith({
    academicYearId: 'year',
    reportType: 'MonthlyStrengthSummaryDateRange',
    startDate: '2026-11-20',
    endDate: '2026-12-05',
    belowTargetOnly: false,
    criteria: { boardIds: [], mediumIds: [], classIds: ['class-1'], divisionIds: [], genders: ['NotRecorded'], attendanceStatuses: [], recordingStatuses: [] },
    format: 'excel',
  });
});

it.each([
  'EligibleRegister', 'DailyStrengthAttendanceSummary', 'DailyStrengthGenderSummary',
  'MonthlyStrengthAttendanceSummary', 'MonthlyStrengthSummary', 'MonthlyStrengthSummaryDateRange',
] as const)('shows searchable scope checkboxes and All for %s', (reportType) => {
  render(<LocalizationProvider dateAdapter={AdapterDayjs}>
    <AttendanceRegisterConfiguration owner="tenant:staff" reportType={reportType} busy={false} onQueue={vi.fn()} />
  </LocalizationProvider>);
  ['Board', 'Medium', 'Division'].forEach((label) => expect(screen.getByRole('combobox', { name: label })).toHaveTextContent('All'));
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Board' }));
  const menu = screen.getByRole('listbox', { name: 'Board' });
  expect(within(menu).getByRole('option', { name: 'All' })).toHaveAttribute('aria-selected', 'true');
  fireEvent.change(within(menu).getByRole('textbox', { name: 'Search Board' }), { target: { value: 'GSEB' } });
  fireEvent.click(within(menu).getByRole('option', { name: 'GSEB' }));
  expect(changeCriteria).toHaveBeenCalledWith('boardIds', ['board']);
  fireEvent.keyDown(menu, { key: 'Escape' });
  expect(screen.queryByRole('textbox', { name: 'Search Report' })).not.toBeInTheDocument();
  if (reportType !== 'MonthlyStrengthSummary' && reportType !== 'MonthlyStrengthSummaryDateRange') {
    expect(screen.getByRole('combobox', { name: 'Attendance Status' })).toHaveTextContent('All');
    expect(screen.getByRole('combobox', { name: 'Recording Status' })).toHaveTextContent('All');
  }
  fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
  expect(resetCriteria).toHaveBeenCalled();
});
