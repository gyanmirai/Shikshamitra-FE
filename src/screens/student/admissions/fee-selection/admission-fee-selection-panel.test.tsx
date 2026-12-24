import type {
  AdmissionFeeSelection,
  AdmissionFeeStructureCandidate,
} from 'src/redux/student/admissions/admission-fee-selection-types';

import dayjs from 'dayjs';
import { api } from 'src/redux/service';
import { useState, useCallback } from 'react';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { financeModuleType } from 'src/redux/tagTypes';
import { formatNumber } from 'src/utils/formate_number';
import { defaultSettings } from 'src/components/settings';
import { vi, it, expect, describe, beforeEach } from 'vitest';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { FormBusyRegion } from 'src/components/form-busy-region';
import { expectStudentErrorToast } from 'src/test/student-toast-test-fixture';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import AdmissionFeeSelectionPanel from './admission-fee-selection-panel';
import { AdmissionPaymentDraftProvider } from './admission-payment-drafts';
import { ADMISSION_FEE_COLLECTION_PERMISSIONS } from './admission-fee-collection-permissions';

import type { ApplicationStageReadiness } from '../application-detail/application-stage-readiness';

const mocks = vi.hoisted(() => ({
  read: vi.fn(),
  candidates: vi.fn(),
  save: vi.fn(),
  confirm: vi.fn(),
  refetch: vi.fn(),
  unwrap: vi.fn(),
  confirmationUnwrap: vi.fn(),
  dispatch: vi.fn(),
  draftRead: vi.fn(),
  draftPreview: vi.fn(),
  saveDate: vi.fn(),
  collectionDraft: vi.fn(),
}));
let permissions: { name: string; isGranted: boolean }[] = [];
vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden /> }));
vi.mock('src/components/custom-date-range-picker', () => ({
  CustomDateRangePicker: ({ label, value, maxDate, disabled, readOnly, onChange }: any) => (
    <input
      aria-label={label}
      disabled={disabled}
      readOnly={readOnly}
      data-max={maxDate?.format('YYYY-MM-DD')}
      value={value.map((date: any) => date?.format('YYYY-MM-DD') ?? '').join(' to ')}
      onChange={(event) => onChange(event.target.value.split(' to ').map((date) => dayjs(date)))}
    />
  ),
}));
vi.mock('react-redux', () => ({
  useSelector: (selector: (state: unknown) => unknown) =>
    selector({
      auth: { permissions, user: { sub: 'staff-1', tenantid: 'tenant-1' } },
      confirmPopup: { isChanges: false },
    }),
  useDispatch: () => mocks.dispatch,
}));
vi.mock('./admission-fee-collection-panel', () => ({
  default: ({
    disabled,
    onOpenChange,
    footerAction,
    initialDraft,
  }: {
    disabled: boolean;
    onOpenChange: (open: boolean) => void;
    footerAction?: React.ReactNode;
    initialDraft?: unknown;
  }) => {
    if (initialDraft) mocks.collectionDraft(initialDraft);
    return (
      <>
        <button type="button" disabled={disabled} onClick={() => onOpenChange(true)}>
          Test collection dialog
        </button>
        {footerAction}
      </>
    );
  },
}));
vi.mock('src/redux/student/admissions/admission-joining-date-api', () => ({
  useGetAdmissionJoiningDateQuery: mocks.draftRead,
  usePreviewAdmissionJoiningDateQuery: mocks.draftPreview,
  useSaveAdmissionJoiningDateMutation: () => [mocks.saveDate, { isLoading: false }],
}));
vi.mock('src/redux/student/admissions/admission-fee-selection-api', () => ({
  useGetAdmissionFeeSelectionQuery: mocks.read,
  useGetAdmissionFeeSelectionCandidatesQuery: mocks.candidates,
  useSaveAdmissionFeeSelectionMutation: () => [mocks.save, { isLoading: false }],
  useConfirmAdmissionFeeSelectionOnboardingMutation: () => [mocks.confirm, { isLoading: false }],
}));

const candidate: AdmissionFeeStructureCandidate = {
  structureId: 'structure-1',
  structureName: 'Class one fees',
  revisionNumber: 2,
  academicYearId: 'year-1',
  standardId: 'class-1',
  heads: [
    {
      feeHeadId: 'tuition',
      feeHeadName: 'Tuition',
      configuredAmount: 12000,
      isOptional: false,
      isOneTime: false,
      paymentTermId: 'term',
      paymentTermVersionId: 'version',
    },
    {
      feeHeadId: 'bus',
      feeHeadName: 'Transport',
      configuredAmount: 3000,
      isOptional: true,
      isOneTime: false,
      paymentTermId: 'term',
      paymentTermVersionId: 'version',
    },
  ],
};
const base: AdmissionFeeSelection = {
  applicationId: 'application-1',
  concurrencyStamp: 'stamp-1',
  ownerStageId: 'payment',
  ownerStageName: 'Payment',
  ownerStageType: 4,
  currentStageId: 'payment',
  currency: 'INR',
  available: true,
  isRequired: false,
  isLocked: false,
  hasRecordedFeePayment: false,
  paymentCompletion: {
    canComplete: false,
    canDeferCollection: true,
    status: 'collectionPending',
    blocker: null,
  },
  canEdit: true,
  canConfirmOnboarding: false,
  onboardingConfirmed: false,
  onboardingBlocker: null,
  selection: null,
};
const selected: AdmissionFeeSelection = {
  ...base,
  hasRecordedFeePayment: true,
  paymentCompletion: {
    canComplete: true,
    canDeferCollection: true,
    status: 'partiallyPaid',
    blocker: null,
  },
  selection: {
    ...candidate,
    heads: [candidate.heads[0]],
    currency: 'INR',
    savedBy: 'staff',
    savedAt: '2026-09-30T08:00:00Z',
    onboardingConfirmedAt: null,
  },
};
const setRead = (state: AdmissionFeeSelection | undefined, extra = {}) =>
  mocks.read.mockReturnValue({
    currentData: state,
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: mocks.refetch,
    ...extra,
  });
const renderPanel = (
  props: Partial<React.ComponentProps<typeof AdmissionFeeSelectionPanel>> = {}
) =>
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AdmissionFeeSelectionPanel applicationId="application-1" {...props} />
    </ThemeProvider>
  );

function FeeSelectionWorkspace() {
  const [readiness, setReadiness] = useState<ApplicationStageReadiness>();
  const onReadinessChange = useCallback(
    (next: ApplicationStageReadiness) => setReadiness(next),
    []
  );

  return (
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <FormBusyRegion busy={Boolean(readiness?.busy)} label="Updating application…">
        <AdmissionFeeSelectionPanel
          applicationId="application-1"
          completionStageId="payment"
          onReadinessChange={onReadinessChange}
        />
      </FormBusyRegion>
      <button type="button" disabled={!readiness?.canComplete || readiness.busy}>
        Continue admission
      </button>
    </ThemeProvider>
  );
}

describe('AdmissionFeeSelectionPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    permissions = [
      'Students.Admissions.Applications.View',
      'Students.Admissions.Applications.Add',
      'Students.Onboarding.Add',
      ADMISSION_FEE_COLLECTION_PERMISSIONS.view,
    ].map((name) => ({ name, isGranted: true }));
    setRead(base);
    mocks.candidates.mockReturnValue({
      currentData: [candidate],
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: mocks.refetch,
    });
    mocks.save.mockReturnValue({ unwrap: mocks.unwrap });
    mocks.unwrap.mockResolvedValue(selected);
    mocks.confirm.mockReturnValue({ unwrap: mocks.confirmationUnwrap });
    mocks.confirmationUnwrap.mockResolvedValue(selected);
    mocks.draftRead.mockReturnValue({ refetch: mocks.refetch });
    mocks.draftPreview.mockReturnValue({ refetch: mocks.refetch });
  });

  it('uses the Finance assignment fields before confirming and carries a monthly amount to collection as a draft', async () => {
    permissions.push(
      { name: ADMISSION_FEE_COLLECTION_PERMISSIONS.collect, isGranted: true },
      { name: ADMISSION_FEE_COLLECTION_PERMISSIONS.overridePolicies, isGranted: true }
    );
    const head = {
      ...candidate.heads[0],
      configuredAmount: null,
      effectiveAmount: null,
      isVariable: true,
      included: true,
      supportsMonthlyRate: true,
      amountBasis: 'CoverageTotal',
    };
    mocks.draftRead.mockReturnValue({
      currentData: {
        canEdit: true,
        canPreview: true,
        canSelectProrationPolicy: true,
        defaultProrationPolicyVersionId: 'standard-v1',
        prorationPolicies: [
          {
            policyVersionId: 'standard-v1',
            policyName: 'General Policy',
            policyVersion: 1,
            isDefault: true,
          },
        ],
        joiningDate: '2026-07-01',
        concurrencyStamp: 'stamp-1',
        academicYearStartDate: '2026-06-01',
        academicYearEndDate: '2027-05-31',
        assignmentEditor: {
          structure: {
            id: candidate.structureId,
            academicYearId: candidate.academicYearId,
            revisionNumber: 2,
            boardStartDate: '2026-06-01',
            boardEndDate: '2027-04-30',
            heads: [
              head,
              {
                ...head,
                ...candidate.heads[1],
                effectiveAmount: 3000,
                included: false,
                isVariable: false,
              },
              {
                ...head,
                feeHeadId: 'school-fees',
                feeHeadName: 'School Fees',
                configuredAmount: 120000,
                effectiveAmount: 120000,
                isVariable: false,
              },
              {
                ...head,
                feeHeadId: 'registration-fee',
                feeHeadName: 'Registration Fee',
                effectiveAmount: 100,
                isOneTime: true,
                isVariable: false,
              },
            ],
            policies: [],
            total: 26000,
          },
          canOverrideDates: true,
          canOverridePolicies: true,
          isPrepared: false,
          policyOptions: [],
        },
      },
      refetch: mocks.refetch,
    });
    mocks.draftPreview.mockImplementation(
      ({ joiningDate, variableFeeHeads, servicePeriods }, { skip }) => ({
        currentData: skip
          ? undefined
          : {
              joiningDate,
              isPartial: !variableFeeHeads?.length,
              totalAmount: 8250,
              fullYearTotal: 9000,
              heads: variableFeeHeads?.length
                ? [{ ...head, obligation: 8250 }]
                : [
                    {
                      feeHeadId: 'school-fees',
                      feeHeadName: 'School Fees',
                      included: true,
                      effectiveAmount: 120000,
                      obligation: servicePeriods?.length ? 30000 : 110000,
                    },
                    {
                      feeHeadId: 'registration-fee',
                      feeHeadName: 'Registration Fee',
                      included: true,
                      effectiveAmount: 100,
                      obligation: 100,
                      isOneTime: true,
                    },
                  ],
              lines: variableFeeHeads?.length
                ? [
                    {
                      feeHeadId: head.feeHeadId,
                      sequence: 1,
                      coverageStartDate: '2026-07-01',
                      coverageEndDate: '2026-07-31',
                      proratedAmount: 750,
                    },
                  ]
                : [
                    {
                      feeHeadId: 'school-fees',
                      sequence: 1,
                      coverageStartDate: '2026-07-01',
                      coverageEndDate: '2026-07-31',
                      proratedAmount: 5000,
                    },
                    {
                      feeHeadId: 'school-fees',
                      sequence: 2,
                      coverageStartDate: '2026-08-01',
                      coverageEndDate: '2026-08-31',
                      proratedAmount: 10000,
                    },
                    {
                      feeHeadId: 'registration-fee',
                      sequence: 1,
                      installmentLabel: 'On registration',
                      dueDate: '2026-07-10',
                      proratedAmount: 100,
                    },
                  ],
              warnings: [
                'Some configured due dates are in the past. Assignment preserves those dates; it does not assess a late fee.',
                'Review the configured installment dates for this applicant.',
              ],
            },
        refetch: mocks.refetch,
      })
    );
    mocks.unwrap.mockImplementation(async () => {
      setRead(selected);
      return selected;
    });
    const tree = (open = true, continuing = false) => (
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <LocalizationProvider dateAdapter={AdapterDayjs}>
          <AdmissionPaymentDraftProvider>
            {open && (
              <AdmissionFeeSelectionPanel
                applicationId="application-1"
                compact
                completionStageId="payment"
                continuing={continuing}
              />
            )}
          </AdmissionPaymentDraftProvider>
        </LocalizationProvider>
      </ThemeProvider>
    );
    const view = render(tree());
    expect(await screen.findByRole('heading', { name: 'Fees & Dates' })).toBeVisible();
    expect(screen.getByText(formatNumber(26000, 'INR'))).toBeVisible();
    expect(screen.queryByText('1 required')).not.toBeInTheDocument();
    expect(screen.queryByText('1 optional')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Policies' })).toBeVisible();
    const proration = screen.getByRole('group', { name: 'Proration fields' });
    expect(within(proration).getByRole('group', { name: /actual joining date/i })).toBeVisible();
    expect(within(proration).getByRole('combobox', { name: 'Proration policy' })).toBeVisible();
    [
      'Fee Structure',
      'Fee Proration',
      'Policies',
      'Mandatory Fee Heads',
      'Optional Fee Heads',
      'Fees & Dates',
    ].forEach((title) => {
      const toggle = screen.getByRole('button', { name: `Collapse ${title}` });
      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      fireEvent.click(toggle);
      expect(toggle).toHaveAccessibleName(`Expand ${title}`);
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      fireEvent.click(toggle);
      expect(toggle).toHaveAttribute('aria-expanded', 'true');
    });
    expect(screen.queryByLabelText('Selection Summary')).not.toBeInTheDocument();
    const footer = within(screen.getByLabelText('Payment Actions'));
    expect(footer.getByText('Total fees')).toBeVisible();
    expect(await footer.findByText('Enter remaining fee amounts')).toBeVisible();
    const feeTable = within(screen.getByRole('table', { name: 'Mandatory Fee Heads' }));
    expect(feeTable.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Fee head',
      'Service dates',
      'Standard rate',
      'Monthly rate',
      'Assigned',
    ]);
    const schoolRow = within(feeTable.getByRole('rowheader', { name: /School Fees/ }).closest('tr')!);
    expect(schoolRow.getAllByRole('cell')[1]).toHaveTextContent(`${formatNumber(120000, 'INR')} / year`);
    expect(schoolRow.getAllByRole('cell')[2]).toHaveTextContent('₹ 5,000–₹ 10,000');
    expect(schoolRow.getAllByRole('cell')[3]).toHaveTextContent(formatNumber(110000, 'INR'));
    expect(screen.queryByText('Aug 2026')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'View monthly breakdown for School Fees' }));
    const schoolBreakdown = await screen.findByRole('dialog', {
      name: 'Monthly breakdown for School Fees',
    });
    expect(within(schoolBreakdown).getByText('Aug 2026')).toBeVisible();
    expect(within(schoolBreakdown).getByText('₹ 10,000')).toBeVisible();
    fireEvent.keyDown(schoolBreakdown, { key: 'Escape' });
    await waitFor(() => expect(schoolBreakdown).not.toBeInTheDocument());

    const registrationRow = within(
      feeTable.getByRole('rowheader', { name: /Registration Fee/ }).closest('tr')!
    );
    expect(registrationRow.getAllByRole('cell')[2]).toHaveTextContent('—');
    expect(registrationRow.getAllByRole('cell')[3]).toHaveTextContent('₹ 100');
    fireEvent.click(
      screen.getByRole('button', { name: 'View installment breakdown for Registration Fee' })
    );
    const registrationBreakdown = await screen.findByRole('dialog', {
      name: 'Installment breakdown for Registration Fee',
    });
    expect(within(registrationBreakdown).getByText('On registration')).toBeVisible();
    expect(within(registrationBreakdown).getByText('10 Jul 2026')).toBeVisible();
    fireEvent.click(within(registrationBreakdown).getByRole('button', { name: /^close$/i }));
    await waitFor(() => expect(registrationBreakdown).not.toBeInTheDocument());

    const schoolDates = schoolRow.getByRole('textbox', { name: 'Effective start – end date' });
    expect(schoolDates).toHaveAttribute('data-max', '2027-04-30');
    expect(schoolDates).toHaveValue('2026-07-01 to 2027-04-30');
    fireEvent.change(schoolDates, { target: { value: '2026-08-01 to 2026-10-31' } });
    expect(schoolRow.queryByText(formatNumber(110000, 'INR'))).not.toBeInTheDocument();
    expect(await schoolRow.findByText('₹ 30,000')).toBeVisible();
    const schoolPeriod = expect.objectContaining({
      feeHeadId: 'school-fees',
      source: 'ManualOverride',
      startDate: '2026-08-01T00:00:00Z',
      endDate: '2026-10-31T00:00:00Z',
    });
    expect(mocks.draftPreview).toHaveBeenCalledWith(
      expect.objectContaining({ servicePeriods: [schoolPeriod] }),
      { skip: false }
    );

    expect(screen.getAllByText('Total fees')).toHaveLength(1);
    fireEvent.change(screen.getByRole('textbox', { name: 'Monthly amount' }), {
      target: { value: '750' },
    });
    await waitFor(
      () =>
        expect(mocks.draftPreview).toHaveBeenCalledWith(
          expect.objectContaining({
            draftStructureId: candidate.structureId,
            variableFeeHeads: [expect.objectContaining({ amount: 750, isMonthlyRate: true })],
          }),
          { skip: false }
        ),
      { timeout: 10000 }
    );
    expect(await footer.findByText(/8,250/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Collapse Fees & Dates' }));
    await waitFor(() =>
      expect(screen.queryByRole('textbox', { name: 'Monthly amount' })).not.toBeInTheDocument()
    );
    expect(footer.getByText(/8,250/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Expand Fees & Dates' }));
    expect(screen.getByRole('textbox', { name: 'Monthly amount' })).toHaveValue(
      formatNumber(750, 'INR')
    );
    expect(screen.queryByText('Full-year fees')).not.toBeInTheDocument();
    const tuitionRow = within(feeTable.getByRole('rowheader', { name: /Tuition/ }).closest('tr')!);
    expect(tuitionRow.getAllByRole('cell')[2]).toHaveTextContent('₹ 750');
    expect(tuitionRow.getAllByRole('cell')[3]).toHaveTextContent('₹ 8,250');
    expect(
      within(proration).queryByText(/Some configured due dates are in the past/)
    ).not.toBeInTheDocument();
    expect(
      within(proration).getByText('Review the configured installment dates for this applicant.')
    ).toBeVisible();

    mocks.draftRead.mockClear();
    mocks.draftPreview.mockClear();
    view.rerender(tree(true, true));
    expect(mocks.draftRead).not.toHaveBeenCalledWith(expect.anything(), { skip: false });
    expect(mocks.draftPreview).not.toHaveBeenCalledWith(expect.anything(), { skip: false });
    expect(screen.getByRole('button', { name: 'Confirm Fee Structure' })).toBeDisabled();

    // A failed Advance leaves Payment active and keeps the editable quote inputs.
    view.rerender(tree());
    expect(await screen.findByRole('textbox', { name: 'Monthly amount' })).toHaveValue('₹ 750');
    expect(await footer.findByText(/8,250/)).toBeVisible();
    expect(mocks.save).not.toHaveBeenCalled();
    expect(mocks.saveDate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Fee Structure' }));
    await waitFor(() =>
      expect(mocks.save).toHaveBeenCalledWith({
        applicationId: 'application-1',
        structureId: candidate.structureId,
        optionalHeadIds: [],
        concurrencyStamp: 'stamp-1',
        assignmentDraft: expect.objectContaining({
          joiningDate: '2026-07-01',
          servicePeriods: [schoolPeriod],
          variableFeeHeads: [expect.objectContaining({ amount: 750, isMonthlyRate: true })],
          prorationPolicyVersionId: 'standard-v1',
        }),
      })
    );
    view.rerender(tree());
    await waitFor(() =>
      expect(mocks.collectionDraft).toHaveBeenCalledWith(
        expect.objectContaining({
          request: expect.objectContaining({
            servicePeriods: [schoolPeriod],
            variableFeeHeads: [expect.objectContaining({ amount: 750, isMonthlyRate: true })],
          }),
        })
      )
    );
    view.rerender(tree(false));
    mocks.collectionDraft.mockClear();
    view.rerender(tree());
    expect(mocks.collectionDraft).toHaveBeenCalledWith(
      expect.objectContaining({
        request: expect.objectContaining({
          variableFeeHeads: [expect.objectContaining({ amount: 750, isMonthlyRate: true })],
        }),
      })
    );
  });
  it('closes an untouched automatically selected fee structure without a discard warning', async () => {
    renderPanel({ compact: true, completionStageId: 'payment' });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Confirm Fee Structure' })).toBeEnabled()
    );
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(
      screen.queryByRole('dialog', { name: 'Discard Unsaved Changes?' })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Select Fee Structure' })).toBeVisible();
    expect(mocks.save).not.toHaveBeenCalled();
  });

  it('preselects the Finance class default on opening an editable Payment stage', async () => {
    mocks.candidates.mockReturnValue({
      currentData: [
        candidate,
        {
          ...candidate,
          structureId: 'class-default',
          structureName: 'Default class fees',
          isClassDefault: true,
        },
      ],
    });
    renderPanel({ compact: true, completionStageId: 'payment' });

    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /^fee structure\s*\*?$/i })).toHaveTextContent(
        'Default class fees · Revision 2'
      )
    );
    expect(screen.queryByRole('button', { name: 'Select Fee Structure' })).not.toBeInTheDocument();
    expect(mocks.save).not.toHaveBeenCalled();

    fireEvent.mouseDown(screen.getByRole('combobox', { name: /^fee structure\s*\*?$/i }));
    fireEvent.click(screen.getByRole('option', { name: 'Class one fees · Revision 2' }));
    expect(screen.getByRole('combobox', { name: /^fee structure\s*\*?$/i })).toHaveTextContent(
      'Class one fees · Revision 2'
    );
  });

  it('opens collection only after confirmation and keeps the saved structure available to view', async () => {
    const view = renderPanel({ compact: true, completionStageId: 'payment' });
    expect(
      screen.queryByRole('button', { name: 'Test collection dialog' })
    ).not.toBeInTheDocument();
    const confirm = screen.getByRole('button', { name: 'Confirm Fee Structure' });
    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);
    await waitFor(() => expect(confirm).not.toBeInTheDocument());
    expect(
      screen.queryByRole('button', { name: 'Test collection dialog' })
    ).not.toBeInTheDocument();

    setRead(selected);
    view.rerender(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <AdmissionFeeSelectionPanel
          applicationId="application-1"
          compact
          completionStageId="payment"
        />
      </ThemeProvider>
    );
    expect(screen.getByRole('button', { name: 'Test collection dialog' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Select Fee Structure' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Expand Fee Structure' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );

    expect(screen.getByRole('button', { name: 'Change Fee Structure' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Change Fee Structure' }));
    expect(
      screen.queryByRole('button', { name: 'Test collection dialog' })
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: 'Test collection dialog' })).toBeEnabled();
  });

  it('offers the confirmed fee heads on demand and preserves the stage guard', async () => {
    setRead(selected);
    const onContinue = vi.fn();
    renderPanel({
      compact: true,
      canContinue: true,
      completionStageId: 'another-stage',
      onContinue,
    });
    expect(screen.getByText('Class one fees · Revision 2')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    expect(screen.getByLabelText('Selected fee heads')).not.toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Expand Fee Structure' }));
    expect(await screen.findByRole('button', { name: 'Change Fee Structure' })).toBeEnabled();
    await waitFor(() => expect(screen.getByLabelText('Selected fee heads')).toBeVisible());
    expect(screen.getByLabelText('Selected fee heads')).toHaveTextContent('Tuition');
    expect(screen.getByLabelText('Selected fee heads')).not.toHaveTextContent('Transport');
    expect(onContinue).not.toHaveBeenCalled();
  });
  it('refreshes both the selected structure and the application collection summary', () => {
    setRead(selected);
    renderPanel({ compact: true });
    fireEvent.click(screen.getByRole('button', { name: /^Refresh$/ }));
    expect(mocks.refetch).toHaveBeenCalledOnce();
    expect(mocks.dispatch).toHaveBeenCalledWith(
      api.util.invalidateTags([{ type: financeModuleType.feeCollection, id: 'application-1' }])
    );
  });
  it('refreshes completed Payment from the applicant header without its inline toolbar', () => {
    setRead(selected);
    const header = document.body.appendChild(document.createElement('div'));
    try {
      renderPanel({ compact: true, readOnly: true, showStageTitle: false, headerActions: header });

      const refresh = within(header).getByRole('button', { name: 'Refresh payment' });
      expect(screen.queryByRole('button', { name: /^Refresh$/ })).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Fee Structure Information')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Fee Selection Details' })).toBeInTheDocument();
      fireEvent.click(refresh);
      expect(mocks.refetch).toHaveBeenCalledOnce();
      expect(mocks.dispatch).not.toHaveBeenCalled();
    } finally {
      header.remove();
    }
  });

  it('places active Payment information and refresh controls in the stage heading', () => {
    setRead(selected);
    const headingActions = document.body.appendChild(document.createElement('div'));
    try {
      const view = renderPanel({
        compact: true,
        showStageTitle: false,
        stageHeadingActions: headingActions,
      });

      const actions = within(headingActions).getByRole('group', {
        name: 'Payment stage actions',
      });
      expect(
        within(actions).getByRole('button', { name: 'Fee Structure Information' })
      ).toBeVisible();
      const refresh = within(actions).getByRole('button', { name: 'Refresh' });
      expect(refresh).toBeVisible();
      expect(
        within(view.container).queryByRole('button', { name: /^Refresh$/ })
      ).not.toBeInTheDocument();
      expect(
        within(view.container).queryByLabelText('Fee Structure Information')
      ).not.toBeInTheDocument();

      fireEvent.click(refresh);
      expect(mocks.refetch).toHaveBeenCalledOnce();
    } finally {
      headingActions.remove();
    }
  });

  it('uses a section skeleton during refresh and recovers a failed cached selection through Refresh', async () => {
    setRead(selected, { isFetching: true });
    const view = renderPanel({ compact: true });
    expect(screen.getByRole('status', { name: 'Refreshing Fee Structure' })).toBeVisible();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.queryByText('Class one fees · Revision 2')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Change Fee Structure' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Test collection dialog' })).toBeDisabled();
    setRead(selected, { isError: true });
    view.rerender(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <AdmissionFeeSelectionPanel applicationId="application-1" compact />
      </ThemeProvider>
    );
    expect(
      screen.queryByRole('status', { name: 'Refreshing Fee Structure' })
    ).not.toBeInTheDocument();
    expect(screen.getByText('Class one fees · Revision 2')).toBeVisible();
    await expectStudentErrorToast(
      'Fee structure details could not be refreshed. Your unsaved selection is preserved. Retry before saving or confirming.'
    );
    expect(
      screen.queryByText(/Fee structure details could not be refreshed/)
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Change Fee Structure' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Test collection dialog' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /^Refresh$/ })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: /^Refresh$/ }));
    expect(mocks.refetch).toHaveBeenCalledOnce();
    setRead(selected);
    view.rerender(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <AdmissionFeeSelectionPanel applicationId="application-1" compact />
      </ThemeProvider>
    );
    expect(screen.getByText('Class one fees · Revision 2')).toBeVisible();
    expect(await screen.findByRole('button', { name: 'Change Fee Structure' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Test collection dialog' })).toBeEnabled();
    expect(mocks.save).not.toHaveBeenCalled();
  });

  it('preserves optional-head drafts while candidate and parent selection queries refresh', async () => {
    setRead(selected);
    const view = renderPanel({ compact: true });
    fireEvent.click(await screen.findByRole('button', { name: 'Change Fee Structure' }));
    const structureSelect = screen.getByRole('combobox', { name: /^fee structure\s*\*?$/i });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Transport' }));
    mocks.candidates.mockReturnValue({
      currentData: [candidate],
      isLoading: false,
      isFetching: true,
      isError: false,
      refetch: mocks.refetch,
    });
    setRead(selected, { isFetching: true });
    const rerender = () =>
      view.rerender(
        <ThemeProvider theme={createTheme(defaultSettings)}>
          <AdmissionFeeSelectionPanel applicationId="application-1" compact />
        </ThemeProvider>
      );
    rerender();
    expect(screen.getByRole('status', { name: 'Loading Published Fee Structures' })).toBeVisible();
    expect(
      screen.queryByRole('status', { name: 'Refreshing Fee Structure' })
    ).not.toBeInTheDocument();
    expect(structureSelect).not.toBeVisible();
    expect(screen.getByRole('button', { name: 'Confirm Fee Structure' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    mocks.candidates.mockReturnValue({
      currentData: [candidate],
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: mocks.refetch,
    });
    setRead(selected);
    rerender();
    expect(screen.getByRole('combobox', { name: /^fee structure\s*\*?$/i })).toBe(structureSelect);
    expect(screen.getByRole('checkbox', { name: 'Transport' })).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Fee Structure' }));
    await waitFor(() =>
      expect(mocks.save).toHaveBeenCalledWith({
        applicationId: 'application-1',
        concurrencyStamp: 'stamp-1',
        structureId: 'structure-1',
        optionalHeadIds: ['bus'],
      })
    );
  });
  it('does not refresh collection data when collection access is unavailable', () => {
    permissions = [{ name: 'Students.Admissions.Applications.View', isGranted: true }];
    setRead(selected);
    renderPanel({ compact: true });
    fireEvent.click(screen.getByRole('button', { name: /^Refresh$/ }));
    expect(mocks.refetch).toHaveBeenCalledOnce();
    expect(mocks.dispatch).not.toHaveBeenCalled();
  });

  it('opens selection explicitly and summarizes optional heads without calculating dues', async () => {
    renderPanel({ compact: true });
    expect(mocks.candidates).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Select Fee Structure' }));
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /^fee structure\s*\*?$/i })).toHaveTextContent(
        'Class one fees'
      )
    );
    expect(screen.getByLabelText('Mandatory Fee Heads')).toHaveTextContent('Tuition');
    expect(screen.getByLabelText('Selection Summary')).toHaveTextContent(
      'Selected optional heads0'
    );
    fireEvent.click(screen.getByRole('checkbox', { name: 'Transport' }));
    expect(screen.getByLabelText('Selection Summary')).toHaveTextContent(
      'Selected optional heads1'
    );
    expect(screen.queryByText(/Configured total/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Finance Calculates Dues/)).not.toBeInTheDocument();
    fireEvent.mouseOver(screen.getByRole('button', { name: 'Selection Summary information' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent(/Finance Calculates Dues/);
  });

  it('reports readiness and the concurrency stamp to the shared page footer without a duplicate action', async () => {
    setRead(selected);
    const onReadinessChange = vi.fn();
    renderPanel({ compact: true, completionStageId: 'payment', onReadinessChange });
    expect(onReadinessChange).toHaveBeenLastCalledWith({
      stageId: 'payment',
      canComplete: true,
      busy: false,
      concurrencyStamp: 'stamp-1',
    });
    expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Change Fee Structure' }));
    expect(onReadinessChange).toHaveBeenLastCalledWith({
      stageId: 'payment',
      canComplete: false,
      busy: false,
      concurrencyStamp: 'stamp-1',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onReadinessChange).toHaveBeenLastCalledWith({
      stageId: 'payment',
      canComplete: true,
      busy: false,
      concurrencyStamp: 'stamp-1',
    });
  });

  it.each([
    base,
    { ...selected, hasRecordedFeePayment: false, paymentCompletion: base.paymentCompletion },
  ])(
    'allows reason-based deferral without collection and keeps ordinary continuation disabled',
    (unpaid) => {
      setRead(unpaid);
      const onCollectLater = vi.fn();
      const onReadinessChange = vi.fn();
      renderPanel({
        compact: true,
        completionStageId: 'payment',
        onReadinessChange,
        onCollectLater,
      });
      expect(onReadinessChange).toHaveBeenLastCalledWith(
        expect.objectContaining({ canComplete: false })
      );
      fireEvent.click(screen.getByRole('button', { name: 'Collect in Onboarding' }));
      expect(onCollectLater).toHaveBeenCalledOnce();
      expect(mocks.save).not.toHaveBeenCalled();
      expect(mocks.confirm).not.toHaveBeenCalled();
      if (unpaid.selection) expect(mocks.candidates).not.toHaveBeenCalled();
    }
  );

  it('blocks continuation and deferral while collection is open', () => {
    setRead(selected);
    const onCollectLater = vi.fn();
    const onReadinessChange = vi.fn();
    renderPanel({ completionStageId: 'payment', onReadinessChange, onCollectLater });
    fireEvent.click(screen.getByRole('button', { name: 'Test collection dialog' }));
    expect(onReadinessChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ canComplete: false })
    );
    expect(screen.getByRole('button', { name: 'Collect in Onboarding' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Change Fee Structure' })).toBeDisabled();
  });

  it('retains reason-based deferral without Finance collection visibility', () => {
    permissions = permissions.filter(
      (item) => item.name !== ADMISSION_FEE_COLLECTION_PERMISSIONS.view
    );
    const onCollectLater = vi.fn();
    renderPanel({ compact: true, onCollectLater });
    expect(
      screen.queryByRole('button', { name: 'Test collection dialog' })
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Collect in Onboarding' }));
    expect(onCollectLater).toHaveBeenCalledOnce();
    expect(mocks.save).not.toHaveBeenCalled();
  });

  it('summarizes a completed payment with no selection and keeps the saved deferral collapsed', () => {
    setRead({
      ...base,
      feeCollectionDeferral: {
        stageId: 'payment',
        reason: 'Parent will pay after confirmation.',
        deferredAt: '2026-10-14T10:00:00Z',
        deferredBy: 'staff',
      },
    });
    renderPanel({
      compact: true,
      readOnly: true,
      completionStageId: 'payment',
      completionReason: 'Parent will pay after confirmation.',
      onCollectLater: vi.fn(),
    });
    expect(screen.getByText('Not selected')).toBeVisible();
    expect(screen.getByText('Deferred to Onboarding')).toBeVisible();
    expect(screen.queryByText('No Fee Structure Selected')).not.toBeInTheDocument();
    expect(screen.queryByText(/Fee Structure Selection Is Managed In/i)).not.toBeInTheDocument();
    const details = screen.getByRole('button', { name: /Deferral details/i });
    expect(details).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('Parent will pay after confirmation.')).not.toBeVisible();
    fireEvent.click(details);
    expect(details).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Parent will pay after confirmation.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Collect in Onboarding' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Test collection dialog' })
    ).not.toBeInTheDocument();
  });

  it('keeps the confirmed fee structure and omits a deferral belonging to another stage', () => {
    setRead({
      ...selected,
      feeCollectionDeferral: {
        stageId: 'another-payment',
        reason: 'Later payment stage only',
        deferredAt: '2026-10-14T10:00:00Z',
        deferredBy: 'staff',
      },
    });
    renderPanel({ compact: true, readOnly: true, completionStageId: 'payment' });
    expect(screen.getByText(/Class one fees/)).toBeVisible();
    expect(screen.queryByText('Deferred to Onboarding')).not.toBeInTheDocument();
    expect(screen.queryByText('Later payment stage only')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Deferral details/i })).not.toBeInTheDocument();
  });

  it.each(['empty', 'available', 'loading', 'error'])(
    'keeps the fee editor interactive without a workspace overlay when candidates are %s',
    async (candidateState) => {
      mocks.candidates.mockReturnValue({
        currentData: candidateState === 'available' ? [candidate] : [],
        isLoading: candidateState === 'loading',
        isFetching: candidateState === 'loading',
        isError: candidateState === 'error',
        refetch: mocks.refetch,
      });
      render(<FeeSelectionWorkspace />);
      if (candidateState === 'available') {
        await waitFor(() =>
          expect(screen.getByRole('combobox', { name: 'Fee Structure *' })).toHaveTextContent(
            'Class one fees'
          )
        );
      }
      expect(screen.queryByText('Updating application…')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
      expect(screen.getByRole('button', { name: 'Continue admission' })).toBeDisabled();
      if (candidateState === 'empty') {
        expect(screen.getByText('No Matching Fee Structure')).toBeVisible();
        expect(
          screen.queryByRole('button', { name: 'Confirm Fee Structure' })
        ).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Check Again' }));
        expect(mocks.refetch).toHaveBeenCalledOnce();
      }
      if (candidateState === 'error') {
        await expectStudentErrorToast('Published fee structures could not be loaded.');
        expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Confirm Fee Structure' })).toBeDisabled();
        expect(mocks.refetch).not.toHaveBeenCalled();
      }
      if (candidateState !== 'available') {
        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        expect(screen.getByRole('button', { name: 'Select Fee Structure' })).toBeEnabled();
      }
      expect(mocks.save).not.toHaveBeenCalled();
    }
  );

  it('locks during an actual save and releases the editor after a failed save', async () => {
    mocks.candidates.mockReturnValue({
      currentData: [
        candidate,
        { ...candidate, structureId: 'structure-2', structureName: 'Alternative fees' },
      ],
      isLoading: false,
      isFetching: false,
    });
    let rejectSave!: (error: unknown) => void;
    mocks.unwrap.mockReturnValue(
      new Promise((_, reject) => {
        rejectSave = reject;
      })
    );
    const onEditorStateChange = vi.fn();
    renderPanel({ onEditorStateChange });
    fireEvent.click(screen.getByRole('button', { name: 'Select Fee Structure' }));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Fee Structure *' }));
    fireEvent.click(screen.getByRole('option', { name: 'Class one fees · Revision 2' }));
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Fee Structure *' })).toHaveTextContent(
        'Class one fees'
      )
    );
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Fee Structure' }));
    await waitFor(() =>
      expect(onEditorStateChange).toHaveBeenLastCalledWith({ dirty: true, busy: true })
    );
    expect(screen.getByRole('status', { name: 'Saving Fee Structure' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(mocks.save).toHaveBeenCalledOnce();
    rejectSave({ data: { detail: 'The selection could not be saved. Retry.' } });
    expect(await screen.findByText('The selection could not be saved. Retry.')).toBeVisible();
    await waitFor(() =>
      expect(onEditorStateChange).toHaveBeenLastCalledWith({ dirty: true, busy: false })
    );
    expect(screen.queryByRole('status', { name: 'Saving Fee Structure' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Confirm Fee Structure' })).toBeEnabled();
  });

  it('locks paid selections while the shared collection panel handles remaining dues', async () => {
    setRead({ ...selected, isLocked: true, canEdit: false });
    renderPanel({ compact: true });
    expect(screen.queryByText(/Payment has been recorded/)).not.toBeInTheDocument();
    fireEvent.mouseOver(screen.getByRole('button', { name: 'Fee Selection Details' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent(/Payment has been recorded/);
    fireEvent.click(screen.getByRole('button', { name: 'Expand Fee Structure' }));
    await waitFor(() => expect(screen.getByLabelText('Selected fee heads')).toBeVisible());
    expect(screen.queryByRole('button', { name: 'Change Fee Structure' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /waive|refund/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Test collection dialog' })).toBeEnabled();
  });
  it('shows completed fee review without selection or workflow writes even with management access', () => {
    setRead(selected);
    renderPanel({ compact: true, readOnly: true, canContinue: true, onContinue: vi.fn() });
    expect(screen.getByText('Class one fees · Revision 2')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Change Fee Structure' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
    expect(mocks.candidates).not.toHaveBeenCalled();
  });
  it('skips inaccessible data and hides selection before its Payment stage is entered', () => {
    permissions = [];
    const { unmount } = renderPanel();
    expect(mocks.read).toHaveBeenCalledWith('application-1', { skip: true });
    expect(screen.queryByRole('region', { name: 'Fee Structure' })).not.toBeInTheDocument();
    unmount();
    permissions = [{ name: 'Students.Admissions.Applications.View', isGranted: true }];
    setRead({ ...base, available: false, canEdit: false });
    renderPanel();
    expect(screen.queryByText('Fee Structure')).not.toBeInTheDocument();
  });
  it('shows local loading, announces read errors, and recovers from a successful selection read', async () => {
    setRead(undefined, { isLoading: true });
    const view = renderPanel();
    expect(screen.getByLabelText('Loading Fee Structure')).toBeInTheDocument();
    setRead(undefined, { isError: true });
    const rerender = () =>
      view.rerender(
        <ThemeProvider theme={createTheme(defaultSettings)}>
          <AdmissionFeeSelectionPanel applicationId="application-1" />
        </ThemeProvider>
      );
    rerender();
    await expectStudentErrorToast('Fee structure details could not be loaded.');
    expect(
      screen.queryByText('Fee structure details could not be loaded.')
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Select Fee Structure' })).not.toBeInTheDocument();
    expect(mocks.refetch).not.toHaveBeenCalled();
    expect(mocks.save).not.toHaveBeenCalled();
    setRead(selected);
    rerender();
    expect(screen.getByText('Class one fees · Revision 2')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Change Fee Structure' })).toBeEnabled();
  });
  it('loads published candidates only when the editor is opened and explains missing setup', () => {
    mocks.candidates.mockReturnValue({
      currentData: [],
      isLoading: false,
      isFetching: false,
      isError: false,
    });
    renderPanel();
    expect(mocks.candidates).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Select Fee Structure' }));
    expect(mocks.candidates).toHaveBeenCalledWith('application-1', {
      refetchOnMountOrArgChange: true,
    });
    expect(screen.getByText('No Matching Fee Structure')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm Fee Structure' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Open Finance' })).not.toBeInTheDocument();
  });
  it('keeps Finance navigation removed even with Fee Structure View access and retains retry', () => {
    permissions.push({ name: 'Finance.Settings.FeeStructure.View', isGranted: true });
    mocks.candidates.mockReturnValue({
      currentData: [],
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: mocks.refetch,
    });
    renderPanel({ compact: true });
    fireEvent.click(screen.getByRole('button', { name: 'Select Fee Structure' }));
    expect(screen.queryByRole('link', { name: 'Open Finance' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Ask Finance to publish/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Check Again' }));
    expect(mocks.refetch).toHaveBeenCalledOnce();
    expect(mocks.save).not.toHaveBeenCalled();
  });
  it('saves selected optional heads with the application concurrency token and preserves errors for retry', async () => {
    mocks.unwrap.mockRejectedValue({
      data: { detail: 'The application changed. Reload before saving.' },
    });
    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Select Fee Structure' }));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Fee Structure *' }));
    fireEvent.click(screen.getByRole('option', { name: 'Class one fees · Revision 2' }));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Optional Fee Heads' }));
    fireEvent.click(screen.getByRole('option', { name: /Transport/ }));
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Fee Structure' }));
    await waitFor(() =>
      expect(mocks.save).toHaveBeenCalledWith({
        applicationId: 'application-1',
        concurrencyStamp: 'stamp-1',
        structureId: 'structure-1',
        optionalHeadIds: ['bus'],
      })
    );
    expect(
      await screen.findByText('The application changed. Reload before saving.')
    ).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Fee Structure *' })).toHaveTextContent(
      'Class one fees'
    );
    mocks.unwrap.mockResolvedValue(selected);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Fee Structure' }));
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Confirm Fee Structure' })
      ).not.toBeInTheDocument()
    );
  });
  it('keeps paid and subsequent-stage selections read only with their saved revision', async () => {
    setRead({ ...selected, canEdit: false, isLocked: true, currentStageId: 'payment' });
    renderPanel();
    expect(screen.getByText('Class one fees · Revision 2')).toBeInTheDocument();
    expect(screen.queryByText(/Payment has been recorded/)).not.toBeInTheDocument();
    fireEvent.mouseOver(screen.getByRole('button', { name: 'Fee Selection Details' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent(/Payment has been recorded/);
    expect(screen.queryByRole('button', { name: 'Change Fee Structure' })).not.toBeInTheDocument();
    expect(mocks.candidates).not.toHaveBeenCalled();
  });
  it('shows server confirmation blockers and does not expose an unauthorized confirmation', () => {
    setRead({
      ...selected,
      canConfirmOnboarding: false,
      onboardingConfirmed: true,
      onboardingBlocker: 'Finance assignment uses another structure.',
    });
    renderPanel({ mode: 'onboarding', canConfirm: false });
    expect(screen.getByText('Finance assignment uses another structure.')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Confirm Admission Fee Selection' })
    ).not.toBeInTheDocument();
  });
  it('confirms the saved application choice in Onboarding without saving or changing fees', async () => {
    setRead({ ...selected, canEdit: false, canConfirmOnboarding: true });
    renderPanel({ mode: 'onboarding' });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Admission Fee Selection' }));
    await waitFor(() =>
      expect(mocks.confirm).toHaveBeenCalledWith({
        applicationId: 'application-1',
        concurrencyStamp: 'stamp-1',
      })
    );
    expect(mocks.save).not.toHaveBeenCalled();
    expect(mocks.candidates).not.toHaveBeenCalled();
  });
  it('requires application manage permission even when the backend reports an editable stage', () => {
    permissions = [{ name: 'Students.Admissions.Applicants.View', isGranted: true }];
    renderPanel({ compact: true, completionStageId: 'payment' });
    expect(screen.queryByRole('button', { name: 'Select Fee Structure' })).not.toBeInTheDocument();
    expect(mocks.candidates).not.toHaveBeenCalled();
  });
  it('blocks saving during candidate loading and failure, then saves after candidate recovery', async () => {
    mocks.candidates.mockReturnValue({ isLoading: true, isFetching: true });
    const view = renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Select Fee Structure' }));
    expect(screen.getByRole('button', { name: 'Confirm Fee Structure' })).toBeDisabled();
    const rerender = () =>
      view.rerender(
        <ThemeProvider theme={createTheme(defaultSettings)}>
          <AdmissionFeeSelectionPanel applicationId="application-1" />
        </ThemeProvider>
      );
    mocks.candidates.mockReturnValue({ isError: true, refetch: mocks.refetch });
    rerender();
    await expectStudentErrorToast('Published fee structures could not be loaded.');
    expect(
      screen.queryByText('Published fee structures could not be loaded.')
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirm Fee Structure' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
    expect(mocks.refetch).not.toHaveBeenCalled();
    expect(mocks.save).not.toHaveBeenCalled();
    mocks.candidates.mockReturnValue({
      currentData: [candidate],
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: mocks.refetch,
    });
    rerender();
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Fee Structure *' })).toHaveTextContent(
        'Class one fees'
      )
    );
    expect(screen.getByRole('button', { name: 'Confirm Fee Structure' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Fee Structure' }));
    await waitFor(() =>
      expect(mocks.save).toHaveBeenCalledExactlyOnceWith({
        applicationId: 'application-1',
        concurrencyStamp: 'stamp-1',
        structureId: 'structure-1',
        optionalHeadIds: [],
      })
    );
  });
  it('guards cancellation and signals unsaved application navigation after a selection changes', async () => {
    mocks.candidates.mockReturnValue({
      currentData: [
        candidate,
        { ...candidate, structureId: 'structure-2', structureName: 'Alternative fees' },
      ],
      isLoading: false,
      isFetching: false,
    });
    const onEditorStateChange = vi.fn();
    renderPanel({ onEditorStateChange });
    fireEvent.click(screen.getByRole('button', { name: 'Select Fee Structure' }));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Fee Structure *' }));
    fireEvent.click(screen.getByRole('option', { name: 'Class one fees · Revision 2' }));
    await waitFor(() =>
      expect(mocks.dispatch).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'confirmPopup/setIsChanges', payload: true })
      )
    );
    expect(onEditorStateChange).toHaveBeenLastCalledWith({ dirty: true, busy: false });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(
      await screen.findByRole('dialog', { name: 'Discard Unsaved Changes?' })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(screen.queryByRole('combobox', { name: 'Fee Structure *' })).not.toBeInTheDocument();
    expect(mocks.save).not.toHaveBeenCalled();
    expect(onEditorStateChange).toHaveBeenLastCalledWith({ dirty: false, busy: false });
  });
  it.each([false, true])(
    'requires an optional head when it is the only choice (compact=%s)',
    async (compact) => {
      mocks.candidates.mockReturnValue({
        currentData: [{ ...candidate, heads: [candidate.heads[1]] }],
        isLoading: false,
        isFetching: false,
      });
      renderPanel({ compact });
      fireEvent.click(screen.getByRole('button', { name: 'Select Fee Structure' }));
      fireEvent.mouseDown(screen.getByRole('combobox', { name: /^fee structure\s*\*?$/i }));
      fireEvent.click(screen.getByRole('option', { name: 'Class one fees · Revision 2' }));
      if (compact) {
        fireEvent.click(screen.getByRole('button', { name: 'Collapse Optional Fee Heads' }));
        fireEvent.click(screen.getByRole('button', { name: 'Collapse Fees & Dates' }));
      }
      fireEvent.click(screen.getByRole('button', { name: 'Confirm Fee Structure' }));
      expect(
        await screen.findByText(
          'Select at least one optional fee head. This structure has no mandatory heads.'
        )
      ).toBeVisible();
      expect(mocks.save).not.toHaveBeenCalled();
    }
  );
  it('preserves unsaved choices after a background read failure and saves after query recovery', async () => {
    const { rerender } = renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Select Fee Structure' }));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Fee Structure *' }));
    fireEvent.click(screen.getByRole('option', { name: 'Class one fees · Revision 2' }));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Optional Fee Heads' }));
    fireEvent.click(screen.getByRole('option', { name: /Transport/ }));
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' });
    const refresh = () =>
      rerender(
        <ThemeProvider theme={createTheme(defaultSettings)}>
          <AdmissionFeeSelectionPanel applicationId="application-1" />
        </ThemeProvider>
      );
    setRead(base, { isError: true });
    refresh();
    await expectStudentErrorToast(
      'Fee structure details could not be refreshed. Your unsaved selection is preserved. Retry before saving or confirming.'
    );
    expect(screen.queryByText(/Your unsaved selection is preserved/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Fee Structure *' })).toHaveTextContent(
      'Class one fees'
    );
    expect(screen.getByRole('combobox', { name: 'Optional Fee Heads' })).toHaveTextContent(
      'Transport'
    );
    expect(screen.getByRole('button', { name: 'Confirm Fee Structure' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /^Refresh$/ })).toBeDisabled();
    expect(mocks.refetch).not.toHaveBeenCalled();
    expect(mocks.save).not.toHaveBeenCalled();
    setRead(base);
    refresh();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Fee Structure' }));
    await waitFor(() =>
      expect(mocks.save).toHaveBeenCalledWith({
        applicationId: 'application-1',
        concurrencyStamp: 'stamp-1',
        structureId: 'structure-1',
        optionalHeadIds: ['bus'],
      })
    );
  });
  it('preserves the saved plan and shows a retryable confirmation failure', async () => {
    mocks.confirmationUnwrap.mockRejectedValue({
      data: { detail: 'Finance assignment has changed. Review again.' },
    });
    setRead({ ...selected, canEdit: false, canConfirmOnboarding: true });
    renderPanel({ mode: 'onboarding' });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Admission Fee Selection' }));
    expect(
      await screen.findByText('Finance assignment has changed. Review again.')
    ).toBeInTheDocument();
    expect(screen.getByText('Class one fees · Revision 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirm Admission Fee Selection' })).toBeEnabled();
  });
});

describe('Payment fee structure confirmation', () => {
  beforeEach(() => {
    permissions = [
      { name: 'Students.Admissions.Applications.Add', isGranted: true },
      { name: 'Students.Admissions.Applications.View', isGranted: true },
    ];
    mocks.refetch.mockReset();
  });
  it('requires a saved selection before allowing Continue and does not expose collection actions', () => {
    const onContinue = vi.fn();
    setRead({ ...base, isRequired: true });
    const view = renderPanel({ canContinue: true, onContinue });
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Record Payment' })).not.toBeInTheDocument();
    view.unmount();
    setRead(selected);
    renderPanel({ canContinue: true, onContinue });
    expect(screen.getByText('Fee structure confirmed.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(onContinue).toHaveBeenCalledOnce();
  });
  it.each([{ isError: true }, { isFetching: true }])(
    'blocks continuation on stale/error fee selection state: %j',
    (extra) => {
      setRead(selected, extra);
      renderPanel({ canContinue: true, onContinue: vi.fn() });
      expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    }
  );
  it('does not continue when the authoritative current stage differs from the displayed Payment stage', () => {
    setRead({ ...selected, currentStageId: 'documents' });
    renderPanel({ canContinue: true, completionStageId: 'payment', onContinue: vi.fn() });
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  });
  it('requires confirmed evidence while retaining reason-based deferral', () => {
    setRead({
      ...selected,
      paymentCompletion: {
        canComplete: false,
        canDeferCollection: true,
        status: 'pendingVerification',
        blocker: 'Record a confirmed fee payment in Finance before continuing.',
      },
    });
    renderPanel({ canContinue: true, onContinue: vi.fn(), onCollectLater: vi.fn() });
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Collect in Onboarding' })).toBeEnabled();
    expect(
      screen.queryByText('Record a confirmed fee payment in Finance before continuing.')
    ).not.toBeInTheDocument();
  });
  it('shows the structure prerequisite without requiring Payment help', () => {
    const blocker = 'Select a published Finance fee structure before continuing.';
    setRead({
      ...base,
      paymentCompletion: {
        canComplete: false,
        canDeferCollection: false,
        status: 'feeStructureRequired',
        blocker,
      },
    });
    renderPanel({ compact: true, canContinue: true, onContinue: vi.fn() });
    expect(screen.getByText(blocker)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    expect(screen.getByRole('heading', { name: 'Fee Structure' })).toBeVisible();
  });
  it('allows verified zero-payable clearance without inventing a payment flag', () => {
    setRead({
      ...selected,
      hasRecordedFeePayment: false,
      paymentCompletion: {
        canComplete: true,
        canDeferCollection: false,
        status: 'financeCleared',
        blocker: null,
      },
    });
    renderPanel({ canContinue: true, onContinue: vi.fn() });
    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled();
    expect(screen.getByText(/Finance confirms no outstanding amount/)).toBeVisible();
  });
  it('fails closed when the backend has not returned a completion decision', () => {
    setRead({ ...selected, paymentCompletion: undefined });
    renderPanel({ canContinue: true, onContinue: vi.fn(), onCollectLater: vi.fn() });
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Collect in Onboarding' })).not.toBeInTheDocument();
  });
});

it('reuses the saved structure in a later Payment stage without requiring another owner snapshot', () => {
  permissions = [{ name: 'Students.Admissions.Applications.View', isGranted: true }];
  setRead({ ...selected, currentStageId: 'payment-2' });
  renderPanel({ canContinue: true, completionStageId: 'payment-2', onContinue: vi.fn() });
  expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled();
});
