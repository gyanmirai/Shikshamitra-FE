import { vi, it, expect, beforeEach } from 'vitest';
import { hrPermissions } from 'src/constants/hr-menus';
import { render, screen, fireEvent } from '@testing-library/react';

import PayrollSettings from './payroll-settings';

const auth = vi.hoisted(() => ({
  permissions: [] as { name: string; isGranted: boolean }[],
  loading: false,
  permissionsInitialized: true,
}));
const prefetch = vi.hoisted(() => vi.fn());
const prefetchApproval = vi.hoisted(() => vi.fn());
vi.mock('src/redux/runPayroll/payroll-approval-api', () => ({
  payrollApprovalApi: { usePrefetch: () => prefetchApproval },
  approvalSettingsFreshSeconds: 10,
}));
vi.mock('src/redux/hr/salary-template-api', () => ({
  salaryTemplateApi: { usePrefetch: () => prefetch },
}));
vi.mock('react-redux', () => ({ useSelector: () => auth }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: () => <h1>Payroll Settings</h1>,
}));
vi.mock('src/components/form-section-card', () => ({
  FormSectionCard: ({ title, children }: any) => (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  ),
}));
vi.mock('src/routes/components', () => ({ RouterLink: 'a' }));

beforeEach(() => {
  prefetch.mockClear();
  prefetchApproval.mockClear();
  auth.permissions = [];
  auth.loading = false;
  auth.permissionsInitialized = true;
});
it('prefetches the salary template list on intent for an authorized destination', () => {
  auth.permissions = [
    { name: hrPermissions.payroll.settings.salaryTemplateActions.view, isGranted: true },
  ];
  render(<PayrollSettings />);
  expect(prefetch).not.toHaveBeenCalled();
  fireEvent.focus(screen.getByRole('link', { name: 'Open salary templates' }));
  expect(prefetch).toHaveBeenCalledWith(undefined);
});
it('shows only destinations permitted by the existing navigation contract', () => {
  auth.permissions = [
    { name: `${hrPermissions.payroll.settings.earningComponents}.View`, isGranted: true },
  ];
  render(<PayrollSettings />);
  expect(screen.getByRole('link', { name: 'Earning components' })).toHaveAttribute(
    'href',
    '/hr/payroll/setting/earning-component'
  );
  expect(screen.queryByRole('link', { name: 'Deduction components' })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Statutory Settings' })).not.toBeInTheDocument();
});
it('keeps unresolved permissions in a loading state', () => {
  auth.permissionsInitialized = false;
  render(<PayrollSettings />);
  expect(screen.getByLabelText('Loading payroll settings')).toBeVisible();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});
it('offers Approval Workflow to a payroll workflow manager with Run Payroll view access', () => {
  auth.permissions = [
    { name: hrPermissions.payroll.runPayrollManageWorkflow, isGranted: true },
    { name: `${hrPermissions.payroll.runPayroll}.View`, isGranted: true },
  ];
  render(<PayrollSettings />);
  expect(screen.getByRole('link', { name: 'Open approval workflow' })).toHaveAttribute(
    'href',
    '/hr/payroll/setting/approval-workflow'
  );
  expect(prefetchApproval).not.toHaveBeenCalled();
  fireEvent.focus(screen.getByRole('link', { name: 'Open approval workflow' }));
  expect(prefetchApproval).toHaveBeenCalledWith(undefined);
  expect(prefetch).not.toHaveBeenCalled();
});

it('requires Run Payroll view access as well as the workflow management grant', () => {
  auth.permissions = [{ name: hrPermissions.payroll.runPayrollManageWorkflow, isGranted: true }];
  render(<PayrollSettings />);
  expect(screen.queryByRole('link', { name: 'Open approval workflow' })).not.toBeInTheDocument();
});

it('explains the empty access state without offering unavailable destinations', () => {
  render(<PayrollSettings />);
  expect(screen.getByText(/No payroll settings are available/)).toBeVisible();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});
