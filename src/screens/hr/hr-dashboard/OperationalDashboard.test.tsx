import { it, vi, expect, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { hrPermissions } from 'src/constants/hr-menus';
import { render, screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import OperationalDashboard from './OperationalDashboard';
import { dashboardPermissions } from './operational-dashboard-state';

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  permissions: [] as string[],
  yearId: undefined as string | undefined,
  yearReady: false,
}));

vi.mock('react-redux', () => ({
  useSelector: (select: (state: unknown) => unknown) =>
    select({
      auth: { permissions: mocks.permissions.map((name) => ({ name, isGranted: true })) },
      globalState: { currentYear: { id: mocks.yearId }, academicYearReady: mocks.yearReady },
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

const data = {
  asOfDate: '2026-10-01',
  generatedAt: '2026-10-01T10:00:00Z',
  scopeLabel: 'School staff',
  capabilities: { canOpenOnboarding: true },
  attendanceState: 'Forbidden',
  payrollState: 'Forbidden',
  onboardingState: 'Forbidden',
  appraisalState: 'Forbidden',
  workforceState: 'Available',
  workforce: { activeStaff: 123, teaching: 100, nonTeaching: 23, joinedThisMonth: 2 },
  leaveState: 'Available',
  leave: {
    pendingRequests: 4,
    oldestPendingDays: 3,
    pendingStartingSoon: 0,
    awayToday: 1,
    upcomingCount: 12,
    upcoming: [
      {
        leaveId: 'leave-1',
        employeeId: 'staff-1',
        name: 'Example Staff',
        department: 'Science',
        from: '2026-10-01',
        to: '2026-10-03',
        halfDay: false,
      },
    ],
  },
};
const theme = createTheme(defaultSettings);
const dashboard = () => (
  <ThemeProvider theme={theme}>
    <OperationalDashboard cacheIdentity="school" />
  </ThemeProvider>
);

beforeEach(() => {
  mocks.query.mockReset();
  mocks.yearId = undefined;
  mocks.yearReady = false;
  mocks.permissions = [dashboardPermissions.view, dashboardPermissions.employees];
  mocks.query.mockReturnValue({ currentData: data });
});

it('loads the operator overview once the initial year settles and follows year changes', () => {
  mocks.permissions.push('HR.Employee.EmployeeList.Add');
  mocks.query.mockReturnValue({});
  const view = render(dashboard());
  expect(mocks.query).toHaveBeenLastCalledWith(
    expect.anything(),
    expect.objectContaining({ skip: true })
  );
  expect(screen.getByRole('button', { name: 'Refresh HR dashboard' })).toBeDisabled();
  expect(screen.getByRole('progressbar', { name: 'Loading dashboard data' })).toBeVisible();

  ['first-year', 'next-year'].forEach((yearId) => {
    mocks.yearId = yearId;
    view.rerender(dashboard());
    expect(mocks.query).toHaveBeenLastCalledWith(
      { accessKey: 'school', setupAcademicYearId: yearId },
      expect.objectContaining({ skip: false })
    );
  });
});

it.each([true, false])('allows an overview without a year (setup operator=%s)', (operator) => {
  if (operator) {
    mocks.permissions.push('HR.Employee.EmployeeList.Add');
    mocks.yearReady = true;
  }
  render(dashboard());
  expect(mocks.query).toHaveBeenLastCalledWith(
    { accessKey: 'school', setupAcademicYearId: undefined },
    expect.objectContaining({ skip: false })
  );
  expect(screen.getByText('School staff')).toBeVisible();
});

it('shows only granted summaries, without inline approval actions', () => {
  const view = render(dashboard());
  expect(screen.getByRole('heading', { name: 'HR Dashboard' })).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'People' })).toHaveTextContent('123');
  expect(screen.queryByRole('region', { name: 'Who’s Away' })).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Needs Your Attention' })).not.toBeInTheDocument();
  mocks.permissions.push(dashboardPermissions.leave);
  view.rerender(dashboard());
  expect(screen.getByRole('region', { name: 'Who’s Away' })).toHaveTextContent(
    'Example StaffScienceUntil 3 OctShowing 1 of 12'
  );
  expect(screen.getByRole('region', { name: 'Needs Your Attention' })).toHaveTextContent(
    '4 leave requests to decide'
  );
  expect(screen.queryByRole('button', { name: /approve|reject/i })).not.toBeInTheDocument();
});

it('hides a forbidden section even when the user has a local grant', () => {
  mocks.query.mockReturnValue({ currentData: { ...data, workforceState: 'Forbidden' } });
  render(dashboard());
  expect(screen.queryByRole('region', { name: 'People' })).not.toBeInTheDocument();
  expect(screen.getByText(/No HR summaries/)).toBeInTheDocument();
});

it('names a failed check instead of reporting that everything is done', () => {
  mocks.permissions.push(dashboardPermissions.leave);
  mocks.query.mockReturnValue({ currentData: { ...data, leaveState: 'Failed', leave: null } });
  render(dashboard());
  expect(screen.getByText(/Could not check leave/)).toBeInTheDocument();
  expect(screen.getByText(/Leave could not be loaded/)).toBeInTheDocument();
  expect(screen.queryByText(/all caught up/)).not.toBeInTheDocument();
});

it('never reports all clear for an area this account cannot check', () => {
  mocks.permissions.push(dashboardPermissions.leave);
  mocks.query.mockReturnValue({ currentData: { ...data, leaveState: 'Unavailable', leave: null } });
  render(dashboard());
  expect(screen.getByText(/leaves out leave, which your account cannot check/)).toBeInTheDocument();
  expect(screen.queryByText(/all caught up|Select Refresh/)).not.toBeInTheDocument();
});

it('does not link staff to onboarding they are not allowed to open', () => {
  mocks.permissions.push(
    dashboardPermissions.leave,
    dashboardPermissions.onboarding,
    hrPermissions.employee.root
  );
  const limited = {
    ...data,
    leave: { ...data.leave, pendingRequests: 0 },
    onboardingState: 'Unavailable',
    onboardingUnavailableReason: 'Requires school-wide HR access.',
  };
  mocks.query.mockReturnValue({ currentData: limited });
  const view = render(dashboard());
  expect(screen.getByRole('link', { name: 'Onboarding' })).toBeInTheDocument();
  mocks.query.mockReturnValue({
    currentData: { ...limited, capabilities: { canOpenOnboarding: false } },
  });
  view.rerender(dashboard());
  expect(screen.queryByRole('link', { name: 'Onboarding' })).not.toBeInTheDocument();
  expect(screen.getByText(/all caught up/)).toBeInTheDocument();
});

it('says so when every check ran and nothing is waiting', () => {
  mocks.permissions.push(dashboardPermissions.leave);
  mocks.query.mockReturnValue({
    currentData: { ...data, leave: { ...data.leave, pendingRequests: 0 } },
  });
  render(dashboard());
  expect(screen.getByText(/all caught up/)).toBeInTheDocument();
});

it('previews an earlier day in the attendance card without another request', () => {
  mocks.permissions.push(dashboardPermissions.attendance, hrPermissions.attendance.root);
  const day = {
    date: '2026-10-01',
    staffCount: 10,
    present: 9,
    absent: 1,
    onLeave: 0,
    halfDay: 0,
    notMarked: 0,
    notScheduled: 0,
    needsSetup: 0,
    needsReview: 0,
  };
  mocks.query.mockReturnValue({
    currentData: {
      ...data,
      attendanceState: 'Available',
      summary: day,
      trend: [{ ...day, date: '2026-09-30', present: 5, absent: 5 }, day],
    },
  });
  render(dashboard());
  expect(screen.getByText('90%')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /30 Sep.*Present 5, Absent 5/ }));
  expect(screen.getByRole('region', { name: 'Attendance on 30 Sept' })).toHaveTextContent('50%');
  expect(screen.getByRole('link', { name: 'Open attendance' })).toHaveAttribute(
    'href',
    '/hr/attendance-dashboard?date=2026-09-30'
  );
  const requests = new Set(mocks.query.mock.calls.map(([args]) => JSON.stringify(args)));
  expect(requests.size).toBe(1);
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
  expect(screen.queryByRole('region', { name: 'People' })).not.toBeInTheDocument();
  expect(screen.getByText(/do not have permission/)).toBeInTheDocument();
});
