import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AttendanceReportJob } from 'src/redux/student/attendance-management/report-api';

import { it, vi, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import AttendanceReportHistory from './attendance-report-history';

const { history, cancel } = vi.hoisted(() => ({ history: vi.fn(), cancel: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('src/redux/student/attendance-management/report-api', () => ({
  useGetAttendanceReportHistoryQuery: history,
  useCancelAttendanceReportMutation: () => [cancel, { isLoading: false }],
  useDownloadAttendanceReportMutation: () => [vi.fn(), { isLoading: false }],
}));
vi.mock('src/components/iconify', () => ({ Iconify: ({ icon }: { icon: string }) => <span data-icon={icon} /> }));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({ columns, data }: { columns: IColumn[]; data: AttendanceReportJob[] }) => (
    <table>
      <thead>
        <tr>{columns.map(({ id, label, headerAlign }) => <th key={id} style={{ textAlign: headerAlign }}>{label}</th>)}</tr>
      </thead>
      <tbody>
        {data.map((job) => (
          <tr key={job.id}>
            {columns.map(({ id, render: renderCell }) => (
              <td key={id}>{renderCell?.(job[id as keyof AttendanceReportJob], job)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  ),
}));
vi.mock('./attendance-register-preview', () => ({
  default: ({ request }: { request: AttendanceReportJob['request'] }) => (
    <div role="dialog">{request.startDate}</div>
  ),
}));

const job: AttendanceReportJob = {
  id: 'attendance-job',
  reportType: 'EligibleRegister',
  format: 'pdf',
  status: 'Completed',
  fileName: 'eligible-attendance-register-2026-12-18.pdf',
  creationTime: new Date(2026, 11, 18, 16, 5).toISOString(),
  canDownload: true,
  request: {
    format: 'pdf',
    academicYearId: 'saved-year',
    startDate: '2026-12-01',
    endDate: '2026-12-18',
    belowTargetOnly: false,
  },
};

function show(item: AttendanceReportJob) {
  history.mockReturnValue({ currentData: { items: [item], totalCount: 1 } });
  render(
    <AttendanceReportHistory
      owner="school:user"
      canGenerate
      actions={null}
      recentJob={null}
      onHistoryLoaded={vi.fn()}
    />
  );
}

it('uses the five shared history columns and opens the saved report and protected PDF', () => {
  const open = vi.spyOn(window, 'open').mockImplementation(() => null);
  try {
    show(job);
    expect(screen.getAllByRole('columnheader').map(({ textContent }) => textContent)).toEqual([
      'Report type', 'File name', 'Created', 'Rows', 'Actions',
    ]);
    expect(screen.getByRole('columnheader', { name: 'Actions' })).toHaveStyle({ textAlign: 'left' });
    expect(screen.getByRole('button', { name: 'Open PDF for Student Attendance Register' }).querySelector('[data-icon="mdi:file-pdf-box"]')).toBeTruthy();
    expect(screen.getByText('Student Attendance Register - 18-12-2026.pdf')).toBeInTheDocument();
    expect(screen.getByText('18-12-2026 4:05 PM')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'View report for Student Attendance Register' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('2026-12-01');
    fireEvent.click(screen.getByRole('button', { name: 'Open PDF for Student Attendance Register' }));
    expect(open).toHaveBeenCalledOnce();
  } finally {
    open.mockRestore();
  }
});

it('keeps queued status and cancellation accessible while a file is unavailable', () => {
  show({ ...job, status: 'Queued', canDownload: false, canCancel: true });
  expect(screen.getByText('Queued')).toBeInTheDocument();
  expect(screen.getByRole('progressbar', { name: 'Report queued' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Cancel generation of Student Attendance Register' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^Open PDF/ })).not.toBeInTheDocument();
});
