import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  RecordsReportJob,
  RecordsReportInput,
} from 'src/redux/student/records/student-record-reports-api';

import { it, vi, expect, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';

import StudentReportHistory from './StudentReportHistory';

const mocks = vi.hoisted(() => ({ jobs: vi.fn(), create: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/student/reports',
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('react-redux', () => ({
  useDispatch: () => vi.fn(),
  useSelector: (selector: (state: object) => unknown) =>
    selector({
      auth: {
        permissions: [
          'Students.Records.Reports.View',
          'Students.Records.Reports.Add',
          'Students.Records.StudentList.View',
        ].map((name) => ({ name, isGranted: true })),
        sessionContext: { tenantId: 'school' },
        user: { sub: 'staff' },
      },
      confirmPopup: { isChanges: false },
    }),
}));
vi.mock('src/redux/session-cache', () => ({
  getAuthSessionCacheRevision: () => 1,
  isAuthSessionOwnerCurrent: () => true,
}));
vi.mock('src/redux/student/records/student-record-reports-api', () => ({
  useGetRecordsReportJobsQuery: mocks.jobs,
  useCreateRecordsReportMutation: () => [mocks.create, { isLoading: false }],
  useCancelRecordsReportMutation: () => [vi.fn(), { isLoading: false }],
  useDownloadRecordsReportMutation: () => [vi.fn(), { isLoading: false }],
}));
vi.mock('../hooks/use-student-report-scope-options', () => ({
  useStudentReportScopeOptions: () => ({
    currentData: { academicYears: [{ id: 'saved-year', name: '2025–26' }] },
  }),
}));
vi.mock('src/components/iconify', () => ({ Iconify: ({ icon }: { icon: string }) => <span data-icon={icon} /> }));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({ columns, data }: { columns: IColumn[]; data: RecordsReportJob[] }) => (
    <table>
      <thead>
        <tr>
          {columns.map(({ id, label, align }) => (
            <th key={id} style={{ textAlign: align }}>
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.map((job) => (
          <tr key={job.id}>
            {columns.map(({ id, render: renderCell }) => (
              <td key={id}>{renderCell?.(job[id as keyof RecordsReportJob], job)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  ),
}));
vi.mock('./ScopedStudentReportPreview', () => ({
  default: ({ request, scopeLabel }: { request: RecordsReportInput; scopeLabel: string }) => (
    <div role="dialog" data-request={JSON.stringify(request)}>
      {scopeLabel}
    </div>
  ),
}));

const completedJob: RecordsReportJob = {
  id: 'address-job',
  reportType: 'AddressLabels',
  status: 'Completed',
  format: 'pdf',
  fileName: 'address-labels.pdf',
  creationTime: '2026-12-08T06:00:00Z',
  completedAt: '2026-12-08T06:01:00Z',
  expiresAt: '2026-12-09T06:00:00Z',
  rowCount: 12,
  canDownload: true,
  request: { reportType: 'AddressLabels', academicYearId: 'saved-year', boardId: 'saved-board' },
};

beforeEach(() => vi.clearAllMocks());

it('opens the scoped preview with saved criteria and only offers the direct view and PDF actions', () => {
  mocks.jobs.mockReturnValue({ currentData: { items: [completedJob], totalCount: 1 } });
  render(<StudentReportHistory onOpenFilters={vi.fn()} />);

  expect(screen.getAllByRole('columnheader').map(({ textContent }) => textContent)).toEqual([
    'Report type',
    'File name',
    'Created',
    'Rows',
    'Actions',
  ]);
  expect(screen.getByRole('columnheader', { name: 'Actions' })).toHaveStyle({ textAlign: 'left' });
  expect(screen.getByRole('button', { name: 'Open PDF for Address Labels' }).querySelector('[data-icon="mdi:file-pdf-box"]')).toBeTruthy();
  const readableFileName = screen.getByText('Address Labels - 08-12-2026.pdf');
  expect(readableFileName).toHaveAttribute('title', 'address-labels.pdf');
  expect(screen.getByText(/08-12-2026 \d{1,2}:\d{2} [AP]M/)).toBeInTheDocument();
  expect(
    within(readableFileName.closest('tr')!)
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label'))
  ).toEqual(['View report for Address Labels', 'Open PDF for Address Labels']);
  fireEvent.click(screen.getByRole('button', { name: 'View report for Address Labels' }));
  const preview = screen.getByRole('dialog');
  expect(JSON.parse(preview.getAttribute('data-request')!)).toMatchObject(completedJob.request);
  expect(preview).toHaveTextContent('2025–26');
  expect(preview).not.toHaveTextContent(/saved-year|saved-board/);
});

it('uses the saved request format when the history row omits the file format', () => {
  const job: RecordsReportJob = {
    ...completedJob,
    reportType: 'StudentRegister',
    format: undefined,
    request: { ...completedJob.request, reportType: 'StudentRegister', format: 'pdf' },
  };
  mocks.jobs.mockReturnValue({ currentData: { items: [job], totalCount: 1 } });
  render(<StudentReportHistory onOpenFilters={vi.fn()} />);

  expect(screen.getByText(/ - 08-12-2026\.pdf$/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /^Open PDF for/ })).toBeInTheDocument();
});

it.each(['Failed', 'Expired', 'Cancelled'] as const)(
  'reopens the %s report’s saved filters without starting a job',
  (status) => {
    const job = { ...completedJob, status, canDownload: false };
    mocks.jobs.mockReturnValue({ currentData: { items: [job], totalCount: 1 } });
    const onOpenFilters = vi.fn();
    render(<StudentReportHistory onOpenFilters={onOpenFilters} />);

    fireEvent.click(screen.getByRole('button', { name: 'Generate again for Address Labels' }));
    expect(onOpenFilters).toHaveBeenCalledWith(job);
    expect(mocks.create).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /^Open PDF/ })).not.toBeInTheDocument();
  }
);

it('preserves the saved request scope action for a history-only directory report', () => {
  const legacyJob: RecordsReportJob = {
    ...completedJob,
    reportType: 'Directory',
    format: 'excel',
    request: { reportType: 'Directory', status: 'Active' },
  };
  mocks.jobs.mockReturnValue({ currentData: { items: [legacyJob], totalCount: 1 } });
  render(<StudentReportHistory onOpenFilters={vi.fn()} />);

  expect(screen.queryByRole('button', { name: 'View report for Student directory' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Download Excel for Student directory' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Generate again for Student directory' })).toBeNull();
  fireEvent.click(
    screen.getByRole('button', { name: 'View request scope for Student directory' })
  );
  expect(screen.getByRole('dialog')).toHaveTextContent('Status filter');
  expect(screen.getByRole('dialog')).toHaveTextContent('Active');
});

it('keeps confirmation-based recovery for an unavailable legacy file', () => {
  const legacyJob: RecordsReportJob = {
    ...completedJob,
    reportType: 'Directory',
    format: undefined,
    canDownload: false,
    request: { reportType: 'Directory', status: 'Active' },
  };
  mocks.jobs.mockReturnValue({ currentData: { items: [legacyJob], totalCount: 1 } });
  const onOpenFilters = vi.fn();
  render(<StudentReportHistory onOpenFilters={onOpenFilters} />);

  fireEvent.click(screen.getByRole('button', { name: 'Generate again for Student directory' }));
  expect(screen.getByRole('dialog')).toHaveTextContent('Generate Report Again?');
  expect(screen.getByRole('dialog')).toHaveTextContent('using its saved request scope');
  expect(onOpenFilters).not.toHaveBeenCalled();
  expect(mocks.create).not.toHaveBeenCalled();
});

it('announces accepted work with a row spinner while history loads', () => {
  mocks.jobs.mockReturnValue({ isFetching: true });
  render(
    <StudentReportHistory
      recentJob={{ ...completedJob, status: 'Queued', canDownload: false }}
      onOpenFilters={vi.fn()}
    />
  );

  expect(screen.getByRole('progressbar', { name: 'Report queued' })).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent(
    '1 report waiting or generating on this page.'
  );
  expect(
    screen.getByRole('button', { name: 'Cancel generation of Address Labels' })
  ).toBeInTheDocument();
});
