import type { HRDashboardPreview } from 'src/redux/hr/hrDashboardApi';

import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';
import Layout from 'src/app/(auth-route)/hr/(Payroll-Management)/payroll/dashboard/layout';

import PayrollDashboard from './index';

const mocks = vi.hoisted(() => ({
  permissions: [] as { name: string; isGranted: boolean }[],
  preview: undefined as HRDashboardPreview | undefined,
  isError: false,
  refreshFailed: false,
  refresh: vi.fn(),
  refetch: vi.fn(),
  query: vi.fn(),
}));

const required = ['HR.Dashboard.View', 'HR.PayrollManagement.Dashboard.View'];
const granted = (name: string) => ({ name, isGranted: true });
const saved = (status: string): HRDashboardPreview => ({
  status,
  dashboardKey: 'Payroll',
  payloadVersion: 1,
  isStale: status !== 'Ready',
  lastSuccessfulRefreshAt: '2026-12-04T14:00:00Z',
  lastError: status === 'Failed' ? 'Prepare a current preview.' : undefined,
  payloadJson: JSON.stringify({
    month: '2026-12',
    employeeCount: 17,
    reviewedCount: 17,
    lockedCount: 0,
    pendingCount: 0,
    canLock: true,
    canPreview: true,
    missingAttendanceCount: 0,
    missingSalaryStructureCount: 0,
    policyConfigurationIssueCount: 0,
    blockingIssues: [],
    recommendedActions: [],
  }),
});

const theme = createTheme(defaultSettings);
const page = () => (
  <ThemeProvider theme={theme}>
    <Layout>
      <PayrollDashboard />
    </Layout>
  </ThemeProvider>
);

vi.mock('react-redux', () => ({
  useSelector: (select: (state: unknown) => unknown) =>
    select({
      auth: { permissions: mocks.permissions, loading: false, permissionsInitialized: true },
    }),
}));
vi.mock('src/sections/error', () => ({ View403: () => <div>Forbidden</div> }));
vi.mock('src/components/loading-screen', () => ({
  SplashScreen: () => <div>Resolving access</div>,
}));

vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden /> }));
vi.mock('src/redux/hr/hrDashboardApi', () => ({
  parseHRDashboardPayload: (preview?: HRDashboardPreview) =>
    preview?.payloadJson && preview.payloadJson !== '{}'
      ? JSON.parse(preview.payloadJson)
      : undefined,
  useGetHRDashboardPreviewQuery: () => {
    mocks.query();
    return {
      data: mocks.preview,
      isLoading: !mocks.preview && !mocks.isError,
      isFetching: false,
      isError: mocks.isError,
      refetch: mocks.refetch,
    };
  },
  useRefreshHRDashboardPreviewMutation: () => [mocks.refresh, { isError: mocks.refreshFailed }],
}));

describe('Payroll dashboard page shell', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.permissions = required.map(granted);
    mocks.isError = false;
    mocks.refreshFailed = false;
    mocks.preview = undefined;
  });

  it('keeps one standard header and its actions mounted during the initial request', () => {
    mocks.permissions.push(
      granted('HR.PayrollManagement.RunPayroll.View'),
      granted('HR.PayrollManagement.Overview.View')
    );
    render(page());
    expect(screen.getAllByRole('heading', { name: 'Payroll Dashboard' })).toHaveLength(1);
    expect(screen.getAllByRole('navigation')).toHaveLength(1);
    expect(screen.queryByText('HR/Staff')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Payroll Management' })).toHaveAttribute(
      'href',
      '/hr/payroll'
    );
    expect(screen.getByRole('link', { name: 'Open payroll' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Refresh HR dashboard' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Page description' })).toBeVisible();
  });

  it.each([...required, 'HR.PayrollManagement.Dashboard'])(
    'denies %s alone before requesting data',
    (name) => {
      mocks.permissions = [granted(name)];
      render(page());
      expect(screen.getByText('Forbidden')).toBeVisible();
      expect(mocks.query).not.toHaveBeenCalled();
    }
  );

  it('keeps the saved counts without recommending a lock until refresh succeeds', () => {
    mocks.preview = saved('Failed');
    const { rerender } = render(page());
    expect(screen.getByText('Prepare a current preview.')).toBeVisible();
    expect(screen.getByText('Refresh failed. Showing saved data')).toBeVisible();
    expect(screen.queryByText(/ready to lock/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Open payroll' })).not.toBeInTheDocument();
    expect(screen.getAllByText('17')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh HR dashboard' }));
    expect(mocks.refresh).toHaveBeenCalledWith('Payroll');

    mocks.preview = saved('Ready');
    rerender(page());
    expect(screen.getByText('Payroll is ready to lock.')).toBeVisible();
    expect(screen.queryByText('Prepare a current preview.')).not.toBeInTheDocument();
    mocks.permissions = [granted(required[1])];
    rerender(page());
    expect(screen.getByText('Forbidden')).toBeVisible();
    expect(screen.queryByText('Staff')).not.toBeInTheDocument();
  });

  it('does not show cached payroll or a preparation message on read errors', () => {
    mocks.preview = saved('Ready');
    mocks.isError = true;
    render(page());
    expect(screen.getByText('Snapshot unavailable')).toBeVisible();
    expect(screen.queryByText('Staff')).not.toBeInTheDocument();
    expect(screen.queryByText(/preparing first/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh HR dashboard' }));
    expect(mocks.refetch).toHaveBeenCalledOnce();
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it('shows refresh-start failures and prevents stale lock advice', () => {
    mocks.preview = saved('Ready');
    mocks.refreshFailed = true;
    render(page());
    expect(screen.getByText(/could not start the refresh/i)).toBeVisible();
    expect(screen.queryByText(/ready to lock/i)).not.toBeInTheDocument();
  });

  it('does not claim readiness for incomplete stored data', () => {
    mocks.preview = { ...saved('Ready'), payloadJson: '{"month":"2026-12","canLock":true}' };
    render(page());
    expect(screen.getByText('Snapshot unavailable')).toBeVisible();
    expect(screen.queryByText(/ready to lock/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Payroll Management' })).not.toBeInTheDocument();
  });
});
