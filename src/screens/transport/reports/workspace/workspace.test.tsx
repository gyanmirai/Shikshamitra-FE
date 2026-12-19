import type { ReactNode, AnchorHTMLAttributes } from 'react';
import type { ReportSubCategory } from 'src/components/common-report/types';
import type { TransportReportRequest } from 'src/redux/transport/report-workspace-api';

import { vi, it, expect, afterEach } from 'vitest';
import { transportReportPermissions } from 'src/constants/transport-menu';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import Workspace from '.';

const mocks = vi.hoisted(() => ({
  permissions: [] as { name: string; isGranted: boolean }[],
  catalogCanGenerate: true,
  getOptions: vi.fn(),
  checkPreview: vi.fn(),
  createExport: vi.fn(),
}));
const state = {
  auth: {
    permissions: mocks.permissions,
    sessionContext: { tenantId: 'school' },
    user: { sub: 'staff' },
  },
  globalState: {
    currentYear: { id: 'year', name: '2026–2027' },
  },
};
const definition = {
  id: 'RouteRegister',
  name: 'Route Register',
  category: 'Routes & Stops',
  description: 'Routes',
  icon: 'mdi:bus',
  filters: ['routeId'],
};
vi.mock('react-redux', () => ({
  useSelector: (select: (value: object) => unknown) => select(state),
}));
vi.mock('next/navigation', async () => {
  const { useSyncExternalStore } = await import('react');
  return {
    usePathname: () => '/transport/reports-analytics',
    useSearchParams: () =>
      new URLSearchParams(
        useSyncExternalStore(
          (onChange) => {
            window.addEventListener('popstate', onChange);
            return () => window.removeEventListener('popstate', onChange);
          },
          () => window.location.search
        )
      ),
    useRouter: () => ({ replace: navigate, push: navigate }),
  };
});
vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a
      {...props}
      href={href}
      onClick={(event) => {
        event.preventDefault();
        if (href) navigate(href);
      }}
    >
      {children}
    </a>
  ),
}));
vi.mock('src/redux/transport/report-workspace-api', () => ({
  useGetTransportReportWorkspaceOptionsQuery: (input: unknown) => {
    mocks.getOptions(input);
    return {
      currentData: {
        reportTypes: [definition],
        canGenerate: mocks.catalogCanGenerate,
        options: {},
      },
    };
  },
  useLazyPreviewTransportReportWorkspaceQuery: () => [mocks.checkPreview],
  useCreateTransportReportWorkspaceExportMutation: () => [mocks.createExport],
}));
vi.mock('./report-history', () => ({
  default: ({ actions }: { actions: ReactNode }) => <>{actions}</>,
}));
vi.mock('./report-preview', () => ({ default: () => null }));
vi.mock('src/components/common-report', () => ({
  default: ({
    subCategories,
    initialReportId,
  }: {
    subCategories: ReportSubCategory[];
    initialReportId?: string;
  }) => (
    <>
      {subCategories.map((report) => (
        <div key={report.id}>
          {report.name}
          {report.id === initialReportId && report.render(report)}
        </div>
      ))}
    </>
  ),
}));
vi.mock('./report-filters', () => ({
  default: ({
    initialRequest,
    onQueue,
  }: {
    initialRequest: TransportReportRequest;
    onQueue?: (request: TransportReportRequest) => Promise<void>;
  }) =>
    onQueue ? (
      <button type="button" onClick={() => onQueue({ ...initialRequest, routeId: 'route-1' })}>
        Queue export
      </button>
    ) : null,
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn() },
}));

function navigate(url: string) {
  window.history.replaceState(null, '', url);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

afterEach(() => {
  mocks.permissions.length = 0;
  mocks.catalogCanGenerate = true;
  vi.clearAllMocks();
});

it('uses only the permitted server catalog and the top context, allowing view-only preview', () => {
  mocks.permissions.push({ name: transportReportPermissions.view, isGranted: true });
  navigate('/transport/reports-analytics');
  render(<Workspace />);
  expect(screen.getByRole('link', { name: 'Preview report' })).toBeInTheDocument();
  expect(screen.queryByText(state.globalState.currentYear.name)).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Generate report' })).not.toBeInTheDocument();
  expect(mocks.getOptions).toHaveBeenCalledWith({
    owner: 'school:staff',
    academicYearId: 'year',
  });
  fireEvent.click(screen.getByRole('link', { name: 'Preview report' }));
  expect(screen.getByText('Route Register')).toBeInTheDocument();
  expect(screen.queryByText('Transport Fee Collection & Outstanding')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Queue export' })).not.toBeInTheDocument();
});

it('requires both the action grant and server generation availability', () => {
  mocks.permissions.push({ name: transportReportPermissions.generate, isGranted: true });
  mocks.catalogCanGenerate = false;
  navigate('/transport/reports-analytics?view=picker&report=RouteRegister');
  render(<Workspace />);
  expect(screen.queryByRole('button', { name: 'Queue export' })).not.toBeInTheDocument();
});

it('previews and queues the selected full report in the scoped workspace', async () => {
  mocks.permissions.push({ name: transportReportPermissions.generate, isGranted: true });
  mocks.checkPreview.mockReturnValue({
    unwrap: async () => ({ totalCount: 2 }),
    unsubscribe: vi.fn(),
  });
  mocks.createExport.mockReturnValue({ unwrap: async () => ({ id: 'job-1', status: 'Queued' }) });
  navigate(
    '/transport/reports-analytics?view=picker&report=RouteRegister&type=RouteRegister&page=2'
  );
  render(<Workspace />);
  fireEvent.click(screen.getByRole('button', { name: 'Queue export' }));
  await waitFor(() => expect(window.location.search).toBe(''));
  const request = {
    reportType: 'RouteRegister',
    academicYearId: 'year',
    format: 'pdf',
    routeId: 'route-1',
  };
  expect(mocks.checkPreview).toHaveBeenCalledWith({
    owner: 'school:staff',
    request: { ...request, skipCount: 0, maxResultCount: 1 },
  });
  expect(mocks.createExport).toHaveBeenCalledWith({
    owner: 'school:staff',
    request: { ...request, clientKey: expect.any(String) },
  });
});
