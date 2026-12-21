import { it, vi, expect, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import OperationalDashboard from './OperationalDashboard';
import { dashboardPermissions } from './operational-dashboard-state';

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  permissions: [] as string[],
}));

vi.mock('react-redux', () => ({
  useSelector: (select: (state: unknown) => unknown) =>
    select({
      auth: { permissions: mocks.permissions.map((name) => ({ name, isGranted: true })) },
      globalState: {},
    }),
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock('src/redux/hr/hrOperationalDashboardApi', () => ({
  useGetHROperationalOverviewQuery: mocks.query,
}));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({ heading, action }: { heading: string; action: React.ReactNode }) => (
    <>
      <h1>{heading}</h1>
      {action}
    </>
  ),
}));
vi.mock('src/screens/hr/setup/hr-setup-coordinator', () => ({ HrSetupCoordinator: () => null }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('./components/OperationalDashboardSecondary', () => ({ default: () => null }));

const data = {
  generatedAt: '2026-10-01T10:00:00Z',
  scopeLabel: 'School staff',
  workforceState: 'Available',
  workforce: { activeStaff: 123 },
  leaveState: 'Available',
  leave: { pendingRequests: 4 },
};
const theme = createTheme(defaultSettings);
const dashboard = () => (
  <ThemeProvider theme={theme}>
    <OperationalDashboard cacheIdentity="school" />
  </ThemeProvider>
);

beforeEach(() => {
  mocks.permissions = [dashboardPermissions.view, dashboardPermissions.employees];
  mocks.query.mockReturnValue({ currentData: data });
});

it('shows only granted summaries, without inline approval actions', () => {
  const view = render(dashboard());
  expect(screen.getByRole('heading', { name: 'HR Dashboard' })).toBeInTheDocument();
  expect(screen.getByText('Workforce')).toBeInTheDocument();
  expect(screen.queryByText('Pending leave')).not.toBeInTheDocument();
  mocks.permissions.push(dashboardPermissions.leave);
  view.rerender(dashboard());
  expect(screen.getByText('Pending leave')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /approve|reject/i })).not.toBeInTheDocument();
});

it('hides a forbidden section even when the user has a local grant', () => {
  mocks.query.mockReturnValue({ currentData: { ...data, workforceState: 'Forbidden' } });
  render(dashboard());
  expect(screen.queryByText('Workforce')).not.toBeInTheDocument();
  expect(screen.getByText(/No HR summaries/)).toBeInTheDocument();
});

it('skips the overview query when access is revoked', () => {
  const view = render(dashboard());
  mocks.permissions = [];
  view.rerender(dashboard());
  expect(mocks.query).toHaveBeenLastCalledWith(
    expect.anything(),
    expect.objectContaining({ skip: true })
  );
  expect(screen.queryByText('School staff')).not.toBeInTheDocument();
  expect(screen.getByText(/do not have permission/)).toBeInTheDocument();
});

it('preserves stale data on a temporary failure but hides it after access denial', () => {
  mocks.query.mockReturnValue({ data, isError: true, error: { status: 500 } });
  const view = render(dashboard());
  expect(screen.getByText(/previously loaded summaries may be stale/)).toBeInTheDocument();
  expect(screen.getByText('School staff')).toBeInTheDocument();
  mocks.query.mockReturnValue({ data, isError: true, error: { status: 403 } });
  view.rerender(dashboard());
  expect(screen.queryByText('School staff')).not.toBeInTheDocument();
  expect(screen.queryByText('Workforce')).not.toBeInTheDocument();
  expect(screen.getByText(/do not have permission/)).toBeInTheDocument();
});
