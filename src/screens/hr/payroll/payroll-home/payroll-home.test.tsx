import type { RootState } from 'src/redux/store';
import type { PayrollCycle, PayrollOverview } from 'src/redux/hr/hrOperationalDashboardApi';

import dayjs from 'dayjs';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { hrPermissions, payslipViewPermission } from 'src/constants/hr-menus';

import PayrollHome from './payroll-home';

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  refetch: vi.fn(),
  permissions: [] as string[],
  academicYearReady: true,
  currentYear: { id: 'year-1' } as { id?: string },
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => '/hr/payroll',
  useSearchParams: () => new URLSearchParams('month=2026-09'),
}));
vi.mock('react-redux', () => ({
  useSelector: (selector: (state: RootState) => unknown) =>
    selector({
      auth: { permissions: mocks.permissions.map((name) => ({ name, isGranted: true })) },
      globalState: { currentYear: mocks.currentYear, academicYearReady: mocks.academicYearReady },
    } as RootState),
}));
vi.mock('src/hooks/use-hr-access-key', () => ({ useHRAccessKey: () => 'access-key' }));
vi.mock('src/redux/hr/hrOperationalDashboardApi', () => ({
  useGetHRPayrollOverviewQuery: mocks.query,
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden /> }));
vi.mock('@mui/x-date-pickers', () => ({
  DatePicker: ({ value, onChange }: any) => (
    <input
      aria-label="Payroll month"
      value={value.format('YYYY-MM')}
      onChange={(event) => onChange(dayjs(`${event.target.value}-01`), { validationError: null })}
    />
  ),
}));

const { payroll, policies, policyActions } = hrPermissions;
const cycle = (overrides: Partial<PayrollCycle> = {}): PayrollCycle => ({
  staffCount: 3,
  notCalculated: 0,
  toReview: 3,
  reviewed: 0,
  submitted: 0,
  issued: 0,
  paid: 0,
  underReview: 0,
  blockedCount: 0,
  missingAttendanceCount: 0,
  missingSalaryStructureCount: 0,
  policyConfigurationIssueCount: 0,
  blockingIssues: [],
  runState: 'Current',
  lastCalculatedAt: '2026-09-28T10:00:00Z',
  ...overrides,
});
const overview = (overrides: Partial<PayrollOverview> = {}): PayrollOverview => ({
  month: '2026-09',
  generatedAt: '2026-09-28T10:00:00Z',
  capabilities: { canViewCycle: true, canViewWorkingAmounts: true, canViewIssuedAmounts: true },
  cycle: cycle(),
  ...overrides,
});
const show = (data?: PayrollOverview, state = {}) =>
  mocks.query.mockReturnValue({ currentData: data, refetch: mocks.refetch, ...state });
const renderHome = () =>
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <PayrollHome />
    </ThemeProvider>
  );

describe('Payroll overview', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    show(overview());
    mocks.academicYearReady = true;
    mocks.currentYear = { id: 'year-1' };
    mocks.permissions = [
      `${payroll.runPayroll}.View`,
      payslipViewPermission,
      payroll.payrollStructure,
      payroll.compensationRevisionActions.view,
      policies.root,
      policies.payroll,
      policyActions.view,
    ];
  });

  it('groups blockers by cause and links only to screens the user can open', () => {
    show(
      overview({
        cycle: cycle({
          blockedCount: 3,
          missingAttendanceCount: 1,
          missingSalaryStructureCount: 2,
          policyConfigurationIssueCount: 1,
        }),
      })
    );
    renderHome();
    expect(screen.getByText('No salary structure (2)')).toBeVisible();
    expect(screen.getByText('Payroll policy needs setup (1)')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Review salary setup' })).toHaveAttribute(
      'href',
      '/hr/payroll/structure?month=2026-09'
    );
    expect(screen.getByRole('link', { name: 'Review payroll policies' })).toHaveAttribute(
      'href',
      '/hr/payrollPolicies'
    );
    expect(screen.getByText('Attendance is incomplete (1)')).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Review attendance' })).not.toBeInTheDocument();
  });

  it('explains known issue codes, opens their staff and never prints an unknown code', () => {
    show(
      overview({
        cycle: cycle({
          blockedCount: 2,
          blockingIssues: [
            { code: 'ESI_WAGE_CLASSIFICATION_REQUIRED', count: 2 },
            { code: 'INTERNAL_CODE_A', count: 1 },
          ],
        }),
      })
    );
    renderHome();
    const issues = within(screen.getByRole('list', { name: 'Other issues' }));
    expect(issues.getAllByRole('link')[0]).toHaveAttribute(
      'href',
      '/hr/payroll/run-payroll?month=2026-09&registerIssueCode=ESI_WAGE_CLASSIFICATION_REQUIRED'
    );
    expect(issues.getByText('Another payroll setup issue')).toBeVisible();
    expect(screen.queryByText(/INTERNAL_CODE_A|ESI_WAGE_CLASSIFICATION/)).not.toBeInTheDocument();
  });

  it('states each problem once and links the cause to its staff', () => {
    show(
      overview({
        cycle: cycle({
          blockedCount: 3,
          missingAttendanceCount: 3,
          missingSalaryStructureCount: 1,
          blockingIssues: [
            { code: 'NO_ATTENDANCE', count: 2 },
            { code: 'PAYROLL_DAY_COVERAGE_REQUIRED', count: 1 },
            { code: 'MISSING_SALARY_STRUCTURE', count: 1 },
          ],
        }),
      })
    );
    renderHome();
    expect(screen.queryByRole('list', { name: 'Other issues' })).not.toBeInTheDocument();
    expect(screen.queryByText('Salary structure missing')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'No attendance recorded (2)' })).toHaveAttribute(
      'href',
      '/hr/payroll/run-payroll?month=2026-09&registerIssueCode=NO_ATTENDANCE'
    );
    expect(screen.getByRole('link', { name: 'See staff: No salary structure' })).toHaveAttribute(
      'href',
      '/hr/payroll/run-payroll?month=2026-09&registerIssueCode=MISSING_SALARY_STRUCTURE'
    );
  });

  it('claims a clear month only for current figures', () => {
    const view = renderHome();
    expect(screen.getByText('Nothing is blocking this month.')).toBeVisible();
    show(overview({ cycle: cycle({ runState: 'OutOfDate' }) }));
    view.rerender(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <PayrollHome />
      </ThemeProvider>
    );
    expect(screen.queryByText('Nothing is blocking this month.')).not.toBeInTheDocument();
    expect(screen.getByText(/Recalculate before reviewing or locking/)).toBeVisible();
  });

  it('does not wait for a recalculation once every payslip is paid', () => {
    show(overview({ cycle: cycle({ toReview: 0, paid: 3, runState: 'OutOfDate' }) }));
    renderHome();
    expect(screen.getByText('Nothing is blocking this month.')).toBeVisible();
  });

  it('keeps payroll sections while the header chooses a year without reading amounts', () => {
    mocks.currentYear = {};
    mocks.academicYearReady = false;
    renderHome();
    expect(screen.getByText('Loading payroll…')).toBeVisible();
    expect(screen.getByText('Payroll Progress')).toBeVisible();
    expect(screen.queryByText(/Select an academic year/)).toBeNull();
    expect(mocks.query).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ skip: true })
    );
  });

  it('asks for an academic year instead of reporting an uncalculated month', () => {
    mocks.currentYear = {};
    show(undefined);
    renderHome();
    expect(screen.getByText('Select an academic year to see its payroll.')).toBeVisible();
    expect(screen.queryByText(/has not been calculated|Loading payroll/)).not.toBeInTheDocument();
    expect(mocks.query).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ skip: true })
    );
  });

  it('shows neither figures nor an all-clear while loading or after a failure', () => {
    show(undefined, { isFetching: true });
    const view = renderHome();
    expect(screen.getByText('Loading payroll…')).toBeVisible();
    expect(screen.queryByText(/payslips issued/)).not.toBeInTheDocument();
    show(undefined, { isError: true, error: { status: 500 } });
    view.rerender(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <PayrollHome />
      </ThemeProvider>
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Payroll could not be loaded');
    expect(screen.queryByText(/Nothing is blocking/)).not.toBeInTheDocument();
  });

  it('leads with payslips once everything is issued', () => {
    show(overview({ cycle: cycle({ toReview: 0, issued: 2, paid: 1 }) }));
    renderHome();
    expect(screen.getByText('3 of 3')).toBeVisible();
    const [first, second] = screen.getAllByRole('link', { name: /^Open pay/ });
    expect(first).toHaveAttribute('href', '/hr/payroll/payslip-generation?month=2026-09');
    expect(second).toHaveAttribute('href', '/hr/payroll/run-payroll?month=2026-09');
  });

  it('stays on payroll when the user cannot open payslips', () => {
    mocks.permissions = [`${payroll.runPayroll}.View`];
    show(overview({ cycle: cycle({ toReview: 0, issued: 3 }) }));
    renderHome();
    expect(screen.getByRole('link', { name: 'Open payroll' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Open payslips' })).not.toBeInTheDocument();
  });

  it('shows exact amounts and what is left to pay', () => {
    show(
      overview({
        amounts: {
          workingNetPay: 1290000.5,
          issuedNetPay: 60000.25,
          paidNetPay: 20000,
          underReviewNetPay: 0,
        },
        trend: [
          { month: '2026-08', staffCount: 0, netPay: 0 },
          { month: '2026-09', staffCount: 2, netPay: 60000.25 },
        ],
      })
    );
    renderHome();
    const amounts = screen.getByRole('region', { name: 'Net Pay' });
    expect(amounts).toHaveTextContent('Left to pay₹40,000.25');
    expect(amounts).toHaveTextContent('Latest calculation, all staff₹12,90,000.5');
    const trend = screen.getByRole('region', { name: 'Net Pay by Month' });
    expect(trend).toHaveTextContent('August 2026None issued');
    expect(trend).toHaveTextContent('for 2 staff members');
  });

  it('counts disputed payslips once and excludes their net pay from money still to send', () => {
    show(
      overview({
        cycle: cycle({ toReview: 0, issued: 1, paid: 1, underReview: 1 }),
        amounts: { issuedNetPay: 60000.25, paidNetPay: 20000, underReviewNetPay: 10000.05 },
      })
    );
    renderHome();
    const progress = screen.getByRole('region', { name: 'Payroll Progress' });
    expect(progress).toHaveTextContent('3 of 3');
    expect(progress).toHaveTextContent('Under review1');
    expect(progress).toHaveTextContent('1 payment is under review. 1 payment left to record.');
    const amounts = screen.getByRole('region', { name: 'Net Pay' });
    expect(amounts).toHaveTextContent('Paid₹20,000');
    expect(amounts).toHaveTextContent('Under review₹10,000.05');
    expect(amounts).toHaveTextContent('Left to pay₹30,000.2');
    expect(screen.getByText('₹30,000.2')).toBeVisible();
    expect(screen.queryByText('Nothing is blocking this month.')).not.toBeInTheDocument();
  });

  it('shows a payslip viewer only the sections the server returned', () => {
    mocks.permissions = [payslipViewPermission, payroll.generateSalarySlip];
    show(
      overview({
        cycle: null,
        amounts: { workingNetPay: null, issuedNetPay: 0, paidNetPay: 0, underReviewNetPay: 0 },
      })
    );
    renderHome();
    expect(screen.queryByRole('region', { name: 'Payroll Progress' })).not.toBeInTheDocument();
    expect(screen.getByText('No payslips are issued for this month.')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Open payslips' })).toBeVisible();
  });

  it('hides figures and skips the request without a payroll grant or after a denial', () => {
    mocks.permissions = [payroll.overview];
    const view = renderHome();
    expect(mocks.query).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ skip: true })
    );
    expect(screen.queryByText(/payslips issued/)).not.toBeInTheDocument();
    mocks.permissions = [`${payroll.runPayroll}.View`];
    show(overview(), { isError: true, error: { status: 403 } });
    view.rerender(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <PayrollHome />
      </ThemeProvider>
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Payroll access is unavailable');
    expect(screen.queryByText(/payslips issued/)).not.toBeInTheDocument();
  });

  it('requires settings access and exact salary template View for the templates link', () => {
    const { settings } = payroll;
    mocks.permissions = [settings.root, settings.salaryTemplates];
    const view = renderHome();
    expect(screen.queryByRole('link', { name: 'Review salary templates' })).not.toBeInTheDocument();
    mocks.permissions.push(settings.salaryTemplateActions.view);
    view.rerender(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <PayrollHome />
      </ThemeProvider>
    );
    expect(screen.getByRole('link', { name: 'Review salary templates' })).toHaveAttribute(
      'href',
      '/hr/payroll/setting/salary-templates'
    );
  });

  it('refreshes saved figures for the selected month and academic year', () => {
    renderHome();
    expect(mocks.query).toHaveBeenLastCalledWith(
      { month: '2026-09', academicYearId: 'year-1', accessKey: 'access-key' },
      expect.objectContaining({ skip: false })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(mocks.refetch).toHaveBeenCalledOnce();
  });
});
