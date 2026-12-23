import { it, vi, expect, describe, beforeEach } from 'vitest';
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react';

import { PayrollProfilePolicyEditor } from './payroll-profile-policy-editor';

const mocks = vi.hoisted(() => ({
  preview: vi.fn(),
  upsert: vi.fn(),
  disable: vi.fn(),
  payroll: vi.fn(),
  attendance: vi.fn(),
  leave: vi.fn(),
}));
vi.mock('react-redux', () => ({
  useSelector: (selector: any) => selector({ confirmPopup: { isChanges: false } }),
  useDispatch: () => vi.fn(),
}));
vi.mock('src/routes/hooks', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('src/components/toast', () => ({ shikshaMitraToast: { success: vi.fn() } }));
vi.mock('../policies/components/HRPolicySharedUI', () => ({
  DrawerHeader: ({ title, onClose }: any) => (
    <header>
      <h2>{title}</h2>
      <button type="button" onClick={onClose}>
        Close
      </button>
    </header>
  ),
}));
vi.mock('src/redux/hr/hr-policy-api', () => ({
  useLazyGetPayrollPoliciesQuery: () => [mocks.payroll],
  useLazyGetAttendancePoliciesQuery: () => [mocks.attendance],
  useLazyGetWorkCalendarPoliciesQuery: () => [vi.fn()],
  usePreviewPolicyAssignmentImpactMutation: () => [mocks.preview, {}],
  useUpsertEmployeePolicyOverrideMutation: () => [mocks.upsert, {}],
  useDisableEmployeePolicyOverrideMutation: () => [mocks.disable, {}],
}));
vi.mock('src/redux/hr/leaveApi', () => ({
  useLazyGetLeavePoliciesQuery: () => [mocks.leave],
}));
const assigned = {
  policySource: 'employee',
  payrollPolicy: { id: 'payroll', name: 'Previous payroll' },
  attendancePolicy: { id: 'attendance', name: 'Previous attendance' },
  leavePolicy: { id: 'leave', policyTitle: 'Previous leave' },
  date: '2028-06-01T00:00:00',
  assignment: {
    id: 'assignment',
    payrollPolicyId: 'payroll',
    attendancePolicyId: 'attendance',
    leavePolicyId: 'leave',
    effectiveFrom: '2026-01-01',
  },
} as any;
const impact = {
  requiresConfirmation: true,
  confirmationToken: 'review-token',
  warnings: [
    {
      code: 'review',
      severity: 'warning',
      message: 'Existing payroll review will be invalidated.',
    },
  ],
  blockingWarnings: [],
  affectedPayrollMonths: [{ label: 'October 2026' }],
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.payroll.mockImplementation(({ search }) => ({
    unwrap: async () => ({
      items:
        search === 'Remote' ? [{ id: 'remote', name: 'Remote payroll', status: 'active' }] : [],
      totalCount: search === 'Remote' ? 1 : 0,
    }),
  }));
  mocks.attendance.mockReturnValue({ unwrap: async () => ({ items: [], totalCount: 0 }) });
  mocks.leave.mockReturnValue({ unwrap: async () => ({ items: [], totalCount: 0 }) });
  mocks.preview.mockReturnValue({ unwrap: async () => impact });
  mocks.upsert.mockReturnValue({ unwrap: async () => undefined });
  mocks.disable.mockReturnValue({ unwrap: async () => undefined });
});
const renderEditor = async (close = vi.fn(), canReadLeavePolicies = true) => {
  await act(async () => {
    render(
      <PayrollProfilePolicyEditor
        employeeId="staff"
        academicYearId="year"
        preview={assigned}
        canReadLeavePolicies={canReadLeavePolicies}
        onClose={close}
      />
    );
  });
  return close;
};
const review = async () => {
  fireEvent.change(screen.getByLabelText('Reason *'), { target: { value: 'Updated assignment' } });
  fireEvent.click(screen.getByRole('button', { name: 'Review assignment' }));
  await screen.findByText('Review assignment impact');
};
describe('staff policy assignment drawer', () => {
  it('loads further leave pages on scroll and excludes non-active options', async () => {
    mocks.leave.mockImplementation(({ page }) => ({
      unwrap: async () => ({
        totalCount: 26,
        items:
          page === 1
            ? Array.from({ length: 25 }, (_, index) => ({
                id: String(index),
                policyTitle: `Policy ${index}`,
                status: index === 0 ? 'Draft' : 'Active',
              }))
            : [{ id: 'later', policyTitle: 'Remote leave', status: 'Active' }],
      }),
    }));
    await renderEditor();
    const field = screen.getByRole('combobox', { name: /Leave policy/ });
    fireEvent.focus(field);
    await screen.findByRole('option', { name: 'Policy 1' });
    expect(screen.queryByRole('option', { name: 'Policy 0' })).not.toBeInTheDocument();
    fireEvent.scroll(screen.getByRole('listbox'));
    fireEvent.click(await screen.findByRole('option', { name: 'Remote leave' }));
    expect(mocks.leave).toHaveBeenCalledWith(
      expect.objectContaining({ academicYearId: 'year', page: 2, pageSize: 25 })
    );
    await waitFor(() => expect(field).toHaveValue('Remote leave'));
    fireEvent.click(screen.getByRole('radio', { name: 'Use organization policies' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('radio', { name: 'Assign employee-specific policies' }));
    });
    expect(screen.getByRole('combobox', { name: /Leave policy/ })).toHaveValue('Remote leave');
  });
  it('keeps off-page selections and reviews a policy found through server search', async () => {
    await renderEditor();
    const payroll = screen.getByRole('combobox', { name: /Payroll policy/ });
    expect(payroll).toHaveValue('Previous payroll');
    expect(screen.getByRole('combobox', { name: /Leave policy/ })).toHaveValue('Previous leave');
    fireEvent.focus(payroll);
    fireEvent.change(payroll, { target: { value: 'Remote' } });
    fireEvent.click(await screen.findByRole('option', { name: 'Remote payroll' }));
    expect(mocks.payroll).toHaveBeenCalledWith(
      expect.objectContaining({
        academicYearId: 'year',
        search: 'Remote',
        isActive: true,
        skipCount: 0,
        maxResultCount: 25,
      })
    );
    await review();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm assignment' }));
    await waitFor(() =>
      expect(mocks.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          payrollPolicyId: 'remote',
          attendancePolicyId: 'attendance',
          leavePolicyId: 'leave',
        })
      )
    );
  });
  it('does not query restricted leave choices and keeps the assigned name', async () => {
    await renderEditor(vi.fn(), false);
    expect(mocks.leave).not.toHaveBeenCalled();
    expect(screen.getByRole('combobox', { name: /Leave policy/ })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: /Leave policy/ })).toHaveValue('Previous leave');
  });
  it('retries a failed leave page without dropping the selection', async () => {
    mocks.leave.mockReturnValueOnce({
      unwrap: async () => {
        throw new Error('Unavailable');
      },
    });
    await renderEditor();
    const leave = screen.getByRole('combobox', { name: /Leave policy/ });
    await screen.findByText('Failed to load results');
    fireEvent.focus(leave);
    fireEvent.click(await screen.findByRole('button', { name: 'Retry results' }));
    await waitFor(() => expect(mocks.leave).toHaveBeenCalledTimes(2));
    fireEvent.keyDown(leave, { key: 'Escape' });
    await waitFor(() => expect(leave).toHaveValue('Previous leave'));
  });
  it('defaults the effective date to the profile policy check date', async () => {
    await renderEditor();
    expect(screen.getByLabelText(/Effective from/)).toHaveValue('2028-06-01');
  });

  it('requires impact review before an employee-specific save and forwards confirmation', async () => {
    const close = await renderEditor();
    await review();
    expect(screen.getByText('Existing payroll review will be invalidated.')).toBeVisible();
    expect(mocks.upsert).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm assignment' }));
    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(mocks.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        employeeId: 'staff',
        academicYearId: 'year',
        assignmentId: 'assignment',
        confirmationToken: 'review-token',
      })
    );
  });
  it('hides selectors for organization policies and uses the disable API after review', async () => {
    await renderEditor();
    fireEvent.click(screen.getByRole('radio', { name: 'Use organization policies' }));
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    await review();
    expect(mocks.preview).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'employee-override-disable' })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Confirm assignment' }));
    await waitFor(() =>
      expect(mocks.disable).toHaveBeenCalledWith(
        expect.objectContaining({
          employeeId: 'staff',
          assignmentId: 'assignment',
          assignmentReason: 'Updated assignment',
          confirmationToken: 'review-token',
        })
      )
    );
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it('blocks confirmation when impact contains blocking warnings', async () => {
    mocks.preview.mockReturnValue({
      unwrap: async () => ({
        ...impact,
        blockingWarnings: [
          { code: 'locked', severity: 'blocking', message: 'Payroll is finalized.' },
        ],
      }),
    });
    await renderEditor();
    await review();
    expect(screen.getByRole('button', { name: 'Confirm assignment' })).toBeDisabled();
    expect(screen.getByText('Payroll is finalized.')).toBeVisible();
  });
  it('retains inputs and requires fresh review after a rejected save', async () => {
    mocks.upsert.mockReturnValue({
      unwrap: async () => {
        throw Object.assign(new Error('Assignment changed. Review again.'), {
          data: { detail: 'Assignment changed. Review again.' },
        });
      },
    });
    const close = await renderEditor();
    await review();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm assignment' }));
    await screen.findByRole('button', { name: 'Review assignment' });
    expect(screen.getByLabelText('Reason *')).toHaveValue('Updated assignment');
    expect(close).not.toHaveBeenCalled();
  });
  it('requires a reason and protects dirty dismissal', async () => {
    const close = await renderEditor();
    fireEvent.change(screen.getByLabelText('Effective from *'), {
      target: { value: '2026-11-01' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Review assignment' }));
    await screen.findByText('Enter a reason for this change');
    expect(mocks.preview).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await screen.findByText('Discard unsaved changes?');
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(close).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Effective from *')).toHaveValue('2026-11-01');
  });
});
