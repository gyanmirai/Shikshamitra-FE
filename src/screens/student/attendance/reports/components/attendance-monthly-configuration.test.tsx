import dayjs from 'dayjs';
import { it, vi, expect } from 'vitest';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { render, screen, fireEvent } from '@testing-library/react';

import AttendanceRegisterConfiguration from './attendance-register-configuration';

const { update } = vi.hoisted(() => ({ update: vi.fn() }));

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
  expect(screen.getByRole('combobox', { name: 'Gender' })).toHaveTextContent('Not recorded');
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
    standardId: 'class-1',
    startDate: '2026-11-20',
    endDate: '2026-12-05',
    belowTargetOnly: false,
    gender: 'NotRecorded',
    format: 'excel',
  });
});
