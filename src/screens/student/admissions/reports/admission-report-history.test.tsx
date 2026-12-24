import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AdmissionReportJob } from 'src/redux/student/admissions/admission-reports-api';

import { it, vi, expect } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';

import AdmissionReportHistory from './admission-report-history';

const { getHistory, replace } = vi.hoisted(() => ({ getHistory: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/student/admissions/reports',
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('src/redux/student/admissions/admission-reports-api', () => ({
  useGetAdmissionReportHistoryQuery: getHistory,
  useDownloadAdmissionReportMutation: () => [vi.fn(), {}],
}));
vi.mock('src/components/iconify', () => ({ Iconify: ({ icon }: { icon: string }) => <span data-icon={icon} /> }));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({ columns, data }: { columns: IColumn[]; data: AdmissionReportJob[] }) => {
    const actions = columns.find(({ id }) => id === 'actions');
    const fileName = columns.find(({ id }) => id === 'fileName');
    const created = columns.find(({ id }) => id === 'creationTime');
    return (
      <>
        <table>
          <thead>
            <tr>{columns.map(({ id, label, headerAlign }) => <th key={id} style={{ textAlign: headerAlign }}>{label}</th>)}</tr>
          </thead>
        </table>
        {data.map((job) => (
          <div key={job.id}>
            {fileName?.render?.(job.fileName, job)}
            {created?.render?.(job.creationTime, job)}
            {actions?.render?.(undefined, job)}
          </div>
        ))}
      </>
    );
  },
}));
vi.mock('./admission-report-preview', () => ({
  default: ({ request }: { request: AdmissionReportJob['request'] }) => (
    <div role="dialog">
      {request.academicYearId} · {request.cycleId} · {request.search}
    </div>
  ),
}));

const request = {
  reportType: 'Inquiry',
  academicYearId: 'saved-year',
  cycleId: 'saved-cycle',
  search: 'saved search',
} as const;

function showJob(
  status: AdmissionReportJob['status'],
  canDownload: boolean,
  format?: 'pdf' | 'excel',
  requestFormat?: 'pdf' | 'excel'
) {
  const job: AdmissionReportJob = {
    id: 'job-1',
    reportType: 'Inquiry',
    request: { ...request, format: requestFormat },
    status,
    creationTime: '2026-12-08T12:00:00Z',
    canDownload,
    format,
  };
  getHistory.mockReturnValue({ currentData: { items: [job], totalCount: 1 } });
  const onOpenFilters = vi.fn();
  render(<AdmissionReportHistory owner="school:user" canGenerate onOpenFilters={onOpenFilters} />);
  return { job, onOpenFilters };
}

it('opens a history preview with the original request and exposes ready Excel downloads', () => {
  const { onOpenFilters } = showJob('Completed', true);
  expect(screen.getAllByRole('columnheader').map(({ textContent }) => textContent)).toEqual([
    'Report type', 'File name', 'Created', 'Rows', 'Actions',
  ]);
  expect(screen.getByRole('columnheader', { name: 'Actions' })).toHaveStyle({ textAlign: 'left' });
  expect(screen.getByText('Inquiries & Follow-ups - 08-12-2026.xlsx')).toBeInTheDocument();
  expect(screen.getByText(/08-12-2026 \d{1,2}:\d{2} [AP]M/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /^View report for/ }));
  expect(screen.getByRole('dialog')).toHaveTextContent('saved-year · saved-cycle · saved search');
  expect(screen.getByRole('button', { name: /^Download Excel for/ }).querySelector('[data-icon="mdi:microsoft-excel"]')).toBeTruthy();
  expect(onOpenFilters).not.toHaveBeenCalled();
});

it('filters the history from the card beside the generation action', () => {
  getHistory.mockReturnValue({ currentData: { items: [], totalCount: 0 } });
  render(
    <AdmissionReportHistory
      owner="school:user"
      canGenerate
      onOpenFilters={vi.fn()}
      actions={<button type="button">Generate report</button>}
    />
  );

  const controls = within(screen.getByRole('region', { name: 'Report history controls' }));
  expect(controls.getByRole('button', { name: 'Generate report' })).toBeInTheDocument();
  fireEvent.mouseDown(controls.getByRole('combobox', { name: 'Report type' }));
  fireEvent.click(screen.getByRole('option', { name: 'Inquiries & Follow-ups' }));
  expect(replace).toHaveBeenCalledWith('/student/admissions/reports?type=Inquiry', {
    scroll: false,
  });
});

it('reopens the saved filters to generate again when the export expired', () => {
  const { job, onOpenFilters } = showJob('Expired', false);
  fireEvent.click(screen.getByRole('button', { name: /^Generate again for/ }));
  expect(onOpenFilters).toHaveBeenCalledWith(job);
  expect(screen.queryByRole('button', { name: /^Download Excel for/ })).not.toBeInTheDocument();
});

it('shows the accepted row with a loader before the first history response', () => {
  const job: AdmissionReportJob = {
    id: 'accepted-job',
    reportType: 'Inquiry',
    request,
    status: 'Queued',
    creationTime: '2026-12-08T12:00:00Z',
    canDownload: false,
  };
  getHistory.mockReturnValue({ isFetching: true });
  render(
    <AdmissionReportHistory
      owner="school:user"
      canGenerate
      recentJob={job}
      onOpenFilters={vi.fn()}
    />
  );

  expect(screen.getByText('Queued')).toBeInTheDocument();
  expect(screen.getByRole('progressbar', { name: 'Report queued' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^Open PDF/ })).not.toBeInTheDocument();
});

it.each([['pdf', undefined], [undefined, 'pdf']] as const)('opens completed PDFs in a separate browser tab using the saved format (%s, %s)', (format, requestFormat) => {
  const open = vi.spyOn(window, 'open').mockImplementation(() => null);
  try {
    const { job } = showJob('Completed', true, format, requestFormat);
    const action = screen.getByRole('button', { name: /^Open PDF for/ });
    expect(action.querySelector('[data-icon="mdi:file-pdf-box"]')).toBeTruthy();
    fireEvent.click(action);
    expect(open).toHaveBeenCalledWith(
      `/api/admissions-reports/${  job.id  }/pdf`,
      '_blank',
      'noopener,noreferrer'
    );
  } finally {
    open.mockRestore();
  }
});
