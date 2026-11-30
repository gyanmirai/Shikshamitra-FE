import type { AdmissionFeeCollectionSummary } from 'src/redux/student/admissions/admission-fee-collection-types';

import { createRef } from 'react';
import { it, vi, expect, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import AdmissionFeeCollectionPanel from './admission-fee-collection-panel';
import { ADMISSION_FEE_COLLECTION_PERMISSIONS } from './admission-fee-collection-permissions';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const mocks = vi.hoisted(() => ({
  summary: vi.fn(),
  form: vi.fn(),
  prepare: vi.fn(),
  prepareUnwrap: vi.fn(),
  collect: vi.fn(),
  collectUnwrap: vi.fn(),
  download: vi.fn(),
  refetch: vi.fn(),
  formProps: vi.fn(),
  joiningDate: vi.fn(),
  previewDate: vi.fn(),
  saveDate: vi.fn(),
  saveDateUnwrap: vi.fn(),
}));
let permissions: { name: string; isGranted: boolean }[] = [];
vi.mock('react-redux', () => ({
  useSelector: (selector: (state: unknown) => unknown) =>
    selector({ auth: { permissions }, confirmPopup: { isChanges: false } }),
  useDispatch: () => vi.fn(),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden /> }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: {
    success: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    dismiss: vi.fn(),
    error: vi.fn(),
  },
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({ data }: { data: { receiptNumber: string }[] }) => (
    <div aria-label="Fee receipts">
      {data.map((row) => (
        <span key={row.receiptNumber}>{row.receiptNumber}</span>
      ))}
    </div>
  ),
}));
vi.mock('src/screens/finance/FeeCollection/FeeCollectionComponent/FeeCollectionForm', () => ({
  default: (props: {
    academicYear: { id: string };
    student: unknown;
    collectionAdapter: { collect: (input: unknown) => Promise<unknown> };
    onBusyChange: (busy: boolean) => void;
    onDirtyChange: (dirty: boolean) => void;
    onCancel: (event?: unknown, submitted?: boolean) => void;
  }) => {
    mocks.formProps(props);
    return (
      <>
        <span>Collection form</span>
        <button type="button" onClick={() => props.onDirtyChange(true)}>
          Edit collection
        </button>
        <button type="button" onClick={() => props.onCancel(null, false)}>
          Cancel collection
        </button>
        <button type="button" onClick={() => props.onBusyChange(true)}>
          Start saving
        </button>
        <button
          type="button"
          onClick={async () => {
            await props.collectionAdapter.collect({
              academicYearId: props.academicYear.id,
              idempotencyKey: 'stable-retry-key',
              dueFeePayments: [],
              chargePayments: [],
              payments: [],
            });
            props.onCancel(null, true);
          }}
        >
          Complete payment
        </button>
      </>
    );
  },
}));
vi.mock('src/redux/student/admissions/admission-fee-collection-api', () => ({
  useGetAdmissionFeeCollectionSummaryQuery: mocks.summary,
  useGetAdmissionFeeCollectFormQuery: mocks.form,
  usePrepareAdmissionFeeCollectionMutation: () => [mocks.prepare, { isLoading: false }],
  useCollectAdmissionFeeMutation: () => [mocks.collect, { isLoading: false }],
}));
vi.mock('src/redux/feeCollection/feeCollection', () => ({
  useDownloadReceiptPdfMutation: () => [mocks.download, { isLoading: false }],
}));
vi.mock('src/redux/student/admissions/admission-joining-date-api', () => ({
  useGetAdmissionJoiningDateQuery: mocks.joiningDate,
  usePreviewAdmissionJoiningDateQuery: mocks.previewDate,
  useSaveAdmissionJoiningDateMutation: () => [mocks.saveDate, { isLoading: false }],
}));

const summary: AdmissionFeeCollectionSummary = {
  applicationId: 'application-1',
  accountId: null,
  studentId: null,
  applicantName: 'Kabir Shah',
  applicationNumber: 'APP-2026-004',
  academicYear: {
    id: 'application-year',
    name: '2026-2027',
    year: 2026,
    startDate: '2026-06-01',
    endDate: '2027-05-31',
  },
  currency: 'INR',
  structureName: 'Class one fees',
  structureRevision: 2,
  totalAmount: 12000,
  confirmedPaidAmount: 4000,
  pendingVerificationAmount: 2000,
  outstandingAmount: 6000,
  canCollect: true,
  blocker: null,
  hasPaymentEvidence: true,
  feeHeads: [],
  receipts: [
    {
      id: 'receipt-1',
      receiptNumber: 'FEE-0001',
      amount: 4000,
      status: 'confirmed',
      collectedAt: '2026-10-12T05:00:00Z',
      paymentMethods: ['Cash'],
    },
  ],
};

const renderPanel = (
  props: Partial<React.ComponentProps<typeof AdmissionFeeCollectionPanel>> = {}
) =>
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AdmissionFeeCollectionPanel applicationId="application-1" {...props} />
    </ThemeProvider>,
    {
      wrapper: ({ children }) => (
        <LocalizationProvider dateAdapter={AdapterDayjs}>{children}</LocalizationProvider>
      ),
    }
  );

beforeEach(() => {
  vi.clearAllMocks();
  permissions = Object.values(ADMISSION_FEE_COLLECTION_PERMISSIONS).map((name) => ({
    name,
    isGranted: true,
  }));
  mocks.summary.mockReturnValue({
    currentData: summary,
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: mocks.refetch,
  });
  mocks.form.mockReturnValue({
    currentData: undefined,
    isLoading: false,
    isFetching: false,
    refetch: mocks.refetch,
  });
  mocks.prepare.mockReturnValue({ unwrap: mocks.prepareUnwrap });
  mocks.prepareUnwrap.mockResolvedValue(summary);
  mocks.collect.mockReturnValue({ unwrap: mocks.collectUnwrap });
  mocks.collectUnwrap.mockResolvedValue({ id: 'transaction-1' });
  mocks.joiningDate.mockReturnValue({
    currentData: {
      joiningDate: '2026-06-01',
      concurrencyStamp: 'date-stamp',
      canEdit: false,
      canPreview: false,
      isLocked: true,
      lockReason: 'Fees already prepared.',
      academicYearStartDate: '2026-06-01',
      academicYearEndDate: '2027-05-31',
    },
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: mocks.refetch,
  });
  mocks.previewDate.mockReturnValue({ isFetching: false, isError: false });
  mocks.saveDate.mockReturnValue({ unwrap: mocks.saveDateUnwrap });
  mocks.saveDateUnwrap.mockResolvedValue({
    joiningDate: '2026-06-02',
    concurrencyStamp: 'saved-stamp',
  });
});

function editableDate() {
  const date = mocks.joiningDate.mock.results.at(-1)?.value.currentData ?? {
    academicYearStartDate: '2026-06-01',
    academicYearEndDate: '2027-05-31',
    concurrencyStamp: 'date-stamp',
  };
  const editableState = {
    ...date,
    joiningDate: '2026-06-02',
    canEdit: true,
    canPreview: true,
    isLocked: false,
  };
  mocks.joiningDate.mockReturnValue({
    currentData: editableState,
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: mocks.refetch,
  });
  mocks.summary.mockReturnValue({
    currentData: {
      ...summary,
      hasPaymentEvidence: false,
      receipts: [],
      totalAmount: null,
      outstandingAmount: null,
      canCollect: false,
      blocker: 'Complete the actual joining date in the registration form before preparing fees.',
    },
    isLoading: false,
    isFetching: false,
    isError: false,
  });
  mocks.previewDate.mockReturnValue({
    currentData: { joiningDate: '2026-06-02', totalAmount: 9973, proration: null, warnings: [] },
    isFetching: false,
    isError: false,
  });
  return editableState;
}

function enablePolicySelection() {
  permissions = [
    ...permissions,
    { name: 'Finance.Fees.StructureAssign.OverridePolicies', isGranted: true },
  ];
  const current = editableDate();
  const policyState = {
    ...current,
    canSelectProrationPolicy: true,
    defaultProrationPolicyVersionId: 'policy-default-v1',
    prorationPolicies: [
      {
        policyId: 'policy-default',
        policyVersionId: 'policy-default-v1',
        policyName: 'Monthly Default',
        policyVersion: 1,
        isDefault: true,
      },
      {
        policyId: 'policy-daily',
        policyVersionId: 'policy-daily-v3',
        policyName: 'Daily Option',
        policyVersion: 3,
        isDefault: false,
      },
    ],
  };
  mocks.joiningDate.mockReturnValue({
    currentData: policyState,
    isFetching: false,
    isError: false,
    refetch: mocks.refetch,
  });
  mocks.previewDate.mockReturnValue({
    currentData: {
      joiningDate: '2026-06-02',
      totalAmount: 9973,
      proration: null,
      prorationPolicy: {
        policyId: 'policy-default',
        policyVersionId: 'policy-default-v1',
        policyName: 'Monthly Default',
        policyVersion: 1,
        source: 'FinanceDefault',
      },
      warnings: [],
    },
    isFetching: false,
    isError: false,
  });
  return policyState;
}

it('previews the date without writing, then confirms it before preparing fees', async () => {
  editableDate();
  renderPanel({ stretch: true });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Collect Fees' })).toBeEnabled());
  expect(mocks.saveDate).not.toHaveBeenCalled();
  expect(mocks.prepare).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Collect Fees' }));
  await waitFor(() => expect(mocks.prepare).toHaveBeenCalledTimes(1));
  expect(mocks.saveDate).toHaveBeenCalledWith({
    applicationId: 'application-1',
    joiningDate: '2026-06-02',
    concurrencyStamp: 'date-stamp',
  });
  expect(mocks.saveDate.mock.invocationCallOrder[0]).toBeLessThan(
    mocks.prepare.mock.invocationCallOrder[0]
  );
});

it('protects the adapted collection form on Cancel until its draft is discarded', async () => {
  renderPanel();
  fireEvent.click(screen.getByRole('button', { name: 'Collect Fees' }));
  await screen.findByText('Collection form');
  fireEvent.click(screen.getByRole('button', { name: 'Edit collection' }));
  fireEvent.click(screen.getByRole('button', { name: 'Cancel collection' }));
  expect(screen.getByText('Collection form')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
  fireEvent.click(screen.getByRole('button', { name: 'Cancel collection' }));
  fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
  expect(screen.queryByText('Collection form')).not.toBeInTheDocument();
  expect(mocks.collect).not.toHaveBeenCalled();
});

it('preserves the selected date and blocks fee preparation if date confirmation fails', async () => {
  editableDate();
  mocks.saveDateUnwrap.mockRejectedValueOnce({
    data: { detail: 'Joining date changed. Refresh and retry.' },
  });
  renderPanel();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Collect Fees' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Collect Fees' }));
  await screen.findByText('Joining date changed. Refresh and retry.');
  expect(mocks.prepare).not.toHaveBeenCalled();
});

it('retires a previous proration result when the new date preview has no reduction', async () => {
  editableDate();
  const oldSummary = mocks.summary.mock.results.at(-1)?.value?.currentData ?? {
    ...summary,
    canCollect: false,
    hasPaymentEvidence: false,
    receipts: [],
  };
  mocks.summary.mockReturnValue({
    currentData: {
      ...oldSummary,
      proration: {
        policyName: 'Previous date policy',
        policyVersion: 1,
        joiningDate: '2026-08-01',
        chargeStartDate: '2026-08-01',
        chargeEndDate: '2027-05-31',
        scheduledAmount: 10000,
        admissionReduction: 2000,
        payableAmount: 8000,
        withdrawalCredit: 0,
        excessPaidAmount: 0,
        explanations: [],
      },
    },
    isLoading: false,
    isFetching: false,
    isError: false,
  });
  renderPanel();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Collect Fees' })).toBeEnabled());
  expect(screen.queryByText('Previous date policy · v1')).not.toBeInTheDocument();
});

it('skips financial reads and renders no collection controls without exact Finance view', () => {
  permissions = [{ name: 'Students.Onboarding.Add', isGranted: true }];
  renderPanel();
  expect(mocks.summary).toHaveBeenCalledWith('application-1', { skip: true });
  expect(screen.queryByRole('button', { name: 'Collect Fees' })).not.toBeInTheDocument();
  expect(mocks.prepare).not.toHaveBeenCalled();
});

it('renders Finance proration without Student-side policy inputs', () => {
  mocks.summary.mockReturnValue({
    currentData: {
      ...summary,
      totalAmount: 8000,
      prorationPolicy: {
        policyName: 'Monthly Finance policy',
        policyVersion: 2,
        source: 'FinanceDefault',
      },
      proration: {
        policyName: 'Monthly Finance policy',
        policyVersion: 2,
        joiningDate: '2026-08-01',
        chargeStartDate: '2026-08-01',
        chargeEndDate: '2027-03-31',
        scheduledAmount: 10000,
        admissionReduction: 2000,
        withdrawalCredit: 0,
        payableAmount: 8000,
        excessPaidAmount: 0,
        explanations: ['Eight service months under the saved policy.'],
      },
    },
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: mocks.refetch,
  });
  renderPanel();
  expect(screen.getByText('Monthly Finance policy · v2')).toBeVisible();
  expect(screen.getByText(/Finance default for 2026-2027/)).toBeVisible();
  expect(
    screen.getByText('Joining date reduction', { selector: 'dt' }).nextElementSibling
  ).toHaveTextContent('2,000');
  expect(screen.getByText('Fees after adjustment').nextElementSibling).toHaveTextContent('8,000');
  expect(screen.queryByRole('combobox', { name: /proration/i })).not.toBeInTheDocument();
  expect(mocks.prepare).not.toHaveBeenCalled();
});

it('shows the academic-year default preselected for staff authorized to override policies', () => {
  enablePolicySelection();
  renderPanel();

  expect(screen.getByRole('combobox', { name: 'Proration policy' })).toHaveTextContent(
    'Monthly Default · v1 · Default'
  );
  expect(screen.queryByRole('textbox', { name: /reason/i })).not.toBeInTheDocument();
});

it('displays full charge by default and after selecting the only no-policy option', async () => {
  const current = enablePolicySelection();
  mocks.joiningDate.mockReturnValue({
    currentData: { ...current, defaultProrationPolicyVersionId: null, prorationPolicies: [] },
    isFetching: false,
    isError: false,
    refetch: mocks.refetch,
  });
  renderPanel();
  const policy = screen.getByRole('combobox', { name: 'Proration policy' });
  expect(policy).toHaveTextContent('No policy · Full charge');
  fireEvent.mouseDown(policy);
  fireEvent.click(await screen.findByRole('option', { name: 'No policy · Full charge' }));
  expect(policy).toHaveTextContent('No policy · Full charge');
  await waitFor(() =>
    expect(mocks.previewDate).toHaveBeenLastCalledWith(
      expect.objectContaining({ prorationPolicyVersionId: null }),
      expect.objectContaining({ skip: false })
    )
  );
  expect(mocks.saveDate).not.toHaveBeenCalled();
  expect(mocks.prepare).not.toHaveBeenCalled();
  expect(mocks.collect).not.toHaveBeenCalled();
});

it('returns from a named policy to visible full charge and sends only null to preparation', async () => {
  const current = enablePolicySelection();
  mocks.joiningDate.mockReturnValue({
    currentData: { ...current, defaultProrationPolicyVersionId: null },
    isFetching: false,
    isError: false,
    refetch: mocks.refetch,
  });
  renderPanel();
  const policy = screen.getByRole('combobox', { name: 'Proration policy' });
  fireEvent.mouseDown(policy);
  fireEvent.click(await screen.findByRole('option', { name: /Daily Option · v3/ }));
  expect(policy).toHaveTextContent('Daily Option · v3');
  fireEvent.mouseDown(policy);
  fireEvent.click(await screen.findByRole('option', { name: 'No policy · Full charge' }));
  expect(policy).toHaveTextContent('No policy · Full charge');
  await waitFor(() =>
    expect(mocks.previewDate).toHaveBeenLastCalledWith(
      expect.objectContaining({ prorationPolicyVersionId: null }),
      expect.objectContaining({ skip: false })
    )
  );
  await waitFor(() => expect(screen.getByRole('button', { name: 'Collect Fees' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Collect Fees' }));
  await waitFor(() =>
    expect(mocks.prepare).toHaveBeenCalledWith({
      applicationId: 'application-1',
      variableFeeHeads: [],
      prorationPolicyVersionId: null,
    })
  );
});

it('requires a joining date before collecting fees and keeps deferral available', () => {
  const current = editableDate();
  mocks.joiningDate.mockReturnValue({
    currentData: {
      ...current,
      joiningDate: null,
      canSelectProrationPolicy: true,
      defaultProrationPolicyVersionId: 'policy-default-v1',
      prorationPolicies: [
        {
          policyId: 'policy-default',
          policyVersionId: 'policy-default-v1',
          policyName: 'Monthly Default',
          policyVersion: 1,
          isDefault: true,
        },
      ],
    },
    isFetching: false,
    isError: false,
    refetch: mocks.refetch,
  });

  renderPanel({
    stretch: true,
    footerAction: <button type="button">Collect later in Onboarding</button>,
  });

  const collect = screen.getByRole('button', { name: 'Collect Fees' });
  expect(screen.getByText('Used to calculate fees and any proration.')).toBeVisible();
  expect(collect).toBeDisabled();
  const day = screen.getByRole('spinbutton', { name: 'Day' });
  const month = screen.getByRole('spinbutton', { name: 'Month' });
  fireEvent.blur(day, { relatedTarget: month });
  expect(screen.queryByText('Actual joining date is required.')).not.toBeInTheDocument();
  fireEvent.blur(month);
  expect(screen.getByText('Actual joining date is required.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Collect later in Onboarding' })).toBeEnabled();
  expect(mocks.saveDate).not.toHaveBeenCalled();
  expect(mocks.prepare).not.toHaveBeenCalled();
  expect(screen.queryByRole('combobox', { name: 'Proration policy' })).not.toBeInTheDocument();
});

it.each(['2026-05-31', '2026-06-01'])(
  'explains full fees and hides policy choices for joining date %s',
  async (joiningDate) => {
    const current = enablePolicySelection();
    mocks.joiningDate.mockReturnValue({
      currentData: { ...current, joiningDate, academicYearStartDate: '2026-06-01' },
      isFetching: false,
      isError: false,
      refetch: mocks.refetch,
    });
    mocks.previewDate.mockReturnValue({
      currentData: {
        joiningDate,
        totalAmount: 10000,
        scheduledAmount: 10000,
        reductionAmount: 0,
        proration: null,
        prorationPolicy: null,
        warnings: [],
      },
      isFetching: false,
      isError: false,
    });

    renderPanel();

    expect(screen.queryByRole('combobox', { name: 'Proration policy' })).not.toBeInTheDocument();
    expect(
      await screen.findByText(
        'Full fees apply because the joining date is on or before the school start date.'
      )
    ).toBeVisible();
    expect(
      screen.queryByText(/No active default proration policy is configured/)
    ).not.toBeInTheDocument();
  }
);

it('places joining-date information beside the label and leaves only the calendar in the input', () => {
  editableDate();
  renderPanel();

  const dateField = screen
    .getByRole('group', { name: /actual joining date/i })
    .closest('.MuiFormControl-root');
  const infoButton = screen.getByRole('button', { name: 'About Actual Joining Date' });
  const calendarButton = screen.getByRole('button', { name: /choose date/i });

  expect(dateField).not.toBeNull();
  expect(screen.getByText('Actual Joining Date').parentElement).toContainElement(infoButton);
  expect(dateField).not.toContainElement(infoButton);
  expect(dateField).toContainElement(calendarButton);
});

it('shows the read-only reason beside the joining date without repeating the registration blocker', () => {
  const current = editableDate();
  const lockReason = 'Joining date changes are unavailable at this stage.';
  mocks.joiningDate.mockReturnValue({
    ...mocks.joiningDate.mock.results.at(-1)?.value,
    currentData: { ...current, joiningDate: null, canEdit: false, canPreview: false, lockReason },
  });
  renderPanel({ stretch: true });

  const details = screen.getByRole('region', { name: 'Payment Details' });
  const field = within(details).getByRole('group', { name: 'Actual Joining Date' });
  expect(within(field).getByRole('spinbutton', { name: 'Day' })).toHaveAttribute(
    'aria-readonly',
    'true'
  );
  expect(field).toHaveAccessibleDescription(expect.stringContaining(lockReason));
  expect(
    screen.queryByText(
      'Complete the actual joining date in the registration form before preparing fees.'
    )
  ).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Collect Fees' })).toBeDisabled();
});

it('keeps the date picker available with a fee calculation explanation in Payment', () => {
  editableDate();
  renderPanel({ stretch: true });

  const details = screen.getByRole('region', { name: 'Payment Details' });
  expect(within(details).getByRole('button', { name: /choose date/i })).toBeEnabled();
  expect(within(details).getByText('Used to calculate fees and any proration.')).toBeVisible();
});

it('lets staff jump to a month before choosing the joining day', async () => {
  const current = editableDate();
  mocks.joiningDate.mockReturnValue({
    currentData: { ...current, canPreview: false },
    isFetching: false,
    isError: false,
    refetch: mocks.refetch,
  });
  renderPanel({ stretch: true, autoSaveEarlyDate: true });

  fireEvent.click(screen.getByRole('button', { name: /choose date/i }));
  fireEvent.click(await screen.findByRole('button', { name: 'Choose month' }));
  fireEvent.click(await screen.findByRole('radio', { name: 'July' }));
  expect(await screen.findByRole('grid', { name: 'July 2026' })).toBeVisible();
  expect(mocks.saveDate).not.toHaveBeenCalled();
});

it('auto-saves an explicitly picked early date without saving the default or collecting fees', async () => {
  const current = editableDate();
  mocks.joiningDate.mockReturnValue({
    currentData: {
      ...current,
      joiningDate: null,
      canPreview: false,
      academicYearEndDate: '2099-05-31',
    },
    isFetching: false,
    isError: false,
    refetch: mocks.refetch,
  });
  mocks.summary.mockReturnValue({
    currentData: { ...summary, canCollect: true },
    isFetching: false,
    isError: false,
  });
  mocks.saveDateUnwrap.mockImplementationOnce(async () => ({
    ...current,
    joiningDate: mocks.saveDate.mock.calls.at(-1)?.[0].joiningDate,
  }));
  renderPanel({ stretch: true, defaultJoiningDateToToday: true, autoSaveEarlyDate: true });

  expect(screen.queryByRole('button', { name: 'Save Joining Date' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Collect Fees' })).toBeDisabled();
  expect(screen.queryByRole('combobox', { name: 'Proration policy' })).not.toBeInTheDocument();
  expect(mocks.saveDate).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: /choose date/i }));
  fireEvent.click(await screen.findByRole('gridcell', { name: '15' }));
  await waitFor(() => expect(mocks.saveDate).toHaveBeenCalledOnce());
  expect(mocks.saveDate.mock.lastCall?.[0].joiningDate).toMatch(/-15$/);
  expect(mocks.prepare).not.toHaveBeenCalled();
});

it('saves only an edited date before Onboarding deferral', async () => {
  const current = editableDate();
  const saveBeforeDeferral = createRef<() => Promise<void>>();
  mocks.joiningDate.mockReturnValue({
    currentData: { ...current, joiningDate: null, academicYearEndDate: '2099-05-31' },
    isFetching: false,
    isError: false,
    refetch: mocks.refetch,
  });
  mocks.saveDateUnwrap.mockImplementationOnce(async () => ({
    ...current,
    joiningDate: mocks.saveDate.mock.calls.at(-1)?.[0].joiningDate,
  }));
  renderPanel({
    stretch: true,
    defaultJoiningDateToToday: true,
    saveJoiningDateBeforeDeferralRef: saveBeforeDeferral,
  });
  await act(async () => saveBeforeDeferral.current!());
  expect(mocks.saveDate).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: /choose date/i }));
  fireEvent.click(await screen.findByRole('gridcell', { name: '16' }));
  if (screen.queryByRole('button', { name: 'OK' }))
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
  expect(mocks.saveDate).not.toHaveBeenCalled();
  await act(async () => saveBeforeDeferral.current!());
  expect(mocks.saveDate).toHaveBeenCalledOnce();
  expect(mocks.saveDate.mock.lastCall?.[0].joiningDate).toMatch(/-16$/);
  expect(mocks.prepare).not.toHaveBeenCalled();
});

it('auto-saves a keyboard-edited early date when focus leaves the date field', async () => {
  const current = editableDate();
  mocks.joiningDate.mockReturnValue({
    currentData: { ...current, canPreview: false },
    isFetching: false,
    isError: false,
    refetch: mocks.refetch,
  });
  mocks.saveDateUnwrap.mockResolvedValueOnce({ joiningDate: '2026-06-03' });
  renderPanel({ stretch: true, autoSaveEarlyDate: true });
  const day = screen.getByRole('spinbutton', { name: 'Day' });
  const month = screen.getByRole('spinbutton', { name: 'Month' });
  fireEvent.focus(day);
  fireEvent.keyDown(day, { key: 'ArrowUp' });
  fireEvent.blur(day, { relatedTarget: month });
  expect(mocks.saveDate).not.toHaveBeenCalled();

  fireEvent.blur(month);
  await waitFor(() =>
    expect(mocks.saveDate).toHaveBeenCalledWith(
      expect.objectContaining({ joiningDate: '2026-06-03' })
    )
  );
  expect(mocks.prepare).not.toHaveBeenCalled();
});

it.each([false, true])(
  'opens Fee Collection heading help in either layout (%s)',
  async (stretch) => {
    renderPanel({ stretch });
    fireEvent.click(screen.getByRole('button', { name: 'Fee Collection Information' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Partial payments are allowed.');
  }
);

it('previews a chosen policy and prepares fees without a reason field', async () => {
  enablePolicySelection();
  renderPanel();

  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Proration policy' }));
  fireEvent.click(await screen.findByRole('option', { name: /Daily Option · v3/ }));

  await waitFor(() =>
    expect(mocks.previewDate).toHaveBeenLastCalledWith(
      expect.objectContaining({ prorationPolicyVersionId: 'policy-daily-v3' }),
      expect.objectContaining({ skip: false })
    )
  );
  await waitFor(() => expect(screen.getByRole('button', { name: 'Collect Fees' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Collect Fees' }));

  await waitFor(() =>
    expect(mocks.prepare).toHaveBeenCalledWith({
      applicationId: 'application-1',
      variableFeeHeads: [],
      prorationPolicyVersionId: 'policy-daily-v3',
    })
  );
});

it('does not expose the policy selector without the Finance override permission', () => {
  permissions = permissions.filter(
    ({ name }) => name !== ADMISSION_FEE_COLLECTION_PERMISSIONS.overridePolicies
  );
  const current = editableDate();
  mocks.joiningDate.mockReturnValue({
    currentData: {
      ...current,
      canSelectProrationPolicy: true,
      defaultProrationPolicyVersionId: 'policy-default-v1',
      prorationPolicies: [
        {
          policyId: 'policy-default',
          policyVersionId: 'policy-default-v1',
          policyName: 'Monthly Default',
          policyVersion: 1,
          isDefault: true,
        },
      ],
    },
    isFetching: false,
    isError: false,
    refetch: mocks.refetch,
  });

  renderPanel();

  expect(screen.queryByRole('combobox', { name: 'Proration policy' })).not.toBeInTheDocument();
});

it('shows the academic-year default when it applies no joining-date reduction', () => {
  mocks.summary.mockReturnValue({
    currentData: {
      ...summary,
      prorationPolicy: {
        policyName: 'Monthly Finance policy',
        policyVersion: 2,
        source: 'FinanceDefault',
      },
      proration: null,
    },
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: mocks.refetch,
  });

  renderPanel();

  expect(screen.getByText('Finance default')).toBeVisible();
  expect(screen.getByText('Monthly Finance policy · v2')).toBeVisible();
  expect(screen.getByText(/No joining-date reduction applies/)).toBeVisible();
  expect(screen.queryByRole('combobox', { name: /proration/i })).not.toBeInTheDocument();
});

it('explains full-charge treatment when no academic-year default is configured', () => {
  mocks.joiningDate.mockReturnValue({
    currentData: {
      joiningDate: '2026-06-02',
      academicYearStartDate: '2026-06-01',
      isLocked: true,
      canEdit: false,
      canPreview: false,
    },
    isFetching: false,
    isError: false,
  });
  mocks.summary.mockReturnValue({
    currentData: { ...summary, proration: null, prorationPolicy: null },
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: mocks.refetch,
  });

  renderPanel();

  expect(screen.getByText(/No active default proration policy is configured/)).toBeVisible();
  expect(screen.getByText(/existing full-charge treatment/)).toBeVisible();
});

it.each(['summary', 'selection'])(
  'shows collection-shaped skeletons during %s refresh and restores the action afterwards',
  (source) => {
    const refreshed = {
      currentData: summary,
      isLoading: false,
      isFetching: source === 'summary',
      isError: false,
      refetch: mocks.refetch,
    };
    mocks.summary.mockReturnValue(refreshed);
    const view = renderPanel({ refreshing: source === 'selection' });
    expect(screen.getByRole('button', { name: 'Collect Fees' })).toBeDisabled();
    expect(screen.getByRole('status', { name: 'Refreshing Fee Collection' })).toBeVisible();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.getByText('Fee balance').nextElementSibling).not.toBeVisible();
    expect(screen.getByText('FEE-0001')).not.toBeVisible();
    expect(mocks.prepare).not.toHaveBeenCalled();
    mocks.summary.mockReturnValue({ ...refreshed, isFetching: false });
    view.rerender(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <AdmissionFeeCollectionPanel applicationId="application-1" />
      </ThemeProvider>
    );
    expect(screen.getByRole('button', { name: 'Collect Fees' })).toBeEnabled();
    expect(
      screen.queryByRole('status', { name: 'Refreshing Fee Collection' })
    ).not.toBeInTheDocument();
    expect(screen.getByText('Fee balance').nextElementSibling).toHaveTextContent('6,000');
    expect(screen.getByText('FEE-0001')).toBeVisible();
  }
);

it('does not flash a completed-empty payment state while initial data or cached empty data refreshes', () => {
  const pending = {
    currentData: undefined,
    isLoading: true,
    isFetching: true,
    isError: false,
    refetch: mocks.refetch,
  };
  mocks.summary.mockReturnValue(pending);
  const view = renderPanel({ stretch: true });
  expect(screen.getByRole('status', { name: 'Loading Fee Collection' })).toBeVisible();
  expect(screen.queryByText('No payments recorded yet.')).not.toBeInTheDocument();
  expect(screen.queryByText('₹0')).not.toBeInTheDocument();
  mocks.summary.mockReturnValue({
    ...pending,
    currentData: { ...summary, hasPaymentEvidence: false, receipts: [] },
    isLoading: false,
  });
  view.rerender(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AdmissionFeeCollectionPanel applicationId="application-1" stretch />
    </ThemeProvider>
  );
  expect(screen.getByRole('status', { name: 'Refreshing Fee Collection' })).toBeVisible();
  expect(screen.getByText('No payments recorded yet.')).not.toBeVisible();
  expect(screen.getByRole('button', { name: 'Collect Fees' })).toBeDisabled();
  expect(mocks.prepare).not.toHaveBeenCalled();
});

it('uses server balances and separates unverified money instead of deriving total minus paid', () => {
  renderPanel();
  expect(screen.getByText('Fee balance').nextElementSibling).toHaveTextContent('6,000');
  expect(screen.getByText('Confirmed payments').nextElementSibling).toHaveTextContent('4,000');
  expect(screen.getByText('Full-year fees').nextElementSibling).toHaveTextContent('12,000');
  expect(screen.getByText('Fee balance')).toBeInTheDocument();
  expect(
    screen.getByText('Charges and late fees are shown separately in the collection form.')
  ).toBeInTheDocument();
  expect(screen.getByText(/is awaiting Finance verification/)).toHaveTextContent('2,000');
  expect(mocks.prepare).not.toHaveBeenCalled();
});

it('shows the full-year and adjusted Finance totals above the joining date controls', async () => {
  const date = editableDate();
  mocks.previewDate.mockReturnValue({
    currentData: {
      joiningDate: date.joiningDate,
      scheduledAmount: 12000,
      reductionAmount: 2027,
      totalAmount: 9973,
      proration: null,
      warnings: [],
    },
    isFetching: false,
    isError: false,
  });
  renderPanel({ stretch: true });

  const totals = screen.getByRole('region', { name: 'Payment Summary' });
  await waitFor(() =>
    expect(within(totals).getByText('Full-year fees').nextElementSibling).toHaveTextContent(
      '12,000'
    )
  );
  expect(within(totals).getByText('2026-2027 · Joining date preview')).toBeVisible();
  expect(
    within(totals).getByText('Joining date reduction').nextElementSibling
  ).toHaveTextContent('2,027');
  expect(
    within(totals).getByText('Fees after adjustment').nextElementSibling
  ).toHaveTextContent('9,973');
  expect(within(totals).getByText('Fee balance').nextElementSibling).toHaveTextContent('9,973');
  expect(
    totals.compareDocumentPosition(screen.getByRole('region', { name: 'Payment Details' }))
  ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(mocks.prepare).not.toHaveBeenCalled();
});

it('shows the Finance breakdown when fee-head totals are available', () => {
  mocks.summary.mockReturnValue({
    currentData: {
      ...summary,
      feeHeads: [
        {
          feeHeadId: 'tuition',
          feeHeadName: 'Tuition',
          totalAmount: 12000,
          paidAmount: 4000,
          outstandingAmount: 6000,
          status: 'pendingVerification',
        },
      ],
    },
    isFetching: false,
  });
  renderPanel({ stretch: true });

  fireEvent.click(screen.getByRole('button', { name: 'Expand Fee Breakdown' }));
  const breakdown = screen.getByRole('region', { name: 'Collapse Fee Breakdown' });
  expect(within(breakdown).getByText('Tuition').nextElementSibling).toHaveTextContent('12,000');
  expect(within(breakdown).getByText('Confirmed ₹4,000 · Balance ₹6,000')).toBeVisible();
});

it.each([false, true])(
  'shows settled fees and receipts without a collection action (workspace=%s)',
  (stretch) => {
    mocks.summary.mockReturnValue({
      currentData: {
        ...summary,
        isSettled: true,
        canCollect: false,
        outstandingAmount: 0,
        confirmedPaidAmount: 12000,
        pendingVerificationAmount: 0,
      },
      isFetching: false,
    });
    renderPanel({ stretch });
    expect(screen.getByText('Settled')).toBeVisible();
    expect(screen.getByText('Fee balance').nextElementSibling).toHaveTextContent('₹0');
    expect(screen.getByLabelText('Fee receipts')).toHaveTextContent('FEE-0001');
    expect(screen.queryByRole('button', { name: 'Collect Fees' })).not.toBeInTheDocument();
    expect(screen.queryByText('Collection form')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Charges and late fees are shown separately in the collection form.')
    ).not.toBeInTheDocument();
    expect(mocks.prepare).not.toHaveBeenCalled();
    expect(mocks.collect).not.toHaveBeenCalled();
  }
);

it('keeps collection available when Finance reports unsettled charges despite zero fee principal', () => {
  mocks.summary.mockReturnValue({
    currentData: {
      ...summary,
      isSettled: false,
      outstandingAmount: 0,
      pendingVerificationAmount: 0,
    },
    isFetching: false,
  });
  renderPanel();
  expect(screen.getByRole('button', { name: 'Collect Fees' })).toBeEnabled();
  expect(screen.queryByText('Settled')).not.toBeInTheDocument();
});

it('confirms a Finance-verified zero fee structure without opening or creating a payment', async () => {
  const zero = {
    ...summary,
    totalAmount: 0,
    outstandingAmount: 0,
    confirmedPaidAmount: 0,
    pendingVerificationAmount: 0,
    hasPaymentEvidence: false,
    receipts: [],
  };
  mocks.summary.mockReturnValue({ currentData: zero, isFetching: false, refetch: mocks.refetch });
  mocks.prepareUnwrap.mockResolvedValue({
    ...zero,
    accountId: 'prepared-account',
    isSettled: true,
  });
  const onOpenChange = vi.fn();
  renderPanel({ onOpenChange });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm No Payment Due' }));
  await waitFor(() => expect(mocks.refetch).toHaveBeenCalledOnce());
  expect(onOpenChange).toHaveBeenLastCalledWith(false);
  expect(screen.queryByText('Collection form')).not.toBeInTheDocument();
  expect(mocks.collect).not.toHaveBeenCalled();
});

it('keeps unknown balances distinct from zero and preserves collection prerequisites in the workspace', () => {
  mocks.joiningDate.mockReturnValue({
    currentData: { joiningDate: null, canEdit: false, canPreview: false },
    isLoading: false,
    isFetching: false,
    isError: false,
  });
  mocks.summary.mockReturnValue({
    currentData: {
      ...summary,
      totalAmount: null,
      outstandingAmount: null,
      confirmedPaidAmount: 0,
      pendingVerificationAmount: 0,
      canCollect: false,
      blocker: 'Confirm a published fee structure before collecting fees.',
      hasPaymentEvidence: false,
      receipts: [],
    },
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: mocks.refetch,
  });
  renderPanel({
    stretch: true,
    footerAction: <button type="button">Collect later in Onboarding</button>,
  });
  expect(screen.getByRole('group', { name: 'Actual Joining Date' })).toBeVisible();
  expect(screen.getAllByText('Not calculated')).toHaveLength(2);
  expect(screen.getByRole('region', { name: 'Payment Details' })).toBeVisible();
  expect(screen.getByRole('region', { name: 'Payment Summary' })).toBeVisible();
  expect(screen.getByRole('region', { name: 'Payment History' })).toBeVisible();
  expect(screen.getByText('Confirmed payments').nextElementSibling).toHaveTextContent('₹0');
  expect(screen.getByRole('heading', { name: 'Fee Collection' })).toBeVisible();
  expect(screen.getByText('No payments recorded yet.')).toBeVisible();
  expect(
    screen.queryByText('Confirm a published fee structure before collecting fees.')
  ).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Collect Fees' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Collect later in Onboarding' })).toBeEnabled();
  expect(mocks.prepare).not.toHaveBeenCalled();
});

it('discloses Payment Summary and Payment History independently with the keyboard', async () => {
  const user = userEvent.setup();
  renderPanel({ stretch: true });

  const summaryToggle = screen.getByRole('button', { name: 'Collapse Payment Summary' });
  const historyToggle = screen.getByRole('button', { name: 'Collapse Payment History' });
  expect(summaryToggle).toHaveAttribute('aria-expanded', 'true');
  expect(historyToggle).toHaveAttribute('aria-expanded', 'true');

  summaryToggle.focus();
  await user.keyboard('{Enter}');
  expect(summaryToggle).toHaveAccessibleName('Expand Payment Summary');
  expect(summaryToggle).toHaveFocus();
  await waitFor(() => expect(screen.getByText('Full-year fees')).not.toBeVisible());
  expect(screen.getByText('FEE-0001')).toBeVisible();

  historyToggle.focus();
  await user.keyboard(' ');
  await waitFor(() => expect(screen.getByText('FEE-0001')).not.toBeVisible());
  expect(screen.getByRole('group', { name: 'Actual Joining Date' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Collect Fees' })).toBeVisible();

  await user.click(summaryToggle);
  expect(screen.getByText('Full-year fees')).toBeVisible();
  expect(historyToggle).toHaveAttribute('aria-expanded', 'false');
});

it.each(['loading', 'error'])(
  'retains the independent deferral action while collection is %s',
  (status) => {
    mocks.summary.mockReturnValue({
      currentData: undefined,
      isLoading: status === 'loading',
      isFetching: status === 'loading',
      isError: status === 'error',
      refetch: mocks.refetch,
    });
    renderPanel({
      stretch: true,
      footerAction: <button type="button">Collect later in Onboarding</button>,
    });
    expect(screen.getByRole('button', { name: 'Collect later in Onboarding' })).toBeEnabled();
    if (status === 'error') {
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
      expect(mocks.refetch).toHaveBeenCalledOnce();
    }
    expect(mocks.prepare).not.toHaveBeenCalled();
  }
);

it('preserves an open Finance form while blocking a new payment when parent fee details become unavailable', async () => {
  const view = renderPanel();
  fireEvent.click(screen.getByRole('button', { name: 'Collect Fees' }));
  await screen.findByText('Collection form');
  const mountedForm = screen.getByText('Collection form');
  view.rerender(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AdmissionFeeCollectionPanel applicationId="application-1" disabled />
    </ThemeProvider>
  );
  expect(screen.getByText('Collection form')).toBe(mountedForm);
  const props = mocks.formProps.mock.calls.at(-1)![0];
  await expect(
    props.collectionAdapter.collect({ idempotencyKey: 'preserved-key' })
  ).rejects.toMatchObject({
    status: 409,
    data: { detail: 'Fee details must be refreshed before recording another payment.' },
  });
  expect(mocks.collect).not.toHaveBeenCalled();
});

it('keeps the parent interaction lock when the open callback changes identity', async () => {
  const first = vi.fn();
  const latest = vi.fn();
  const view = renderPanel({ onOpenChange: first });
  fireEvent.click(screen.getByRole('button', { name: 'Collect Fees' }));
  await screen.findByText('Collection form');
  expect(first).toHaveBeenLastCalledWith(true);
  view.rerender(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AdmissionFeeCollectionPanel applicationId="application-1" onOpenChange={latest} />
    </ThemeProvider>
  );
  expect(first).not.toHaveBeenCalledWith(false);
  expect(latest).not.toHaveBeenCalledWith(false);
  view.unmount();
  expect(latest).toHaveBeenLastCalledWith(false);
});

it.each(['parent', 'settled'])(
  'allows only the previously submitted key to retry while %s blocks new payments',
  async (blocker) => {
    const view = renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Collect Fees' }));
    await screen.findByText('Collection form');
    const input = {
      academicYearId: 'application-year',
      idempotencyKey: 'existing-payment',
      dueFeePayments: [],
      chargePayments: [],
      payments: [],
    };
    await mocks.formProps.mock.lastCall![0].collectionAdapter.collect(input);
    if (blocker === 'settled') {
      mocks.summary.mockReturnValue({
        currentData: { ...summary, isSettled: true, canCollect: false, outstandingAmount: 0 },
        isFetching: false,
      });
    }
    view.rerender(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <AdmissionFeeCollectionPanel
          applicationId="application-1"
          disabled={blocker === 'parent'}
        />
      </ThemeProvider>
    );
    const adapter = mocks.formProps.mock.lastCall![0].collectionAdapter;
    await expect(adapter.collect(input)).resolves.toEqual({ id: 'transaction-1' });
    await expect(
      adapter.collect({ ...input, idempotencyKey: 'new-payment' })
    ).rejects.toMatchObject({
      status: 409,
    });
    expect(mocks.collect).toHaveBeenCalledTimes(2);
  }
);

it('gives view-only staff a clear disabled action and omits protected receipt references', () => {
  permissions = [{ name: ADMISSION_FEE_COLLECTION_PERMISSIONS.view, isGranted: true }];
  renderPanel();
  expect(screen.getByRole('button', { name: 'Collect Fees' })).toBeDisabled();
  expect(screen.getByText(/authorized fee collection user/)).toBeVisible();
  expect(screen.queryByText('FEE-0001')).not.toBeInTheDocument();
});

it('prepares only on explicit open, prevents repeated prepare clicks and passes real academic context without fake Student', async () => {
  const onOpenChange = vi.fn();
  renderPanel({ onOpenChange });
  const button = screen.getByRole('button', { name: 'Collect Fees' });
  fireEvent.click(button);
  fireEvent.click(button);
  await screen.findByRole('dialog', { name: 'Collect Fees · Kabir Shah' });
  expect(mocks.prepare).toHaveBeenCalledExactlyOnceWith({
    applicationId: 'application-1',
    variableFeeHeads: [],
  });
  expect(mocks.form).toHaveBeenLastCalledWith('application-1', {
    skip: false,
    refetchOnMountOrArgChange: true,
  });
  expect(mocks.formProps.mock.lastCall?.[0]).toMatchObject({
    student: null,
    academicYear: summary.academicYear,
  });
  expect(onOpenChange).toHaveBeenCalledWith(true);
  fireEvent.click(screen.getByRole('button', { name: 'Complete payment' }));
  await waitFor(() =>
    expect(mocks.collect).toHaveBeenCalledWith({
      applicationId: 'application-1',
      input: {
        academicYearId: 'application-year',
        idempotencyKey: 'stable-retry-key',
        dueFeePayments: [],
        chargePayments: [],
        payments: [],
      },
    })
  );
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
});

it('preserves the collection entry point after prepare fails and allows a safe retry', async () => {
  mocks.prepareUnwrap.mockRejectedValueOnce({
    data: { detail: 'Fee configuration is incomplete.' },
  });
  const onOpenChange = vi.fn();
  renderPanel({ onOpenChange });
  fireEvent.click(screen.getByRole('button', { name: 'Collect Fees' }));
  await screen.findByText('Fee configuration is incomplete.');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(onOpenChange).toHaveBeenLastCalledWith(false);
  fireEvent.click(screen.getByRole('button', { name: 'Collect Fees' }));
  await screen.findByRole('dialog');
  expect(mocks.prepare).toHaveBeenCalledTimes(2);
});

it('prevents collection from stale error data and offers refresh', () => {
  mocks.summary.mockReturnValue({ currentData: summary, isError: true, refetch: mocks.refetch });
  renderPanel();
  expect(screen.getByRole('button', { name: 'Collect Fees' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(mocks.refetch).toHaveBeenCalledOnce();
});

it('keeps the modal close action unavailable while the reused Finance form is saving', async () => {
  renderPanel();
  fireEvent.click(screen.getByRole('button', { name: 'Collect Fees' }));
  await screen.findByRole('dialog');
  fireEvent.click(screen.getByRole('button', { name: 'Start saving' }));
  expect(screen.getByRole('button', { name: /Close/i })).toBeDisabled();
});

it.each([null, 'existing-unspent-account'])(
  'asks for configured variable fees before preparation even with account %s',
  async (accountId) => {
    mocks.summary.mockReturnValue({
      currentData: {
        ...summary,
        accountId,
        variableFeeHeads: [
          {
            feeHeadId: 'transport',
            feeHeadName: 'Transport',
            included: true,
            isVariable: true,
            isOptional: true,
            isOneTime: false,
            configuredAmount: null,
            effectiveAmount: null,
            amountBasis: 'Term coverage',
            obligation: 0,
            verification: 'Required',
          },
        ],
      },
      refetch: mocks.refetch,
    });
    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Collect Fees' }));
    await screen.findByRole('dialog', { name: 'Set Variable Fee Amounts · Kabir Shah' });
    expect(mocks.prepare).not.toHaveBeenCalled();
    const description =
      'Enter amounts for the variable fee heads configured in Finance. Finance calculates the installments before collection.';
    expect(screen.queryByText(description)).not.toBeInTheDocument();
    const dialogHelp = screen.getByRole('button', {
      name: 'Set Variable Fee Amounts · Kabir Shah information',
    });
    // CustomTooltip has a 150ms leave delay and an 800ms fade. Advance its real
    // timers explicitly instead of racing Testing Library's default 1000ms wait.
    vi.useFakeTimers();
    try {
      act(() => dialogHelp.focus());
      await act(() => vi.advanceTimersByTimeAsync(1000));
      expect(screen.getByRole('tooltip')).toHaveTextContent(description);
      act(() => dialogHelp.blur());
      await act(() => vi.advanceTimersByTimeAsync(150));
      await act(() => vi.advanceTimersByTimeAsync(800));
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
      const amountHelp = screen.getByRole('button', { name: 'About Transport amount' });
      act(() => amountHelp.focus());
      await act(() => vi.advanceTimersByTimeAsync(1000));
      expect(screen.getByRole('tooltip')).toHaveTextContent(
        'Full coverage amount; installments follow the Finance payment term.'
      );
      act(() => amountHelp.blur());
      await act(() => vi.advanceTimersByTimeAsync(150));
      await act(() => vi.advanceTimersByTimeAsync(800));
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
    fireEvent.click(screen.getByRole('button', { name: 'Continue to collection' }));
    expect(await screen.findByText('Enter the total fee for this Fee Head.')).toBeVisible();
    expect(mocks.prepare).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox', { name: /Transport total for term coverage/ }), {
      target: { value: '1250.75' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Continue to collection' }));
    await screen.findByRole('dialog', { name: 'Collect Fees · Kabir Shah' });
    expect(mocks.prepare).toHaveBeenCalledWith({
      applicationId: 'application-1',
      variableFeeHeads: [{ feeHeadId: 'transport', amount: 1250.75, zeroAmountReason: undefined }],
    });
  }
);

it('waits for the exact variable amount preview before confirming date and preparing fees', async () => {
  editableDate();
  mocks.summary.mockReturnValue({
    currentData: {
      ...summary,
      hasPaymentEvidence: false,
      receipts: [],
      canCollect: false,
      variableFeeHeads: [
        {
          feeHeadId: 'transport',
          feeHeadName: 'Transport',
          included: true,
          isVariable: true,
          isOptional: true,
          isOneTime: false,
          configuredAmount: null,
          effectiveAmount: null,
          amountBasis: 'Term coverage',
          obligation: 0,
          verification: 'Required',
        },
      ],
    },
    isFetching: false,
    isError: false,
  });
  renderPanel();
  fireEvent.click(screen.getByRole('button', { name: 'Collect Fees' }));
  await screen.findByRole('dialog', { name: 'Set Variable Fee Amounts · Kabir Shah' });
  const next = screen.getByRole('button', { name: 'Continue to collection' });
  expect(next).toBeDisabled();
  fireEvent.change(screen.getByRole('textbox', { name: /Transport total for term coverage/ }), {
    target: { value: '1250.75' },
  });
  expect(next).toBeDisabled();
  await waitFor(() => expect(next).toBeEnabled());
  expect(mocks.previewDate).toHaveBeenCalledWith(
    {
      applicationId: 'application-1',
      joiningDate: '2026-06-02',
      variableFeeHeads: [{ feeHeadId: 'transport', amount: 1250.75, zeroAmountReason: undefined }],
    },
    { skip: false }
  );
  expect(mocks.prepare).not.toHaveBeenCalled();
  fireEvent.click(next);
  await waitFor(() => expect(mocks.prepare).toHaveBeenCalledOnce());
  expect(mocks.saveDate).toHaveBeenCalledOnce();
});
