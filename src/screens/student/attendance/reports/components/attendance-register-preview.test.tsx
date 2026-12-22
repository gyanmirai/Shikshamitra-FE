import { it, vi, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import AttendanceRegisterPreview from './attendance-register-preview';

const { register, summary } = vi.hoisted(() => ({ register: vi.fn(), summary: vi.fn() }));
vi.mock('src/redux/student/attendance-management/api', () => ({
  useGetAttendanceRegisterQuery: register,
}));
vi.mock('src/redux/student/attendance-management/report-api', () => ({
  usePreviewAttendanceSummaryQuery: summary,
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

it('uses the saved gender summary request and shows eligibility and missing gender in the shared preview', () => {
  register.mockReturnValue({});
  summary.mockReturnValue({
    currentData: {
      columns: ['Class', 'Division', 'Gender', 'Strength', 'Unmarked'],
      rows: [
        {
          Class: 'Class 1',
          Division: 'All divisions',
          Gender: 'Not recorded',
          Strength: '2',
          Unmarked: '1',
        },
      ],
      totalCount: 1,
    },
  });
  const request = {
    reportType: 'DailyStrengthGenderSummary',
    academicYearId: 'year',
    startDate: '2026-12-07',
    endDate: '2026-12-07',
    belowTargetOnly: false,
    format: 'excel',
  } as const;
  const onQueue = vi.fn();
  render(
    <AttendanceRegisterPreview
      owner="tenant:staff"
      request={request}
      onClose={vi.fn()}
      onQueue={onQueue}
    />
  );

  expect(summary).toHaveBeenCalledWith(
    {
      owner: 'tenant:staff',
      request: { ...request, skipCount: 0, maxResultCount: 10 },
    },
    expect.objectContaining({ skip: false })
  );
  expect(register).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ skip: true }));
  expect(screen.getByRole('dialog', { name: 'Daily Strength & Gender Summary' })).toBeVisible();
  expect(screen.getByRole('cell', { name: 'Not recorded' })).toBeVisible();
  expect(screen.getByRole('columnheader', { name: 'Unmarked' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Queue export' }));
  expect(onQueue).toHaveBeenCalledOnce();
});

it.each([
  {
    expectedDays: 20,
    recordedDays: 18,
    missingDays: 2,
    percentage: 94.44444,
    isProvisional: true,
    displayed: '94.44%',
    state: 'Provisional',
    completion: '18/20',
  },
  {
    expectedDays: 0,
    recordedDays: 0,
    missingDays: 0,
    percentage: null,
    isProvisional: false,
    displayed: 'Not available',
    state: 'Not expected',
    completion: '0/0',
  },
])('keeps attendance calculations visible in the report preview ($state)', (row) => {
  register.mockReturnValue({
    currentData: {
      rows: [{ fullName: 'Sample Student', presentCredit: 17, ...row }],
      totalCount: 1,
    },
  });
  summary.mockReturnValue({});
  render(
    <AttendanceRegisterPreview
      owner="tenant:staff"
      request={{
        academicYearId: 'year',
        startDate: '2026-09-01',
        endDate: '2026-09-30',
        format: 'pdf',
        belowTargetOnly: false,
      }}
      onClose={vi.fn()}
    />
  );
  expect(screen.getByRole('cell', { name: row.displayed })).toBeVisible();
  expect(screen.getByRole('cell', { name: row.state })).toBeVisible();
  expect(screen.getByRole('cell', { name: row.completion })).toBeVisible();
  expect(register).toHaveBeenCalledWith(
    expect.objectContaining({ academicYearId: 'year', skipCount: 0, maxResultCount: 10 }),
    expect.objectContaining({ skip: false })
  );
});
