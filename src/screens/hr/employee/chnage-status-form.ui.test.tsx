import type React from 'react';

import dayjs from 'dayjs';
import userEvent from '@testing-library/user-event';
import { hrPermissions } from 'src/constants/hr-menus';
import { renderWithProviders } from 'src/test/test-utils';
import { act, screen, waitFor } from '@testing-library/react';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { EmployeeStatusType } from 'src/enums/employee-status-type';

import ChangeStatusForm from './chnage-status-form';
import { staffSalaryEditorHref } from './payroll-profile-utils';
import { indiaToday } from '../hr-dashboard/operational-dashboard-state';

const mocks = vi.hoisted(() => ({
  updateStatus: vi.fn(),
  getEmployeeStatusDeactivationCheck: vi.fn(),
  exitImpact: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  readiness: {
    currentData: { canActivate: true, blockerCodes: [] },
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  } as any,
  permissions: [] as Array<{ name: string; isGranted: boolean }>,
}));
vi.mock('react-redux', async () => ({
  ...(await vi.importActual('react-redux')),
  useSelector: (selector: any) =>
    selector({
      auth: { permissions: mocks.permissions, loading: false, permissionsInitialized: true },
    }),
}));
vi.mock('src/redux/hr/compensation-revision-api', () => ({
  useGetEmployeeActivationReadinessQuery: () => mocks.readiness,
}));

vi.mock('@mui/x-date-pickers/DatePicker', () => ({
  DatePicker: ({ label, value, format }: any) => (
    <input aria-label={label} value={value?.format(format) ?? ''} readOnly />
  ),
}));

vi.mock('src/components/iconify', () => ({
  Iconify: ({ icon }: { icon: string }) => <span data-icon={icon} />,
}));

vi.mock('src/components/custom-tooltip', () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('src/components/customDialog', () => ({
  DialogScrollContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('src/components/toast', () => ({
  shikshaMitraToast: {
    error: mocks.toastError,
    success: mocks.toastSuccess,
  },
}));

vi.mock('src/redux/customQueryAndMutation', () => ({
  default: () => [mocks.updateStatus, { isLoading: false }],
}));

vi.mock('src/redux/hr/staff-exit-api', () => ({
  useGetStaffExitImpactQuery: (...args: unknown[]) => mocks.exitImpact(...args),
}));

vi.mock('src/redux/hr/employeeApi', () => ({
  useUpdateEmployeeStatusMutation: vi.fn(),
  useGetEmployeeStatusDeactivationCheckQuery: (...args: unknown[]) =>
    mocks.getEmployeeStatusDeactivationCheck(...args),
}));

const changeStatusForm = (status = EmployeeStatusType.Active, awaitingRehireApproval = false) => (
  <ChangeStatusForm
    handleClose={vi.fn()}
    employeeId="manager-1"
    employeeName="Manager One"
    status={status}
    awaitingRehireApproval={awaitingRehireApproval}
  />
);

const renderForm = async (status = EmployeeStatusType.Active) => {
  let view!: ReturnType<typeof renderWithProviders>;
  await act(async () => {
    view = renderWithProviders(changeStatusForm(status));
  });
  return view;
};

describe('ChangeStatusForm manager deactivation warning', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.permissions = [];
    mocks.readiness = {
      currentData: { canActivate: true, blockerCodes: [] },
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    };
    mocks.exitImpact.mockReturnValue({ isFetching: false, isError: false, refetch: vi.fn() });
    mocks.updateStatus.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({}),
    });
    mocks.getEmployeeStatusDeactivationCheck.mockReturnValue({
      data: undefined,
      isLoading: false,
      isFetching: false,
      isError: false,
    });
  });

  it('defaults to today in the directory date format and confirms the updated status', async () => {
    const user = userEvent.setup();
    mocks.getEmployeeStatusDeactivationCheck.mockReturnValue({
      data: { canDeactivate: true, activeDirectReportCount: 0 },
      isLoading: false,
      isFetching: false,
      isError: false,
    });
    await renderForm(EmployeeStatusType.Inactive);
    expect(screen.getByLabelText('Effective Date')).toHaveValue(dayjs(indiaToday()).format('DD-MM-YYYY'));

    await user.click(screen.getByRole('combobox', { name: 'Select Status' }));
    await user.click(screen.getByRole('option', { name: /^Active/ }));
    expect(screen.queryByLabelText('Effective Date')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('hr-employee-status-update-button'));

    await waitFor(() =>
      expect(mocks.toastSuccess).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Status updated to Active for Manager One.' })
      )
    );
    expect(mocks.updateStatus).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          employeeStatusType: EmployeeStatusType.Active,
          effectiveDate: null,
        }),
      })
    );
  });

  it('says that Inactive turns off sign-in and Active turns it back on', async () => {
    const user = userEvent.setup();
    mocks.getEmployeeStatusDeactivationCheck.mockReturnValue({
      data: { canDeactivate: true, activeDirectReportCount: 0 },
      isLoading: false,
      isFetching: false,
      isError: false,
    });
    await renderForm(EmployeeStatusType.Active);
    expect(screen.queryByText(/turn off sign-in/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('combobox', { name: 'Select Status' }));
    await user.click(screen.getByRole('option', { name: /^Inactive/ }));
    expect(screen.getByText(/will turn off sign-in and end open sessions immediately/)).toBeVisible();
    await user.click(screen.getByRole('combobox', { name: 'Select Status' }));
    await user.click(screen.getByRole('option', { name: /^Left/ }));
    expect(screen.queryByText(/will turn off sign-in/)).not.toBeInTheDocument();
  });

  it('does not claim that sign-in is already off for someone who is Inactive', async () => {
    mocks.getEmployeeStatusDeactivationCheck.mockReturnValue({
      data: { canDeactivate: true, activeDirectReportCount: 0 },
      isLoading: false,
      isFetching: false,
      isError: false,
    });
    await renderForm(EmployeeStatusType.Inactive);
    expect(
      screen.getByText('Saving Inactive turns off sign-in until this staff member is marked Active.')
    ).toBeVisible();
  });

  it('makes access approval explicit for a returning hire', async () => {
    const user = userEvent.setup();
    renderWithProviders(changeStatusForm(EmployeeStatusType.Inactive, true));
    await user.click(screen.getByRole('combobox', { name: 'Select Status' }));
    await user.click(screen.getByRole('option', { name: /^Active/ }));
    expect(screen.getByText(/Activating this returning staff member approves/)).toBeVisible();
  });

  it('lists every server blocker and prevents activation until a successful recheck', async () => {
    const user = userEvent.setup();
    mocks.permissions = [
      hrPermissions.root,
      hrPermissions.employee.root,
      hrPermissions.payroll.root,
      `${hrPermissions.employee.list}.Edit`,
      hrPermissions.payroll.compensationRevisionActions.view,
    ].map((name) => ({ name, isGranted: true }));
    mocks.readiness.currentData = {
      canActivate: false,
      blockerCodes: ['PAYROLL_SETUP_REQUIRED', 'ESI_POLICY_REQUIRED'],
    };
    const { rerender } = await renderForm(EmployeeStatusType.Inactive);
    await user.click(screen.getByRole('combobox', { name: 'Select Status' }));
    await user.click(screen.getByRole('option', { name: /^Active/ }));
    expect(screen.getByText(/Salary structure is not configured/)).toBeVisible();
    expect(screen.getByText(/Choose an ESIC policy/)).toBeVisible();
    screen
      .getAllByRole('link', { name: /Review staff salary setup/ })
      .forEach((link) => expect(link).toHaveAttribute('href', staffSalaryEditorHref('manager-1')));
    expect(screen.getAllByRole('link', { name: /Review staff salary setup/ })).toHaveLength(2);
    expect(screen.getByTestId('hr-employee-status-update-button')).toBeDisabled();
    expect(mocks.updateStatus).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Recheck activation requirements' }));
    expect(mocks.readiness.refetch).toHaveBeenCalledOnce();
    mocks.readiness.currentData = { canActivate: true, blockerCodes: [] };
    rerender(changeStatusForm(EmployeeStatusType.Inactive));
    expect(screen.getByTestId('hr-employee-status-update-button')).toBeEnabled();
    await user.click(screen.getByTestId('hr-employee-status-update-button'));
    expect(mocks.updateStatus).toHaveBeenCalledOnce();
  });

  it.each(['rejection', 'error result'])(
    'preserves rejected server blockers and draft after refresh %s, until a confirmed recheck',
    async (refreshFailure) => {
      const user = userEvent.setup();
      mocks.permissions = [
        hrPermissions.root,
        hrPermissions.employee.root,
        hrPermissions.payroll.root,
        `${hrPermissions.employee.list}.Edit`,
        hrPermissions.payroll.compensationRevisionActions.view,
      ].map((name) => ({ name, isGranted: true }));
      mocks.updateStatus.mockReturnValue({
        unwrap: async () => {
          throw Object.assign(new Error('Employee Payroll Structure Required'), {
            data: {
              error: {
                code: 'HR:Employee:010201',
                message: 'Employee Payroll Structure Required',
                data: {
                  employeeId: 'manager-1',
                  requiredMonth: '2026-10',
                  blockerCodes: ['PAYROLL_SETUP_REQUIRED', 'ESI_POLICY_REQUIRED'],
                },
              },
            },
          });
        },
      });
      if (refreshFailure === 'rejection')
        mocks.readiness.refetch.mockRejectedValueOnce(new Error('network unavailable'));
      else mocks.readiness.refetch.mockResolvedValueOnce({ error: { status: 'FETCH_ERROR' } });
      await renderForm(EmployeeStatusType.Inactive);
      await user.click(screen.getByRole('combobox', { name: 'Select Status' }));
      await user.click(screen.getByRole('option', { name: /^Active/ }));
      await user.type(screen.getByRole('textbox', { name: 'Remarks' }), 'Keep this draft');
      await user.click(screen.getByTestId('hr-employee-status-update-button'));
      expect(await screen.findByText(/Choose an ESIC policy/)).toBeVisible();
      expect(screen.getByRole('textbox', { name: 'Remarks' })).toHaveValue('Keep this draft');
      screen
        .getAllByRole('link', { name: /Review staff salary setup/ })
        .forEach((link) =>
          expect(link).toHaveAttribute('href', staffSalaryEditorHref('manager-1'))
        );
      expect(mocks.readiness.refetch).toHaveBeenCalledOnce();
      expect(screen.getByTestId('hr-employee-status-update-button')).toBeDisabled();
      expect(screen.getByText(/The last activation attempt/)).toBeVisible();
      mocks.readiness.refetch.mockResolvedValueOnce({
        data: { canActivate: true, blockerCodes: [] },
      });
      await user.click(screen.getByRole('button', { name: 'Recheck activation requirements' }));
      await waitFor(() =>
        expect(screen.getByTestId('hr-employee-status-update-button')).toBeEnabled()
      );
      expect(screen.queryByText(/The last activation attempt/)).not.toBeInTheDocument();
    }
  );

  it.each(['fetching', 'failed', 'missing'])(
    'fails closed when activation readiness is %s',
    async (state) => {
      const user = userEvent.setup();
      mocks.readiness = {
        currentData: state === 'missing' ? undefined : { canActivate: true, blockerCodes: [] },
        isFetching: state === 'fetching',
        isError: state === 'failed',
        refetch: vi.fn(),
      };
      await renderForm(EmployeeStatusType.Inactive);
      await user.click(screen.getByRole('combobox', { name: 'Select Status' }));
      await user.click(screen.getByRole('option', { name: /^Active/ }));
      expect(screen.getByTestId('hr-employee-status-update-button')).toBeDisabled();
      expect(mocks.updateStatus).not.toHaveBeenCalled();
    }
  );

  it.each([EmployeeStatusType.Inactive, EmployeeStatusType.Left, EmployeeStatusType.Retired])(
    'checks manager deactivation eligibility for non-active status %s',
    async (selectedStatus) => {
      mocks.getEmployeeStatusDeactivationCheck.mockReturnValue({
        data: { canDeactivate: true, activeDirectReportCount: 0 },
        isLoading: false,
        isFetching: false,
        isError: false,
      });

      await renderForm(selectedStatus);

      expect(mocks.getEmployeeStatusDeactivationCheck).toHaveBeenCalledWith('manager-1', {
        skip: false,
        refetchOnMountOrArgChange: true,
      });
    }
  );

  it('shows the warning and disables Update when the deactivation check blocks the manager', async () => {
    mocks.getEmployeeStatusDeactivationCheck.mockReturnValue({
      data: { canDeactivate: false, activeDirectReportCount: 1 },
      isLoading: false,
      isFetching: false,
      isError: false,
    });

    await renderForm(EmployeeStatusType.Inactive);

    expect(
      await screen.findByTestId('hr-employee-manager-deactivation-warning-dialog')
    ).toBeVisible();
    expect(screen.getByText('Cannot Deactivate Manager')).toBeVisible();
    expect(
      screen.getByText(
        'This staff member is currently assigned as a Reporting Manager for active staff members. Please assign a new manager to their team before making this staff member inactive.'
      )
    ).toBeVisible();
    expect(screen.getByTestId('hr-employee-status-update-button')).toBeDisabled();
    expect(mocks.getEmployeeStatusDeactivationCheck).toHaveBeenCalledWith('manager-1', {
      skip: false,
      refetchOnMountOrArgChange: true,
    });
  });

  it('uses canDeactivate as the blocking decision even when active report count is zero', async () => {
    mocks.getEmployeeStatusDeactivationCheck.mockReturnValue({
      data: { canDeactivate: false, activeDirectReportCount: 0 },
      isLoading: false,
      isFetching: false,
      isError: false,
    });

    await renderForm(EmployeeStatusType.Inactive);

    expect(
      await screen.findByTestId('hr-employee-manager-deactivation-warning-dialog')
    ).toBeVisible();
    expect(screen.getByTestId('hr-employee-status-update-button')).toBeDisabled();
  });

  it('does not show the warning when the selected status is Active', async () => {
    await renderForm(EmployeeStatusType.Active);

    expect(
      screen.queryByTestId('hr-employee-manager-deactivation-warning-dialog')
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('hr-employee-status-update-button')).toBeEnabled();
    expect(mocks.getEmployeeStatusDeactivationCheck).toHaveBeenCalledWith('manager-1', {
      skip: true,
      refetchOnMountOrArgChange: true,
    });
  });

  it('shows outstanding Library copies as advisory evidence for a staff departure', async () => {
    const statusCheck = {
      canDeactivate: true,
      activeDirectReportCount: 0,
      libraryClearanceStatus: 'Pending',
      libraryOutstandingLoanCount: 2,
    };
    mocks.getEmployeeStatusDeactivationCheck.mockReturnValue({
      data: statusCheck,
      currentData: statusCheck,
      isLoading: false,
      isFetching: false,
      isError: false,
    });
    await renderForm(EmployeeStatusType.Active);
    const user = userEvent.setup();
    await user.click(screen.getByRole('combobox', { name: 'Select Status' }));
    await user.click(screen.getByRole('option', { name: /^Left/ }));
    expect(screen.getByText(/disable.*sign.in/i)).toBeVisible();
    expect(screen.getByText('2 outstanding Library loans are recorded.')).toBeVisible();
    expect(screen.getByTestId('hr-employee-status-update-button')).toBeDisabled();
    await user.type(screen.getByRole('textbox', { name: 'Remarks' }), 'Departure recorded');
    expect(screen.getByTestId('hr-employee-status-update-button')).toBeEnabled();
  });

  it.each([EmployeeStatusType.Left, EmployeeStatusType.Retired])(
    'blocks another status change after exit %s',
    async (status) => {
      await renderForm(status);
      expect(screen.getByRole('combobox', { name: 'Select Status' })).toBeDisabled();
      expect(screen.getByTestId('hr-employee-status-update-button')).toBeDisabled();
    }
  );

  it('does not show the warning when a non-active manager has no active staff', async () => {
    mocks.getEmployeeStatusDeactivationCheck.mockReturnValue({
      data: { canDeactivate: true, activeDirectReportCount: 0 },
      isLoading: false,
      isFetching: false,
      isError: false,
    });

    await renderForm(EmployeeStatusType.Inactive);

    expect(
      screen.queryByTestId('hr-employee-manager-deactivation-warning-dialog')
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('hr-employee-status-update-button')).toBeEnabled();
  });

  it('disables Update while the deactivation check is loading', async () => {
    mocks.getEmployeeStatusDeactivationCheck.mockReturnValue({
      data: undefined,
      isLoading: true,
      isFetching: false,
      isError: false,
    });

    await renderForm(EmployeeStatusType.Inactive);

    expect(screen.getByTestId('hr-employee-status-update-button')).toBeDisabled();
    expect(
      screen.queryByTestId('hr-employee-manager-deactivation-warning-dialog')
    ).not.toBeInTheDocument();
  });

  it('does not show the manager warning for stale blocked data during refetch', async () => {
    mocks.getEmployeeStatusDeactivationCheck.mockReturnValue({
      data: { canDeactivate: false, activeDirectReportCount: 1 },
      isLoading: false,
      isFetching: true,
      isError: false,
    });

    await renderForm(EmployeeStatusType.Inactive);

    expect(screen.getByTestId('hr-employee-status-update-button')).toBeDisabled();
    expect(
      screen.queryByTestId('hr-employee-manager-deactivation-warning-dialog')
    ).not.toBeInTheDocument();
  });

  it('fails closed when the deactivation check cannot verify reporting-manager assignments', async () => {
    mocks.getEmployeeStatusDeactivationCheck.mockReturnValue({
      data: undefined,
      isLoading: false,
      isFetching: false,
      isError: true,
    });

    await renderForm(EmployeeStatusType.Inactive);

    expect(screen.getByTestId('hr-employee-status-update-button')).toBeDisabled();
    expect(
      screen.getByText('Unable to verify reporting-manager assignments. Please try again.')
    ).toBeVisible();
    expect(
      screen.queryByTestId('hr-employee-manager-deactivation-warning-dialog')
    ).not.toBeInTheDocument();
    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it('closes the manager warning when a refetch fails with stale blocked data', async () => {
    let deactivationCheckState = {
      data: { canDeactivate: false, activeDirectReportCount: 1 },
      isLoading: false,
      isFetching: false,
      isError: false,
    };
    mocks.getEmployeeStatusDeactivationCheck.mockImplementation(() => deactivationCheckState);

    const { rerender } = await renderForm(EmployeeStatusType.Inactive);

    expect(
      await screen.findByTestId('hr-employee-manager-deactivation-warning-dialog')
    ).toBeVisible();

    deactivationCheckState = {
      data: { canDeactivate: false, activeDirectReportCount: 1 },
      isLoading: false,
      isFetching: false,
      isError: true,
    };
    rerender(changeStatusForm(EmployeeStatusType.Inactive));

    expect(screen.getByTestId('hr-employee-status-update-button')).toBeDisabled();
    expect(
      screen.getByText('Unable to verify reporting-manager assignments. Please try again.')
    ).toBeVisible();
    await waitFor(() =>
      expect(
        screen.queryByTestId('hr-employee-manager-deactivation-warning-dialog')
      ).not.toBeInTheDocument()
    );
  });

  it('suppresses the generic toast for the known reporting-manager backend block', async () => {
    const user = userEvent.setup();
    const unwrap = vi.fn().mockRejectedValue({
      data: { code: 'HR:Employee:010032', message: 'Reporting manager has active reports' },
    });
    mocks.updateStatus.mockReturnValue({ unwrap });
    mocks.getEmployeeStatusDeactivationCheck.mockReturnValue({
      data: { canDeactivate: true, activeDirectReportCount: 0 },
      isLoading: false,
      isFetching: false,
      isError: false,
    });

    await renderForm(EmployeeStatusType.Inactive);

    await user.click(screen.getByTestId('hr-employee-status-update-button'));

    expect(
      await screen.findByTestId('hr-employee-manager-deactivation-warning-dialog')
    ).toBeVisible();
    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it.each([
    [{ isFetching: true, isError: false }, 'Checking records after the last working day…'],
    [{ isFetching: false, isError: true }, 'Unable to check records after the last working day.'],
  ])('waits for the exit check before an exit can be saved', async (impact, message) => {
    const user = userEvent.setup();
    mocks.exitImpact.mockReturnValue({ ...impact, refetch: vi.fn() });
    mocks.getEmployeeStatusDeactivationCheck.mockReturnValue({
      data: { canDeactivate: true, activeDirectReportCount: 0 },
      isLoading: false,
      isFetching: false,
      isError: false,
    });
    await renderForm(EmployeeStatusType.Active);
    await user.click(screen.getByRole('combobox', { name: 'Select Status' }));
    await user.click(screen.getByRole('option', { name: /^Left/ }));
    await user.type(screen.getByLabelText('Remarks'), 'Contract ended');
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.getByTestId('hr-employee-status-update-button')).toBeDisabled();
  });
});
