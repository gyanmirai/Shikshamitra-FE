import type { PayrollApprovalSettings } from 'src/redux/runPayroll/payroll-approval-api';

import { it, vi, expect, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { hrPermissions } from 'src/constants/hr-menus';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import PayrollApprovalWorkflow from './payroll-approval-workflow';

const api = vi.hoisted(() => ({
  settings: {} as PayrollApprovalSettings,
  reviewers: [] as { id: string; name: string }[],
  configure: vi.fn(),
  changeMode: vi.fn(),
  reload: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('src/hooks/use-unsaved-navigation', () => ({ useUnsavedNavigation: () => ({}) }));
vi.mock('src/components/custom-breadcrumbs', () => ({ CustomBreadcrumbs: () => null }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('src/routes/components', () => ({ RouterLink: 'a' }));
vi.mock('react-redux', () => ({
  useSelector: () => ({
    permissionsInitialized: true,
    permissions: [
      { name: hrPermissions.payroll.runPayrollManageWorkflow, isGranted: true },
      { name: `${hrPermissions.payroll.runPayroll}.View`, isGranted: true },
    ],
  }),
}));
vi.mock('src/redux/runPayroll/payroll-approval-api', () => ({
  approvalSettingsFreshSeconds: 10,
  usePayrollApprovalSettingsQuery: () => ({
    currentData: api.settings,
    refetch: api.reload,
    isFetching: false,
  }),
  usePayrollSectionOptionsQuery: () => ({
    currentData: {
      stages: [{ id: 'primary', name: 'Primary' }],
      roles: [{ id: 'coordinator', name: 'Section coordinator' }],
    },
  }),
  usePayrollSectionReviewersQuery: () => ({ currentData: api.reviewers }),
  usePayrollApproversQuery: () => ({ currentData: api.reviewers }),
  useConfigurePayrollWorkflowMutation: () => [api.configure, { isLoading: false }],
  useChangePayrollApprovalModeMutation: () => [api.changeMode, { isLoading: false }],
}));

const theme = createTheme(defaultSettings);
const principal = { id: 'principal', name: 'Test Principal' };
const alternate = { id: 'alternate', name: 'Test Alternate' };
const view = () => (
  <ThemeProvider theme={theme}>
    <PayrollApprovalWorkflow />
  </ThemeProvider>
);

beforeEach(() => {
  vi.resetAllMocks();
  api.settings = {
    version: 5,
    mode: 'Combined',
    canManage: true,
    approverId: principal.id,
    approverName: principal.name,
    alternateApproverId: alternate.id,
    alternateApproverName: alternate.name,
    sectionRoutes: [{ stageId: 'primary', roleId: 'coordinator' }],
    allowSelfFinalization: false,
  };
  api.reviewers = [principal];
});

it('warns when the final approver is the only reviewer and restores the count for section-only payroll', () => {
  render(view());
  expect(screen.getByText(/Only the final approver has/)).toBeVisible();
  expect(screen.queryByText('1 eligible reviewer')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('radio', { name: /^Section Review Section heads/ }));
  expect(screen.getByText('1 eligible reviewer')).toBeVisible();
  expect(screen.queryByText(/Reviewer counts exclude/)).not.toBeInTheDocument();
});

it('counts the alternate conditionally without offering self-finalization in the combined workflow', () => {
  api.reviewers = [principal, alternate];
  render(view());
  expect(screen.getByText(/An alternate can review/)).toBeVisible();
  fireEvent.click(screen.getByText('1 eligible reviewer'));
  expect(screen.getByText(alternate.name)).toBeVisible();
  expect(screen.queryByText(principal.name)).not.toBeInTheDocument();
  expect(screen.queryByRole('switch')).not.toBeInTheDocument();
});

it('locks a rejected settings version until refreshed and preserves the draft until discarded', async () => {
  api.configure.mockReturnValue({
    unwrap: vi.fn().mockRejectedValue({ data: { errorCode: 'PAYROLL_SETTINGS_VERSION_CONFLICT' } }),
  });
  const { rerender } = render(view());
  fireEvent.click(screen.getByRole('radio', { name: /^Direct Finalization/ }));
  const reason = screen.getByRole('textbox', { name: /Reason for change/ });
  fireEvent.change(reason, { target: { value: 'Current policy' } });
  const save = screen.getByRole('button', { name: 'Save workflow' });
  fireEvent.click(save);
  await waitFor(() => expect(api.reload).toHaveBeenCalledOnce());
  expect(save).toBeDisabled();
  expect(reason).toHaveValue('Current policy');
  expect(reason).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Reload settings' }));
  expect(api.reload).toHaveBeenCalledTimes(2);
  api.settings = { ...api.settings, version: 6 };
  rerender(view());
  expect(save).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Discard draft' }));
  expect(
    screen.getByRole('radio', { name: /^Section Review \+ Principal Approval/ })
  ).toBeChecked();
  expect(screen.getByRole('textbox', { name: /Reason for change/ })).toHaveValue('');
});

it('resumes paused combined payroll with a reason and keeps the section approval rules intact', async () => {
  api.settings.paused = true;
  api.reviewers = [alternate];
  api.changeMode.mockReturnValue({
    unwrap: async () => ({ ...api.settings, paused: false, version: 6 }),
  });
  render(view());
  const resume = screen.getByRole('button', { name: 'Resume workflow' });
  expect(resume).toBeDisabled();
  expect(screen.getByRole('radio', { name: /^Direct Finalization/ })).toBeDisabled();
  fireEvent.change(screen.getByRole('textbox', { name: /Reason for change/ }), {
    target: { value: ' Resume cycle ' },
  });
  fireEvent.click(resume);
  expect(api.changeMode).toHaveBeenCalledWith({
    action: 'resume',
    expectedVersion: 5,
    reason: 'Resume cycle',
  });
  expect(api.configure).not.toHaveBeenCalled();
  await screen.findByRole('button', { name: 'Pause workflow' });
  expect(
    screen.getByRole('radio', { name: /^Section Review \+ Principal Approval/ })
  ).toBeChecked();
  expect(screen.queryByRole('switch')).not.toBeInTheDocument();
});
