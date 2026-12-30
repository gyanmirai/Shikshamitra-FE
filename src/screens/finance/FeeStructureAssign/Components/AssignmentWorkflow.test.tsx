import dayjs from 'dayjs';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { defaultSettings } from 'src/components/settings/config-settings';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import AssignmentWorkflow from './AssignmentWorkflow';

const mocks = vi.hoisted(() => ({
  preview: vi.fn(),
  commit: vi.fn(),
  bulkPreview: vi.fn(),
  bulkCommit: vi.fn(),
  details: vi.fn(),
  contextQuery: vi.fn(),
  update: vi.fn(),
  previewStop: vi.fn(),
  stop: vi.fn(),
  restartContext: vi.fn(),
  previewRestart: vi.fn(),
  restart: vi.fn(),
  viewSaved: vi.fn(),
  close: vi.fn(),
  completed: vi.fn(),
  candidateState: {} as Record<string, unknown>,
  contextState: {} as Record<string, unknown>,
  candidateRefetch: vi.fn(),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/toast', () => ({ shikshaMitraToast: { success: vi.fn() } }));
vi.mock('@mui/x-date-pickers/DatePicker', () => ({
  DatePicker: ({
    label,
    onChange,
    disabled,
  }: {
    label: string;
    onChange: (date: ReturnType<typeof dayjs>) => void;
    disabled?: boolean;
  }) => (
    <input
      aria-label={label}
      disabled={disabled}
      onChange={(event) => onChange(dayjs(event.target.value))}
    />
  ),
}));
vi.mock('src/components/custom-select', () => ({
  default: ({ label, options, onChange, value, disabled }: any) => (
    <select
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">Select</option>
      {options.map((o: any) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  ),
}));
vi.mock('./AssignmentStudentInputs', () => ({
  default: ({ request, onChange }: any) => (
    <>
      <button
        type="button"
        onClick={() => onChange({ ...request, selectedOptionalFeeHeadIds: ['transport'] })}
      >
        Include transport for {request.studentId}
      </button>
      <button
        type="button"
        onClick={() =>
          onChange({
            ...request,
            servicePeriods: [
              {
                feeHeadId: 'tuition',
                source: 'ManualOverride',
                startDate: '2026-08-01',
                endDate: '2027-05-14',
                reason: 'Shared dates',
              },
            ],
            feeHeadDetails: [{ feeHeadId: 'tuition', amount: 1000 }],
            variableFeeHeads: [{ feeHeadId: 'transport', amount: 500 }],
          })
        }
      >
        Set common fees and dates
      </button>
      <button
        type="button"
        onClick={() =>
          onChange({
            ...request,
            servicePeriods: [
              {
                feeHeadId: 'tuition',
                source: 'ManualOverride',
                startDate: '2026-06-14',
                endDate: '2027-05-14',
                reason: 'Approved',
              },
            ],
          })
        }
      >
        Use out-of-year dates
      </button>
    </>
  ),
}));
vi.mock('./AssignmentReview', () => ({
  default: ({ data, committed, onEdit }: any) => (
    <div>
      {onEdit && (
        <button type="button" onClick={() => onEdit(1)}>
          Edit preview
        </button>
      )}
      {committed ? 'Committed' : 'Preview'} amount {data.proratedTotal}
    </div>
  ),
}));
vi.mock('src/redux/finance/studentFeeAssignment', () => ({
  assignmentPolicyFamilies: ['concession', 'refund', 'collection', 'proration'],
  selectableAssignmentPolicyFamilies: ['refund', 'collection'],
  useAssignmentPolicyOptionsQuery: () => ({
    data: [
      {
        family: 'collection',
        policyId: 'collection-policy',
        versionId: 'collection-version',
        name: 'Student collection',
        version: 1,
      },
      {
        family: 'refund',
        policyId: 'refund-policy',
        versionId: 'refund-version',
        name: 'Student refund',
        version: 1,
      },
    ],
  }),
  useAssignmentUpdatePoliciesMutation: () => [mocks.update, {}],
  useAssignmentOptionalServiceStopPreviewMutation: () => [mocks.previewStop, {}],
  useAssignmentOptionalServiceStopMutation: () => [mocks.stop, {}],
  useAssignmentOptionalServiceRestartContextQuery: mocks.restartContext,
  useAssignmentOptionalServiceRestartPreviewMutation: () => [mocks.previewRestart, {}],
  useAssignmentOptionalServiceRestartMutation: () => [mocks.restart, {}],
  usePreviewVariableFeeChangeMutation: () => [vi.fn(), {}],
  useCommitVariableFeeChangeMutation: () => [vi.fn(), {}],
  assignmentError: () => 'Preview again',
  assignmentErrorCode: (error: any) => error?.data?.error?.code ?? '',
  useAssignmentCandidatesQuery: () => ({
    ...mocks.candidateState,
    refetch: mocks.candidateRefetch,
    data: (mocks.candidateState.data as any) ?? [
      {
        id: 'structure',
        name: 'Annual fees',
        revisionNumber: 1,
        heads: mocks.candidateState.heads ?? [
          { feeHeadId: 'tuition', feeHeadName: 'Tuition', isOptional: false },
        ],
        policies: [
          {
            family: 'collection',
            policyId: 'default-policy',
            versionId: 'default-version',
            name: 'School collection',
            version: 2,
          },
          {
            family: 'refund',
            policyId: 'default-refund-policy',
            versionId: 'default-refund-version',
            name: 'School refund',
            version: 2,
          },
        ],
      },
      ...((mocks.candidateState.additional as any[]) ?? []),
    ],
  }),
  useAssignmentDetailsQuery: mocks.details,
  useAssignmentContextsQuery: mocks.contextQuery,
  useAssignmentPreviewMutation: () => [mocks.preview, {}],
  useAssignmentCommitMutation: () => [mocks.commit, {}],
  useAssignmentBulkPreviewMutation: () => [mocks.bulkPreview, {}],
  useAssignmentBulkCommitMutation: () => [mocks.bulkCommit, {}],
}));
const result = (id = 'one', amount = 12000) => ({
  studentId: id,
  currency: 'INR',
  previewToken: `token-${id}`,
  proratedTotal: amount,
});
function mount(
  students: Parameters<typeof AssignmentWorkflow>[0]['students'] = [
    { studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: false },
  ],
  canOverride = false,
  editAssignedPolicies = false,
  canStop = false,
  canAssign = true,
  canOverrideDates = false
) {
  const store = configureStore({
    reducer: (
      state = {
        globalState: {
          currentYear: { id: 'year', startDate: '2026-06-15', endDate: '2027-05-14' },
        },
        auth: {
          permissions: [
            { name: 'Finance.Fees.FeeCollections.View', isGranted: true },
            ...[
              'View',
              ...(canAssign ? ['Add'] : []),
              ...(canOverride ? ['OverridePolicies'] : []),
              ...(canStop ? ['StopOptionalService'] : []),
            ].map((name) => ({ name: `Finance.Fees.StructureAssign.${name}`, isGranted: true })),
            ...(canOverrideDates
              ? [{ name: 'Finance.Policies.ProrationPolicy.OverrideChargePeriod', isGranted: true }]
              : []),
          ],
        },
        confirmPopup: { isChanges: false },
      }
    ) => state,
  });
  const ui = () => (
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <LocalizationProvider dateAdapter={AdapterDayjs}>
          <AssignmentWorkflow
            students={students}
            academicYearId="year"
            onClose={mocks.close}
            onCompleted={mocks.completed}
            onViewSavedAssignment={mocks.viewSaved}
            editAssignedPolicies={editAssignedPolicies}
          />
        </LocalizationProvider>
      </ThemeProvider>
    </Provider>
  );
  const rendered = render(ui());
  return { ...rendered, refresh: () => rendered.rerender(ui()) };
}
async function chooseStructure() {
  fireEvent.change(screen.getByRole('combobox', { name: 'Fee structure' }), {
    target: { value: 'structure' },
  });
  await screen.findByText('Policies');
}
it('requires at least one fee for an optional-only structure before previewing', async () => {
  mocks.candidateState = {
    heads: [{ feeHeadId: 'transport', feeHeadName: 'Transport', isOptional: true }],
  };
  mount();
  await chooseStructure();
  expect(screen.getByRole('button', { name: 'Preview' })).toBeDisabled();
  expect(screen.getByText('Select at least one fee before assigning.')).toBeVisible();
  expect(mocks.preview).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Include transport for one' }));
  expect(screen.getByRole('button', { name: 'Preview' })).toBeEnabled();
});
beforeEach(() => {
  vi.clearAllMocks();
  mocks.details.mockReturnValue({});
  mocks.candidateState = {};
  mocks.contextState = { data: [] };
  mocks.contextQuery.mockImplementation(() => mocks.contextState);
  mocks.preview.mockImplementation(() => ({ unwrap: async () => result() }));
  mocks.commit.mockImplementation(() => ({
    unwrap: async () => ({ assignmentId: 'assignment', outcome: 'Assigned', assignment: result() }),
  }));
});

it('opens the existing assignment when server context corrects a stale unassigned row', async () => {
  mocks.contextState = { data: [{ studentId: 'one', status: 'Assigned', assignmentId: 'saved' }] };
  mocks.details.mockReturnValue({ data: { assignment: result('one', 9000) } });
  mount();
  expect(await screen.findByText('Committed amount 9000')).toBeInTheDocument();
  expect(screen.queryByRole('combobox', { name: 'Fee structure' })).not.toBeInTheDocument();
  expect(mocks.preview).not.toHaveBeenCalled();
  expect(mocks.commit).not.toHaveBeenCalled();
});

it('loads a known saved assignment directly with a fresh authorized detail request', () => {
  mocks.contextState = { isFetching: true };
  mocks.details.mockReturnValue({ data: { assignment: result() } });
  mount([{ studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: true }]);
  expect(mocks.contextQuery).toHaveBeenCalledWith(
    expect.objectContaining({ studentIds: ['one'], academicYearId: 'year' }),
    expect.objectContaining({ skip: true })
  );
  expect(mocks.details).toHaveBeenCalledWith(
    { studentId: 'one', academicYearId: 'year' },
    { skip: false, refetchOnMountOrArgChange: true }
  );
  expect(screen.getByText('Committed amount 12000')).toBeInTheDocument();
});

it('keeps the edit drawer actions visible while the context and saved assignment load', () => {
  mocks.contextState = { isFetching: true };
  const view = mount(
    [{ studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: true }],
    true,
    true
  );

  expect(screen.getByRole('status', { name: 'Loading fee assignment' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Preview' })).toBeDisabled();

  mocks.contextState = { data: [{ studentId: 'one', status: 'Assigned' }] };
  mocks.details.mockReturnValue({ isFetching: true });
  view.refresh();

  expect(screen.getByRole('status', { name: 'Loading fee assignment' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Preview' })).toBeDisabled();

  mocks.details.mockReturnValue({ data: { assignment: unpaidContext().assignedAssignment } });
  view.refresh();

  expect(screen.queryByRole('status', { name: 'Loading fee assignment' })).not.toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Assigned policy fields' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Preview' })).toBeEnabled();
});

it.each([
  {
    feeName: 'Transport',
    installmentCount: 1,
    cancelledAmount: 500,
    prepaidCredit: 300,
    recorded: false,
  },
  { feeName: 'Meals', installmentCount: 0, cancelledAmount: 0, prepaidCredit: 0, recorded: false },
  {
    feeName: 'Transport',
    installmentCount: 1,
    cancelledAmount: 500,
    prepaidCredit: 300,
    recorded: true,
  },
])(
  'handles cancellation for $feeName with recorded stop $recorded',
  async ({ feeName, installmentCount, cancelledAmount, prepaidCredit, recorded }) => {
    const heads = [
      {
        feeHeadId: 'tuition',
        feeHeadName: 'Tuition',
        included: true,
        obligation: 4688,
        servicePeriod: { startDate: '2026-11-20', endDate: '2027-06-30' },
      },
      {
        feeHeadId: 'transport',
        feeHeadName: 'Transport',
        included: true,
        isOptional: true,
        obligation: 500,
        servicePeriod: { startDate: '2026-07-01', endDate: '2027-04-30' },
        ...(recorded && {
          optionalServiceEndDate: '2026-11-30',
          canReviewOptionalServiceCancellation: true,
        }),
      },
      {
        feeHeadId: 'activity',
        feeHeadName: 'Activity',
        included: false,
        isOptional: true,
        configuredAmount: 200,
      },
      {
        feeHeadId: 'meals',
        feeHeadName: 'Meals',
        included: true,
        isOptional: true,
        obligation: 750,
        servicePeriod: { startDate: '2026-07-01', endDate: '2027-04-30' },
      },
      { feeHeadId: 'club', feeHeadName: 'Club', included: true, isOptional: true },
    ];
    mocks.details.mockReturnValue({
      data: {
        structureEditBlocker: 'Payment has been recorded. Only policies can be edited.',
        assignment: {
          ...result(),
          heads,
          policies: [],
          lines: [
            {
              feeHeadId: 'tuition',
              scheduledAmount: 10000,
              proratedAmount: 4688,
              reductionAmount: 5312,
              ruleType: 'MonthlyCutoff',
              factor: 0.46875,
              roundingMode: 'RoundUpRupee',
            },
            { feeHeadId: 'transport', outstandingAmount: 500, paidAmount: 0 },
            { feeHeadId: 'meals', outstandingAmount: 0, paidAmount: 750 },
            { feeHeadId: 'club', optionalServiceCancellationAmount: 250, outstandingAmount: 0 },
            { feeHeadId: 'club', outstandingAmount: 100, paidAmount: 0 },
          ],
        },
      },
    });
    mocks.previewStop.mockReturnValue({
      unwrap: async () => ({
        installmentCount,
        cancelledAmount,
        prepaidCredit,
        outstandingReduction: cancelledAmount - prepaidCredit,
        previewToken: 'stop-token',
      }),
    });
    mocks.stop.mockReturnValue({
      unwrap: async () => ({ installmentCount, cancelledAmount }),
    });
    mount(
      [{ studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: true }],
      false,
      true,
      true
    );
    expect(await screen.findByRole('checkbox', { name: 'Activity' })).not.toBeChecked();
    const tuition = within(screen.getByRole('region', { name: 'Tuition' }));
    expect(tuition.getByText('Assigned amount').nextElementSibling).toHaveTextContent('₹ 4,688');
    expect(tuition.queryByText('Monthly cutoff')).not.toBeInTheDocument();
    expect(screen.queryByText(/Payment has been recorded/)).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Transport' })).toBeChecked();
    expect(screen.getByText('₹ 500')).toBeVisible();
    expect(screen.getByText('₹ 750')).toBeVisible();
    expect(screen.getByText('Configured amount').nextElementSibling).toHaveTextContent('₹ 200');
    expect(screen.getByRole('button', { name: 'Cancel service for Meals' })).toBeEnabled();
    expect(screen.getByText('Service stopped')).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Cancel service for Club' })
    ).not.toBeInTheDocument();
    const action = screen.getByRole('button', { name: `Cancel service for ${feeName}` });
    if (recorded) {
      expect(screen.queryByText('Cancellation recorded')).not.toBeInTheDocument();
      expect(screen.getByText('Cancellation effective date')).toBeVisible();
      expect(action).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Enable service for Transport' })).toBeEnabled();
      fireEvent.click(action);
      expect(screen.queryByLabelText('Cancellation effective date')).not.toBeInTheDocument();
      expect(mocks.previewStop).not.toHaveBeenCalled();
      expect(mocks.stop).not.toHaveBeenCalled();
      return;
    }

    fireEvent.click(action);
    expect(
      screen.getByRole('button', { name: `Cancel ${feeName} Service information` })
    ).toBeVisible();
    const date = await screen.findByLabelText('Cancellation effective date');
    fireEvent.change(date, { target: { value: '2026-11-30' } });
    fireEvent.change(screen.getByRole('textbox', { name: /Reason for stopping service/ }), {
      target: { value: 'Transport ended' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Preview cancellation' }));
    expect(mocks.stop).not.toHaveBeenCalled();
    expect(
      await screen.findByText(
        installmentCount ? /1 installment totaling/ : /There are no installments eligible/
      )
    ).toBeVisible();
    if (prepaidCredit) {
      expect(
        screen.getByText(/Outstanding fees decrease by ₹ 200. Prepaid service credit is ₹ 300/)
      ).toBeVisible();
    }
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm cancellation' }));
    expect(await screen.findByText('Committed amount 12000')).toBeVisible();
    expect(mocks.stop).toHaveBeenCalledWith(
      expect.objectContaining({ previewToken: 'stop-token' })
    );
    expect(mocks.previewStop).toHaveBeenCalledWith(
      expect.objectContaining({ lastServiceDate: '2026-11-29' })
    );
    expect(mocks.viewSaved).toHaveBeenCalledTimes(1);
    expect(mocks.completed).not.toHaveBeenCalled();
  }
);

it('reviews a stopped service schedule before saving and requires a fresh preview after a conflict', async () => {
  mocks.details.mockReturnValue({
    data: {
      assignment: {
        ...result(),
        academicYearId: 'year',
        heads: [
          {
            feeHeadId: 'transport',
            feeHeadName: 'Transport',
            included: true,
            isOptional: true,
            obligation: 500,
            optionalServiceEndDate: '2026-11-30',
            servicePeriod: { startDate: '2026-07-01', endDate: '2027-04-30' },
          },
        ],
        policies: [],
        lines: [],
      },
    },
  });
  mocks.restartContext.mockReturnValue({
    data: {
      earliestStartDate: '2026-12-01',
      latestEndDate: '2027-04-30',
      monthlyRate: 750,
      defaultProrationPolicyVersionId: 'proration-v2',
      defaultPaymentTermVersionId: 'term-v1',
      prorationPolicies: [{ versionId: 'proration-v2', name: 'Month cutoff', version: 2 }],
      paymentTerms: [{ versionId: 'term-v1', name: 'Monthly', version: 1 }],
      prepaidCredit: 300,
    },
  });
  const quote = {
    startDate: '2026-12-01',
    endDate: '2027-04-30',
    monthlyRate: 750,
    scheduledTotal: 750,
    prorationReduction: 250,
    assignedTotal: 500,
    prepaidCredit: 300,
    existingInstallments: [
      {
        dueFeeId: 'january',
        installmentLabel: 'January 2027',
        coverageStartDate: '2027-01-01',
        coverageEndDate: '2027-01-31',
        billedAmount: 750,
        outstandingAmount: 0,
      },
    ],
    lines: [
      {
        feeHeadId: 'transport',
        installmentLabel: 'December 2026',
        sequence: 1,
        dueDate: '2026-12-10',
        scheduledAmount: 750,
        proratedAmount: 500,
        reductionAmount: 250,
        ruleType: 'Daily',
        factor: 2 / 3,
        eligibleDays: 20,
      },
    ],
  };
  mocks.previewRestart
    .mockReturnValueOnce({ unwrap: async () => ({ ...quote, previewToken: 'old-token' }) })
    .mockReturnValueOnce({ unwrap: async () => ({ ...quote, previewToken: 'fresh-token' }) });
  mocks.restart
    .mockReturnValueOnce({
      unwrap: async () => {
        throw Object.assign(new Error('Stale preview'), {
          data: { error: { code: 'Finance:StalePreview' } },
        });
      },
    })
    .mockReturnValueOnce({ unwrap: async () => quote });

  mount(
    [{ studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: true }],
    false,
    true,
    true
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Enable service for Transport' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Preview monthly breakdown' }));
  expect(await screen.findByText('December 2026')).toBeVisible();
  expect(screen.getByText('Daily proration')).toBeVisible();
  expect(screen.getByText('20 service days')).toBeVisible();
  expect(screen.getByText('₹ 750 × 66.666667% → ₹ 500')).toBeVisible();
  expect(screen.getByText('Prepaid service credit').nextElementSibling).toHaveTextContent('₹ 300');
  expect(screen.getByText('Existing installments')).toBeVisible();
  expect(screen.getByText('January 2027')).toBeVisible();
  expect(screen.getByText('₹ 750 · ₹ 0')).toBeVisible();
  expect(mocks.restart).not.toHaveBeenCalled();
  expect(mocks.previewRestart).toHaveBeenCalledWith({
    studentId: 'one',
    academicYearId: 'year',
    feeHeadId: 'transport',
    startDate: '2026-12-01',
    endDate: '2027-04-30',
    monthlyRate: 750,
    prorationPolicyVersionId: 'proration-v2',
    paymentTermVersionId: 'term-v1',
    requestId: expect.any(String),
  });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm service restart' }));
  expect(await screen.findByText(/preview has expired or changed/i)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Confirm service restart' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Preview monthly breakdown' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Confirm service restart' }));
  expect(await screen.findByText('Committed amount 12000')).toBeVisible();
  expect(mocks.restart).toHaveBeenLastCalledWith({
    ...mocks.previewRestart.mock.lastCall?.[0],
    previewToken: 'fresh-token',
  });
  expect(mocks.previewRestart.mock.lastCall?.[0].requestId).toBe(
    mocks.previewRestart.mock.calls[0][0].requestId
  );
  expect(mocks.viewSaved).toHaveBeenCalledTimes(1);
  expect(mocks.completed).not.toHaveBeenCalled();
});

it.each([
  { canAssign: false, canStop: true, restarted: false },
  { canAssign: true, canStop: false, restarted: false },
  { canAssign: true, canStop: true, restarted: true },
])(
  'hides Enable service when canAssign=$canAssign, canStop=$canStop, and restarted=$restarted',
  async ({ canAssign, canStop, restarted }) => {
    mocks.details.mockReturnValue({
      data: {
        assignment: {
          ...result(),
          heads: [
            {
              feeHeadId: 'transport',
              feeHeadName: 'Transport',
              included: true,
              isOptional: true,
              obligation: 750,
              ...(restarted && {
                originalOptionalServiceEndDate: '2026-11-30',
                optionalServicePeriods: [
                  {
                    startDate: '2090-12-01',
                    endDate: '2091-03-31',
                    cancellationEffectiveDate: '2090-12-01',
                  },
                  {
                    startDate: '2090-12-01',
                    endDate: '2091-03-31',
                    cancellationEffectiveDate: null,
                  },
                ],
              }),
            },
          ],
          lines: [{ feeHeadId: 'transport', optionalServiceCancellationAmount: 200 }],
          policies: [
            {
              family: 'collection',
              policyId: 'collection-policy',
              versionId: 'collection-version',
              name: 'Student collection',
              version: 1,
              headTreatment: {},
            },
            {
              family: 'refund',
              policyId: 'refund-policy',
              versionId: 'refund-version',
              name: 'Student refund',
              version: 1,
              headTreatment: {},
            },
          ],
        },
      },
    });
    mount(
      [{ studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: true }],
      true,
      true,
      canStop,
      canAssign
    );
    expect(await screen.findByText(restarted ? 'Scheduled' : 'Service stopped')).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Enable service for Transport' })
    ).not.toBeInTheDocument();
    expect(mocks.restartContext).not.toHaveBeenCalled();
    if (restarted) expect(screen.getByText('Original cancellation date')).toBeVisible();
  }
);

it('prefills the class default and previews the replacement when staff change it', async () => {
  const fees = {
    revisionNumber: 1,
    heads: [{ feeHeadId: 'tuition', feeHeadName: 'Tuition', isOptional: false }],
    policies: [
      { family: 'collection', policyId: 'collection', versionId: 'collection-v1', name: 'Collection', version: 1 },
      { family: 'refund', policyId: 'refund', versionId: 'refund-v1', name: 'Refund', version: 1 },
    ],
  };
  mocks.candidateState.data = [
    { ...fees, id: 'default', name: 'Class fees', isClassDefault: true },
    { ...fees, id: 'other', name: 'Other fees' },
  ];
  mount();

  const structure = await screen.findByRole('combobox', { name: 'Fee structure' });
  await waitFor(() => expect(structure).toHaveValue('default'));
  expect(structure).toBeEnabled();
  fireEvent.change(structure, { target: { value: 'other' } });
  expect(structure).toHaveValue('other');
  fireEvent.click(await screen.findByRole('button', { name: 'Preview' }));
  await waitFor(() =>
    expect(mocks.preview).toHaveBeenCalledWith(
      expect.objectContaining({ standardFeeStructureId: 'other' })
    )
  );
});

it('prefills the admission selection without asking staff to choose the structure again', async () => {
  mocks.candidateState.additional = [
    { id: 'class-default', name: 'Class default fees', isClassDefault: true, heads: [], policies: [] },
  ];
  mocks.contextState = {
    data: [
      {
        studentId: 'one',
        status: 'Selected',
        source: 'Admission',
        structureId: 'structure',
        joiningDate: '2026-08-20T00:00:00Z',
        prorationPolicy: { name: 'Monthly school fees', version: 3 },
        selectedOptionalFeeHeadIds: [],
        admissionFeeHeadIds: ['tuition'],
        chargeStartDate: '2026-08-20T00:00:00Z',
        chargeEndDate: '2027-05-14T00:00:00Z',
        applicationId: 'application',
      },
    ],
  };
  mount();
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: 'Fee structure' })).toHaveValue('structure')
  );
  const proration = await screen.findByRole('heading', { name: 'Fee Proration' });
  expect(proration).toBeVisible();
  expect(screen.getByText('Student Applications')).toBeVisible();
  expect(screen.getByText('Monthly school fees')).toBeVisible();
  fireEvent.click(await screen.findByRole('button', { name: 'Preview' }));
  await waitFor(() =>
    expect(mocks.preview).toHaveBeenCalledWith(
      expect.objectContaining({
        servicePeriods: [
          expect.objectContaining({
            source: 'Registration',
            sourceReferenceId: 'application',
            startDate: '2026-08-20T00:00:00Z',
            endDate: '2027-05-14T00:00:00Z',
          }),
        ],
      })
    )
  );
});

it('preserves each student’s verified admission dates in a bulk preview', async () => {
  mocks.contextState = {
    data: ['one', 'two'].map((studentId, index) => ({
      studentId,
      status: 'Selected',
      source: 'Admission',
      structureId: 'structure',
      applicationId: `application-${studentId}`,
      joiningDate: index ? '2026-09-10T00:00:00Z' : '2026-08-20T00:00:00Z',
      chargeStartDate: index ? '2026-09-10T00:00:00Z' : '2026-08-20T00:00:00Z',
      chargeEndDate: '2027-05-14T00:00:00Z',
      admissionFeeHeadIds: ['tuition'],
      selectedOptionalFeeHeadIds: [],
    })),
  };
  mocks.bulkPreview.mockReturnValue({
    unwrap: async () => ({
      results: [
        { studentId: 'one', preview: result('one') },
        { studentId: 'two', preview: result('two') },
      ],
    }),
  });
  mount([
    { studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: false },
    { studentId: 'two', studentName: 'Riya', isFeeStructureAssigned: false },
  ]);
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: 'Fee structure' })).toHaveValue('structure')
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Preview' }));
  await waitFor(() => expect(mocks.bulkPreview).toHaveBeenCalled());
  const items = mocks.bulkPreview.mock.lastCall?.[0].items;
  expect(items[0].servicePeriods[0]).toMatchObject({
    source: 'Registration',
    sourceReferenceId: 'application-one',
    startDate: '2026-08-20T00:00:00Z',
  });
  expect(items[1].servicePeriods[0]).toMatchObject({
    source: 'Registration',
    sourceReferenceId: 'application-two',
    startDate: '2026-09-10T00:00:00Z',
  });
});

vi.mock('./AssignmentJoiningDate', () => ({
  default: ({ onSaved }: { onSaved: () => void }) => (
    <button type="button" onClick={onSaved}>Save joining date</button>
  ),
}));

it('lets staff recover from a required joining date and refreshes the assignment context', () => {
  const refetch = vi.fn();
  mocks.contextState = {
    data: [{
      studentId: 'one', academicYearId: 'year', status: 'NeedsAttention', source: 'Admission',
      applicationId: 'application-one', errorCode: 'Finance:Proration:JoiningDateRequired',
    }],
    refetch,
  };
  mount();
  fireEvent.click(screen.getByRole('button', { name: 'Save joining date' }));
  expect(refetch).toHaveBeenCalledOnce();
  expect(mocks.commit).not.toHaveBeenCalled();
});

it('completes prepared fees through preview and commit without opening a new assignment wizard', async () => {
  mocks.contextState = {
    data: [
      {
        studentId: 'one',
        academicYearId: 'year',
        status: 'Prepared',
        structureId: 'structure',
        selectedOptionalFeeHeadIds: [],
        variableFeeHeads: [],
        preparedAssignment: result('one', 9000),
      },
    ],
    refetch: vi.fn(),
  };
  mount();
  expect(screen.getByText('Committed amount 9000')).toBeInTheDocument();
  expect(screen.queryByRole('combobox', { name: 'Fee structure' })).not.toBeInTheDocument();
  expect(mocks.commit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Complete handoff' }));
  await waitFor(() =>
    expect(mocks.commit).toHaveBeenCalledWith(
      expect.objectContaining({ studentId: 'one', previewToken: 'token-one' })
    )
  );
});

it('keeps failed students pending after a context refresh following partial bulk success', async () => {
  mocks.bulkPreview.mockImplementation(({ items }) => ({
    unwrap: async () => ({
      results: items.map((item: any) => ({
        studentId: item.studentId,
        preview: result(item.studentId),
      })),
    }),
  }));
  mocks.bulkCommit.mockReturnValue({
    unwrap: async () => ({
      successCount: 1,
      alreadyAssignedCount: 0,
      skippedCount: 0,
      failedCount: 1,
      results: [
        {
          studentId: 'one',
          outcome: 'Assigned',
          result: { assignmentId: 'saved', outcome: 'Assigned', assignment: result('one') },
        },
        {
          studentId: 'two',
          outcome: 'Failed',
          errorCode: 'Finance:Assignment:StalePreview',
          errorMessage: 'Preview again',
        },
      ],
    }),
  });
  const view = mount([
    { studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: false },
    { studentId: 'two', studentName: 'Riya', isFeeStructureAssigned: false },
  ]);
  await chooseStructure();
  fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Assign fees (2)' }));
  await screen.findByRole('button', { name: 'Review remaining students' });
  mocks.contextState = {
    data: [
      { studentId: 'one', status: 'Assigned' },
      { studentId: 'two', status: 'Unassigned' },
    ],
  };
  view.refresh();
  expect(screen.getByRole('button', { name: 'Review remaining students' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
});

it('refreshes context after another operator assigned the student during this review', async () => {
  const refetch = vi.fn();
  mocks.contextState = { data: [{ studentId: 'one', status: 'Unassigned' }], refetch };
  mocks.preview.mockReturnValue({
    unwrap: async () => {
      throw Object.assign(new Error('Already assigned'), {
        data: { error: { code: 'Finance:Assignment:AlreadyAssigned' } },
      });
    },
  });
  const view = mount();
  await chooseStructure();
  fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
  await waitFor(() => expect(refetch).toHaveBeenCalled());
  mocks.contextState = { data: [{ studentId: 'one', status: 'Assigned' }], refetch };
  mocks.details.mockReturnValue({ data: { assignment: result('one', 9000) } });
  view.refresh();
  expect(await screen.findByText('Committed amount 9000')).toBeInTheDocument();
  expect(mocks.commit).not.toHaveBeenCalled();
});
describe('assignment review and commit boundaries', () => {
  it('shows matching-structure setup with an intact footer and refresh after returning from setup', () => {
    mocks.candidateState = { currentData: [] };
    mount();
    expect(screen.getByText('Publish a fee structure first')).toBeVisible();
    expect(screen.queryByRole('combobox', { name: 'Fee structure' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Preview' })).toBeDisabled();
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    visibility.mockReturnValue('hidden');
    fireEvent(document, new Event('visibilitychange'));
    visibility.mockReturnValue('visible');
    fireEvent(document, new Event('visibilitychange'));
    expect(mocks.candidateRefetch).toHaveBeenCalledOnce();
    expect(mocks.preview).not.toHaveBeenCalled();
    visibility.mockRestore();
  });
  it.each(['isLoading', 'isFetching', 'isError', 'isUninitialized'])(
    'preserves the assignment context for %s',
    (flag) => {
      mocks.candidateState = { currentData: [], [flag]: true };
      mount();
      expect(screen.queryByText('Publish a fee structure first')).toBeNull();
      expect(screen.getByRole('combobox', { name: 'Fee structure' })).toBeVisible();
    }
  );
  it('keeps bulk student navigation separate from fee details and synchronizes the selected name', async () => {
    const longName = 'Meera Annapoorna Venkataraman Subramanian Chandrasekharan Ramakrishnan';
    const students = Array.from({ length: 25 }, (_, index) => ({
      studentId: `student-${index}`,
      studentName: index === 22 ? longName : `Student ${index + 1}`,
      isFeeStructureAssigned: false,
    }));
    mocks.bulkPreview.mockImplementation(({ items }) => ({
      unwrap: async () => ({
        results: items.map((item: any, index: number) => ({
          studentId: item.studentId,
          preview: result(item.studentId, 1000 + index),
        })),
      }),
    }));
    mount(students);
    await chooseStructure();
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    await screen.findByRole('button', { name: 'Assign fees (25)' });

    const list = screen.getByLabelText('Selected students list');
    const details = screen.getByLabelText('Student fee details');
    const search = screen.getByRole('textbox', { name: 'Search selected students' });
    expect(list).not.toContainElement(details);
    expect(list).not.toContainElement(search);
    expect(list).not.toContainElement(screen.getByText('Ready total'));
    expect(list).not.toContainElement(screen.getByRole('button', { name: 'Assign fees (25)' }));
    expect(within(list).getAllByRole('button')).toHaveLength(20);

    fireEvent.click(screen.getByRole('button', { name: 'Go to page 2' }));
    const student = within(list).getByRole('button', { name: `Select ${longName}` });
    fireEvent.click(student);
    expect(student).toHaveAttribute('aria-current', 'true');
    expect(within(details).getByRole('heading', { name: longName })).toBeVisible();
    expect(within(details).getByText('Preview amount 1022')).toBeVisible();
    expect(within(list).queryByRole('button', { current: true })).toBe(student);

    fireEvent.change(search, { target: { value: 'Annapoorna' } });
    expect(within(list).getAllByRole('button')).toHaveLength(1);
    expect(within(list).getByRole('button', { name: `Select ${longName}` })).toHaveAttribute(
      'aria-current',
      'true'
    );
    expect(within(details).getByRole('heading', { name: longName })).toBeVisible();
    fireEvent.change(search, { target: { value: 'No matching name' } });
    expect(within(list).getByText('No matching students.')).toBeVisible();
    expect(screen.getByText('0 assigned · 25 remaining')).toBeVisible();
    expect(screen.getByText('Ready total')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Assign fees (25)' })).toBeEnabled();
  });

  it('requires a new preview when its server expiry has passed before confirmation', async () => {
    mocks.preview.mockImplementation(() => ({
      unwrap: async () => ({
        ...result(),
        previewExpiresAt: new Date(Date.now() - 1000).toISOString(),
      }),
    }));
    mount();
    await chooseStructure();
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    await screen.findByText('This preview has expired. Preview again before saving.');
    expect(screen.getByRole('button', { name: 'Assign fees' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Back to form' }));
    expect(await screen.findByRole('button', { name: 'Preview' })).toBeEnabled();
    expect(mocks.commit).not.toHaveBeenCalled();
  });

  it('shows truthful batch progress and prevents dismissing or submitting again', async () => {
    let finish!: (value: any) => void;
    mocks.bulkPreview.mockImplementation(({ items }) => ({
      unwrap: async () => ({
        results: items.map((item: any) => ({
          studentId: item.studentId,
          preview: result(item.studentId),
        })),
      }),
    }));
    mocks.bulkCommit.mockImplementation(() => ({
      unwrap: () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    }));
    mount([
      { studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: false },
      { studentId: 'two', studentName: 'Meera', isFeeStructureAssigned: false },
    ]);
    await chooseStructure();
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Assign fees (2)' }));
    expect(await screen.findByRole('status', { name: 'Assigning 2 students…' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Assign fees (2)' }));
    expect(mocks.bulkCommit).toHaveBeenCalledTimes(1);
    finish({
      successCount: 1,
      alreadyAssignedCount: 0,
      skippedCount: 0,
      failedCount: 1,
      results: [
        {
          studentId: 'one',
          outcome: 'Assigned',
          result: { assignmentId: 'a', outcome: 'Assigned', assignment: result() },
        },
        { studentId: 'two', outcome: 'Failed', errorMessage: 'Preview expired or changed' },
      ],
    });
    await screen.findByText('1 assigned · 1 need attention.');
    expect(screen.queryByRole('status', { name: 'Assigning 2 students…' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Select Meera' }));
    expect(await screen.findByText('Preview expired or changed')).toBeVisible();
    expect(screen.queryByText('Committed amount 12000')).not.toBeInTheDocument();
  }, 15000);

  it('shows plain saving feedback for one student', async () => {
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    mocks.commit.mockImplementation(() => ({
      unwrap: async () => {
        await pending;
        return { assignmentId: 'saved', outcome: 'Assigned', assignment: result() };
      },
    }));
    mount();
    await chooseStructure();
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Assign fees' }));
    expect(await screen.findByRole('status', { name: 'Saving…' })).toBeVisible();
    finish();
    await screen.findByText('Committed amount 12000');
  });

  it('shows a skeleton in the preview dialog until the server returns the totals', async () => {
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    mocks.preview.mockImplementation(() => ({
      unwrap: async () => {
        await pending;
        return result();
      },
    }));
    mount();
    await chooseStructure();
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));

    const dialog = await screen.findByRole('dialog', { name: 'Assignment Preview' });
    expect(
      within(dialog).getByRole('status', { name: 'Loading assignment preview' })
    ).toBeVisible();
    expect(within(dialog).queryByRole('button', { name: 'Assign fees' })).not.toBeInTheDocument();

    finish();
    expect(await within(dialog).findByText('Preview amount 12000')).toBeVisible();
    expect(within(dialog).getByRole('button', { name: 'Assign fees' })).toBeEnabled();
  });

  it.each(['preview', 'drawer'])(
    'retrieves the saved result from the %s with the same token after a lost response and expiry',
    async (saveFrom) => {
      const reviewedAt = Date.now();
      mocks.preview.mockImplementation(() => ({
        unwrap: async () => ({
          ...result(),
          previewExpiresAt: new Date(reviewedAt + 20 * 60_000).toISOString(),
        }),
      }));
      mocks.commit
        .mockImplementationOnce(() => ({
          unwrap: async () => {
            throw new Error('Confirmation response was not received');
          },
        }))
        .mockImplementationOnce(() => ({
          unwrap: async () => ({
            assignmentId: 'saved',
            outcome: 'AlreadyAssigned',
            assignment: result(),
          }),
        }));
      mount();
      await chooseStructure();
      if (saveFrom === 'preview') fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
      fireEvent.click(await screen.findByRole('button', { name: 'Assign fees' }));
      await screen.findByText(
        'Assignment status could not be confirmed. Retry this review to safely retrieve any saved assignments.'
      );
      expect(screen.queryByText('Committed amount 12000')).not.toBeInTheDocument();
      const clock = vi.spyOn(Date, 'now').mockReturnValue(reviewedAt + 21 * 60_000);
      try {
        fireEvent.click(screen.getByRole('button', { name: 'Retry confirmation' }));
        await screen.findByText('Committed amount 12000');
        expect(mocks.commit.mock.calls[1][0]).toEqual(mocks.commit.mock.calls[0][0]);
        expect(screen.getByText('Already assigned')).toBeVisible();
        expect(
          screen.queryByText(/Assignment status could not be confirmed/)
        ).not.toBeInTheDocument();
      } finally {
        clock.mockRestore();
      }
    }
  );

  it('keeps setup in one form and opens the preview on demand', async () => {
    mount();
    expect(screen.queryByRole('button', { name: /^Step [0-9]:/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Assign fees' })).toBeDisabled();
    await chooseStructure();
    expect(screen.queryByRole('button', { name: 'Aarav' })).not.toBeInTheDocument();
    expect(screen.queryByText('Select fee structure')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Policies' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Fees & Dates' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Include transport for one' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    expect(await screen.findByText('Preview amount 12000')).toBeVisible();
    const review = screen.getByRole('dialog', { name: 'Assignment Preview' });
    expect(within(review).getByRole('button', { name: 'Assign fees' })).toBeEnabled();
    fireEvent.click(within(review).getByRole('button', { name: 'Back to form' }));
    expect(screen.getByRole('button', { name: 'Include transport for one' })).toBeEnabled();
  });
  it('assigns directly from the form using the server preview token', async () => {
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    mocks.commit.mockImplementation(() => ({
      unwrap: async () => {
        await pending;
        return { assignmentId: 'saved', outcome: 'Assigned', assignment: result() };
      },
    }));
    mount();
    await chooseStructure();
    fireEvent.click(screen.getByRole('button', { name: 'Assign fees' }));
    try {
      await waitFor(() => expect(mocks.commit).toHaveBeenCalledOnce());
      expect(screen.getByRole('status', { name: 'Saving…' })).toBeVisible();
      expect(screen.queryByRole('dialog', { name: 'Assignment Preview' })).not.toBeInTheDocument();
      expect(mocks.preview).toHaveBeenCalledOnce();
      expect(mocks.commit).toHaveBeenCalledWith(
        expect.objectContaining({ previewToken: 'token-one' })
      );
    } finally {
      finish();
    }
    expect(await screen.findByText('Committed amount 12000')).toBeVisible();
    expect(screen.queryByRole('dialog', { name: 'Assignment Results' })).not.toBeInTheDocument();
  });
  it('validates policies on the same screen before preview without an override reason', async () => {
    mount(undefined, true);
    await chooseStructure();
    expect(screen.queryByText('Select fee structure')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Include transport for one' })).toBeVisible();
    fireEvent.change(screen.getByRole('combobox', { name: 'Collection policy' }), {
      target: { value: 'collection-version' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('policy override reason');
    expect(screen.getByRole('combobox', { name: 'Collection policy' })).toHaveValue(
      'collection-version'
    );
    expect(mocks.preview).not.toHaveBeenCalled();
  });
  it('does not offer No policy option for refund and blocks advancing without a refund policy', async () => {
    mocks.candidateState = {
      data: [
        {
          id: 'structure',
          name: 'Annual fees',
          revisionNumber: 1,
          heads: [{ feeHeadId: 'tuition', feeHeadName: 'Tuition', isOptional: false }],
          policies: [
            {
              family: 'collection',
              policyId: 'default-policy',
              versionId: 'default-version',
              name: 'School collection',
              version: 2,
            },
          ],
        },
      ],
    };
    mount(undefined, true);
    await chooseStructure();
    const refundSelect = screen.getByRole('combobox', { name: 'Refund policy' });
    expect(within(refundSelect).queryByText('No policy assigned')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Select a Refund Policy before continuing.'
    );
    expect(screen.getByRole('heading', { name: 'Fees & Dates' })).toBeVisible();
  });
  it('shows names only during bulk setup and preserves the common form while searching', async () => {
    mount(
      [
        { studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: false },
        { studentId: 'two', studentName: 'Meera', isFeeStructureAssigned: false },
      ],
      true
    );
    await chooseStructure();
    fireEvent.change(screen.getByRole('combobox', { name: 'Collection policy' }), {
      target: { value: 'collection-version' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: /Policy override reason/ }), {
      target: { value: 'Approved for all selected students' },
    });
    const list = screen.getByRole('list', { name: 'Selected students' });
    expect(within(list).getByText('Aarav')).toBeVisible();
    expect(within(list).getByText('Meera')).toBeVisible();
    expect(within(list).queryByRole('button')).not.toBeInTheDocument();
    expect(within(list).queryByText('Configure')).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Search selected students' }), {
      target: { value: 'Aarav' },
    });
    expect(within(list).queryByText('Meera')).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Collection policy' })).toHaveValue(
      'collection-version'
    );
    expect(screen.getByRole('textbox', { name: /Policy override reason/ })).toHaveValue(
      'Approved for all selected students'
    );
  });
  it('blocks an out-of-year service period before preview', async () => {
    mount();
    fireEvent.change(screen.getByRole('combobox', { name: 'Fee structure' }), {
      target: { value: 'structure' },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Use out-of-year dates' }));
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('within the selected academic year');
    expect(mocks.preview).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Preview' })).toBeInTheDocument();
  });
  it('opens the assigned-policy editor directly from edit mode without saving', () => {
    mocks.details.mockReturnValue({
      data: { assignment: { ...result(), policies: [] }, warnings: [], concurrencyStamp: 'stamp' },
    });
    mount([{ studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: true }], true, true);
    expect(screen.getByRole('combobox', { name: 'Collection policy' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Step [0-9]:/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save policies' })).not.toBeInTheDocument();
    expect(mocks.update).not.toHaveBeenCalled();
    const fields = screen.getByRole('region', { name: 'Assigned policy fields' });
    expect(within(fields).getByRole('combobox', { name: 'Collection policy' })).toBeInTheDocument();
    expect(within(fields).queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit policies' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(mocks.close).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Committed amount 12000')).not.toBeInTheDocument();
  });

  it('ignores requested edit mode without policy override permission', () => {
    mocks.details.mockReturnValue({ data: { assignment: result(), warnings: [] } });
    mount([{ studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: true }], false, true);
    expect(screen.getByText('Committed amount 12000')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save policies' })).not.toBeInTheDocument();
  });

  it('saves edited policies with the assignment concurrency stamp and reason', async () => {
    const refetch = vi.fn();
    mocks.details.mockReturnValue({
      data: {
        assignment: {
          ...result(),
          lines: [],
          academicYearId: 'year',
          policies: [
            {
              family: 'collection',
              versionId: 'default-version',
              name: 'School collection',
              version: 2,
            },
            {
              family: 'refund',
              policyId: 'default-refund-policy',
              versionId: 'default-refund-version',
              name: 'School refund',
              version: 2,
            },
          ],
        },
        warnings: [],
        concurrencyStamp: 'saved-stamp',
      },
      refetch,
    });
    mocks.update.mockReturnValue({ unwrap: async () => ({}) });
    mount([{ studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: true }], true, true);
    fireEvent.change(screen.getByRole('combobox', { name: 'Collection policy' }), {
      target: { value: 'collection-version' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    await screen.findByText('Enter a policy change reason.');
    expect(mocks.update).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox', { name: /Policy change reason/ }), {
      target: { value: 'Approved grace policy' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Assignment Preview' }))
      .getByRole('button', { name: 'Save policies' }));
    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith(
        expect.objectContaining({
          studentId: 'one',
          academicYearId: 'year',
          concurrencyStamp: 'saved-stamp',
          reason: 'Approved grace policy',
          policies: expect.arrayContaining([
            { family: 'collection', versionId: 'collection-version' },
          ]),
        })
      )
    );
    expect(mocks.update.mock.calls[0][0].policies).toHaveLength(3);
    expect(mocks.update.mock.calls[0][0].policies).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ family: 'proration' })])
    );
    await waitFor(() => expect(mocks.completed).toHaveBeenCalledTimes(1));
  });
  it('preserves policy edits when the server rejects a save', async () => {
    mocks.details.mockReturnValue({
      data: {
        assignment: {
          ...result(),
          lines: [],
          academicYearId: 'year',
          policies: [
            {
              family: 'collection',
              versionId: 'default-version',
              name: 'School collection',
              version: 2,
            },
            {
              family: 'refund',
              policyId: 'default-refund-policy',
              versionId: 'default-refund-version',
              name: 'School refund',
              version: 2,
            },
          ],
        },
        warnings: [],
        concurrencyStamp: 'saved-stamp',
      },
    });
    mocks.update.mockReturnValue({
      unwrap: async () => {
        throw new Error('conflict');
      },
    });
    mount([{ studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: true }], true, true);
    fireEvent.change(screen.getByRole('combobox', { name: 'Collection policy' }), {
      target: { value: 'collection-version' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: /Policy change reason/ }), {
      target: { value: 'Approved grace policy' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Assignment Preview' }))
      .getByRole('button', { name: 'Save policies' }));
    await screen.findByText(/Reopen the assignment/);
    fireEvent.click(screen.getByRole('button', { name: 'Back to form' }));
    expect(screen.getByRole('combobox', { name: 'Collection policy' })).toHaveValue(
      'collection-version'
    );
    expect(screen.getByRole('textbox', { name: /Policy change reason/ })).toHaveValue(
      'Approved grace policy'
    );
  });
  it('keeps assigned policies read-only without policy override access', () => {
    mocks.details.mockReturnValue({ data: { assignment: result(), warnings: [] } });
    mount([{ studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: true }]);
    expect(
      screen.queryByRole('button', { name: 'Edit assigned policies' })
    ).not.toBeInTheDocument();
  });
  it('keeps the saved view free of inline edit and footer Close buttons even with override access', () => {
    mocks.details.mockReturnValue({ data: { assignment: result(), warnings: [] } });
    mount([{ studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: true }], true);
    expect(screen.getByText('Committed amount 12000')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Edit assigned policies' })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save policies' })).not.toBeInTheDocument();
  });
  it('shows defaults and locks policy selectors without override access', async () => {
    mount();
    await chooseStructure();
    expect(screen.getByText('School collection')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit policies' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Collection policy' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Proration policy' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Concession policy' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Policy override access information' })
    ).not.toBeInTheDocument();
  });
  it('applies common policies, resets, fees and dates to every bulk preview and commit request', async () => {
    mocks.candidateState.heads = [
      { feeHeadId: 'tuition', feeHeadName: 'Tuition', isOptional: false },
      { feeHeadId: 'transport', feeHeadName: 'Transport', isOptional: true, isVariable: true },
    ];
    mocks.bulkPreview.mockImplementation(({ items }) => ({
      unwrap: async () => ({
        results: items.map((item: any) => ({
          studentId: item.studentId,
          preview: result(item.studentId),
        })),
      }),
    }));
    mocks.bulkCommit.mockImplementation(({ items }) => ({
      unwrap: async () => ({
        results: items.map((item: any) => ({
          studentId: item.studentId,
          outcome: 'Assigned',
          result: {
            assignmentId: item.studentId,
            outcome: 'Assigned',
            assignment: result(item.studentId),
          },
        })),
      }),
    }));
    mount(
      [
        { studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: false },
        { studentId: 'two', studentName: 'Meera', isFeeStructureAssigned: false },
      ],
      true
    );
    await chooseStructure();
    const refundSelectors = screen.getAllByRole('combobox', { name: 'Refund policy' });
    const collectionSelectors = screen.getAllByRole('combobox', { name: 'Collection policy' });
    fireEvent.change(refundSelectors[0], { target: { value: 'refund-version' } });
    fireEvent.change(collectionSelectors[0], { target: { value: 'collection-version' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reset refund' }));
    expect(refundSelectors[0]).toHaveValue('default-refund-version');
    fireEvent.change(screen.getByRole('textbox', { name: /Policy override reason/ }), {
      target: { value: 'Approved bulk exception' },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Include transport for one' }));
    fireEvent.click(screen.getByRole('button', { name: 'Set common fees and dates' }));
    expect(
      within(screen.getByRole('list', { name: 'Selected students' })).queryByRole('button')
    ).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /Policy override reason/ })).toHaveValue(
      'Approved bulk exception'
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Preview' }));
    await waitFor(() => expect(mocks.bulkPreview).toHaveBeenCalledTimes(1));
    const requests = mocks.bulkPreview.mock.calls[0][0].items;
    expect(requests.find((item: any) => item.studentId === 'one')).toEqual(
      expect.objectContaining({
        policies: [{ family: 'collection', versionId: 'collection-version' }],
        policyOverrideReason: 'Approved bulk exception',
        selectedOptionalFeeHeadIds: ['transport'],
        feeHeadDetails: [{ feeHeadId: 'tuition', amount: 1000 }],
        variableFeeHeads: [{ feeHeadId: 'transport', amount: 500 }],
        servicePeriods: [
          {
            feeHeadId: 'tuition',
            source: 'ManualOverride',
            startDate: '2026-08-01',
            endDate: '2027-05-14',
            reason: 'Shared dates',
          },
        ],
      })
    );
    expect(requests[1]).toEqual({ ...requests[0], studentId: 'two' });
    fireEvent.click(await screen.findByRole('button', { name: 'Assign fees (2)' }));
    await waitFor(() => expect(mocks.bulkCommit).toHaveBeenCalledTimes(1));
    expect(mocks.bulkCommit.mock.calls[0][0].items).toEqual(
      requests.map((request: any) => ({ ...request, previewToken: `token-${request.studentId}` }))
    );
  }, 30000);
  it('requires a policy reason and submits the student override through preview and commit', async () => {
    mount(undefined, true);
    await chooseStructure();
    fireEvent.change(screen.getByRole('combobox', { name: 'Collection policy' }), {
      target: { value: 'collection-version' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    await screen.findByText('Enter a policy override reason.');
    expect(mocks.preview).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox', { name: /Policy override reason/ }), {
      target: { value: 'Approved student exception' },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Preview' }));
    await screen.findByText('Preview amount 12000');
    expect(mocks.preview).toHaveBeenLastCalledWith(
      expect.objectContaining({
        policies: [{ family: 'collection', versionId: 'collection-version' }],
        policyOverrideReason: 'Approved student exception',
      })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Assign fees' }));
    await screen.findByText('Committed amount 12000');
    expect(mocks.commit).toHaveBeenLastCalledWith(
      expect.objectContaining({
        policies: [{ family: 'collection', versionId: 'collection-version' }],
        policyOverrideReason: 'Approved student exception',
        previewToken: 'token-one',
      })
    );
  });
  it('invalidates a successful preview when optional heads change', async () => {
    mount();
    await chooseStructure();
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    await screen.findByText('Preview amount 12000');
    expect(screen.getByRole('button', { name: 'Assign fees' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Back to form' }));
    fireEvent.click(screen.getByRole('button', { name: 'Include transport for one' }));
    expect(screen.getByRole('button', { name: 'Assign fees' })).toBeDisabled();
    expect(screen.queryByText('Preview amount 12000')).not.toBeInTheDocument();
    expect(mocks.commit).not.toHaveBeenCalled();
  });
  it('blocks cancel, fee edits and duplicate previews while calculating', async () => {
    let resolve!: (value: any) => void;
    mocks.preview.mockReturnValue({
      unwrap: () =>
        new Promise((done) => {
          resolve = done;
        }),
    });
    mount();
    await chooseStructure();
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    await waitFor(() => expect(mocks.preview).toHaveBeenCalledTimes(1));
    const dialog = screen.getByRole('dialog', { name: 'Assignment Preview' });
    expect(within(dialog).getByRole('button', { name: 'close' })).toBeDisabled();
    expect(within(dialog).queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
    expect(screen.getByText('Cancel', { selector: 'button' })).toBeDisabled();
    expect(screen.getByText('Preview', { selector: 'button' })).toBeDisabled();
    expect(screen.getByText('Include transport for one', { selector: 'button' })).toBeDisabled();
    resolve(result());
    await screen.findByText('Preview amount 12000');
    expect(mocks.preview).toHaveBeenCalledTimes(1);
  });
  it('requires a fresh preview after a change and assigns with the latest token', async () => {
    mount();
    await chooseStructure();
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    await screen.findByText('Preview amount 12000');
    fireEvent.click(screen.getByRole('button', { name: 'Back to form' }));
    fireEvent.click(screen.getByRole('button', { name: 'Include transport for one' }));
    mocks.preview.mockImplementation(() => ({
      unwrap: async () => ({ ...result('one', 12500), previewToken: 'changed-token' }),
    }));
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    await screen.findByText('Preview amount 12500');
    expect(mocks.preview).toHaveBeenCalledTimes(2);
    expect(mocks.preview).toHaveBeenLastCalledWith(
      expect.objectContaining({
        selectedOptionalFeeHeadIds: ['transport'],
      })
    );
    expect(mocks.commit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Assign fees' }));
    await screen.findByText('Committed amount 12000');
    expect(mocks.commit).toHaveBeenLastCalledWith(
      expect.objectContaining({
        selectedOptionalFeeHeadIds: ['transport'],
        previewToken: 'changed-token',
      })
    );
  });

  it('validates changed policy overrides before generating another preview', async () => {
    mount(undefined, true);
    await chooseStructure();
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    await screen.findByText('Preview amount 12000');
    fireEvent.click(screen.getByRole('button', { name: 'Back to form' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Collection policy' }), {
      target: { value: 'collection-version' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    expect(await screen.findByText('Enter a policy override reason.')).toBeVisible();
    expect(mocks.preview).toHaveBeenCalledTimes(1);
    expect(mocks.commit).not.toHaveBeenCalled();
  });
  it('submits the reviewed token and retains canonical completion', async () => {
    mount();
    await chooseStructure();
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    await screen.findByText('Preview amount 12000');
    fireEvent.click(screen.getByRole('button', { name: 'Assign fees' }));
    await screen.findByText('Committed amount 12000');
    expect(mocks.commit).toHaveBeenCalledWith(
      expect.objectContaining({
        studentId: 'one',
        academicYearId: 'year',
        previewToken: 'token-one',
        selectedOptionalFeeHeadIds: [],
      })
    );
    expect(screen.queryByRole('button', { name: 'Preview' })).not.toBeInTheDocument();
    await waitFor(() => expect(mocks.completed).toHaveBeenCalledOnce());
  });
  it('retries only failed students after an immutable partially successful bulk commit', async () => {
    mocks.bulkPreview.mockImplementation(({ items }) => ({
      unwrap: async () => ({
        results: items.map((i: any) => ({ studentId: i.studentId, preview: result(i.studentId) })),
      }),
    }));
    mocks.bulkCommit.mockReturnValue({
      unwrap: async () =>
        Object.freeze({
          successCount: 1,
          failedCount: 1,
          skippedCount: 0,
          alreadyAssignedCount: 0,
          results: [
            {
              studentId: 'one',
              outcome: 'Assigned',
              result: { assignmentId: 'a', assignment: result() },
            },
            { studentId: 'two', outcome: 'Failed', errorMessage: 'Preview again' },
          ],
        }),
    });
    mount([
      { studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: false },
      { studentId: 'two', studentName: 'Meera', isFeeStructureAssigned: false },
    ]);
    await chooseStructure();
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    await screen.findByRole('button', { name: 'Assign fees (2)' });
    fireEvent.click(screen.getByRole('button', { name: 'Assign fees (2)' }));
    await screen.findByText('Committed amount 12000');
    expect(mocks.completed).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Review remaining students' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Include transport for two' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Preview' }));
    await waitFor(() =>
      expect(mocks.bulkPreview).toHaveBeenLastCalledWith({
        items: [
          expect.objectContaining({ studentId: 'two', selectedOptionalFeeHeadIds: ['transport'] }),
        ],
      })
    );
    expect(screen.getByRole('button', { name: 'Select Meera' })).toHaveTextContent('Meera');
    expect(screen.getByRole('button', { name: 'Select Meera' })).not.toHaveTextContent(
      'Ready to assign'
    );
    expect(screen.queryByText('Failed')).not.toBeInTheDocument();
  });
  it('requires a structure before requesting a preview', async () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    await waitFor(() => expect(screen.getByRole('combobox')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Assign fees' })).toBeDisabled();
    expect(mocks.preview).not.toHaveBeenCalled();
  });

  it('confirms before restoring student-specific policy defaults and clears the override only after confirmation', async () => {
    mount(undefined, true);
    fireEvent.change(screen.getByRole('combobox', { name: 'Fee structure' }), {
      target: { value: 'structure' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Collection policy' }), {
      target: { value: 'collection-version' },
    });
    const select = screen.getByRole('combobox', { name: 'Collection policy' });
    fireEvent.click(screen.getByRole('button', { name: 'Restore Defaults' }));
    expect(select).toHaveValue('collection-version');
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    expect(select).toHaveValue('collection-version');
    fireEvent.click(screen.getByRole('button', { name: 'Restore Defaults' }));
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Restore Defaults' })
    );
    expect(select).toHaveValue('default-version');
    expect(screen.queryByRole('textbox', { name: /Policy override reason/ })).toBeNull();
  });
});

function unpaidContext(studentId = 'one') {
  return {
    studentId,
    academicYearId: 'year',
    status: 'Assigned',
    source: 'Finance',
    assignmentId: `saved-${studentId}`,
    assignmentConcurrencyStamp: `stamp-${studentId}`,
    canEditStructure: true,
    structureId: 'structure',
    structureRevision: 1,
    assignedAssignment: {
      ...result(studentId),
      structureId: 'structure',
      revisionNumber: 1,
      lines: [],
      heads: [
        {
          feeHeadId: 'tuition',
          feeHeadName: 'Tuition',
          obligation: 12000,
          included: true,
          isOptional: false,
        },
      ],
      policies: [
        {
          family: 'collection',
          policyId: 'default-policy',
          versionId: 'default-version',
          name: 'School collection',
          version: 2,
        },
        {
          family: 'refund',
          policyId: 'default-refund-policy',
          versionId: 'default-refund-version',
          name: 'School refund',
          version: 2,
        },
      ],
    },
  };
}

it('prefills unpaid assignment edits and submits the saved identity and concurrency with a reason', async () => {
  const reason = 'x'.repeat(501);
  const context = unpaidContext();
  mocks.contextState = { data: [context] };
  mocks.details.mockReturnValue({
    data: {
      assignment: {
        ...context.assignedAssignment,
        heads: context.assignedAssignment.heads.map((head) => ({
          ...head,
          isVariable: true,
          canChangeVariableFee: true,
        })),
      },
      concurrencyStamp: 'stamp-one',
    },
  });
  mount(
    [{ studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: true }],
    false,
    true,
    false,
    true,
    true
  );
  expect(await screen.findByRole('region', { name: 'Assigned policy fields' })).toBeVisible();
  expect(screen.queryByRole('textbox', { name: /Fee structure change reason/ })).toBeNull();
  expect(await screen.findByText('Required Fee Heads')).toBeVisible();
  expect(screen.queryByRole('button', { name: /^Step [0-9]:/ })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Preview assignments' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Edit fees' })).not.toBeInTheDocument();
  const editAssignment = screen.getByRole('button', { name: 'Edit assignment' });
  expect(editAssignment).toHaveClass('MuiButton-contained');
  expect(editAssignment.querySelector('.MuiButton-startIcon')).toBeInTheDocument();
  fireEvent.click(editAssignment);
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: 'Fee structure' })).toHaveValue('structure')
  );
  fireEvent.change(screen.getByRole('textbox', { name: /Fee structure change reason/ }), {
    target: { value: reason },
  });
  expect(screen.queryByRole('dialog', { name: 'Assignment Preview' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
  const review = await screen.findByRole('dialog', { name: 'Assignment Preview' });
  expect(within(review).getByText('Preview amount 12000')).toBeVisible();
  expect(mocks.commit).not.toHaveBeenCalled();
  await waitFor(() =>
    expect(mocks.preview).toHaveBeenCalledWith(
      expect.objectContaining({
        editAssignmentId: 'saved-one',
        assignmentConcurrencyStamp: 'stamp-one',
        editReason: reason,
      })
    )
  );
});

it('uses a common edit setup for same-structure unpaid assigned students', async () => {
  mocks.contextState = { data: [unpaidContext('one'), unpaidContext('two')] };
  mocks.bulkPreview.mockImplementation(({ items }) => ({
    unwrap: async () => ({
      results: items.map((item: any) => ({
        studentId: item.studentId,
        preview: result(item.studentId),
      })),
    }),
  }));
  mount(
    [
      { studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: true },
      { studentId: 'two', studentName: 'Riya', isFeeStructureAssigned: true },
    ],
    false,
    true
  );
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: 'Fee structure' })).toHaveValue('structure')
  );
  fireEvent.change(screen.getByRole('textbox', { name: /Fee structure change reason/ }), {
    target: { value: 'Correct shared fees' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Preview assignments' }));
  await waitFor(() => expect(mocks.bulkPreview).toHaveBeenCalled());
  expect(mocks.bulkPreview.mock.lastCall?.[0].items).toEqual([
    expect.objectContaining({
      studentId: 'one',
      editAssignmentId: 'saved-one',
      assignmentConcurrencyStamp: 'stamp-one',
      editReason: 'Correct shared fees',
    }),
    expect.objectContaining({
      studentId: 'two',
      editAssignmentId: 'saved-two',
      assignmentConcurrencyStamp: 'stamp-two',
      editReason: 'Correct shared fees',
    }),
  ]);
});

it('blocks a bulk edit when a selected student has become paid', async () => {
  mocks.contextState = {
    data: [
      unpaidContext('one'),
      {
        ...unpaidContext('two'),
        canEditStructure: false,
        structureEditBlocker: 'Payment has been recorded. Only policies can be edited.',
      },
    ],
  };
  mount(
    [
      { studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: true },
      { studentId: 'two', studentName: 'Riya', isFeeStructureAssigned: true },
    ],
    false,
    true
  );
  expect(await screen.findByText(/Payment has been recorded/)).toBeVisible();
  expect(screen.queryByRole('combobox', { name: 'Fee structure' })).not.toBeInTheDocument();
  expect(mocks.bulkPreview).not.toHaveBeenCalled();
});

it('keeps unchanged saved policy overrides when editing unpaid fees without another policy reason', async () => {
  const context = unpaidContext();
  context.assignedAssignment.policies[0].versionId = 'collection-version';
  mocks.contextState = { data: [context] };
  mocks.details.mockReturnValue({
    data: { assignment: context.assignedAssignment, concurrencyStamp: 'stamp-one' },
  });
  mount([{ studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: true }], false, true);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit assignment' }));
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: 'Fee structure' })).toHaveValue('structure')
  );
  fireEvent.change(screen.getByRole('textbox', { name: /Fee structure change reason/ }), {
    target: { value: 'Change optional fees only' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
  expect(await screen.findByRole('dialog', { name: 'Assignment Preview' })).toBeVisible();
});

it('opens policy editing for an inactive unpaid enrollment', async () => {
  const context = unpaidContext();
  mocks.contextState = { data: [context] };
  mocks.details.mockReturnValue({
    data: {
      assignment: { ...context.assignedAssignment, academicYearId: 'year' },
      concurrencyStamp: 'stamp',
    },
  });
  mount(
    [{ studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: true, isActive: false }],
    true,
    true
  );
  expect(await screen.findByText('Student Policies')).toBeVisible();
  expect(screen.queryByRole('combobox', { name: 'Fee structure' })).not.toBeInTheDocument();
});

it('falls back to policy editing when a refreshed unpaid context becomes paid', async () => {
  const context = unpaidContext();
  mocks.contextState = { data: [context] };
  mocks.details.mockReturnValue({
    data: {
      assignment: { ...context.assignedAssignment, academicYearId: 'year' },
      concurrencyStamp: 'paid-stamp',
    },
  });
  const view = mount(
    [{ studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: true }],
    true,
    true
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Edit assignment' }));
  await screen.findByRole('combobox', { name: 'Fee structure' });
  mocks.contextState = {
    data: [
      { ...context, canEditStructure: false, structureEditBlocker: 'Payment has been recorded.' },
    ],
  };
  view.refresh();
  expect(await screen.findByText('Student Policies')).toBeVisible();
  expect(screen.queryByRole('combobox', { name: 'Fee structure' })).not.toBeInTheDocument();
  expect(await screen.findByText('Required Fee Heads')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Edit assignment' })).not.toBeInTheDocument();
  expect(mocks.commit).not.toHaveBeenCalled();
});

it('opens the dated variable fee editor when payment locks full-assignment correction', async () => {
  const context = unpaidContext();
  const assignment = {
    ...context.assignedAssignment,
    academicYearId: 'year',
    heads: context.assignedAssignment.heads.map((head) => ({
      ...head,
      isVariable: true,
      canChangeVariableFee: true,
    })),
  };
  mocks.contextState = {
    data: [{ ...context, canEditStructure: false, assignedAssignment: assignment }],
  };
  mocks.details.mockReturnValue({
    data: { assignment, concurrencyStamp: 'paid-stamp', canEditStructure: false },
  });
  mount(
    [{ studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: true }],
    false,
    true,
    false,
    true,
    true
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Edit assignment' }));
  const editor = await screen.findByRole('region', { name: 'Edit variable fee' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(within(editor).getByRole('combobox', { name: 'Variable fee' })).toHaveValue('tuition');
  expect(within(editor).getByRole('textbox', { name: 'New monthly amount' })).toBeVisible();
  expect(within(editor).getByText(/Earlier installments keep their amounts/)).toBeVisible();
  expect(mocks.commit).not.toHaveBeenCalled();
});

it('explains why Edit assignment is unavailable when the user cannot change service dates', async () => {
  const context = unpaidContext();
  const assignment = {
    ...context.assignedAssignment,
    heads: context.assignedAssignment.heads.map((head) => ({
      ...head,
      isVariable: true,
      canChangeVariableFee: true,
    })),
  };
  mocks.contextState = { data: [{ ...context, canEditStructure: false }] };
  mocks.details.mockReturnValue({ data: { assignment, canEditStructure: false } });
  mount([{ studentId: 'one', studentName: 'Aarav', isFeeStructureAssigned: true }], true, true);
  const editAssignment = await screen.findByRole('button', { name: 'Edit assignment' });
  expect(editAssignment).toBeDisabled();
  expect(screen.queryByText(/permission to edit service dates/)).not.toBeInTheDocument();
  const tooltipTrigger = editAssignment.parentElement!;
  expect(tooltipTrigger).toHaveAttribute('tabindex', '0');
  fireEvent.mouseOver(tooltipTrigger);
  expect(await screen.findByRole('tooltip')).toHaveTextContent(/permission to edit service dates/);
});
