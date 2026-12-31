import userEvent from '@testing-library/user-event';
import { renderWithProviders } from 'src/test/test-utils';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';

import { StaffFinalSettlement } from './staff-final-settlement';

const state = vi.hoisted(() => ({
  permissions: [] as string[],
  settlement: {} as Record<string, unknown>,
  run: vi.fn(),
  success: vi.fn(),
}));

vi.mock('react-redux', async () => ({
  ...(await vi.importActual('react-redux')),
  useSelector: (selector: (value: unknown) => unknown) =>
    selector({
      confirmPopup: { isChanges: false },
      auth: { permissions: state.permissions.map((name) => ({ name, isGranted: true })) },
    }),
}));
vi.mock('src/components/toast', () => ({ shikshaMitraToast: { success: state.success } }));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ currentQueryAndMutation }: { currentQueryAndMutation: string }) => [
    (args: unknown) => ({ unwrap: () => state.run(currentQueryAndMutation, args) }),
    { isLoading: false },
  ],
}));
vi.mock('src/redux/runPayroll/runPayrollApi', () => ({
  useGetPayrollAdjustmentEarningOptionsQuery: () => ({ data: [{ id: 'c1', name: 'Bonus' }] }),
}));
vi.mock('src/redux/hr/staff-final-settlement-api', async (original) => ({
  ...(await original<typeof import('src/redux/hr/staff-final-settlement-api')>()),
  useGetStaffFinalSettlementQuery: () => ({ currentData: state.settlement, refetch: vi.fn() }),
  useSaveStaffFinalSettlementMutation: 'save',
  useWithdrawStaffFinalSettlementMutation: 'withdraw',
}));

const view = 'HR.PayrollManagement.RunPayroll.View';
const adjust = 'HR.PayrollManagement.RunPayroll.Adjustments';
const empty = {
  lastDay: '2026-12-10',
  payMonth: '2026-12',
  paidAfterExitMonth: false,
  dailyRate: 1000,
  leaveDaysAvailable: 3,
  suggestedLeaveDays: 3,
  pendingLeaveDays: 0,
  leaveYearClosed: false,
  agreedNoticeDays: 30,
  noticeGivenOn: '2026-11-20',
  noticeDaysShort: 10,
  current: null,
  payroll: null,
  locked: [],
};
const record = {
  id: 's1',
  lastDay: '2026-12-10',
  payMonth: '2027-01',
  leaveDays: 2,
  leaveAmount: 2000,
  leaveComponentId: null,
  notice: 1,
  noticeDays: 1,
  noticeAmount: 1000,
  noticeComponentId: null,
  lines: [
    {
      name: 'Exam duty',
      amount: 700.5,
      isEarning: true,
      reason: 'Unpaid duty',
      earningComponentId: 'c1',
    },
  ],
  total: 1700.5,
  concurrencyStamp: 'v1',
};

const renderCard = () =>
  renderWithProviders(<StaffFinalSettlement employeeId="staff-1" employeeName="Asha Patel" />);

describe('staff final settlement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.permissions = [view, adjust];
    state.settlement = empty;
    state.run.mockResolvedValue({});
  });

  it('adds leave, notice and other amounts to the last payroll', async () => {
    const user = userEvent.setup();
    renderCard();
    await user.click(screen.getByRole('button', { name: 'Prepare settlement' }));
    expect(screen.getByLabelText('Leave days to pay')).toHaveValue('3');
    expect(screen.getByText(/leaving 10 days not worked/)).toBeInTheDocument();
    await user.click(screen.getByRole('combobox', { name: 'Notice not worked' }));
    await user.click(screen.getByRole('option', { name: 'Deduct from final pay' }));
    expect(screen.getByLabelText('Notice days *')).toHaveValue('10');
    await user.clear(screen.getByLabelText('Notice days *'));
    await user.type(screen.getByLabelText('Notice days *'), '1.5');
    await user.click(screen.getByRole('button', { name: 'Add amount' }));
    await user.click(screen.getByRole('button', { name: 'Add to payroll' }));
    expect(await screen.findByText('Enter a reason.')).toBeInTheDocument();
    expect(state.run).not.toHaveBeenCalled();

    const line = within(screen.getByRole('group', { name: 'Amount 1' }));
    await user.type(line.getByLabelText('Amount *'), '250.75');
    await user.type(line.getByLabelText('Reason *'), ' Claim ');
    await user.type(line.getByLabelText('Name *'), 'Travel');
    expect(
      screen.getByText(/Estimated dues before tax and deductions · ₹1,750.75/)
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add to payroll' }));
    await waitFor(() =>
      expect(state.run).toHaveBeenCalledWith('save', {
        employeeId: 'staff-1',
        body: {
          concurrencyStamp: null,
          leaveDays: 3,
          leaveComponentId: null,
          notice: 1,
          noticeDays: 1.5,
          noticeComponentId: null,
          lines: [
            {
              name: 'Travel',
              amount: 250.75,
              isEarning: true,
              reason: 'Claim',
              earningComponentId: null,
            },
          ],
        },
      })
    );
  });

  it('rejects more leave days than are unused and an empty settlement', async () => {
    const user = userEvent.setup();
    renderCard();
    await user.click(screen.getByRole('button', { name: 'Prepare settlement' }));
    const days = screen.getByLabelText('Leave days to pay');
    await user.clear(days);
    await user.type(days, '3.5');
    await user.click(screen.getByRole('button', { name: 'Add to payroll' }));
    expect(await screen.findByText('Only 3 unused leave days can be paid.')).toBeInTheDocument();
    await user.clear(days);
    await user.click(screen.getByRole('button', { name: 'Add to payroll' }));
    expect(
      await screen.findByText('Add leave days, notice days or another amount.')
    ).toBeInTheDocument();
    expect(state.run).not.toHaveBeenCalled();
  });

  it('shows the later payroll, its blockers and removes an open settlement', async () => {
    const user = userEvent.setup();
    state.settlement = {
      ...empty,
      payMonth: '2027-01',
      paidAfterExitMonth: true,
      current: record,
      payroll: { netPay: -200, blockingIssues: ['NEGATIVE_NET_PAY'] },
      locked: [{ ...record, id: 's0', payMonth: '2026-12', total: 500 }],
    };
    renderCard();
    expect(screen.getByText('Locked in the December 2026 payroll')).toBeInTheDocument();
    expect(screen.getByText(/because the exit month is already locked/)).toBeInTheDocument();
    expect(
      screen.getByText(/Fix before locking this payroll · Negative net pay/)
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remove' }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText(/₹1,700.5\d? out of the January 2027 payroll/)).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Remove' }));
    expect(state.run).toHaveBeenCalledWith('withdraw', {
      employeeId: 'staff-1',
      concurrencyStamp: 'v1',
    });
  });

  it('keeps the draft open with its version when the save is refused', async () => {
    const user = userEvent.setup();
    state.settlement = { ...empty, current: record };
    state.run.mockRejectedValue(new Error('conflict'));
    renderCard();
    await user.click(screen.getByRole('button', { name: 'Change settlement' }));
    await user.click(screen.getByRole('button', { name: 'Add to payroll' }));
    await waitFor(() => expect(state.run).toHaveBeenCalled());
    expect(state.run.mock.calls[0][1].body.concurrencyStamp).toBe('v1');
    expect(screen.getByLabelText('Leave days to pay')).toHaveValue('2');
    expect(state.success).not.toHaveBeenCalled();
  });

  it('hides amounts without payroll access and editing without adjustment access', () => {
    state.permissions = [adjust];
    const hidden = renderCard();
    expect(screen.queryByText('Final settlement')).not.toBeInTheDocument();
    hidden.unmount();
    state.permissions = [view];
    renderCard();
    expect(screen.getByText('Final settlement')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Prepare settlement' })).not.toBeInTheDocument();
  });
});
