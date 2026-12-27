import type { LeaveTeamOverview } from 'src/redux/hr/hrOperationalDashboardApi';

import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, fireEvent } from '@testing-library/react';

import LeaveCenter from './leave-center';
import { LeaveTeamOverviewPanel } from './leave-team-overview';

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  year: { id: 'year-1' } as { id?: string },
  yearReady: true,
  push: vi.fn(),
  search: new URLSearchParams(),
  session: { data: null as unknown, status: 'authenticated' },
  permissions: [] as { name: string; isGranted: boolean }[],
  reports: { data: undefined as unknown, isLoading: false },
}));
vi.mock('src/hooks/use-hr-access-key', () => ({ useHRAccessKey: () => 'access-key' }));
vi.mock('src/redux/hr/hrOperationalDashboardApi', () => ({
  useGetHRLeaveTeamOverviewQuery: mocks.query,
}));
vi.mock('src/redux/hr/employeeApi', () => ({
  useGetMyEmployeesUnderManagerQuery: () => mocks.reports,
}));
vi.mock('react-redux', () => ({
  useDispatch: () => vi.fn(),
  useSelector: (select: (state: unknown) => unknown) =>
    select({
      auth: { permissions: mocks.permissions, employee: { id: 'me' }, user: {} },
      confirmPopup: { isChanges: false },
      globalState: { currentYear: mocks.year, academicYearReady: mocks.yearReady },
    }),
}));
vi.mock('next-auth/react', () => ({ useSession: () => mocks.session }));
vi.mock('src/routes/hooks', () => ({
  useRouter: () => ({ push: mocks.push, replace: vi.fn() }),
  useSearchParams: () => mocks.search,
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/custom-breadcrumbs', () => ({ CustomBreadcrumbs: () => null }));
vi.mock('./apply-leave', () => ({ default: () => null }));
vi.mock('./leave-approvals', () => ({ default: () => <p>Approvals table</p> }));
vi.mock('./leave-center-overview', () => ({
  LeaveBalanceLoading: () => <p>Loading leave balances</p>,
  LeaveCenterOverviewPanel: () => <p>My balance panel</p>,
}));
vi.mock('./use-leave-overview', () => ({ useLeaveOverview: () => ({}) }));

const leave = {
  leaveId: 'leave/1',
  employeeId: 'staff-1',
  name: 'Example Staff',
  department: 'Science',
  from: '2026-12-26',
  to: '2026-12-28',
  halfDay: false,
};
const data: LeaveTeamOverview = {
  asOfDate: '2026-12-25',
  generatedAt: '2026-12-25T10:00:00Z',
  staffCount: 40,
  pendingCount: 7,
  oldestPendingDays: 5,
  pendingStartingSoon: 1,
  awayToday: 3,
  pending: [leave],
  upcomingCount: 23,
  upcoming: [{ ...leave, leaveId: 'leave-2', name: 'Away Person', from: '2026-12-24' }],
  days: [
    { date: '2026-12-25', away: 3, halfDay: 1 },
    { date: '2026-12-26', away: 0, halfDay: 0 },
  ],
};
const show = (ui: React.ReactElement) =>
  render(<ThemeProvider theme={createTheme(defaultSettings)}>{ui}</ThemeProvider>);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.year = { id: 'year-1' };
  mocks.yearReady = true;
  mocks.query.mockReturnValue({ currentData: data, refetch: vi.fn() });
  mocks.search = new URLSearchParams();
  mocks.permissions = [];
  mocks.reports = { data: undefined, isLoading: false };
});

describe('team leave overview', () => {
  it('opens a waiting request in Approvals and shows who is away', () => {
    show(<LeaveTeamOverviewPanel />);
    const requests = within(screen.getByRole('region', { name: 'Requests to Decide' }));
    expect(
      requests.getByRole('link', { name: 'Review leave request from Example Staff' })
    ).toHaveAttribute('href', '/hr/leave-center?tab=approvals&leave=leave%2F1');
    expect(
      requests.getByText('Showing 1 of 7. The oldest request has waited 5 days.')
    ).toBeVisible();
    const availability = screen.getByRole('region', { name: 'Team Availability' });
    expect(availability).toHaveTextContent('3of 40 staff members away today');
    expect(availability).toHaveTextContent('Away PersonScienceUntil 28 Dec');
    expect(
      within(availability).getByRole('img', { name: 'Fri 25 Dec: Full day 2, Half day 1' })
    ).toBeVisible();
    expect(availability).toHaveTextContent('Showing 1 of 23.');
    fireEvent.click(within(availability).getByText('View daily counts'));
    expect(availability).toHaveTextContent('Fri 25 Dec: Full day 2, Half day 1');
    expect(availability).toHaveTextContent('Sat 26 Dec: Nobody away');
  });

  it('hides cached names after access is denied', () => {
    mocks.query.mockReturnValue({ currentData: data, isError: true, error: { status: 403 } });
    show(<LeaveTeamOverviewPanel />);
    expect(screen.getByRole('alert')).toHaveTextContent('Team leave is unavailable');
    expect(screen.queryByText('Example Staff')).not.toBeInTheDocument();
  });
});

describe('Leave Center landing tab', () => {
  const reviewer = [{ name: 'HR.LeaveManagement.LeaveCenter.Add', isGranted: true }];

  it.each([false, true])('distinguishes a pending year from a missing one (resolved=%s)', (ready) => {
    mocks.year = {};
    mocks.yearReady = ready;
    show(<LeaveCenter context="hr" initialTab="balance" />);
    expect(Boolean(screen.queryByText(/Select an academic year/))).toBe(ready);
    expect(Boolean(screen.queryByText('Loading leave balances'))).toBe(!ready);
    expect(screen.queryByText('My balance panel')).toBeNull();
  });

  it('opens reviewers on the team and keeps their own balance one tab away', () => {
    mocks.permissions = reviewer;
    show(<LeaveCenter context="hr" initialTab="balance" />);
    expect(screen.getByRole('region', { name: 'Requests to Decide' })).toBeVisible();
    fireEvent.click(screen.getByRole('tab', { name: 'My Balance' }));
    expect(mocks.push).toHaveBeenCalledWith('/hr/leave-center?tab=balance');
  });

  it('honors a direct link to approvals', () => {
    mocks.permissions = reviewer;
    mocks.search = new URLSearchParams('tab=approvals&leave=1');
    show(<LeaveCenter context="hr" initialTab="balance" />);
    expect(screen.getByText('Approvals table')).toBeVisible();
    expect(mocks.query).not.toHaveBeenCalled();
  });

  it('waits for the manager check instead of switching tabs after it', () => {
    mocks.reports = { data: undefined, isLoading: true };
    show(<LeaveCenter context="hr" initialTab="balance" />);
    expect(screen.getByLabelText('Loading leave')).toBeInTheDocument();
    expect(screen.queryByText('My balance panel')).not.toBeInTheDocument();
  });

  it.each(['hr', 'self'] as const)('never shows the team to a non-reviewer in %s', (context) => {
    mocks.search = new URLSearchParams('tab=team');
    mocks.permissions = context === 'self' ? reviewer : [];
    show(<LeaveCenter context={context} initialTab="balance" />);
    expect(screen.getByText('My balance panel')).toBeVisible();
    expect(screen.queryByRole('tab', { name: 'Team' })).not.toBeInTheDocument();
    expect(mocks.query).not.toHaveBeenCalled();
  });
});
