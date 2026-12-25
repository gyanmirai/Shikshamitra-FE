import userEvent from '@testing-library/user-event';
import { screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from 'src/test/test-utils';
import { it, vi, expect, describe, beforeEach } from 'vitest';

import { StaffExitCorrections } from './staff-exit-corrections';
import { StaffExitImpactNotice } from './staff-exit-impact-notice';

const state = vi.hoisted(() => ({
  permissions: [] as string[],
  corrections: [] as unknown[],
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
vi.mock('src/redux/hr/staff-exit-api', async (original) => ({
  ...(await original<typeof import('src/redux/hr/staff-exit-api')>()),
  useGetStaffExitCorrectionsQuery: () => ({ currentData: state.corrections, refetch: vi.fn() }),
  useGetStaffExitImpactQuery: () => ({ isFetching: false, isError: false, refetch: vi.fn() }),
  useDecideStaffExitCorrectionMutation: 'decide',
  useRequestStaffExitCorrectionMutation: 'request',
  useRestoreStaffSignInMutation: 'restore',
}));

const edit = 'HR.Employee.EmployeeList.Edit';
const lock = 'HR.PayrollManagement.RunPayroll.Lock';
const pending = {
  id: 'c1',
  type: 1,
  status: 1,
  previousLastDay: '2026-12-10',
  newLastDay: '2026-12-08',
  reason: 'Wrong date entered',
  requestedByMe: false,
  signInOff: false,
};

const renderPanel = (exited = true) =>
  renderWithProviders(
    <StaffExitCorrections
      employeeId="staff-1"
      employeeName="Asha Patel"
      exited={exited}
      lastDay={exited ? '2026-12-10' : null}
      today="2026-12-24"
    />
  );

describe('staff exit corrections', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.permissions = [edit, lock];
    state.corrections = [];
    state.run.mockResolvedValue({});
  });

  it('sends an undo request with its reason for a second person to approve', async () => {
    const user = userEvent.setup();
    renderPanel();
    await user.click(screen.getByRole('button', { name: 'Undo exit' }));
    await user.click(screen.getByRole('button', { name: 'Send for approval' }));
    expect(await screen.findByText('Enter a reason.')).toBeInTheDocument();
    expect(state.run).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText('Reason *'), ' Exit entered for the wrong person ');
    await user.click(screen.getByRole('button', { name: 'Send for approval' }));
    await waitFor(() =>
      expect(state.run).toHaveBeenCalledWith('request', {
        employeeId: 'staff-1',
        body: { type: 2, lastDay: null, reason: 'Exit entered for the wrong person' },
      })
    );
  });

  it('lets a second person approve, but not the requester', async () => {
    const user = userEvent.setup();
    state.corrections = [pending];
    const view = renderPanel();
    expect(screen.getByText(/from 10\/12\/2026 to 08\/12\/2026/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Approve correction' }));
    expect(state.run).toHaveBeenCalledWith('decide', {
      employeeId: 'staff-1',
      id: 'c1',
      approve: true,
      remarks: '',
    });
    view.unmount();

    state.corrections = [{ ...pending, requestedByMe: true }];
    renderPanel();
    expect(screen.queryByRole('button', { name: 'Approve correction' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Withdraw request' })).toBeInTheDocument();
  });

  it('hides the decision without payroll lock permission', () => {
    state.permissions = [edit];
    state.corrections = [pending];
    renderPanel();
    expect(screen.getByText(/Waiting for approval/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve correction' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Decline' })).not.toBeInTheDocument();
  });

  it('offers sign-in only to a user administrator after an undone exit', async () => {
    const user = userEvent.setup();
    state.corrections = [{ ...pending, type: 2, status: 2, signInOff: true }];
    const view = renderPanel(false);
    expect(screen.getByText(/Sign-in is still off/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Turn on sign-in' })).not.toBeInTheDocument();
    view.unmount();

    state.permissions = [edit, 'AbpIdentity.Users.Update'];
    renderPanel(false);
    await user.click(screen.getByRole('button', { name: 'Turn on sign-in' }));
    expect(state.run).toHaveBeenCalledWith('restore', 'staff-1');
  });
});

describe('staff exit impact', () => {
  it('lists later attendance, leave and locked pay without amounts', () => {
    renderWithProviders(
      <StaffExitImpactNotice
        isFetching={false}
        isError={false}
        onRetry={vi.fn()}
        impact={{
          lastDay: '2026-12-10',
          attendanceAfterLastDayCount: 3,
          firstAttendanceAfterLastDay: '2026-12-11',
          lastAttendanceAfterLastDay: '2026-12-15',
          leaves: [
            { startDate: '2026-12-09', endDate: '2026-12-12', status: 'APPROVED', action: 'SHORTEN' },
            { startDate: '2026-12-20', endDate: '2026-12-21', status: 'PENDING', action: 'CANCEL' },
          ],
          paidMonths: [{ month: '2026-12', isPaid: false, paidUntil: '2026-12-31' }],
          openSettlementMonth: '2027-01',
          lockedSettlementMonths: ['2026-12'],
        }}
      />
    );
    expect(screen.getByText('Records after 10/12/2026')).toBeInTheDocument();
    expect(screen.getByText(/3 attendance days from 11\/12\/2026 to 15\/12\/2026/)).toBeInTheDocument();
    expect(screen.getByText(/09\/12\/2026 to 12\/12\/2026 will end on the last working day/)).toBeInTheDocument();
    expect(screen.getByText(/20\/12\/2026 to 21\/12\/2026 will be cancelled/)).toBeInTheDocument();
    expect(screen.getByText(/December 2026 pay is locked up to 31\/12\/2026/)).toBeInTheDocument();
    expect(screen.getByText(/January 2027 payroll will be removed/)).toBeInTheDocument();
    expect(screen.getByText(/December 2026 payroll is locked and stays/)).toBeInTheDocument();
  });
});
