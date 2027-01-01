import type { ReactNode } from 'react';
import type { PayrollBatch, ApprovalPageRequest, ApprovalStaffRequest } from 'src/redux/runPayroll/payroll-approval-api';

import userEvent from '@testing-library/user-event';
import { it, vi, expect, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, fireEvent } from '@testing-library/react';

import { PayrollApprovalPanel } from './payroll-approval-panel';
import { DecisionDialog } from './payroll-approval-confirmations';

const mocks = vi.hoisted(() => ({
  routes: [] as { employeeId: string; stages: { id: string; name: string }[] }[],
  detail: undefined as PayrollBatch | undefined,
  loadingBatches: false,
  summaryStatus: 200,
  loadSummary: vi.fn(),
  loadList: vi.fn(),
  loadPage: vi.fn(),
  staffPage: vi.fn(),
  roster: vi.fn(),
  retrySummary: vi.fn(),
  refreshing: false,
  resolving: false,
  batches: [] as PayrollBatch[],
  sectionSubmit: vi.fn(),
  submit: vi.fn(),
  resolve: vi.fn(),
  undecidedLeave: vi.fn(),
  onSubmitted: vi.fn(),
  selected: vi.fn(),
}));

vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

vi.mock('src/redux/runPayroll/runPayrollApi', () => ({
  useGetPayrollFundingOptionsQuery: () => ({
    currentData: [{ id: 'default-bank', name: 'Default bank', isDefault: true, availableBalance: 40000 }, { id: 'funded-bank', name: 'Funded bank', isDefault: false, availableBalance: 60000 }],
    isFetching: false, isLoading: false, isError: false, refetch: vi.fn(),
  }),
}));

vi.mock('src/redux/runPayroll/payroll-approval-api', () => ({
  usePayrollReviewRoutesQuery: () => ({ currentData: mocks.routes }),
  usePayrollSubmissionSummaryQuery: (period: unknown, { skip }: { skip: boolean }) => {
    if (skip) return {};
    mocks.loadSummary(period);
    if (mocks.summaryStatus !== 200)
      return { isError: true, error: { status: mocks.summaryStatus }, refetch: mocks.retrySummary };
    return {
      currentData: {
        totalCount: 4,
        pendingSections: 2,
        pendingApprovals: 1,
        hasCorrections: true,
      },
    };
  },
  usePayrollSubmissionsQuery: (period: unknown, { skip }: { skip: boolean }) => {
    if (skip) return {};
    mocks.loadList(period);
    return {
      currentData: mocks.loadingBatches ? undefined : mocks.batches,
      isFetching: mocks.loadingBatches,
      isSuccess: !mocks.loadingBatches,
    };
  },
  usePayrollApprovalStepsQuery: () => ({}),
  usePayrollReturnRosterQuery: (_input: unknown, { skip }: { skip: boolean }) => skip ? {} : mocks.roster(),
  usePayrollSubmissionPageQuery: (input: ApprovalPageRequest, { skip }: { skip: boolean }) => {
    if (skip) return {};
    mocks.loadPage(input);
    const offset = input.focusId
      ? Math.floor(Math.max(0, mocks.batches.findIndex((batch) => batch.id === input.focusId)) / input.size) * input.size
      : input.offset;
    return {
      currentData: mocks.loadingBatches ? undefined : {
        items: mocks.batches.slice(offset, offset + input.size), offset,
        summary: { totalCount: mocks.batches.length },
        recommendedId: mocks.batches.find((batch) => batch.state === 'Pending' && batch.allowedActions.length)?.id,
      },
      isFetching: mocks.loadingBatches, isSuccess: !mocks.loadingBatches,
    };
  },
  usePayrollSubmissionQuery: () => ({}),
  usePayrollSubmissionStaffQuery: (input: ApprovalStaffRequest, { skip }: { skip: boolean }) => {
    if (skip) return {};
    const { id } = input;
    const page = mocks.staffPage(input);
    if (page) return page;
    mocks.selected(id);
    const submission = mocks.detail ?? mocks.batches.find((batch) => batch.id === id);
    return {
      isFetching: mocks.refreshing,
      isError: false,
      currentData: submission && {
        submission,
        totalCount: submission.staffCount,
        items: [
          {
            employeeId: 'staff-1',
            employeeName: 'Test Staff',
            employeeIdentifier: 'QA01',
            reviewSectionId: 'stage-1',
            reviewSectionName: 'Primary',
            payableDays: 22,
            presentDays: 19,
            totalWorkingDays: 25,
            leaveUnitsByTypeJson: '{"leave-type-1":2,"leave-type-2":1.5}',
            totalEarnings: 52_000,
            totalDeduction: 2_000,
            netPay: 50_000,
          },
          ...(submission.staffCount > 1
            ? [
                {
                  employeeId: 'staff-2',
                  employeeName: 'Other Staff',
                  employeeIdentifier: 'QA02',
                  reviewSectionId: 'stage-2',
                  reviewSectionName: 'Secondary',
                  payableDays: 19,
                  totalEarnings: 30_000,
                  totalDeduction: 0,
                  netPay: 30_000,
                },
              ]
            : []),
        ],
      },
    };
  },
  usePayrollUndecidedLeaveQuery: (input: unknown, options: { skip: boolean }) =>
    options.skip ? {} : (mocks.undecidedLeave(input) ?? { currentData: [] }),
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
  salaryVisible: true,
  netPay: 50_000,
  approverId: '',
  submitterId: 'hr-user',
  isStale: false,
  selfFinalization: false,
  reasonCode: null,
  allowedActions: ['review', 'return'],
};

const theme = createTheme(defaultSettings);

function panel(canSubmit = false, version = 7, netPay = 50_000, combined = false, paused = false) {
  return (
    <ThemeProvider theme={theme}>
      <PayrollApprovalPanel
        period={{ month: '2026-08', academicYearId: 'year-1' }}
        settings={{
          mode: combined ? 'Combined' : 'SectionReview',
          paused,
          version,
          approverId: combined ? 'principal' : null,
          allowSelfFinalization: false,
        }}
        selection={{ previewRunId: 'run-1', employeeIds: ['staff-1'], netPay }}
        canSubmit={canSubmit}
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
  mocks.summaryStatus = 200;
  mocks.batches = [pending];
  mocks.routes = [];
  mocks.detail = undefined;
  mocks.loadingBatches = false;
  mocks.refreshing = false;
  mocks.resolving = false;
  mocks.sectionSubmit.mockReturnValue({ unwrap: () => Promise.resolve([pending]) });
  mocks.resolve.mockReturnValue({
    unwrap: () => Promise.resolve({ ...pending, state: 'Reviewed' }),
  });
});

it('requires independent batch approval even if the school permits self-finalizing corrections', async () => {
  render(
    <ThemeProvider theme={theme}>
      <PayrollApprovalPanel
        period={{ month: '2026-08', academicYearId: 'year-1' }}
        settings={{ mode: 'Active', version: 7, approverId: 'principal', allowSelfFinalization: true }}
        selection={{ previewRunId: 'run-1', employeeIds: ['staff-1'], netPay: 50_000 }}
        canSubmit
        canExport={false}
        onSubmitted={mocks.onSubmitted}
      />
    </ThemeProvider>
  );
  expect(screen.queryByRole('button', { name: /finalize myself/i })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Send for approval' }));
  expect(await screen.findByText('A different authorized approver must finalize this batch.')).toBeVisible();
});

it('loads only the counts until a decision needs live batches and evidence', async () => {
  render(panel(false, 7, 50_000, true));
  const period = { month: '2026-08', academicYearId: 'year-1' };
  expect(mocks.loadSummary).toHaveBeenCalledWith(period);
  expect(mocks.loadList).not.toHaveBeenCalled();
  expect(mocks.loadPage).not.toHaveBeenCalled();
  expect(screen.getByText(/2 awaiting section review.*1 awaiting principal approval.*Corrections needed/)).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Approval progress (3 pending)' }));
  expect(mocks.loadPage).toHaveBeenCalledWith(expect.objectContaining({ ...period, offset: 0, size: 25 }));
  expect(mocks.selected).toHaveBeenLastCalledWith(pending.id);
  expect(screen.getByRole('button', { name: 'Mark section reviewed' })).toBeEnabled();
});

it('uses the list when the API does not yet expose a summary route', () => {
  mocks.summaryStatus = 404;
  view();
  expect(mocks.loadList).toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Section review batches (1 pending)' })).toBeVisible();
});

it.each([401, 403, 500])('retries only the summary after status %i', async (status) => {
  mocks.summaryStatus = status;
  view();
  expect(mocks.loadList).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(mocks.retrySummary).toHaveBeenCalledOnce();
});

it('selects the actionable batch when approval progress opens before submissions arrive', async () => {
  mocks.loadingBatches = true;
  mocks.batches = [{ ...pending, id: 'other', allowedActions: [] }, pending];
  const { rerender } = render(panel(false, 7, 50_000, true));
  await userEvent.click(screen.getByRole('button', { name: /Approval progress/ }));
  expect(screen.getByRole('progressbar', { name: 'Loading payroll batches' })).toBeVisible();

  mocks.loadingBatches = false;
  rerender(panel(false, 7, 50_000, true));
  expect(mocks.selected).toHaveBeenLastCalledWith(pending.id);
  expect(screen.getByText(/Test Staff/)).toBeVisible();

  mocks.batches = [{ ...pending, id: 'newer' }, pending];
  rerender(panel(false, 7, 50_000, true));
  expect(mocks.selected).toHaveBeenLastCalledWith(pending.id);
});

it('opens the batch a notification links to and then drops it from the address', async () => {
  const id = '3f0b7c1e-5a52-4a2e-9d0c-1f2e3d4c5b6a';
  mocks.batches = [...Array.from({ length: 40 }, (_, i) => ({ ...pending, id: String(i) })), { ...pending, id }];
  window.history.replaceState(null, '', `/hr/payroll/run-payroll?month=2026-08&submission=${id}`);
  view();
  expect(await screen.findByRole('dialog', { name: 'Section Review Batches' })).toBeVisible();
  expect(mocks.selected).toHaveBeenLastCalledWith(id);
  expect(mocks.loadPage).toHaveBeenCalledWith(expect.objectContaining({ focusId: id }));
  expect(mocks.loadSummary).not.toHaveBeenCalled();
  expect(window.location.search).toBe('?month=2026-08');
});

it('never opens another decision when a notification points to a missing batch', () => {
  const id = '1c082a60-7fcd-41f4-a6eb-10e5b5e92882';
  window.history.replaceState(null, '', `/hr/payroll/run-payroll?month=2026-08&submission=${id}`);
  view();
  expect(mocks.loadPage).toHaveBeenCalledWith(expect.objectContaining({ focusId: id }));
  expect(mocks.selected).not.toHaveBeenCalled();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(window.location.search).toBe('?month=2026-08');
});

it('keeps salary and final decisions out of the attendance-only inbox even with cached payroll data', async () => {
  mocks.batches = [
    { ...pending, allowedActions: ['review', 'return', 'finalize'] },
    { ...pending, id: 'parent', stageId: undefined, stageName: 'Principal only' },
  ];
  render(
    <ThemeProvider theme={theme}>
      <PayrollApprovalPanel
        period={{ month: '2026-08', academicYearId: 'year-1' }}
        canSubmit={false}
        canExport={false}
        selection={null}
      />
    </ThemeProvider>
  );
  expect(mocks.loadSummary).not.toHaveBeenCalled();
  expect(screen.queryByText('Principal only')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Primary' }));
  expect(screen.getByText('3.5')).toBeVisible();
  expect(screen.getByText('19')).toBeVisible();
  expect(screen.queryByText(/₹|Net pay|Earnings/i)).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Finalize batch' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Mark section reviewed' }));
  expect(screen.queryByText(/₹|Net pay|Earnings/i)).not.toBeInTheDocument();
});

it('requires a section choice for ambiguous staff before sending a combined handoff', async () => {
  mocks.routes = [
    {
      employeeId: 'staff-1',
      stages: [
        { id: 'primary', name: 'Primary' },
        { id: 'secondary', name: 'Secondary' },
      ],
    },
  ];
  render(panel(true, 7, 50_000, true));
  await userEvent.click(screen.getByRole('button', { name: 'Send for section review' }));
  expect(mocks.loadList).toHaveBeenCalled();
  const confirm = screen.getByRole('button', { name: 'Confirm and send' });
  expect(confirm).toBeDisabled();
  await userEvent.click(screen.getByRole('combobox', { name: /Review section for/ }));
  await userEvent.click(screen.getByRole('option', { name: 'Secondary' }));
  await userEvent.click(confirm);
  expect(mocks.sectionSubmit).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ sectionAssignments: { 'staff-1': 'secondary' } })
  );
  expect(mocks.submit).not.toHaveBeenCalled();
});

it('counts only the latest decision per section after a resubmission', async () => {
  const child = { ...pending, cycleId: 'cycle' };
  mocks.batches = [
    child,
    { ...child, id: 'older', state: 'Reviewed' },
    { ...child, id: 'secondary', stageId: 's2', stageName: 'Secondary', state: 'Reviewed' },
  ];
  render(panel(true, 7, 50_000, true));
  await userEvent.click(screen.getByRole('button', { name: /Approval progress/ }));
  expect(screen.getByText('1 of 2 section reviews complete · 1 pending')).toBeVisible();
  expect(screen.getAllByRole('button', { name: 'Primary' })).toHaveLength(1);
});

it('shows a waiting parent, keeps it withdrawable and prevents finalization or direct submission when paused', async () => {
  mocks.batches = [
    {
      ...pending,
      id: 'cycle',
      cycleId: 'cycle',
      stageId: undefined,
      stageName: undefined,
      state: 'Waiting',
      returnedEmployeeIds: ['staff-1'],
      allowedActions: ['withdraw', 'finalize'],
    },
  ];
  render(panel(true, 7, 50_000, true, true));
  expect(screen.queryByRole('button', { name: 'Send for section review' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /Approval progress/ }));
  expect(screen.getByText(/Correct and resubmit/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Withdraw batch' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: 'Approve and finalize' })).not.toBeInTheDocument();
});

it.each([true, false])(
  'requires explicit staff and remarks for targeted returns, section %s',
  async (section) => {
    mocks.batches = [
      {
        ...pending,
        staffCount: 2,
        cycleId: 'cycle',
        ...(section
          ? {}
          : {
              stageId: undefined,
              stageName: undefined,
              allowedActions: ['return', 'finalize'] as PayrollBatch['allowedActions'],
            }),
      },
    ];
    render(panel(false, 7, 50_000, true));
    await userEvent.click(screen.getByRole('button', { name: /Approval progress/ }));
    if (!section)
      expect(screen.getByRole('button', { name: 'Approve and finalize' })).toBeEnabled();
    await userEvent.click(screen.getByRole('button', { name: 'Return to HR' }));
    const action = screen.getByRole('button', { name: 'Return to HR' });
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Verify check-in' } });
    expect(action).toBeDisabled();
    await userEvent.click(screen.getByRole('combobox', { name: /Staff to return/ }));
    await userEvent.click(screen.getByRole('option', { name: /Other Staff/ }));
    await userEvent.keyboard('{Escape}');
    await userEvent.click(action);
    expect(mocks.resolve).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        action: 'return',
        reason: 'Verify check-in',
        employeeIds: ['staff-2'],
      })
    );
    expect(mocks.resolve.mock.calls[0][0]).not.toHaveProperty('bankAccountId');
  }
);

it('blocks stale principal approval and explains why the whole batch must go back', async () => {
  mocks.batches = [
    {
      ...pending,
      stageId: undefined,
      stageName: undefined,
      cycleId: 'cycle',
      staffCount: 2,
      isStale: true,
      allowedActions: ['return', 'finalize'],
    },
  ];
  render(panel(false, 7, 50_000, true));
  await userEvent.click(screen.getByRole('button', { name: /Approval progress/ }));
  expect(screen.getByText('Fresh review needed')).toBeVisible();
  expect(screen.queryByRole('button', { name: /finalize/i })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Return to HR' }));
  expect(screen.getByText(/All 2 staff/)).toBeVisible();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});

it('reports a full return when the API finds changed evidence during a targeted return', async () => {
  const parent: PayrollBatch = {
    ...pending,
    stageId: undefined,
    stageName: undefined,
    cycleId: 'cycle',
    staffCount: 2,
    allowedActions: ['return'],
  };
  mocks.batches = [parent];
  mocks.resolve.mockReturnValue({
    unwrap: () =>
      Promise.resolve({
        ...parent,
        isStale: true,
        state: 'Waiting',
        returnedEmployeeIds: ['staff-1', 'staff-2'],
      }),
  });
  render(panel(false, 7, 50_000, true));
  await userEvent.click(screen.getByRole('button', { name: /Approval progress/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Return to HR' }));
  await userEvent.click(screen.getByRole('combobox', { name: 'Add section to return' }));
  await userEvent.click(screen.getByRole('option', { name: 'Primary' }));
  fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Check hours' } });
  await userEvent.click(screen.getByRole('button', { name: 'Return to HR' }));
  expect(mocks.resolve).toHaveBeenCalledWith(expect.objectContaining({ employeeIds: ['staff-1'] }));
  expect(await screen.findByText(/entire batch was returned/)).toBeVisible();
  expect(screen.getByText('Corrections needed')).toBeVisible();
});

it('adds an entire section to the principal return without losing individual selections', async () => {
  mocks.batches = [
    {
      ...pending,
      staffCount: 2,
      cycleId: 'cycle',
      stageId: undefined,
      stageName: undefined,
      allowedActions: ['return'],
    },
  ];
  render(panel(false, 7, 50_000, true));
  await userEvent.click(screen.getByRole('button', { name: /Approval progress/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Return to HR' }));
  await userEvent.click(screen.getByRole('combobox', { name: /Staff to return/ }));
  await userEvent.click(screen.getByRole('option', { name: /Other Staff/ }));
  await userEvent.keyboard('{Escape}');
  await userEvent.click(screen.getByRole('combobox', { name: 'Add section to return' }));
  await userEvent.click(screen.getByRole('option', { name: 'Primary' }));
  fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Check leave' } });
  await userEvent.click(screen.getByRole('button', { name: 'Return to HR' }));
  expect(mocks.resolve).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      employeeIds: ['staff-1', 'staff-2'],
      action: 'return',
      reason: 'Check leave',
    })
  );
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
  mocks.undecidedLeave.mockReturnValue({
    currentData: [
      {
        employeeId: 'staff-1',
        employeeName: 'Test Staff',
        startDate: '2026-08-03',
        endDate: '2026-08-04',
      },
    ],
  });
  await userEvent.click(screen.getByRole('button', { name: 'Mark section reviewed' }));
  const confirmation = within(screen.getByRole('dialog'));
  expect(confirmation.getByText(/1 leave request is still undecided: Test Staff/)).toBeVisible();
  expect(mocks.undecidedLeave).toHaveBeenLastCalledWith({ source: 'submissions', id: pending.id });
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

it('shows a confirmed decision without stale approval actions while the batch refresh catches up', async () => {
  const principal: PayrollBatch = {
    ...pending,
    cycleId: 'cycle',
    id: 'parent',
    stageId: undefined,
    stageName: undefined,
    netPay: 10000,
    allowedActions: ['finalize'],
  };
  const reviewed: PayrollBatch = {
    ...pending, cycleId: 'cycle', state: 'Reviewed', allowedActions: [],
  };
  const finalized: PayrollBatch = {
    ...principal, version: principal.version + 1, state: 'Finalized', allowedActions: [],
  };
  mocks.batches = [principal, reviewed];
  mocks.resolve.mockReturnValue({
    unwrap: async () => {
      mocks.refreshing = true;
      return finalized;
    },
  });
  const { rerender } = render(panel(false, 7, 10000, true));
  await userEvent.click(screen.getByRole('button', { name: /Approval progress/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Approve and finalize' }));
  await userEvent.click(screen.getByRole('button', { name: 'Confirm finalization' }));
  expect(await screen.findByText('1 staff finalized.')).toBeVisible();
  expect(screen.queryByText('Awaiting principal approval')).not.toBeInTheDocument();
  expect(screen.getByText('Finalized')).toBeVisible();
  expect(screen.getByText('Reviewed')).toBeVisible();
  mocks.refreshing = false;
  rerender(panel(false, 7, 10000, true));
  expect(screen.queryByRole('button', { name: 'Approve and finalize' })).not.toBeInTheDocument();
  expect(screen.getByText(/Batch changed/)).toBeVisible();
  mocks.detail = finalized;
  rerender(panel(false, 7, 10000, true));
  expect(screen.getByText(/Batch changed/)).toBeVisible();
  mocks.batches = [finalized, reviewed];
  rerender(panel(false, 7, 10000, true));
  expect(screen.queryByText(/Batch changed/)).not.toBeInTheDocument();
  expect(screen.getByText('Finalized')).toBeVisible();
  expect(mocks.resolve).toHaveBeenCalledTimes(1);
});

it('blocks approval finalization with an insufficient default bank and submits the alternate bank', async () => {
  mocks.resolve.mockReturnValue({ unwrap: () => Promise.resolve({ ...pending, state: 'Finalized' }) });
  render(
    <ThemeProvider theme={theme}>
      <DecisionDialog
        confirmation={{
          period: { month: '2026-08', academicYearId: 'year-1' },
          settings: { mode: 'Active', version: 7, approverId: 'approver', allowSelfFinalization: false },
          action: 'finalize',
          batch: pending,
          staff: [{ employeeId: 'staff-1', employeeName: 'Test Staff', employeeIdentifier: 'QA01' }],
        }}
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
  expect(mocks.resolve).toHaveBeenCalledWith(
    expect.objectContaining({ action: 'finalize', bankAccountId: 'funded-bank' })
  );
  expect(mocks.resolve.mock.calls[0][0]).not.toHaveProperty('employeeIds');
});
