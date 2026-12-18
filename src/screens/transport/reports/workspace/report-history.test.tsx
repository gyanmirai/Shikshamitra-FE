import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  TransportReportJob,
  TransportReportDefinition,
} from 'src/redux/transport/report-workspace-api';

import { it, vi, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import ReportHistory from './report-history';

const { getHistory, replace } = vi.hoisted(() => ({ getHistory: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/transport/reports-analytics',
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('src/redux/transport/report-workspace-api', () => ({
  useGetTransportReportWorkspaceHistoryQuery: getHistory,
  useDownloadTransportReportWorkspaceMutation: () => [vi.fn(), {}],
}));
vi.mock('src/components/iconify', () => ({
  Iconify: ({ icon }: { icon: string }) => <span data-icon={icon} />,
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({ columns, data }: { columns: IColumn[]; data: TransportReportJob[] }) => {
    const actions = columns.find(({ id }) => id === 'actions');
    const fileName = columns.find(({ id }) => id === 'fileName');
    const created = columns.find(({ id }) => id === 'creationTime');
    return (
      <>
        <table>
          <thead>
            <tr>{columns.map(({ id, label }) => <th key={id}>{label}</th>)}</tr>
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
vi.mock('./report-preview', () => ({
  default: ({ request }: { request: TransportReportJob['request'] }) => (
    <div role="dialog">
      {request.academicYearId} · {request.routeId}
    </div>
  ),
}));

const scope = { academicYearId: 'year' };
const definition: TransportReportDefinition = {
  id: 'RouteRegister',
  name: 'Route Register',
  category: 'Routes & Stops',
  icon: 'mdi:bus',
  description: 'Routes',
  filters: ['routeId'],
};
const request = {
  ...scope,
  reportType: definition.id,
  format: 'pdf',
  routeId: 'saved-route',
} as const;
const job: TransportReportJob = {
  id: 'job-1',
  reportType: definition.id,
  request,
  status: 'Completed',
  format: 'pdf',
  creationTime: '2026-12-08T12:00:00Z',
  canDownload: true,
};

function showJob(item: TransportReportJob, canGenerate = true, permitted = true) {
  getHistory.mockReturnValue({ currentData: { items: [item], totalCount: 1 } });
  const onOpenFilters = vi.fn();
  render(
    <ReportHistory
      owner="school:user"
      scope={scope}
      definitions={permitted ? [definition] : []}
      canGenerate={canGenerate}
      onOpenFilters={onOpenFilters}
    />
  );
  return { onOpenFilters };
}

it('requests scoped history, previews the saved scope and opens the protected PDF', () => {
  const open = vi.spyOn(window, 'open').mockImplementation(() => null);
  try {
    showJob(job, false);
    expect(screen.getAllByRole('columnheader').map(({ textContent }) => textContent)).toEqual([
      'Report type', 'File name', 'Created', 'Rows', 'Actions',
    ]);
    expect(screen.getByText('Route Register - 08-12-2026.pdf')).toBeInTheDocument();
    expect(screen.getByText(/08-12-2026 \d{1,2}:\d{2} [AP]M/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View report for Route Register' }).querySelector('[data-icon="carbon:view-filled"]')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open PDF for Route Register' }).querySelector('[data-icon="mdi:download"]')).toBeInTheDocument();
    expect(getHistory.mock.calls[0][0]).toMatchObject({ owner: 'school:user', ...scope });
    fireEvent.click(screen.getByRole('button', { name: 'View report for Route Register' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('year · saved-route');
    fireEvent.click(screen.getByRole('button', { name: 'Open PDF for Route Register' }));
    expect(open).toHaveBeenCalledWith(
      '/api/transport-reports/job-1/pdf',
      '_blank',
      'noopener,noreferrer'
    );
  } finally {
    open.mockRestore();
  }
});

it('restores failed reports for an authorized generator', () => {
  const failed = { ...job, status: 'Failed', canDownload: false } as const;
  const { onOpenFilters } = showJob(failed);
  fireEvent.click(screen.getByRole('button', { name: 'Generate again for Route Register' }));
  expect(onOpenFilters).toHaveBeenCalledWith(failed);
  expect(screen.queryByRole('button', { name: /^Open PDF/ })).not.toBeInTheDocument();
});

it('displays the queued file state when the report is still generating', () => {
  showJob({ ...job, status: 'Queued', canDownload: false, completedAt: null });
  expect(screen.getByText('—')).toBeInTheDocument();
  expect(screen.getByText('Queued')).toBeInTheDocument();
  expect(screen.getByRole('progressbar', { name: 'Report queued' })).toBeInTheDocument();
  expect(screen.queryByText('Invalid time value')).not.toBeInTheDocument();
});

it('avoids actions on a report that was removed from the permitted catalog', () => {
  showJob(job, true, false);
  expect(screen.queryByRole('button', { name: /^View report/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^Open PDF/ })).not.toBeInTheDocument();
});
