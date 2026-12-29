import type { ReactNode } from 'react';

import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { hrPermissions } from 'src/constants/hr-menus';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { normalizeHrFailure } from 'src/screens/hr/recovery/hr-failure';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, screen, render, within, waitFor, fireEvent } from '@testing-library/react';

import RunPayroll from './runPayroll';

const mocks = vi.hoisted(() => ({
  preview: {} as any,
  query: 'month=2026-08',
  state: {
    auth: {
      employee: null as { id: string } | null,
      permissions: [] as { name: string; isGranted: boolean }[],
      loading: false,
      permissionsInitialized: true,
      user: { sub: 'operator', tenantid: 'school' },
    },
    globalState: { currentYear: { id: 'year-1', name: '2026-27' } },
  },
  load: vi.fn(),
  detail: vi.fn(),
  retryDetail: vi.fn(),
  refresh: vi.fn(),
  replace: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(() => 'stale-payroll-toast'),
  dismiss: vi.fn(),
  error: vi.fn(),
  mark: vi.fn(),
  unmark: vi.fn(),
  lock: vi.fn(),
  lookup: vi.fn(),
  audit: vi.fn(),
  confirmLock: null as null | (() => Promise<void>),
  reviewHandler: null as null | (() => Promise<void>),
  adjustment: vi.fn(),
  tdsDecision: vi.fn(),
  approvalUnavailable: false,
  approvalMode: 'Legacy',
  retryApproval: vi.fn(),
  undecidedLeave: vi.fn(),
  leaveRequests: [
    {
      employeeId: 'employee-1',
      employeeName: 'Test Staff',
      startDate: '2026-08-03',
      endDate: '2026-08-03',
    },
  ],
}));
vi.mock('./payroll-approval-panel', () => ({ PayrollApprovalPanel: () => null }));
vi.mock('./payroll-registration-readiness', () => ({ PayrollRegistrationReadiness: () => null }));
vi.mock('@mui/lab', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@mui/lab')>();
  return {
    ...actual,
    LoadingButton: ({ children, onClick, ...props }: any) => {
      if (children === 'Mark Reviewed' || children === 'Unmark') {
        if (
          children ===
          (mocks.preview.data?.items[0]?.reviewStatus === 'PENDING' ? 'Mark Reviewed' : 'Unmark')
        )
          mocks.reviewHandler = onClick;
      }
      return (
        <actual.LoadingButton {...props} onClick={onClick}>
          {children}
        </actual.LoadingButton>
      );
    },
  };
});

vi.mock('react-redux', () => ({ useSelector: (selector: any) => selector(mocks.state) }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace }),
  usePathname: () => '/hr/payroll/run-payroll',
  useSearchParams: () => new URLSearchParams(mocks.query),
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: {
    success: mocks.success,
    error: mocks.error,
    warning: mocks.warning,
    dismiss: mocks.dismiss,
  },
}));
vi.mock('./use-payroll-preview-run', () => ({ usePayrollPreviewRun: () => mocks.preview }));
vi.mock('src/redux/runPayroll/payroll-preview-run-api', () => ({
  usePayrollRegisterDetailQuery: (input: unknown, options: { skip: boolean }) =>
    options.skip ? {} : mocks.detail(input),
}));
vi.mock('src/redux/runPayroll/payroll-approval-api', () => ({
  usePayrollApprovalSettingsQuery: () => ({
    currentData: { mode: mocks.approvalMode, version: 0 },
    isError: mocks.approvalUnavailable,
    refetch: mocks.retryApproval,
  }),
  usePayrollUndecidedLeaveQuery: (input: unknown, options: { skip: boolean }) => {
    if (!options.skip) mocks.undecidedLeave(input);
    return { currentData: options.skip ? undefined : mocks.leaveRequests };
  },
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span /> }));
vi.mock('src/routes/components', () => ({
  RouterLink: ({ children, ...props }: any) => <a {...props}>{children}</a>,
}));
vi.mock('@mui/x-date-pickers', () => ({
  DatePicker: () => <input aria-label="Payroll month" readOnly value="August 2026" />,
}));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({ heading, action }: { heading: string; action: ReactNode }) => (
    <header>
      <h1>{heading}</h1>
      {action}
    </header>
  ),
}));
vi.mock('src/components/three-dots-actions', () => ({
  default: ({ handleViewClick }: any) => (
    <button type="button" onClick={handleViewClick}>
      View employee
    </button>
  ),
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({ columns, data, isLoading, noDataText }: any) => (
    <section aria-label="Payroll rows" data-loading={String(isLoading)}>
      {!isLoading && data.length === 0 && noDataText}
      {data.map((row: any) => (
        <div key={row.id}>
          {columns
            .filter((column: any) => ['checkBox', 'issueFilter', 'actions'].includes(column.id))
            .map((column: any) => (
              <div key={column.id}>{column.render(null, row)}</div>
            ))}
        </div>
      ))}
    </section>
  ),
}));
vi.mock('src/components/confirm-dialog', () => ({
  ConfirmDialog: ({ open, action, content, title, onClose }: any) => {
    if (title === 'Remove adjustment?') return open ? (
      <div role="dialog" aria-label={title}>
        {content}
        <button type="button" onClick={onClose}>Cancel</button>
        {action}
      </div>
    ) : null;
    mocks.confirmLock = action.props.onClick;
    return open ? (
      <div role="dialog" aria-label="Lock reviewed payroll rows">
        {content}
        {action}
      </div>
    ) : null;
  },
}));
vi.mock('../../policies/components/HRPolicySharedUI', () => ({
  DrawerHeader: ({ title, helpText, onClose }: any) => (
    <header>
      <h2>{title}</h2>
      <p>{helpText}</p>
      <button type="button" onClick={onClose}>
        Close details
      </button>
    </header>
  ),
}));
vi.mock('./salary-details-table-card', () => ({ SalaryDetailsTableCard: () => null }));
vi.mock('src/redux/hr/hr-policy-api', () => ({
  useGetHrAuditEventsQuery: (...args: unknown[]) => mocks.audit(...args),
}));
const { previewTds } = vi.hoisted(() => ({
  previewTds: () => ({
    unwrap: async () => ({ status: 'CALCULATED', ruleId: 'rule-1', annualTax: 124800, monthlyTax: 12500, remainingMonths: 8 }),
    abort: () => {},
    reset: () => {},
  }),
}));
vi.mock('src/redux/runPayroll/runPayrollApi', () => ({
  useGetPayrollFundingOptionsQuery: () => ({ currentData: [{ id: 'default-bank', name: 'Default bank', isDefault: true, openingBalance: 1000000, credits: 0, debits: 0, availableBalance: 1000000 }], isFetching: false, isLoading: false, isError: false, refetch: vi.fn() }),
  useMarkPayrollReviewedMutation: () => mocks.mark,
  useUnmarkPayrollReviewedMutation: () => mocks.unmark,
  useGenerateAndLockPayrollMutation: () => mocks.lock,
  useLazyGetPayrollLockResultQuery: () => [mocks.lookup, { isFetching: false }],
  useCreatePayrollAdjustmentMutation: () => mocks.adjustment,
  useHasSalaryTdsRulesQuery: (month: string) => ({ currentData: month !== '2027-09' }),
  usePreviewSalaryTdsMutation: () => [previewTds],
  useGetPayrollAdjustmentEarningOptionsQuery: () => ({ data: [{ id: 'qa-bonus-component', name: 'Bonus' }], isFetching: false, isError: false }),
  useUpdatePayrollAdjustmentMutation: () => mocks.adjustment,
  useDeletePayrollAdjustmentMutation: () => mocks.adjustment,
  useRecordNoTdsDueMutation: () => mocks.tdsDecision,
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ currentQueryAndMutation }: any) => [currentQueryAndMutation(), { isLoading: false }],
}));

const theme = createTheme(defaultSettings);
const view = () => (
  <ThemeProvider theme={theme}>
    <RunPayroll />
  </ThemeProvider>
);

beforeEach(() => {
  sessionStorage.clear();
  mocks.approvalUnavailable = false;
  mocks.approvalMode = 'Legacy';
  vi.clearAllMocks();
  mocks.audit.mockReturnValue({ currentData: { items: [], totalCount: 0 } });
  mocks.query = 'month=2026-08';
  mocks.state.auth = {
    employee: null,
    user: { sub: 'operator', tenantid: 'school' },
    loading: false,
    permissionsInitialized: true,
    permissions: [
      hrPermissions.root,
      hrPermissions.payroll.root,
      hrPermissions.payroll.runPayrollLock,
      `${hrPermissions.payroll.runPayroll}.Add`,
      hrPermissions.payroll.runPayrollAdjustments,
      hrPermissions.payroll.runPayrollViewAudit,
      hrPermissions.payroll.settings.root,
      hrPermissions.payroll.settings.statutorySchemes,
      hrPermissions.employee.root,
      `${hrPermissions.employee.list}.View`,
      `${hrPermissions.employee.list}.Edit`,
      hrPermissions.attendance.root,
      `${hrPermissions.attendance.markAttendance}.View`,
    ].map((name) => ({ name, isGranted: true })),
  };
  mocks.state.globalState.currentYear = { id: 'year-1', name: '2026-27' };
  mocks.load.mockResolvedValue({ id: 'run-2', status: 'QUEUED' });
  mocks.refresh.mockResolvedValue(true);
  mocks.detail.mockReturnValue({ isFetching: true, refetch: mocks.retryDetail });
  mocks.preview = {
    data: {
      previewRunId: 'run-1',
      isGenerated: false,
      items: [
        {
          employeeId: 'employee-1',
          employeeName: 'Test Staff',
          reviewStatus: 'REVIEWED',
          totalWorkingDays: 26,
          payableDays: 26,
          issueCodes: [],
        },
      ],
      readiness: {
        month: '2026-08',
        canPreview: true,
        employeeCount: 1,
        snapshotCount: 1,
        reviewedCount: 1,
        lockedCount: 0,
        missingAttendanceCount: 0,
        missingSalaryStructureCount: 0,
        policyConfigurationIssueCount: 0,
        blockingIssues: [],
        netPayTotal: 10000,
      },
    },
    runId: 'run-1',
    requestedRunId: 'run-1',
    canRequestPreview: true,
    isCurrent: true,
    isPreparing: false,
    isStale: false,
    busy: false,
    fetching: false,
    error: null,
    loadPreview: mocks.load,
    refreshStatus: mocks.refresh,
    page: 0,
    pageSize: 25,
    searchInput: '',
    setSearchInput: vi.fn(),
    updateQuery: vi.fn(),
  };
  mocks.mark.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  mocks.unmark.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  mocks.lock.mockReturnValue({ unwrap: () => Promise.resolve({}) });
});

describe('Run Payroll preview feedback', () => {
  it('avoids the salary workbench when only section review is granted', () => {
    mocks.state.auth.permissions = [
      { name: hrPermissions.payroll.runPayrollReviewSection, isGranted: true },
    ];
    render(view());
    expect(screen.getByLabelText('Payroll month')).toBeVisible();
    expect(screen.queryByText('Payroll Register')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Generate payroll|Recalculate payroll/ })
    ).not.toBeInTheDocument();
  });

  it('keeps combined submissions across pages without exposing the direct lock', async () => {
    mocks.approvalMode = 'Combined';
    mocks.state.auth.permissions.push({
      name: hrPermissions.payroll.runPayrollSubmit,
      isGranted: true,
    });
    mocks.preview.data.items[0].reviewStatus = 'REVIEWED';
    const ui = render(view());
    await userEvent.click(screen.getByRole('checkbox'));
    mocks.preview = {
      ...mocks.preview,
      page: 1,
      data: {
        ...mocks.preview.data,
        items: [{ ...mocks.preview.data.items[0], employeeId: 'next', employeeName: 'New staff' }],
      },
    };
    ui.rerender(view());
    await userEvent.click(screen.getByRole('checkbox'));
    expect(screen.getByText(/2 reviewed staff selected across pages/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Unmark' })).toHaveAccessibleDescription(
      /1 reviewed staff selected on other pages.*1 selected on this page/
    );
    expect(screen.queryByRole('button', { name: 'Lock Reviewed' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear selection' }));
    expect(screen.queryByText(/selected across pages/)).not.toBeInTheDocument();
  });

  it.each(['requestedRunId', 'searchInput', 'pageSize'])(
    'drops multi-page selection when %s changes',
    async (field) => {
      mocks.preview.data.items[0].reviewStatus = 'PENDING';
      const ui = render(view());
      await userEvent.click(screen.getByRole('checkbox'));
      mocks.preview = {
        ...mocks.preview,
        page: 1,
        data: {
          ...mocks.preview.data,
          items: [
            { employeeId: 'other', employeeName: 'Other', reviewStatus: 'PENDING', issueCodes: [] },
          ],
        },
      };
      ui.rerender(view());
      expect(screen.getByText(/1 pending selected across pages/)).toBeVisible();
      expect(screen.getByRole('button', { name: 'Mark Reviewed' })).toHaveAccessibleDescription(
        /1 pending selected across pages/
      );
      expect(screen.getByRole('button', { name: 'Lock Reviewed' })).toBeDisabled();
      mocks.preview = { ...mocks.preview, [field]: field === 'pageSize' ? 100 : 'changed' };
      ui.rerender(view());
      expect(screen.queryByRole('button', { name: 'Mark Reviewed' })).toBeNull();
      expect(mocks.mark).not.toHaveBeenCalled();
    }
  );

  it('guides a settled month back to the existing payroll preview', () => {
    mocks.preview.data = undefined;
    mocks.preview.isCurrent = false;
    render(view());
    expect(screen.getByRole('button', { name: 'Recalculate payroll' })).toBeEnabled();
    expect(screen.getByText('Recalculate payroll to see updated rows for this month.')).toBeVisible();
  });

  it('does not prompt another generation while the settlement preview is being refreshed', () => {
    mocks.preview.data.items = [];
    mocks.preview.isPreparing = true;
    mocks.preview.isCalculating = true;
    mocks.preview.isCurrent = false;
    render(view());
    expect(screen.getByText('Preparing payroll preview')).toBeVisible();
    expect(screen.queryByText(/No payroll has been generated/)).not.toBeInTheDocument();
  });

  it('sends the selected statutory earning component with a bonus adjustment', async () => {
    mocks.adjustment.mockReturnValue({ unwrap: () => Promise.resolve({}) });
    render(view());
    await userEvent.click(screen.getByRole('button', { name: 'View employee' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Performance bonus' } });
    fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '500' } });
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Monthly bonus' } });
    await userEvent.click(screen.getByRole('combobox', { name: 'Earning component' }));
    await userEvent.click(screen.getByRole('option', { name: 'Bonus' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add adjustment' }));
    expect(mocks.adjustment).toHaveBeenCalledWith(expect.objectContaining({
      earningComponentId: 'qa-bonus-component',
      isEarning: true,
      amount: 500,
    }));
  });

  it('offers an explicit first generation after the month lookup finds no saved payroll', async () => {
    mocks.preview.data = undefined;
    mocks.preview.requestedRunId = '';
    mocks.preview.isCurrent = false;
    render(view());
    expect(mocks.load).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Generate payroll' }));
    expect(mocks.load).toHaveBeenCalledExactlyOnceWith(false);
  });

  it.each(['other employee', 'same employee reopened'])(
    'does not reset a later drawer session after an adjustment saves: %s',
    async (selection) => {
      let complete!: (result: object) => void;
      mocks.adjustment.mockReturnValue({
        unwrap: () =>
          new Promise((resolve) => {
            complete = resolve;
          }),
      });
      mocks.preview.data.items.push({
        ...mocks.preview.data.items[0],
        employeeId: 'employee-2',
        employeeName: 'Other Staff',
      });
      render(view());
      await userEvent.click(screen.getAllByRole('button', { name: 'View employee' })[0]);
      fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'First draft' } });
      fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '50' } });
      fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'First reason' } });
      await userEvent.click(screen.getByRole('button', { name: 'Add adjustment' }));
      await userEvent.click(screen.getByRole('button', { name: 'Close details' }));
      await waitFor(() =>
        expect(screen.getAllByRole('button', { name: 'View employee' })).toHaveLength(2)
      );
      await userEvent.click(
        screen.getAllByRole('button', { name: 'View employee' })[
          selection === 'other employee' ? 1 : 0
        ]
      );
      fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'New session draft' } });
      await act(async () => {
        complete({});
      });
      expect(screen.getByLabelText('Name')).toHaveValue('New session draft');
      expect(mocks.load).not.toHaveBeenCalled();
      expect(mocks.success).not.toHaveBeenCalled();
    }
  );

  it('ignores a late adjustment error for a new draft and allows retry once the old request settles', async () => {
    let reject!: (reason: object) => void;
    mocks.adjustment.mockReturnValueOnce({
      unwrap: () =>
        new Promise((_resolve, fail) => {
          reject = fail;
        }),
    });
    mocks.adjustment.mockReturnValueOnce({ unwrap: () => Promise.resolve({}) });
    render(view());
    await userEvent.click(screen.getByRole('button', { name: 'View employee' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'First draft' } });
    fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '50' } });
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'First reason' } });
    await userEvent.click(screen.getByRole('button', { name: 'Add adjustment' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Retry draft' } });
    await userEvent.click(screen.getByRole('button', { name: 'Add adjustment' }));
    expect(mocks.adjustment).toHaveBeenCalledTimes(1);
    await act(async () => {
      reject({ data: { message: 'Old save failed' } });
    });
    expect(mocks.error).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Name')).toHaveValue('Retry draft');
    await userEvent.click(screen.getByRole('button', { name: 'Add adjustment' }));
    expect(mocks.adjustment).toHaveBeenCalledTimes(2);
    expect(mocks.load).toHaveBeenCalledExactlyOnceWith(true);
    expect(screen.getByLabelText('Name')).toHaveValue('');
  });

  it.each(['PENDING', 'REVIEWED'])(
    'guards an already captured review handler after Add permission revocation: %s',
    async (status) => {
      mocks.preview.data.items[0].reviewStatus = status;
      const ui = render(view());
      await userEvent.click(screen.getByRole('checkbox'));
      const oldHandler = mocks.reviewHandler;
      mocks.state.auth.permissions = mocks.state.auth.permissions.filter(
        ({ name }) => name !== `${hrPermissions.payroll.runPayroll}.Add`
      );
      ui.rerender(view());
      expect(
        screen.getByRole('button', { name: status === 'PENDING' ? 'Mark Reviewed' : 'Unmark' })
      ).toBeDisabled();
      await act(async () => {
        await oldHandler?.();
      });
      expect(mocks.mark).not.toHaveBeenCalled();
      expect(mocks.unmark).not.toHaveBeenCalled();
      expect(mocks.load).not.toHaveBeenCalled();
      if (status === 'REVIEWED') {
        expect(screen.getByRole('button', { name: 'Lock Reviewed' })).toBeEnabled();
      }
    }
  );

  it.each(['add', 'update', 'delete'])(
    'keeps a new adjustment draft when an earlier %s completes',
    async (operation) => {
      let complete!: (result: object) => void;
      mocks.adjustment.mockReturnValue({
        unwrap: () =>
          new Promise((resolve) => {
            complete = resolve;
          }),
      });
      mocks.preview.data.items[0].payrollAdjustments = [
        {
          id: 'adjustment-1',
          name: 'Existing',
          amount: 50,
          isEarning: true,
          reason: 'Existing reason',
        },
      ];
      render(view());
      await userEvent.click(screen.getByRole('button', { name: 'View employee' }));
      if (operation !== 'add')
        await userEvent.click(screen.getByRole('button', { name: 'Edit adjustment' }));
      else {
        fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'First draft' } });
        fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '50' } });
        fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'First reason' } });
      }
      await userEvent.click(
        screen.getByRole('button', {
          name:
            operation === 'delete'
              ? 'Remove adjustment'
              : operation === 'update'
                ? 'Save adjustment'
                : 'Add adjustment',
        })
      );
      if (operation === 'delete') {
        expect(mocks.adjustment).not.toHaveBeenCalled();
        await userEvent.click(within(screen.getByRole('dialog', { name: 'Remove adjustment?' })).getByRole('button', { name: 'Cancel' }));
        expect(mocks.adjustment).not.toHaveBeenCalled();
        await userEvent.click(screen.getByRole('button', { name: 'Remove adjustment' }));
        await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
      }
      expect(mocks.adjustment).toHaveBeenCalledTimes(1);
      fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'New draft' } });
      await act(async () => {
        complete({});
      });
      expect(screen.getByLabelText('Name')).toHaveValue('New draft');
      expect(mocks.load).not.toHaveBeenCalled();
      expect(mocks.success).not.toHaveBeenCalled();
    }
  );

  it.each(['month', 'year', 'return', 'unmount'])(
    'ignores an adjustment completion after context %s',
    async (change) => {
      let complete!: (result: object) => void;
      mocks.adjustment.mockReturnValue({
        unwrap: () =>
          new Promise((resolve) => {
            complete = resolve;
          }),
      });
      const ui = render(view());
      await userEvent.click(screen.getByRole('button', { name: 'View employee' }));
      fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'First draft' } });
      fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '50' } });
      fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'First reason' } });
      await userEvent.click(screen.getByRole('button', { name: 'Add adjustment' }));
      expect(mocks.adjustment).toHaveBeenCalledTimes(1);
      if (change === 'unmount') ui.unmount();
      else {
        if (change === 'year')
          mocks.state.globalState.currentYear = { id: 'year-2', name: '2027-28' };
        else mocks.query = 'month=2026-09';
        ui.rerender(view());
        if (change === 'return') {
          mocks.query = 'month=2026-08';
          ui.rerender(view());
        }
      }
      await act(async () => {
        complete({});
      });
      expect(mocks.load).not.toHaveBeenCalled();
      expect(mocks.success).not.toHaveBeenCalled();
      expect(mocks.error).not.toHaveBeenCalled();
      expect(mocks.replace).not.toHaveBeenCalled();
    }
  );

  it.each(
    ['review', 'lock'].flatMap((action) =>
      ['month', 'year', 'return', 'unmount'].map((change) => ({ action, change }))
    )
  )('ignores a late $action result after payroll context $change', async ({ action, change }) => {
    let complete!: (value: object) => void;
    const request = {
      unwrap: () =>
        new Promise((resolve) => {
          complete = resolve;
        }),
    };
    if (action === 'review') {
      mocks.preview.data.items[0].reviewStatus = 'PENDING';
      mocks.mark.mockReturnValue(request);
    } else mocks.lock.mockReturnValue(request);
    const ui = render(view());
    await userEvent.click(screen.getByRole('checkbox'));
    if (action === 'review')
      await userEvent.click(screen.getByRole('button', { name: 'Mark Reviewed' }));
    else {
      await userEvent.click(screen.getByRole('button', { name: 'Lock Reviewed' }));
      expect(screen.getByText(/Verify TDS for this month/i)).toBeVisible();
      expect(screen.getByText(/1 leave request is still undecided: Test Staff/)).toBeVisible();
      expect(mocks.undecidedLeave).toHaveBeenLastCalledWith({
        source: 'previews',
        id: mocks.preview.runId,
      });
      await userEvent.click(screen.getByRole('button', { name: 'Yes, lock reviewed' }));
    }
    if (change === 'unmount') ui.unmount();
    else {
      if (change === 'year')
        mocks.state.globalState.currentYear = { id: 'year-2', name: '2027-28' };
      else mocks.query = 'month=2026-09';
      mocks.preview = {
        ...mocks.preview,
        runId: 'september-run',
        data: {
          ...mocks.preview.data,
          items: [...mocks.preview.data.items],
          readiness: { ...mocks.preview.data.readiness, month: '2026-09' },
        },
      };
      ui.rerender(view());
      if (change === 'return') {
        mocks.query = 'month=2026-08';
        ui.rerender(view());
      }
      await userEvent.click(screen.getByRole('checkbox'));
    }
    await act(async () => {
      complete({ employeesProcessed: 1, employeesFailed: 0 });
    });
    if (change !== 'unmount') expect(screen.getByRole('checkbox')).toBeChecked();
    expect(mocks.load).not.toHaveBeenCalled();
    expect(mocks.success).not.toHaveBeenCalled();
    expect(mocks.error).not.toHaveBeenCalled();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it('retains critical blockers after review and reloads the existing generation', async () => {
    mocks.preview.data.items[0].reviewStatus = 'PENDING';
    mocks.preview.data.items[0].issueCodes = ['NO_WORKING_DAYS'];
    const ui = render(view());
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Mark Reviewed' }));
    expect(mocks.mark).toHaveBeenCalledWith(
      expect.objectContaining({ previewRunId: 'run-1', employeeIds: ['employee-1'] })
    );
    expect(mocks.refresh).toHaveBeenCalledWith();
    expect(mocks.load).not.toHaveBeenCalled();
    mocks.preview = {
      ...mocks.preview,
      data: {
        ...mocks.preview.data,
        items: [{ ...mocks.preview.data.items[0], reviewStatus: 'REVIEWED' }],
      },
    };
    ui.rerender(view());
    expect(screen.getByRole('button', { name: 'Lock Reviewed' })).toBeDisabled();
    expect(screen.getByText(/Marking reviewed does not resolve these issues/)).toBeVisible();
  });

  it('retries only the read if review saves and the row refresh fails', async () => {
    mocks.preview.data.items[0].reviewStatus = 'PENDING';
    mocks.refresh.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    render(view());
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Mark Reviewed' }));
    expect(await screen.findByText(/Review changes were saved/)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Reload rows' }));
    expect(mocks.refresh).toHaveBeenCalledTimes(2);
    expect(mocks.mark).toHaveBeenCalledTimes(1);
    expect(mocks.load).not.toHaveBeenCalled();
  });

  it('keeps selection and durable partial-lock feedback without claiming full success', async () => {
    mocks.lock.mockReturnValue({
      unwrap: () => Promise.resolve({ employeesProcessed: 0, employeesFailed: 1 }),
    });
    const ui = render(view());
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Lock Reviewed' }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, lock reviewed' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      '0 staff payrolls locked; 1 could not be locked'
    );
    expect(screen.getByRole('checkbox')).toBeChecked();
    expect(mocks.success).not.toHaveBeenCalled();
    expect(mocks.load).toHaveBeenCalledWith();
    mocks.query = 'month=2026-09';
    ui.rerender(view());
    mocks.query = 'month=2026-08';
    ui.rerender(view());
    expect(
      screen.queryByText(/staff payrolls locked; 1 could not be locked/)
    ).not.toBeInTheDocument();
  });

  it.each(['sub', 'tenantid'] as const)(
    'discards the prior operator selection and unresolved lock when %s changes',
    async (claim) => {
      mocks.lock.mockReturnValueOnce({ unwrap: vi.fn().mockRejectedValue({ status: 'FETCH_ERROR' }) });
      mocks.lookup.mockReturnValueOnce({ unwrap: vi.fn().mockRejectedValue({ status: 404 }) });
      const ui = render(view());
      await userEvent.click(screen.getByRole('checkbox'));
      await userEvent.click(screen.getByRole('button', { name: 'Lock Reviewed' }));
      await userEvent.click(screen.getByRole('button', { name: 'Yes, lock reviewed' }));
      expect(await screen.findByRole('button', { name: 'Retry same lock' })).toBeEnabled();
      mocks.state.auth.user[claim] = 'other';
      ui.rerender(view());
      expect(screen.queryByRole('button', { name: 'Retry same lock' })).not.toBeInTheDocument();
      expect(screen.getByRole('checkbox')).not.toBeChecked();
      expect(mocks.lock).toHaveBeenCalledTimes(1);
    }
  );

  it('blocks repeated lock submission while awaiting the first result', async () => {
    let complete!: (result: object) => void;
    mocks.lock.mockReturnValue({
      unwrap: () =>
        new Promise((resolve) => {
          complete = resolve;
        }),
    });
    render(view());
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Lock Reviewed' }));
    let first!: Promise<void>;
    await act(async () => {
      first = mocks.confirmLock!();
      await mocks.confirmLock!();
    });
    expect(mocks.lock).toHaveBeenCalledTimes(1);
    await act(async () => {
      complete({ employeesProcessed: 1, employeesFailed: 0 });
      await first;
    });
    expect(mocks.load).toHaveBeenCalledTimes(1);
  });

  it('explains selection and independent review and lock permissions', async () => {
    mocks.preview.data.items[0].reviewStatus = 'PENDING';
    const ui = render(view());
    expect(screen.getByText(/Check staff salaries and issues, then select/)).toBeVisible();
    await userEvent.click(screen.getByRole('checkbox'));
    expect(screen.getByText(/Mark the selected pending rows reviewed/)).toBeVisible();
    mocks.state.auth.permissions = mocks.state.auth.permissions.filter(
      ({ name }) => name !== `${hrPermissions.payroll.runPayroll}.Add`
    );
    ui.rerender(view());
    expect(screen.getByRole('button', { name: 'Mark Reviewed' })).toBeDisabled();
    expect(screen.getByText(/You do not have permission to review payroll/)).toBeVisible();
    mocks.preview.data.items[0].reviewStatus = 'REVIEWED';
    mocks.preview = {
      ...mocks.preview,
      data: { ...mocks.preview.data, items: [...mocks.preview.data.items] },
    };
    ui.rerender(view());
    expect(screen.getByRole('button', { name: 'Lock Reviewed' })).toBeEnabled();
    mocks.state.auth.permissions = mocks.state.auth.permissions.filter(
      ({ name }) => name !== hrPermissions.payroll.runPayrollLock
    );
    ui.rerender(view());
    expect(screen.getByRole('button', { name: 'Lock Reviewed' })).toBeDisabled();
    expect(screen.getByText(/You do not have permission to lock payroll/)).toBeVisible();
  });

  it('blocks locking reviewed payroll when required school details are missing', async () => {
    mocks.preview.data.readiness.payslipSchoolDetailsReady = false;
    mocks.state.auth.permissions.push({ name: hrPermissions.payroll.settings.payrollDocuments, isGranted: true });
    render(view());
    expect(screen.getByText(/Complete school identity and payslip settings/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Open payslip settings' })).toBeVisible();
    await userEvent.click(screen.getByRole('checkbox'));
    expect(screen.getByRole('button', { name: 'Lock Reviewed' })).toBeDisabled();
    expect(mocks.lock).not.toHaveBeenCalled();
  });

  it.each(['NO_WORKING_DAYS', 'ATTENDANCE_SALARY_DEDUCTION_CONFIGURATION', 'ESI_POLICY_REQUIRED'])(
    'explains the backend blocker %s and does not offer to lock it',
    async (code) => {
      mocks.preview.data.items[0].issueCodes = [code];
      render(view());
      await userEvent.click(screen.getByRole('checkbox'));
      expect(screen.getByRole('button', { name: 'Lock Reviewed' })).toBeDisabled();
      expect(screen.getByText(/Marking reviewed does not resolve these issues/)).toBeVisible();
      expect(mocks.lock).not.toHaveBeenCalled();
    }
  );

  it('explains mixed selections and submits only eligible reviewed rows', async () => {
    mocks.preview.data.items = [
      mocks.preview.data.items[0],
      { ...mocks.preview.data.items[0], employeeId: 'pending', reviewStatus: 'PENDING' },
      { ...mocks.preview.data.items[0], employeeId: 'blocked', issueCodes: ['NO_WORKING_DAYS'] },
      {
        ...mocks.preview.data.items[0],
        employeeId: 'locked',
        reviewStatus: 'LOCKED',
        isLocked: true,
      },
    ];
    render(view());
    const boxes = screen.getAllByRole('checkbox');
    expect(boxes[3]).toBeDisabled();
    await userEvent.click(boxes[0]);
    await userEvent.click(boxes[1]);
    await userEvent.click(boxes[2]);
    expect(screen.getByText(/Ready to lock: 1 row\(s\) from your selection of 3/)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Lock Reviewed' }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, lock reviewed' }));
    expect(mocks.lock).toHaveBeenCalledWith(
      expect.objectContaining({ employeeIds: ['employee-1'], previewRunId: 'run-1' })
    );
  });

  it('keeps the lock confirmation open and requires an override reason after a section review conflict', async () => {
    mocks.approvalMode = 'SectionReview';
    mocks.lock.mockReturnValueOnce({
      unwrap: async () => {
        const message = 'An override reason is required.';
        throw Object.assign(new Error(message), {
          status: 400,
          data: { error: { code: 'PAYROLL_SECTION_REVIEW_OVERRIDE_REQUIRED', message } },
        });
      },
    });
    render(view());
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Lock Reviewed' }));
    const dialog = within(screen.getByRole('dialog'));
    const confirm = dialog.getByRole('button', { name: 'Lock reviewed payroll' });
    await userEvent.click(confirm);

    const reason = dialog.getByLabelText(/Section review override reason/);
    expect(reason).toBeRequired();
    expect(confirm).toBeDisabled();
    expect(mocks.load).not.toHaveBeenCalled();

    fireEvent.change(reason, { target: { value: '  Approved emergency exception.  ' } });
    await userEvent.click(confirm);
    expect(mocks.lock).toHaveBeenLastCalledWith(expect.objectContaining({
      employeeIds: ['employee-1'],
      sectionReviewOverrideReason: 'Approved emergency exception.',
    }));
  });

  it('uses the safe failure reason for explicit feedback and a permission-gated setup action', async () => {
    const ui = render(view());
    await userEvent.click(screen.getByRole('button', { name: 'Recalculate payroll' }));
    const reason = 'Complete the establishment registration.';
    mocks.preview = {
      ...mocks.preview,
      requestedRunId: 'run-2',
      isCurrent: false,
      error: normalizeHrFailure({ message: reason, errorCode: 'HR:Payroll:030039' }),
    };
    ui.rerender(view());
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith({ message: reason });
    expect(screen.getByRole('alert')).toHaveTextContent(reason);
    const setup = screen.getByRole('link', { name: /Review statutory setup/ });
    expect(setup).toHaveAttribute('target', '_blank');
    expect(setup).toHaveAttribute('rel', 'noopener noreferrer');
    expect(setup).toHaveAttribute('href', '/hr/payroll/setting/statutory-schemes');
    setup.addEventListener('click', (event) => event.preventDefault(), { once: true });
    fireEvent.click(setup);
    expect(mocks.load).toHaveBeenCalledTimes(1);
    expect(mocks.adjustment).not.toHaveBeenCalled();
    mocks.state.auth.permissions = [];
    ui.rerender(view());
    expect(screen.queryByRole('link', { name: /Review statutory setup/ })).not.toBeInTheDocument();
    expect(screen.getByText(/Ask your HR administrator/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Try generating again' })).toBeEnabled();
    expect(mocks.load).toHaveBeenCalledTimes(1);
  });

  it('shows a safe fallback without a fabricated setup action for unknown diagnostic failures', () => {
    mocks.preview.error = normalizeHrFailure({
      message: 'System.Exception: password=private',
      errorCode: 'UNKNOWN',
    });
    render(view());
    expect(screen.getByRole('alert')).toHaveTextContent(
      'The server did not provide a specific reason'
    );
    expect(screen.queryByText(/private/)).not.toBeInTheDocument();
    expect(within(screen.getByRole('alert')).queryByRole('link')).not.toBeInTheDocument();
    expect(mocks.load).not.toHaveBeenCalled();
  });

  it.each([
    ['TDS_REVIEW_REQUIRED', 'TDS review required.'],
    ['TDS_RULES_UNAVAILABLE', 'Manual TDS review required.'],
  ])('records why no TDS is due for %s and recalculates payroll', async (code, label) => {
    mocks.tdsDecision.mockReturnValue({ unwrap: () => Promise.resolve() });
    mocks.preview.data.items[0].reviewStatus = 'PENDING';
    mocks.preview.data.items[0].issueCodes = [code];
    render(view());
    await userEvent.click(screen.getByRole('button', { name: 'View employee' }));
    const drawer = screen.getByLabelText('Staff Payroll Details');
    expect(within(drawer).getByText(label)).toBeVisible();
    expect(within(drawer).getByText('Blocks locking')).toBeVisible();
    const save = within(drawer).getByRole('button', { name: 'Record no TDS due' });
    expect(save).toBeDisabled();
    await userEvent.type(within(drawer).getByLabelText('Reason no TDS is due'), ' Certificate checked ');
    await userEvent.click(save);
    expect(mocks.tdsDecision).toHaveBeenCalledExactlyOnceWith({
      month: '2026-08', academicYearId: 'year-1', employeeId: 'employee-1', reason: 'Certificate checked',
    });
    await waitFor(() => expect(mocks.load).toHaveBeenCalledWith(true));
  });

  it('keeps the entered reason when recording fails', async () => {
    mocks.tdsDecision.mockReturnValue({ unwrap: () => Promise.reject(new Error('offline')) });
    mocks.preview.data.items[0].issueCodes = ['TDS_REVIEW_REQUIRED'];
    render(view());
    await userEvent.click(screen.getByRole('button', { name: 'View employee' }));
    await userEvent.type(screen.getByLabelText('Reason no TDS is due'), 'Certificate checked');
    await userEvent.click(screen.getByRole('button', { name: 'Record no TDS due' }));
    await waitFor(() => expect(mocks.tdsDecision).toHaveBeenCalled());
    expect(screen.getByLabelText('Reason no TDS is due')).toHaveValue('Certificate checked');
    expect(mocks.load).not.toHaveBeenCalled();
  });

  it('hides the TDS reason form on your own payroll row', async () => {
    mocks.preview.data.items[0].issueCodes = ['TDS_REVIEW_REQUIRED'];
    mocks.state.auth.employee = { id: 'employee-1' };
    render(view());
    await userEvent.click(screen.getByRole('button', { name: 'View employee' }));
    expect(screen.getByText('TDS review required.')).toBeVisible();
    expect(screen.queryByLabelText('Reason no TDS is due')).not.toBeInTheDocument();
  });

  it.each([
    ['TDS_REVIEW_REQUIRED', 'TDS review required.'],
    ['TDS_RULES_UNAVAILABLE', 'Manual TDS review required.'],
  ])('hides the %s reason form without adjustment permission', async (code, label) => {
    mocks.state.auth.permissions = mocks.state.auth.permissions.filter(
      (grant: { name: string }) => grant.name !== hrPermissions.payroll.runPayrollAdjustments
    );
    mocks.preview.data.items[0].issueCodes = [code];
    render(view());
    await userEvent.click(screen.getByRole('button', { name: 'View employee' }));
    expect(screen.getByText(label)).toBeVisible();
    expect(screen.queryByLabelText('Reason no TDS is due')).not.toBeInTheDocument();
  });

  it('requires an explicit manual TDS decision even for a reserved deduction name', async () => {
    render(view());
    await userEvent.click(screen.getByRole('button', { name: 'View employee' }));
    await userEvent.click(screen.getByRole('combobox', { name: 'Type' }));
    await userEvent.click(screen.getByRole('option', { name: 'Deduction' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Income Tax' } });
    expect(screen.getByText(/Choose Manual salary TDS to enter/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Add adjustment' })).toBeDisabled();
    await userEvent.click(screen.getByRole('combobox', { name: 'Type' }));
    await userEvent.click(screen.getByRole('option', { name: 'Manual salary TDS' }));
    expect(screen.getByLabelText('Name')).toHaveValue('TDS');
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Verified withholding' } });
    fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '450' } });
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Annual calculation checked' } });
    await userEvent.click(screen.getByRole('button', { name: 'Add adjustment' }));
    expect(mocks.adjustment).toHaveBeenCalledWith(expect.objectContaining({
      employeeId: 'employee-1', month: '2026-08', name: 'Verified withholding', amount: 450,
      isEarning: false, isManualSalaryTds:true,reason:'Annual calculation checked',
    }));
    expect(mocks.adjustment.mock.calls[0][0]).not.toHaveProperty('salaryTds');
  });

  it('posts a confirmed TDS calculation for this reviewed employee and month', async () => {
    render(view());
    await userEvent.click(screen.getByRole('button', { name: 'View employee' }));
    await userEvent.click(screen.getByRole('combobox', { name: 'Type' }));
    await userEvent.click(screen.getByRole('option', { name: 'Salary TDS' }));
    await userEvent.type(screen.getByLabelText('Projected annual salary'), '1675000');
    await userEvent.type(screen.getByLabelText('Prior TDS'), '24800');
    const save = screen.getByRole('button', { name: 'Add adjustment' });
    expect(save).toBeDisabled();
    await waitFor(() => expect(screen.getByRole('checkbox', { name: /I verified resident/ })).toBeEnabled());
    await userEvent.click(screen.getByRole('checkbox', { name: /I verified resident/ }));
    await userEvent.click(save);
    expect(mocks.adjustment).toHaveBeenCalledWith(expect.objectContaining({
      employeeId: 'employee-1', month: '2026-08', name: 'TDS', amount: 12500, isEarning: false,
      salaryTds: {annualSalary: 1675000, priorWithholding: 24800, confirmedResidentSalaryOnly: true, ruleId: 'rule-1'},
    }));
  });

  it('keeps staff context, selection and every unsaved adjustment value when opening registration setup', async () => {
    mocks.preview.data.items[0].issueCodes = ['PF_NUMBER_MISSING'];
    render(view());
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'View employee' }));
    await userEvent.type(screen.getByLabelText('Name'), 'Synthetic arrears');
    await userEvent.type(screen.getByLabelText('Amount'), '123.45');
    await userEvent.type(screen.getByLabelText('Reason'), 'Synthetic unsaved correction');
    await userEvent.click(screen.getByRole('combobox', { name: 'Type' }));
    await userEvent.click(screen.getByRole('option', { name: 'Deduction' }));
    const link = screen.getByRole('link', { name: /Review statutory registration/ });
    expect(link).toHaveAttribute(
      'href',
      '/hr/employee?mode=form&editEmployee=employee-1&step=payroll'
    );
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    link.addEventListener('click', (event) => event.preventDefault(), { once: true });
    fireEvent.click(link);
    expect(screen.getByLabelText('Name')).toHaveValue('Synthetic arrears');
    expect(screen.getByLabelText('Amount')).toHaveValue('₹ 123.45');
    expect(screen.getByLabelText('Reason')).toHaveValue('Synthetic unsaved correction');
    expect(screen.getByRole('combobox', { name: 'Type' })).toHaveTextContent('Deduction');
    expect(screen.getByText(/1 selected/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add adjustment' })).toBeEnabled();
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(mocks.load).not.toHaveBeenCalled();
    expect(mocks.adjustment).not.toHaveBeenCalled();
  });

  it('keeps the registration prerequisite unavailable without staff edit access', async () => {
    mocks.preview.data.items[0].issueCodes = ['PF_NUMBER_MISSING'];
    mocks.state.auth.permissions = mocks.state.auth.permissions.filter(
      (p) => p.name !== `${hrPermissions.employee.list}.Edit`
    );
    render(view());
    await userEvent.click(screen.getByRole('button', { name: 'View employee' }));
    expect(
      screen.queryByRole('link', { name: /Review statutory registration/ })
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Ask your HR administrator/)).toBeVisible();
  });

  it.each(['loading', 'permissionsInitialized'])(
    'does not expose registration setup while permissions are unresolved: %s',
    async (state) => {
      mocks.preview.data.items[0].issueCodes = ['PF_NUMBER_MISSING'];
      if (state === 'loading') mocks.state.auth.loading = true;
      else mocks.state.auth.permissionsInitialized = false;
      render(view());
      await userEvent.click(screen.getByRole('button', { name: 'View employee' }));
      expect(
        screen.queryByRole('link', { name: /Review statutory registration/ })
      ).not.toBeInTheDocument();
      expect(mocks.adjustment).not.toHaveBeenCalled();
    }
  );

  it('keeps pending identifiers as warnings and still blocks genuine payroll setup issues', async () => {
    const pending = ['PF_NUMBER_MISSING', 'ESI_NUMBER_MISSING', 'ESI_INSURANCE_NUMBER_REQUIRED'];
    mocks.preview.data.items[0].issueCodes = pending;
    const ui = render(view());
    expect(screen.getByText('Warning • 3')).toBeVisible();
    await userEvent.click(screen.getByRole('checkbox'));
    expect(screen.getByRole('button', { name: 'Lock Reviewed' })).toBeEnabled();
    mocks.preview = {
      ...mocks.preview,
      data: {
        ...mocks.preview.data,
        items: [{ ...mocks.preview.data.items[0], issueCodes: [...pending, 'NO_ATTENDANCE'] }],
      },
    };
    ui.rerender(view());
    expect(screen.getByText('Attendance missing')).toBeVisible();
    mocks.preview = {
      ...mocks.preview,
      data: {
        ...mocks.preview.data,
        items: [
          { ...mocks.preview.data.items[0], issueCodes: [...pending, 'PAYROLL_DAY_COVERAGE_REQUIRED'] },
        ],
      },
    };
    ui.rerender(view());
    expect(screen.getByText('Attendance missing')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Lock Reviewed' })).toBeDisabled();
    expect(mocks.lock).not.toHaveBeenCalled();
  });

  it('does not offer review without an effective ESIC policy', () => {
    mocks.preview.data.items[0].reviewStatus = 'PENDING';
    mocks.preview.data.items[0].issueCodes = ['ESI_POLICY_REQUIRED'];
    render(view());
    expect(screen.getByRole('checkbox', { name: 'Select payroll for Test Staff' })).toBeDisabled();
  });

  it('disables selection for the operator’s own payroll', () => {
    mocks.state.auth.employee = { id: mocks.preview.data.items[0].employeeId };
    render(view());
    expect(screen.getByRole('checkbox', { name: 'Select payroll for Test Staff' })).toBeDisabled();
  });

  it('keeps period actions visible and reveals row actions after selection', async () => {
    render(view());
    expect(
      screen.getByRole('button', {
        name: 'Recalculate payroll',
      })
    ).toBeVisible();
    expect(
      within(screen.getByRole('banner')).queryByRole('button', { name: 'Recalculate payroll' })
    ).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('group', { name: 'Payroll preview' })).getByRole('button', {
        name: 'Recalculate payroll',
      })
    ).toBeVisible();
    const inspectionActions = within(
      screen.getByRole('group', { name: 'Payroll actions' })
    );
    expect(inspectionActions.getByRole('button', { name: 'Payroll checks' })).toBeVisible();
    expect(inspectionActions.getByRole('button', { name: 'Payroll activity' })).toBeVisible();
    expect(
      screen.queryByRole('group', { name: 'Review and lock selected payroll rows' })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Open attendance' })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Payroll Checks' })).not.toBeInTheDocument();
    expect(screen.queryByText('Academic year')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Payroll checks',
      })
    );
    expect(
      within(screen.getByRole('region', { name: 'Readiness checks' })).getByRole('link', {
        name: 'Open attendance (opens in a new tab)',
      })
    ).toHaveAttribute('href', '/hr/manual-attendance');
    expect(screen.queryByRole('button', { name: 'Move to Attendance' })).not.toBeInTheDocument();
    expect(mocks.success).not.toHaveBeenCalled();
  });

  it.each([
    ['month', '2026-09', 'year-1'],
    ['academic year', '2026-08', 'year-2'],
  ])('loads payroll activity on demand and resets its page when the %s changes', async (
    context,
    payrollMonth,
    academicYearId
  ) => {
    mocks.audit.mockReturnValue({ currentData: { items: [], totalCount: 21 } });
    const ui = render(view());
    const activity = () => screen.getByRole('button', { name: 'Payroll activity' });
    const auditedPeriods = () =>
      mocks.audit.mock.calls
        .filter(([, options]) => !options.skip)
        .map(([args]) => args);

    expect(auditedPeriods()).toEqual([]);
    await userEvent.click(activity());
    expect(auditedPeriods().at(-1)).toEqual({
      entityType: 'payroll_run',
      payrollMonth: '2026-08',
      academicYearId: 'year-1',
      skipCount: 0,
      maxResultCount: 20,
    });
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Page 2')).toBeVisible();
    expect(auditedPeriods().at(-1)).toMatchObject({ skipCount: 20 });

    mocks.audit.mockClear();
    if (context === 'month') mocks.query = `month=${payrollMonth}`;
    else mocks.state.globalState.currentYear = { id: academicYearId, name: '2027-28' };
    ui.rerender(view());
    expect(activity()).toHaveAttribute('aria-expanded', 'false');
    expect(auditedPeriods()).toEqual([]);

    await userEvent.click(activity());
    expect(screen.getByText('Page 1')).toBeVisible();
    expect(auditedPeriods().at(-1)).toMatchObject({ payrollMonth, academicYearId, skipCount: 0 });
  });

  it('starts closed, supports keyboard opening and Escape, and restores focus', async () => {
    render(view());
    fireEvent.scroll(window);
    const toggle = screen.getByRole('button', { name: 'Payroll checks' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    act(() => toggle.focus());
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('dialog', { name: 'Payroll Checks' })).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Payroll Checks' })).not.toBeInTheDocument()
    );
    expect(toggle).toHaveFocus();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('preserves row selection, search, and pagination when inspecting readiness', async () => {
    mocks.preview.searchInput = 'Test';
    mocks.preview.page = 2;
    mocks.preview.data.readiness.blockingIssues = ['NO_ATTENDANCE'];
    render(view());
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select payroll for Test Staff' }));
    expect(screen.queryByRole('button', { name: 'Show blockers' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Payroll checks' }));
    expect(screen.getByText(/Clear your register selection/)).toBeVisible();
    expect(screen.queryByRole('button', { name: /Show staff with/ })).not.toBeInTheDocument();
    await userEvent.click(
      within(screen.getByRole('dialog', { name: 'Payroll Checks' })).getByRole('button', {
        name: 'Close details',
      })
    );
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Payroll Checks' })).not.toBeInTheDocument()
    );
    expect(screen.getByRole('checkbox', { name: 'Select payroll for Test Staff' })).toBeChecked();
    expect(mocks.preview.searchInput).toBe('Test');
    expect(mocks.preview.page).toBe(2);
    expect(mocks.preview.updateQuery).not.toHaveBeenCalled();
    expect(mocks.load).not.toHaveBeenCalled();
  });

  it.each(['month', 'year'])(
    'closes readiness on a %s change and ignores previous-context aggregates',
    async (change) => {
      const ui = render(view());
      await userEvent.click(screen.getByRole('button', { name: 'Payroll checks' }));
      if (change === 'month') mocks.query = 'month=2026-09';
      else {
        mocks.state.globalState.currentYear = { id: 'year-2', name: '2027-28' };
        mocks.preview = { ...mocks.preview, data: undefined, isCurrent: false };
      }
      ui.rerender(view());
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: 'Payroll Checks' })).not.toBeInTheDocument()
      );
      expect(screen.getByRole('button', { name: 'Payroll checks' })).toHaveAttribute(
        'aria-expanded',
        'false'
      );
      await userEvent.click(screen.getByRole('button', { name: 'Payroll checks' }));
      expect(screen.getByRole('status')).not.toHaveTextContent('Ready to review');
      const summary = screen.getByRole('region', { name: 'Preview summary' });
      expect(within(summary).getAllByText('Unavailable')).toHaveLength(5);
    }
  );

  it('uses run totals when a search has no rows and preserves genuine zero values', async () => {
    mocks.preview.data.items = [];
    mocks.preview.data.readiness.netPayTotal = 0;
    mocks.preview.searchInput = 'No matching employee';
    mocks.preview.page = 3;
    mocks.preview.fetching = true;
    mocks.preview.isCurrent = false;
    render(view());
    await userEvent.click(screen.getByRole('button', { name: 'Payroll checks' }));
    expect(screen.getByRole('status')).toHaveTextContent('Ready to review');
    const summary = screen.getByRole('region', { name: 'Preview summary' });
    expect(within(summary).getByText('₹0')).toBeVisible();
    expect(within(summary).getAllByText('1')).toHaveLength(2);
    expect(within(summary).getByText('0 / 1')).toBeVisible();
    expect(mocks.success).not.toHaveBeenCalled();
  });

  it.each([
    {
      missingAttendanceCount: 28,
      missingSalaryStructureCount: 0,
      blockingIssues: ['NO_ATTENDANCE'],
      status: 'Attendance missing · 28',
    },
    {
      missingAttendanceCount: 0,
      missingSalaryStructureCount: 2,
      blockingIssues: ['MISSING_SALARY_STRUCTURE'],
      status: 'Salary setup missing · 2',
    },
    {
      missingAttendanceCount: 28,
      missingSalaryStructureCount: 2,
      blockingIssues: ['NO_ATTENDANCE', 'MISSING_SALARY_STRUCTURE'],
      status: 'Needs attention',
    },
  ])('shows server check status inside readiness: $status', async ({ status, ...readiness }) => {
    Object.assign(mocks.preview.data.readiness, readiness);
    render(view());
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Payroll checks' }));
    expect(screen.getByRole('status')).toHaveTextContent(status);
  });

  it('only suggests asking an administrator when attendance needs attention', async () => {
    mocks.state.auth.permissions = mocks.state.auth.permissions.filter(
      ({ name }) => name !== hrPermissions.attendance.root
    );
    const ui = render(view());
    await userEvent.click(screen.getByRole('button', { name: 'Payroll checks' }));
    const checks = within(screen.getByRole('region', { name: 'Readiness checks' }));
    expect(checks.getByText('No attendance gaps reported.')).toBeVisible();
    expect(checks.queryByText(/Ask your HR administrator/)).not.toBeInTheDocument();
    mocks.preview.data.readiness.missingAttendanceCount = 1;
    ui.rerender(view());
    expect(checks.getByText(/Ask your HR administrator/)).toBeVisible();
    expect(checks.queryByRole('link', { name: /Open attendance/ })).not.toBeInTheDocument();
  });

  it('opens a specific reported issue from a grouped check across all pages', async () => {
    mocks.preview.page = 2;
    mocks.preview.searchInput = 'Test';
    mocks.preview.registerCriteria = { reviewState: 'LOCKED', issueClass: 'CLEAN' };
    Object.assign(mocks.preview.data.readiness, {
      missingAttendanceCount: 2,
      blockingIssues: ['NO_ATTENDANCE', 'PAYROLL_DAY_COVERAGE_REQUIRED'],
    });
    render(view());
    await userEvent.click(screen.getByRole('button', { name: 'Payroll checks' }));
    const checks = screen.getByRole('region', { name: 'Readiness checks' });
    expect(within(checks).getByText('2 staff with attendance gaps.')).toBeVisible();
    expect(within(checks).getAllByRole('button', { name: /Show staff with/ })).toHaveLength(2);
    await userEvent.click(within(checks).getByRole('button', { name: /Show staff with Attendance/ }));
    expect(mocks.preview.setSearchInput).toHaveBeenCalledWith('');
    expect(mocks.preview.updateQuery).toHaveBeenCalledWith({
      page: 0,
      registerState: null,
      search: null,
      registerIssue: null,
      registerIssueCode: 'NO_ATTENDANCE',
    });
    expect(mocks.load).not.toHaveBeenCalled();
  });

  it.each([
    ['Blocked', 3, 'BLOCKED'],
    ['Ready to review', 4, 'READY'],
    ['Pending finalization', 2, 'SUBMITTED'],
    ['Finalized', 1, 'LOCKED'],
  ] as const)('opens the full-month %s count with its exact status', async (label, count, reviewState) => {
    Object.assign(mocks.preview.data.readiness, {
      employeeCount: 12,
      blockedCount: 3,
      readyForReviewCount: 4,
      submittedCount: 2,
      lockedCount: 1,
    });
    mocks.preview.searchInput = 'Test';
    mocks.preview.page = 3;
    render(view());
    await userEvent.click(screen.getByRole('button', { name: 'Payroll checks' }));
    const groups = within(screen.getByRole('region', { name: 'All staff this month' }));
    await userEvent.click(groups.getByRole('button', { name: `${label} ${count}` }));
    expect(mocks.preview.updateQuery).toHaveBeenCalledWith({
      page: 0,
      search: null,
      registerState: reviewState,
      registerIssue: null,
      registerIssueCode: null,
    });
    expect(mocks.load).not.toHaveBeenCalled();
  });

  it('shows genuine zero monthly groups without offering unavailable filters', async () => {
    Object.assign(mocks.preview.data.readiness, {
      blockedCount: 0,
      readyForReviewCount: 0,
      submittedCount: 0,
    });
    const ui = render(view());
    await userEvent.click(screen.getByRole('button', { name: 'Payroll checks' }));
    const groups = within(screen.getByRole('region', { name: 'All staff this month' }));
    expect(groups.getByRole('button', { name: 'Blocked 0' })).toBeDisabled();
    mocks.preview.data.readiness.blockedCount = null;
    ui.rerender(view());
    expect(screen.queryByRole('region', { name: 'All staff this month' })).not.toBeInTheDocument();
  });

  it('limits reviews to repeat to a current server count and clears previous criteria', async () => {
    const ui = render(view());
    const reviews = () => screen.queryByRole('button', { name: /Reviews to repeat/ });
    expect(reviews()).not.toBeInTheDocument();
    mocks.preview.data.readiness.reviewResetCount = 1;
    mocks.preview.isCurrent = false;
    mocks.preview.isStale = true;
    ui.rerender(view());
    expect(reviews()).not.toBeInTheDocument();
    mocks.preview.isCurrent = true;
    mocks.preview.isStale = false;
    ui.rerender(view());
    await userEvent.click(screen.getByRole('button', { name: 'Reviews to repeat (1)' }));
    expect(mocks.preview.updateQuery).toHaveBeenCalledWith({
      page: 0,
      registerState: 'RECHECK',
      search: null,
      registerIssue: null,
      registerIssueCode: null,
    });
    mocks.preview.registerCriteria = { reviewState: 'RECHECK' };
    mocks.preview.data.readiness.reviewResetCount = 0;
    mocks.preview.data.totalCount = 0;
    mocks.preview.data.items = [];
    ui.rerender(view());
    expect(reviews()).not.toBeInTheDocument();
    expect(screen.getByText('No staff match these filters.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Show all staff' })).toBeVisible();
  });

  it('lists additional blockers with friendly labels and keeps unknown blockers visible', async () => {
    mocks.preview.data.readiness.blockingIssues = [
      'COMPENSATION_REVISION_REQUIRED',
      'COMPENSATION_REVISION_REQUIRED',
      'UNKNOWN_INTERNAL_CODE',
      'PF_WAGE_BASIS_REQUIRED',
      'PROFESSIONAL_TAX_RULE_REQUIRED',
      'PAYROLL_DAY_COVERAGE_REQUIRED',
    ];
    render(view());
    await userEvent.click(screen.getByRole('button', { name: 'Payroll checks' }));
    expect(screen.getByRole('status')).toHaveTextContent('Needs attention');
    const additional = screen.getByRole('region', { name: 'Additional readiness checks' });
    expect(within(additional).getAllByText('Effective salary setup required')).toHaveLength(1);
    expect(within(additional).getByText('Another payroll check needs attention')).toBeVisible();
    expect(
      within(additional).getByText(
        'PF wage basis required. Update the salary structure to match the assigned PF rule.'
      )
    ).toBeVisible();
    expect(within(additional).getByText(/No professional tax rule matches/)).toBeVisible();
    expect(screen.getByText(/scheduled day as present or absent/)).toBeVisible();
    expect(screen.queryByText('UNKNOWN_INTERNAL_CODE')).not.toBeInTheDocument();
  });

  it('does not report unavailable checks as ready or unavailable totals as zero', async () => {
    delete mocks.preview.data.readiness.missingSalaryStructureCount;
    delete mocks.preview.data.readiness.netPayTotal;
    render(view());
    await userEvent.click(screen.getByRole('button', { name: 'Payroll checks' }));
    expect(screen.getByRole('status')).toHaveTextContent('Readiness unavailable');
    expect(
      within(screen.getByRole('region', { name: 'Readiness checks' })).getByText('Unavailable')
    ).toBeVisible();
    expect(
      within(screen.getByRole('region', { name: 'Preview summary' })).getByText('Unavailable')
    ).toBeVisible();
    expect(screen.queryByText('₹0')).not.toBeInTheDocument();
  });

  it('does not present zero-count placeholders as completed payroll checks before generation', async () => {
    mocks.preview.data.previewRunId = undefined;
    mocks.preview.data.items = [];
    mocks.preview.data.readiness.snapshotCount = 0;
    mocks.preview.data.readiness.netPayTotal = 0;
    mocks.preview.data.readiness.canPreview = false;
    render(view());
    await userEvent.click(screen.getByRole('button', { name: 'Payroll checks' }));
    expect(screen.getByRole('status')).toHaveTextContent('Preview not generated');
    expect(within(screen.getByRole('region', { name: 'Readiness checks' })).getAllByText('Unavailable')).toHaveLength(3);
    expect(screen.queryByText('No missing salary structures.')).not.toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Preview summary' })).getByText('Unavailable')).toBeVisible();
    expect(within(screen.getByRole('region', { name: 'Preview summary' })).queryByText('₹0')).not.toBeInTheDocument();
  });

  it('reports zero staff without claiming that payroll is ready', async () => {
    Object.assign(mocks.preview.data.readiness, {
      employeeCount: 0,
      snapshotCount: 0,
      reviewedCount: 0,
      netPayTotal: 0,
    });
    mocks.preview.data.items = [];
    render(view());
    await userEvent.click(screen.getByRole('button', { name: 'Payroll checks' }));
    expect(screen.getByRole('status')).toHaveTextContent('No staff');
    expect(
      within(screen.getByRole('region', { name: 'Preview summary' })).getByText('₹0')
    ).toBeVisible();
  });

  it('keeps the read-only drawer dismissible while preparing and retains completed aggregates', async () => {
    mocks.preview.isPreparing = true;
    mocks.preview.isCurrent = false;
    render(view());
    await userEvent.click(screen.getByRole('button', { name: 'Payroll checks' }));
    expect(screen.getByRole('status')).toHaveTextContent('Preparing preview');
    expect(
      within(screen.getByRole('region', { name: 'Preview summary' })).getByText('₹10,000')
    ).toBeVisible();
    expect(
      screen.getByText('Showing the last completed preview while preparing results.')
    ).toBeVisible();
    await userEvent.click(
      within(screen.getByRole('dialog', { name: 'Payroll Checks' })).getByRole('button', {
        name: 'Close details',
      })
    );
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Payroll Checks' })).not.toBeInTheDocument()
    );
    expect(screen.getByRole('button', { name: 'Recalculate payroll' })).toBeDisabled();
  });

  it('shows progress only for the active period and waits for success after saving starts', () => {
    mocks.preview.data = undefined;
    mocks.preview.isPreparing = true;
    mocks.preview.isCalculating = true;
    mocks.preview.isCurrent = false;
    const status = {
      id: 'run-1',
      month: '2026-08',
      academicYearId: 'year-1',
      status: 'QUEUED',
      completedEmployees: 0,
      employeeCount: 100,
    };
    mocks.preview.status = status;
    const ui = render(view());
    const register = within(screen.getByRole('region', { name: 'Payroll Register' }));
    expect(screen.getByText('Payroll queued')).toBeVisible();
    status.status = 'RUNNING';
    status.completedEmployees = 25;
    ui.rerender(view());
    expect(screen.getByText('Calculating payroll · 25 of 100 staff')).toBeVisible();
    expect(register.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25');
    status.completedEmployees = 100;
    ui.rerender(view());
    expect(screen.getByText('Saving payroll results · 100 of 100 staff')).toBeVisible();
    expect(register.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow');
    expect(mocks.success).not.toHaveBeenCalled();
    status.completedEmployees = 101;
    ui.rerender(view());
    expect(screen.getByText('Calculating payroll')).toBeVisible();
    expect(register.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow');
    status.month = '2026-07';
    ui.rerender(view());
    expect(screen.queryByText(/Calculating payroll/)).not.toBeInTheDocument();
  });

  it('shows localized refresh progress without background or outdated alerts', () => {
    mocks.preview.isPreparing = true;
    mocks.preview.isCalculating = true;
    mocks.preview.isCurrent = false;
    render(view());
    expect(screen.getByRole('button', { name: 'Generating payroll…' })).toBeDisabled();
    expect(screen.getByRole('progressbar', { name: 'Preparing payroll preview' })).toBeVisible();
    expect(screen.queryByText(/background|outdated/)).not.toBeInTheDocument();
  });

  it('uses table skeletons for initial preparation', () => {
    mocks.preview.data = undefined;
    mocks.preview.isPreparing = true;
    mocks.preview.isCalculating = true;
    mocks.preview.isCurrent = false;
    render(view());
    expect(
      screen.getByRole('button', {
        name: 'Generating payroll…',
      })
    ).toBeDisabled();
    expect(screen.getByRole('region', { name: 'Payroll rows' })).toHaveAttribute(
      'data-loading',
      'true'
    );
  });

  it('keeps ordinary row fetching separate from refresh and stale feedback', () => {
    mocks.preview.fetching = true;
    mocks.preview.isCurrent = false;
    render(view());
    expect(screen.getByRole('button', { name: 'Recalculate payroll' })).toBeEnabled();
    expect(screen.getByRole('progressbar', { name: 'Loading payroll rows' })).toBeVisible();
    expect(screen.queryByText(/Payroll inputs changed/)).not.toBeInTheDocument();
    expect(mocks.success).not.toHaveBeenCalled();
  });

  it('warns once for stale payroll and dismisses the toast when current', () => {
    mocks.preview.isStale = true;
    mocks.preview.isCurrent = false;
    const ui = render(view());
    expect(mocks.warning).toHaveBeenCalledWith({
      message: 'Payroll inputs changed. Recalculate payroll before continuing.',
    });
    expect(screen.queryByText(/Payroll inputs changed/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Recalculate payroll' })).toBeEnabled();
    ui.rerender(view());
    expect(mocks.warning).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Preview needs refresh')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    mocks.preview.isStale = false;
    mocks.preview.isCurrent = true;
    ui.rerender(view());
    expect(mocks.dismiss).toHaveBeenCalledWith('stale-payroll-toast');
  });

  it('notifies once after the accepted run and its current rows are ready', async () => {
    const ui = render(view());
    await userEvent.click(screen.getByRole('button', { name: 'Recalculate payroll' }));
    expect(mocks.success).not.toHaveBeenCalled();
    mocks.preview = {
      ...mocks.preview,
      requestedRunId: 'run-2',
      isPreparing: true,
      isCurrent: false,
    };
    ui.rerender(view());
    expect(mocks.success).not.toHaveBeenCalled();
    mocks.preview = { ...mocks.preview, runId: 'run-2', isPreparing: false, isCurrent: true };
    ui.rerender(view());
    expect(mocks.success).toHaveBeenCalledExactlyOnceWith({ message: 'Payroll preview updated.' });
    ui.rerender(view());
    expect(mocks.success).toHaveBeenCalledTimes(1);
  });

  it('notifies after a successful zero-row result', async () => {
    const ui = render(view());
    await userEvent.click(screen.getByRole('button', { name: 'Recalculate payroll' }));
    mocks.preview = {
      ...mocks.preview,
      requestedRunId: 'run-2',
      runId: 'run-2',
      data: { ...mocks.preview.data, items: [] },
    };
    ui.rerender(view());
    expect(mocks.success).toHaveBeenCalledTimes(1);
  });

  it('blocks duplicate explicit requests while awaiting the accepted run', async () => {
    render(view());
    await userEvent.dblClick(screen.getByRole('button', { name: 'Recalculate payroll' }));
    expect(mocks.load).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('shows one failure notification and persistent retry feedback', async () => {
    const ui = render(view());
    await userEvent.click(screen.getByRole('button', { name: 'Recalculate payroll' }));
    mocks.preview = {
      ...mocks.preview,
      requestedRunId: 'run-2',
      isCurrent: false,
      error: { message: 'Request failed' },
    };
    ui.rerender(view());
    expect(mocks.error).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert')).toHaveTextContent('Request failed');
    expect(screen.getByRole('button', { name: 'Try generating again' })).toBeEnabled();
    ui.rerender(view());
    expect(mocks.error).toHaveBeenCalledTimes(1);
  });

  it('does not notify for automatic failures or superseded results', async () => {
    mocks.preview.error = { message: 'Request failed' };
    const ui = render(view());
    expect(mocks.error).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Try generating again' }));
    mocks.preview = {
      ...mocks.preview,
      requestedRunId: 'run-2',
      error: null,
      isStale: true,
      isCurrent: false,
    };
    ui.rerender(view());
    expect(mocks.error).not.toHaveBeenCalled();
    expect(mocks.success).not.toHaveBeenCalled();
  });

  it('clears pending notifications when the month changes', async () => {
    const ui = render(view());
    await userEvent.click(screen.getByRole('button', { name: 'Recalculate payroll' }));
    mocks.query = 'month=2026-09';
    mocks.preview = { ...mocks.preview, requestedRunId: 'run-2' };
    ui.rerender(view());
    expect(mocks.success).not.toHaveBeenCalled();
  });

  it('ignores request acceptance after navigating away', async () => {
    let resolve!: (value: { id: string }) => void;
    mocks.load.mockReturnValue(
      new Promise((done) => {
        resolve = done;
      })
    );
    const ui = render(view());
    await userEvent.click(screen.getByRole('button', { name: 'Recalculate payroll' }));
    ui.unmount();
    await act(async () => resolve({ id: 'run-2' }));
    expect(mocks.success).not.toHaveBeenCalled();
    expect(mocks.error).not.toHaveBeenCalled();
  });

  const compactItem = () => ({
    ...mocks.preview.data.items[0],
    employeeIdentifier: 'PAY-101',
    fullGrossSalary: 40000,
    grossSalary: 40000,
    additionalEarnings: 0,
    totalEarnings: 40000,
    totalDeduction: 2000,
    netPay: 38000,
  });

  it('uses full legacy rows directly and fetches no employee detail', async () => {
    render(view());
    await userEvent.click(screen.getByRole('button', { name: 'View employee' }));
    expect(screen.getByText('Pay Summary')).toBeVisible();
    expect(mocks.detail).not.toHaveBeenCalled();
  });

  it('keeps compact adjustments protected and enables editing only after fresh details arrive', async () => {
    const item = compactItem();
    const full = {
      ...mocks.preview.data,
      totalCount: 1,
      isCurrent: true,
      items: [{ ...item, payrollAdjustments: [{ id: 'fee', name: 'Local fee', amount: 20 }] }],
    };
    mocks.preview.data = { ...full, registerItems: [{ ...item, hasPayrollAdjustments: true }], items: [] };
    const ui = render(view());
    expect(mocks.detail).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('checkbox'));
    expect(screen.getByRole('button', { name: 'Unmark' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'View employee' }));
    expect(mocks.detail).toHaveBeenCalledWith(expect.objectContaining({
      employeeId: item.employeeId,
      month: '2026-08',
      academicYearId: 'year-1',
      previewRunId: 'run-1',
    }));
    expect(screen.getByText('Loading payroll details…')).toBeVisible();
    expect(screen.queryByText('Pay Summary')).not.toBeInTheDocument();
    mocks.detail.mockReturnValue({ isError: true, currentData: full, refetch: mocks.retryDetail });
    ui.rerender(view());
    expect(screen.queryByText('Local fee')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mocks.retryDetail).toHaveBeenCalledOnce();
    mocks.detail.mockReturnValue({ currentData: full });
    ui.rerender(view());
    expect(screen.getByText('Local fee')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Add adjustment' })).toBeEnabled();
    mocks.detail.mockReturnValue({ currentData: { ...full, isCurrent: false } });
    ui.rerender(view());
    expect(screen.getByRole('button', { name: 'Add adjustment' })).toBeDisabled();
    mocks.detail.mockReturnValue({ currentData: full, isFetching: true });
    ui.rerender(view());
    expect(screen.queryByText('Local fee')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add adjustment' })).not.toBeInTheDocument();
  });

  it.each(['employee', 'run', 'month', 'year', 'review', 'amount', 'missing amount', 'adjustments'])(
    'rejects detail from a different %s without exposing pay or mutation actions',
    async (field) => {
      const item = compactItem();
      const full = {
        ...mocks.preview.data,
        totalCount: 1,
        isCurrent: true,
        previewRunId: field === 'run' ? 'other' : 'run-1',
        readiness: { ...mocks.preview.data.readiness, month: field === 'month' ? '2026-09' : '2026-08' },
        previewLookup: { currentRun: { month: '2026-08', academicYearId: field === 'year' ? 'other' : 'year-1' } },
        items: [{
          ...item,
          employeeId: field === 'employee' ? 'other' : item.employeeId,
          reviewStatus: field === 'review' ? 'PENDING' : item.reviewStatus,
          netPay: field === 'amount' ? 200 : item.netPay,
          additionalEarnings: field === 'missing amount' ? undefined : item.additionalEarnings,
          payrollAdjustments: field === 'adjustments' ? [{ id: 'new' }] : [],
        }],
      };
      mocks.preview.data = {
        ...mocks.preview.data,
        registerItems: [{ ...item, hasPayrollAdjustments: false }],
        items: [],
      };
      mocks.detail.mockReturnValue({ currentData: full });
      render(view());
      await userEvent.click(screen.getByRole('button', { name: 'View employee' }));
      expect(screen.getByText(/no longer match/)).toBeVisible();
      expect(screen.queryByText('Pay Summary')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Add adjustment' })).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Reload register' }));
      expect(mocks.refresh).toHaveBeenCalledOnce();
      expect(mocks.load).not.toHaveBeenCalled();
    }
  );

  it('keeps employee details readable and adjustment save disabled when stale', async () => {
    mocks.preview.isCurrent = false;
    mocks.preview.isStale = true;
    render(view());
    await userEvent.click(screen.getByRole('button', { name: 'View employee' }));
    expect(
      screen.getByText('Review salary, attendance, deductions, and payroll adjustments.')
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Add adjustment' })).toBeDisabled();
    expect(
      screen.getByText("Adjustments require this employee's current preview row to be loaded.")
    ).toBeVisible();
    expect(mocks.adjustment).not.toHaveBeenCalled();
  });

  it('keeps details readable but blocks adjustments when the displayed employee leaves the loaded page', async () => {
    const ui = render(view());
    await userEvent.click(screen.getByRole('button', { name: 'View employee' }));
    expect(screen.getByRole('button', { name: 'Add adjustment' })).toBeEnabled();
    mocks.preview = { ...mocks.preview, data: { ...mocks.preview.data, items: [] } };
    ui.rerender(view());
    expect(
      screen.getByText('Review salary, attendance, deductions, and payroll adjustments.')
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Add adjustment' })).toBeDisabled();
    expect(mocks.adjustment).not.toHaveBeenCalled();
  });

  it('keeps the register readable and closes lock confirmation when approval settings are unavailable', async () => {
    const ui = render(view());
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Lock Reviewed' }));
    const confirm = mocks.confirmLock;
    mocks.approvalUnavailable = true;
    ui.rerender(view());
    expect(screen.getByRole('region', { name: 'Payroll Register' })).toBeVisible();
    expect(screen.queryByRole('dialog', { name: 'Lock reviewed payroll rows' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lock Reviewed' })).not.toBeInTheDocument();
    await act(async () => {
      await confirm?.();
    });
    expect(mocks.lock).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: /^Retry$/ }));
    expect(mocks.retryApproval).toHaveBeenCalled();
  });

  it('blocks a lock handler when the preview becomes stale with confirmation open', async () => {
    const ui = render(view());
    await userEvent.click(screen.getByRole('checkbox'));
    expect(screen.getByText(/1 selected/)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Lock Reviewed' }));
    expect(screen.getByRole('dialog', { name: 'Lock reviewed payroll rows' })).toBeVisible();
    mocks.preview = { ...mocks.preview, isCurrent: false, isStale: true };
    ui.rerender(view());
    expect(screen.getByRole('button', { name: 'Yes, lock reviewed' })).toBeDisabled();
    await act(async () => {
      await mocks.confirmLock?.();
    });
    expect(mocks.lock).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Unmark' })).toBeDisabled();
  });

  it('does not produce preview-completion toasts for a review mutation reload', async () => {
    const ui = render(view());
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Unmark' }));
    expect(mocks.unmark).toHaveBeenCalled();
    expect(mocks.refresh).toHaveBeenCalledWith();
    expect(mocks.load).not.toHaveBeenCalled();
    mocks.preview = { ...mocks.preview, requestedRunId: 'run-2', runId: 'run-2' };
    ui.rerender(view());
    expect(mocks.success).toHaveBeenCalledExactlyOnceWith({ message: 'Removed selected reviews.' });
  });

  it('notifies completion after retrying a transport failure for the same run', async () => {
    mocks.load.mockResolvedValue({ id: 'run-2', status: 'RUNNING' });
    const ui = render(view());
    await userEvent.click(screen.getByRole('button', { name: 'Recalculate payroll' }));
    mocks.preview = {
      ...mocks.preview,
      requestedRunId: 'run-2',
      isCurrent: false,
      error: { message: 'Fetch failed' },
    };
    ui.rerender(view());
    expect(mocks.error).toHaveBeenCalledTimes(1);
    mocks.load.mockImplementationOnce(async () => {
      mocks.preview = { ...mocks.preview, error: null, isPreparing: true };
      return { id: 'run-2', status: 'RUNNING' };
    });
    await userEvent.click(screen.getByRole('button', { name: 'Try generating again' }));
    mocks.preview = { ...mocks.preview, isCurrent: true, isPreparing: false, error: null };
    ui.rerender(view());
    expect(mocks.success).toHaveBeenCalledExactlyOnceWith({ message: 'Payroll preview updated.' });
  });

  it('reports an explicit failure even when the accepted run has already notified completion', async () => {
    mocks.load.mockResolvedValue({ id: 'run-1', status: 'SUCCEEDED' });
    render(view());
    await userEvent.click(screen.getByRole('button', { name: 'Recalculate payroll' }));
    expect(mocks.success).toHaveBeenCalledTimes(1);
    mocks.load.mockImplementationOnce(async () => {
      mocks.preview = { ...mocks.preview, isCurrent: false, error: { message: 'Fetch failed' } };
      return { id: 'run-1', status: 'SUCCEEDED' };
    });
    await userEvent.click(screen.getByRole('button', { name: 'Recalculate payroll' }));
    expect(mocks.error).toHaveBeenCalledTimes(1);
    expect(mocks.success).toHaveBeenCalledTimes(1);
  });

  it('reports a failed start and allows another explicit retry', async () => {
    mocks.load.mockResolvedValue(null);
    const ui = render(view());
    await userEvent.click(screen.getByRole('button', { name: 'Recalculate payroll' }));
    mocks.preview = { ...mocks.preview, isCurrent: false, error: { message: 'Start failed' } };
    ui.rerender(view());
    expect(mocks.error).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Try generating again' }));
    expect(mocks.load).toHaveBeenCalledTimes(2);
    expect(mocks.error).toHaveBeenCalledTimes(2);
  });
});

vi.mock('src/screens/hr/hooks/use-hr-table-export', () => ({ useHrTableExport: () => vi.fn() }));
