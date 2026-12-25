import type { ReactNode } from 'react';
import type { PayrollBatch } from 'src/redux/runPayroll/payroll-approval-api';

import userEvent from '@testing-library/user-event';
import { it, vi, expect, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, fireEvent } from '@testing-library/react';

import { PayrollApprovalPanel } from './payroll-approval-panel';
import { DecisionDialog } from './payroll-approval-confirmations';

const mocks = vi.hoisted(() => ({
  detail: undefined as PayrollBatch | undefined,
  refreshing: false,
  resolving: false,
  batches: [] as PayrollBatch[],
  sectionSubmit: vi.fn(),
  submit: vi.fn(),
  resolve: vi.fn(),
  onSubmitted: vi.fn(),
}));

vi.mock('src/redux/runPayroll/runPayrollApi', () => ({
  useGetPayrollFundingOptionsQuery: () => ({
    currentData: [{ id: 'default-bank', name: 'Default bank', isDefault: true, availableBalance: 40000 }, { id: 'funded-bank', name: 'Funded bank', isDefault: false, availableBalance: 60000 }],
    isFetching: false, isLoading: false, isError: false, refetch: vi.fn(),
  }),
}));

vi.mock('src/redux/runPayroll/payroll-approval-api', () => ({
  usePayrollSubmissionsQuery: () => ({ currentData: mocks.batches }),
  usePayrollSubmissionQuery: (id: string) => {
    const submission = mocks.detail ?? mocks.batches.find((batch) => batch.id === id);
    return {
      isFetching: mocks.refreshing,
      currentData: submission && {
        submission,
        items: [
          {
            employeeId: 'staff-1',
            employeeName: 'Test Staff',
            employeeIdentifier: 'QA01',
            payableDays: 22,
            totalEarnings: 52_000,
            totalDeduction: 2_000,
            netPay: 50_000,
          },
        ],
      },
    };
  },
  useSubmitPayrollMutation: () => [mocks.submit, { isLoading: false }],
  useSubmitPayrollSectionReviewsMutation: () => [mocks.sectionSubmit, { isLoading: false }],
  useResolvePayrollSubmissionMutation: () => [mocks.resolve, { isLoading: mocks.resolving }],
}));

vi.mock('src/components/customDialog', () => ({
  default: ({ open, title, children }: { open: boolean; title: string; children: ReactNode }) =>
    open && (
      <section role="dialog" aria-label={title}>
        {children}
      </section>
    ),
  DialogScrollContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('./payroll-review-sheet-buttons', () => ({ PayrollReviewSheetButtons: () => null }));

const pending: PayrollBatch = {
  id: 'batch-primary',
  version: 2,
  stageId: 'stage-primary',
  stageName: 'Primary',
  reviewerRoleId: 'role-primary',
  reviewerRoleName: 'Primary principal',
  state: 'Pending',
  staffCount: 1,
  netPay: 50_000,
  approverId: '',
  submitterId: 'hr-user',
  isStale: false,
  selfFinalization: false,
  reasonCode: null,
  allowedActions: ['review', 'return'],
};

const theme = createTheme(defaultSettings);

function panel(canSubmit = false, version = 7, netPay = 50_000) {
  return (
    <ThemeProvider theme={theme}>
      <PayrollApprovalPanel
        period={{ month: '2026-08', academicYearId: 'year-1' }}
        settings={{
          mode: 'SectionReview',
          version,
          approverId: null,
          allowSelfFinalization: false,
        }}
        selection={{ previewRunId: 'run-1', employeeIds: ['staff-1'], netPay }}
        canSubmit={canSubmit}
        canSelfFinalize={false}
        canExport={false}
        onSubmitted={mocks.onSubmitted}
      />
    </ThemeProvider>
  );
}

function view(canSubmit = false) {
  return render(panel(canSubmit));
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.batches = [pending];
  mocks.detail = undefined;
  mocks.refreshing = false;
  mocks.resolving = false;
  mocks.sectionSubmit.mockReturnValue({ unwrap: () => Promise.resolve([pending]) });
  mocks.resolve.mockReturnValue({
    unwrap: () => Promise.resolve({ ...pending, state: 'Reviewed' }),
  });
});

it('hands the current selection to section review using the saved settings version', async () => {
  view(true);
  await userEvent.click(screen.getByRole('button', { name: 'Send for section review' }));
  await userEvent.click(screen.getByRole('button', { name: 'Confirm and send' }));

  expect(mocks.submit).not.toHaveBeenCalled();
  expect(mocks.sectionSubmit).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      previewRunId: 'run-1',
      expectedSettingsVersion: 7,
      employeeIds: ['staff-1'],
    })
  );
  expect(mocks.onSubmitted).toHaveBeenCalledOnce();
});

it('allows a scoped reviewer to record a review without an issue-payroll action', async () => {
  view();
  expect(screen.queryByRole('button', { name: 'Send for section review' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /Section review batches/ }));
  expect(screen.getByText('Primary · Primary principal')).toBeVisible();
  const batch = within(screen.getByRole('table', { name: /Staff in payroll approval batch/ }));
  expect(batch.getByRole('rowheader', { name: 'Test Staff (QA01)' })).toBeVisible();
  expect(batch.getByText('₹50,000')).toBeVisible();
  expect(batch.queryByRole('button', { name: /^Filter/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Export/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Finalize batch' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Mark section reviewed' }));
  const confirmation = within(screen.getByRole('dialog'));
  await userEvent.click(confirmation.getByRole('button', { name: 'Mark section reviewed' }));

  expect(mocks.resolve).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      id: pending.id,
      action: 'review',
      expectedVersion: pending.version,
    })
  );
});

it('requires a reason when returning a batch to HR', async () => {
  view();
  await userEvent.click(screen.getByRole('button', { name: /Section review batches/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Return to HR' }));
  const confirmation = within(screen.getByRole('dialog'));
  const action = confirmation.getByRole('button', { name: 'Return to HR' });
  expect(action).toBeDisabled();
  fireEvent.change(confirmation.getByLabelText(/Reason/), {
    target: { value: '  Confirm the payable days.  ' },
  });
  await userEvent.click(action);

  expect(mocks.resolve).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      id: pending.id,
      action: 'return',
      reason: 'Confirm the payable days.',
    })
  );
});

it('blocks an open handoff when the workflow settings change', async () => {
  const ui = view(true);
  await userEvent.click(screen.getByRole('button', { name: 'Send for section review' }));
  ui.rerender(panel(true, 8));

  expect(screen.getByText(/Approval settings changed/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Confirm and send' })).toBeDisabled();
  expect(mocks.sectionSubmit).not.toHaveBeenCalled();
});

async function openReturn() {
  const ui = view();
  await userEvent.click(screen.getByRole('button', { name: /Section review batches/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Return to HR' }));
  const dialog = within(screen.getByRole('dialog'));
  return {
    ...ui,
    reason: dialog.getByLabelText(/Reason/),
    action: dialog.getByRole('button', { name: 'Return to HR' }),
  };
}

it('rechecks the current total and submit permission before sending a section review', async () => {
  const ui = view(true);
  await userEvent.click(screen.getByRole('button', { name: 'Send for section review' }));
  const confirm = screen.getByRole('button', { name: 'Confirm and send' });
  ui.rerender(panel(true, 7, 51_000));
  expect(confirm).toBeDisabled();
  ui.rerender(panel(false));
  expect(confirm).toBeDisabled();
  expect(mocks.sectionSubmit).not.toHaveBeenCalled();
});

it('preserves the draft while refreshing and stops a revoked action or a changed workflow', async () => {
  const { rerender, reason, action } = await openReturn();
  fireEvent.change(reason, { target: { value: 'Review hours' } });
  mocks.refreshing = true;
  rerender(panel());
  expect(action).toBeDisabled();
  mocks.refreshing = false;
  rerender(panel());
  expect(action).toBeEnabled();
  expect(reason).toHaveValue('Review hours');
  rerender(panel(false, 8));
  expect(action).toBeDisabled();
  mocks.detail = { ...pending, allowedActions: ['review'] };
  rerender(panel());
  expect(action).toBeDisabled();
  expect(screen.getByText(/action is no longer available/)).toBeVisible();
  fireEvent.click(action);
  expect(mocks.resolve).not.toHaveBeenCalled();
});

it('rejects missing or stale list entries even if the cached detail still allows return', async () => {
  const { rerender, reason, action } = await openReturn();
  fireEvent.change(reason, { target: { value: 'Review hours' } });
  mocks.detail = pending;
  mocks.batches = [{ ...pending, isStale: true }];
  rerender(panel());
  expect(action).toBeDisabled();
  mocks.batches = [];
  rerender(panel());
  expect(action).toBeDisabled();
  expect(mocks.resolve).not.toHaveBeenCalled();
});

it('requires meaningful reasons and locks both the draft and confirmation during a decision', async () => {
  const { rerender, reason, action } = await openReturn();
  fireEvent.change(reason, { target: { value: '   ' } });
  expect(action).toBeDisabled();
  fireEvent.change(reason, { target: { value: 'Review days' } });
  mocks.resolving = true;
  rerender(panel());
  expect(reason).toBeDisabled();
  expect(action).toBeDisabled();
  fireEvent.click(action);
  expect(mocks.resolve).not.toHaveBeenCalled();
});

it('replays an exact retry but gives a corrected return reason a new command key', async () => {
  mocks.resolve.mockReturnValue({ unwrap: () => Promise.reject(new Error('Connection lost')) });
  const { reason, action } = await openReturn();
  const attempt = async (value: string) => {
    fireEvent.change(reason, { target: { value } });
    await userEvent.click(action);
  };
  await attempt('Review days');
  await attempt(' Review days ');
  await attempt('Correct payable days');
  const [first, retry, corrected] = mocks.resolve.mock.calls.map(([request]) => request);
  expect(first.commandKey).toBeTruthy();
  expect(retry).toEqual(first);
  expect(corrected.commandKey).not.toEqual(first.commandKey);
  expect(corrected.reason).toBe('Correct payable days');
});

it('resends the exact handoff key after a failed attempt', async () => {
  mocks.sectionSubmit.mockReturnValueOnce({
    unwrap: () => Promise.reject(new Error('Connection lost')),
  });
  view(true);
  await userEvent.click(screen.getByRole('button', { name: 'Send for section review' }));
  const confirm = screen.getByRole('button', { name: 'Confirm and send' });
  await userEvent.click(confirm);
  await userEvent.click(confirm);
  expect(mocks.sectionSubmit.mock.calls[0][0].commandKey).toBeTruthy();
  expect(mocks.sectionSubmit.mock.calls[1]).toEqual(mocks.sectionSubmit.mock.calls[0]);
  expect(mocks.onSubmitted).toHaveBeenCalledOnce();
});

it('blocks approval finalization with an insufficient default bank and submits the alternate bank', async () => {
  mocks.resolve.mockReturnValue({ unwrap: () => Promise.resolve({ ...pending, state: 'Finalized' }) });
  render(
    <ThemeProvider theme={theme}>
      <DecisionDialog
        confirmation={{ period: { month: '2026-08', academicYearId: 'year-1' }, settings: { mode: 'Active', version: 7, approverId: 'approver', allowSelfFinalization: false }, action: 'finalize', batch: pending }}
        warning={undefined}
        feedbackAlert={null}
        setFeedback={vi.fn()}
        onClose={vi.fn()}
      />
    </ThemeProvider>
  );
  const confirm = screen.getByRole('button', { name: 'Confirm finalization' });
  expect(confirm).toBeDisabled();
  expect(screen.getByText(/Insufficient bank balance/)).toBeVisible();
  await userEvent.click(screen.getByRole('combobox', { name: 'Paying bank account' }));
  await userEvent.click(screen.getByRole('option', { name: 'Funded bank' }));
  expect(confirm).toBeEnabled();
  await userEvent.click(confirm);
  expect(mocks.resolve).toHaveBeenCalledWith(expect.objectContaining({ action: 'finalize', bankAccountId: 'funded-bank' }));
});
