import type { AdmissionSavedAssignmentDraft } from 'src/redux/student/admissions/admission-fee-selection-types';

import { createRef } from 'react';
import { it, vi, expect, beforeEach } from 'vitest';
import { shikshaMitraToast } from 'src/components/toast';
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react';

import StudentOnboardingFees from './student-onboarding-fees';

import type { StudentOnboardingFeesHandle } from './student-onboarding-fees';
import type { ConfirmedAdmissionAssignmentDraft } from '../../admissions/fee-selection/admission-assignment-editor';

vi.mock('./student-enrollment-payment-status', () => ({ StudentEnrollmentPaymentStatus: () => null }));

vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden="true" /> }));

vi.mock('./onboarding-finance-assignment', () => ({
  default: ({ variant, showAssignmentStatus }: { variant: string; showAssignmentStatus?: boolean }) => (
    <div data-show-assignment-status={showAssignmentStatus}>Finance assignment {variant}</div>
  ),
}));

vi.mock('../../admissions/fee-selection/admission-fee-collection-panel', async () => {
  const { useState } = await import('react');
  const { createPortal } = await import('react-dom');
  return {
    default: function MockAdmissionFeeCollectionPanel({
      applicationId,
      disabled,
      stretch,
      showStageNotices,
      feeSummaryElement,
      initialDraft,
    }: {
      applicationId: string;
      disabled: boolean;
      stretch?: boolean;
      showStageNotices?: boolean;
      feeSummaryElement?: HTMLElement | null;
      initialDraft?: ConfirmedAdmissionAssignmentDraft;
    }) {
      const [receiptOpen, setReceiptOpen] = useState(false);
      const feeSummary = (
        <>
          <h4>Fee Breakdown</h4>
          <section aria-label="Receipts">
            <button type="button" onClick={() => setReceiptOpen(true)}>
              Show saved receipt
            </button>
            {receiptOpen && <span>Saved receipt preview</span>}
          </section>
        </>
      );
      return (
        <section
          aria-label="Embedded fee collection"
          data-application={applicationId}
          data-disabled={String(disabled)}
          data-stretch={String(stretch)}
          data-stage-notices={String(showStageNotices)}
          data-draft={initialDraft && JSON.stringify(initialDraft)}
        >
          {feeSummaryElement ? createPortal(feeSummary, feeSummaryElement) : feeSummary}
        </section>
      );
    },
  };
});

const mocks = vi.hoisted(() => ({
  confirm: vi.fn(),
  refetch: vi.fn(),
  candidatesRefetch: vi.fn(),
  candidatesQuery: vi.fn(),
  error: false,
  currentDataAvailable: true,
  enrolled: false,
  studentId: undefined as string | undefined,
  selected: false,
  assignmentDraft: undefined as AdmissionSavedAssignmentDraft | undefined,
  locked: false,
  automaticallyConfirmed: false,
  deferral: null as null | {
    stageId: string;
    reason: string;
    deferredAt: string;
    deferredBy: string;
  },
  currentCandidatesAvailable: true,
  candidatesLoading: false,
  candidates: [
    {
      structureId: 'fee-1',
      structureName: 'CBSE English Class 1',
      revisionNumber: 1,
      heads: [{ feeHeadId: 'tuition', feeHeadName: 'Tuition', isOptional: false }],
    },
  ],
}));

it.each(['loading', 'enrolled'] as const)('does not request fee candidates while %s', (state) => {
  mocks.currentDataAvailable = state !== 'loading';
  mocks.enrolled = state === 'enrolled';
  render(<StudentOnboardingFees caseId="case-1" canManage />);
  expect(mocks.candidatesQuery).toHaveBeenLastCalledWith('case-1', { skip: true });
});

it('offers the Finance assignment section after activation with fees deferred and no selection', () => {
  mocks.enrolled = true;
  mocks.studentId = 'student-1';
  render(<StudentOnboardingFees caseId="case-1" canManage compact onStateChange={vi.fn()} />);
  expect(screen.getByText('Finance assignment section')).toBeVisible();
  expect(screen.getByText('Finance assignment section')).toHaveAttribute('data-show-assignment-status', 'false');
  expect(screen.queryByText('No fee structure has been saved for this student.')).not.toBeInTheDocument();
  expect(mocks.candidatesQuery).toHaveBeenLastCalledWith('case-1', { skip: true });
});

it.each(['view-only', 'enrolled'] as const)(
  'does not offer candidate refresh for an unassigned %s case',
  (state) => {
    mocks.currentCandidatesAvailable = false;
    mocks.enrolled = state === 'enrolled';
    render(<StudentOnboardingFees caseId="case-1" canManage={state !== 'view-only'} />);
    expect(screen.getByText('No fee structure has been saved for this student.')).toBeVisible();
    expect(screen.queryByText(/No fee structure available/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Refresh fee structures' })
    ).not.toBeInTheDocument();
    expect(mocks.candidatesRefetch).not.toHaveBeenCalled();
  }
);
vi.mock('src/components/custom-select', () => ({
  default: ({
    label,
    value,
    options,
    onChange,
    disabled,
    helperText,
    multiple,
  }: {
    label: string;
    value: string | string[];
    options: Array<{ value: string; label: string }>;
    onChange: (value: string) => void;
    disabled: boolean;
    helperText?: string;
    multiple?: boolean;
  }) => (
    <>
      <select
        aria-label={label}
        disabled={disabled}
        value={value}
        multiple={multiple}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Select</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {helperText && <span>{helperText}</span>}
    </>
  ),
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: {
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    dismiss: vi.fn(),
    success: vi.fn(),
  },
}));
vi.mock('src/redux/student/onboarding/student-onboarding-api', () => ({
  useGetStudentOnboardingCaseQuery: () => ({
    currentData: mocks.currentDataAvailable
      ? {
          applicationId: 'application-1',
          concurrencyStamp: 'case-stamp',
          status: 1,
          studentEnrollmentId: mocks.enrolled ? 'enrollment' : null,
          studentId: mocks.studentId,
        }
      : undefined,
    isError: mocks.error,
    refetch: mocks.refetch,
  }),
  useGetStudentOnboardingFeeStructureQuery: () => ({
    currentData: mocks.currentDataAvailable
      ? {
          selection: mocks.selected
            ? { ...mocks.candidates[0], assignmentDraft: mocks.assignmentDraft }
            : null,
          onboardingConfirmed: mocks.automaticallyConfirmed,
          automaticallyConfirmedFromAdmissions: mocks.automaticallyConfirmed,
          isLocked: mocks.locked,
          feeCollectionDeferral: mocks.deferral,
        }
      : undefined,
    isError: mocks.error,
    refetch: mocks.refetch,
  }),
  useGetStudentOnboardingFeeCandidatesQuery: (caseId: string, options: { skip: boolean }) => {
    mocks.candidatesQuery(caseId, options);
    return {
      currentData: mocks.candidatesLoading
        ? undefined
        : mocks.currentCandidatesAvailable
          ? mocks.candidates
          : [],
      isFetching: mocks.candidatesLoading,
      isError: mocks.error,
      refetch: mocks.candidatesRefetch,
    };
  },
  useConfirmStudentOnboardingFeeStructureMutation: () => [mocks.confirm, { isLoading: false }],
}));
beforeEach(async () => {
  // Let the shared feedback release notices from the preceding unmounted test.
  await new Promise((resolve) => setTimeout(resolve, 0));
  vi.clearAllMocks();
  mocks.confirm.mockReset();
  mocks.refetch.mockReset();
  mocks.refetch.mockReturnValue({
    unwrap: () => Promise.resolve({ concurrencyStamp: 'case-stamp', status: 1 }),
  });
  mocks.candidatesRefetch.mockReset();
  mocks.candidatesQuery.mockReset();
  mocks.confirm.mockReturnValue({ unwrap: () => Promise.resolve() });
  mocks.error = false;
  mocks.currentDataAvailable = true;
  mocks.enrolled = false;
  mocks.studentId = undefined;
  mocks.selected = false;
  mocks.assignmentDraft = undefined;
  mocks.locked = false;
  mocks.automaticallyConfirmed = false;
  mocks.deferral = null;
  mocks.currentCandidatesAvailable = true;
  mocks.candidatesLoading = false;
});

it('restores the saved Admissions fee inputs in the collection editor', () => {
  mocks.selected = true;
  mocks.assignmentDraft = {
    joiningDate: '2026-12-23',
    variableFeeHeads: [{ feeHeadId: 'tuition', amount: 20000, isMonthlyRate: true }],
    servicePeriods: [
      {
        feeHeadId: 'tuition',
        source: 'ManualOverride',
        startDate: '2026-12-23',
        endDate: '2027-05-31',
      },
    ],
    prorationPolicyVersionId: 'policy-1',
  };
  render(<StudentOnboardingFees caseId="case-1" canManage compact />);
  const draft = JSON.parse(
    screen.getByLabelText('Embedded fee collection').getAttribute('data-draft')!
  );
  expect(draft.request).toMatchObject({
    standardFeeStructureId: 'fee-1',
    variableFeeHeads: mocks.assignmentDraft.variableFeeHeads,
    servicePeriods: mocks.assignmentDraft.servicePeriods,
  });
  expect(draft.date.prorationPolicyVersionId).toBe('policy-1');
});

it('shows shared field skeletons until the current fee candidates are available', () => {
  mocks.candidatesLoading = true;
  const view = render(<StudentOnboardingFees caseId="case-1" canManage />);
  expect(screen.getByRole('status', { name: 'Loading fee structures' })).toHaveAttribute(
    'aria-busy',
    'true'
  );
  expect(screen.queryByText(/No fee structure available/)).not.toBeInTheDocument();
  mocks.candidatesLoading = false;
  mocks.currentCandidatesAvailable = false;
  view.rerender(<StudentOnboardingFees caseId="case-1" canManage />);
  expect(screen.getByText(/No fee structure available/)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Confirm fee structure' })).not.toBeInTheDocument();
});

it('replaces an empty fee selector with a recoverable configuration state and refreshes eligible structures', async () => {
  mocks.currentCandidatesAvailable = false;
  const view = render(<StudentOnboardingFees caseId="case-1" canManage compact />);
  expect(screen.queryByRole('combobox', { name: 'Fee structure' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Assign fee structure' }));
  expect(screen.queryByRole('button', { name: 'Confirm fee structure' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Refresh fee structures' }));
  expect(mocks.candidatesRefetch).toHaveBeenCalledOnce();
  mocks.currentCandidatesAvailable = true;
  view.rerender(<StudentOnboardingFees caseId="case-1" canManage compact />);
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: 'Fee structure' })).toBeEnabled()
  );
  expect(screen.getByRole('button', { name: 'Confirm fee structure' })).toBeDisabled();
  expect(screen.queryByText('No fee structure available')).not.toBeInTheDocument();
  expect(mocks.confirm).not.toHaveBeenCalled();
});

it('shows one field error when a fee selection is missing during compact parent save', async () => {
  mocks.candidates.push({ ...mocks.candidates[0], structureId: 'fee-2' });
  try {
    const editor = createRef<StudentOnboardingFeesHandle>();
    render(<StudentOnboardingFees caseId="case-1" canManage compact editorRef={editor} />);
    await act(async () => {
      await expect(editor.current!.save()).rejects.toThrow('Choose a published fee structure.');
    });
    expect(screen.getAllByText('Choose a published fee structure.')).toHaveLength(1);
    expect(mocks.confirm).not.toHaveBeenCalled();
  } finally {
    mocks.candidates.pop();
  }
});
it('confirms an existing fee structure through Onboarding without payment controls', async () => {
  render(<StudentOnboardingFees caseId="case-1" canManage />);
  await waitFor(() => expect(screen.getByLabelText('Fee structure')).toHaveValue('fee-1'));
  expect(screen.queryByText(/collect|installment|payment/i)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Confirm fee structure' }));
  await waitFor(() =>
    expect(mocks.confirm).toHaveBeenCalledWith({
      id: 'case-1',
      concurrencyStamp: 'case-stamp',
      structureId: 'fee-1',
      optionalHeadIds: [],
    })
  );
});

it('shows the fully paid Admission choice as complete and read-only without another confirmation', () => {
  mocks.selected = true;
  mocks.locked = true;
  mocks.automaticallyConfirmed = true;
  mocks.currentCandidatesAvailable = false;
  render(<StudentOnboardingFees caseId="case-1" canManage />);
  expect(screen.queryByText('Completed in Admissions')).not.toBeInTheDocument();
  expect(screen.getByText('CBSE English Class 1 · Revision 1')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Expand Fee Structure' }));
  expect(screen.getByRole('list', { name: 'Selected fee heads' })).toHaveTextContent('Tuition');
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Confirm fee structure' })).not.toBeInTheDocument();
  expect(screen.getByLabelText('Embedded fee collection')).toHaveAttribute('data-disabled', 'true');
  expect(mocks.candidatesQuery).toHaveBeenLastCalledWith('case-1', { skip: true });
  fireEvent.click(screen.getByRole('button', { name: 'Show saved receipt' }));
  expect(screen.getByText('Saved receipt preview')).toBeInTheDocument();
  fireEvent.submit(screen.getByLabelText('Embedded fee collection').closest('form')!);
  expect(mocks.confirm).not.toHaveBeenCalled();
});

it('keeps fee breakdown and receipts visible below the collapsed Fee Structure', () => {
  mocks.selected = true;
  mocks.locked = true;
  mocks.automaticallyConfirmed = true;
  render(<StudentOnboardingFees caseId="case-1" canManage compact />);

  expect(screen.queryByText('Completed in Admissions')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Fee heads')).not.toBeInTheDocument();
  const structureToggle = screen.getByRole('button', { name: 'Expand Fee Structure' });
  expect(structureToggle).toHaveAttribute('aria-expanded', 'false');
  expect(
    document.getElementById(structureToggle.getAttribute('aria-controls')!)
  ).toBeInTheDocument();
  const collection = screen.getByLabelText('Embedded fee collection');
  const content = document.getElementById(structureToggle.getAttribute('aria-controls')!);
  expect(content).toContainElement(collection);
  expect(collection).not.toBeVisible();
  const breakdown = screen.getByRole('heading', { name: 'Fee Breakdown' });
  const receipts = screen.getByRole('region', { name: 'Receipts' });
  expect(breakdown).toBeVisible();
  expect(receipts).toBeVisible();
  expect(content).not.toContainElement(breakdown);
  expect(content).not.toContainElement(receipts);

  fireEvent.click(structureToggle);
  expect(screen.getByRole('list', { name: 'Selected fee heads' })).toHaveTextContent('Tuition');

  expect(collection).toHaveAttribute('data-stretch', 'true');
  expect(collection).toHaveAttribute('data-stage-notices', 'false');
  expect(collection).toHaveAttribute('data-disabled', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Show saved receipt' }));
  const receipt = screen.getByText('Saved receipt preview');
  expect(receipt).toBeVisible();
  fireEvent.click(structureToggle);
  expect(structureToggle).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByText('Saved receipt preview')).toBe(receipt);
  expect(receipt).toBeVisible();
  expect(mocks.confirm).not.toHaveBeenCalled();
});

it('keeps the inline collection panel disabled while the parent is saving', () => {
  mocks.selected = true;
  render(<StudentOnboardingFees caseId="case-1" canManage compact disabled />);
  expect(screen.getByLabelText('Fee heads')).toBeDisabled();
  expect(screen.getByLabelText('Embedded fee collection')).toHaveAttribute('data-disabled', 'true');
  expect(mocks.confirm).not.toHaveBeenCalled();
});

it('keeps a completed Admission snapshot read-only and its receipt mounted during a failed refresh', () => {
  mocks.selected = true;
  mocks.locked = true;
  mocks.automaticallyConfirmed = true;
  const view = render(<StudentOnboardingFees caseId="case-1" canManage />);
  fireEvent.click(screen.getByRole('button', { name: 'Expand Fee Structure' }));
  const collection = screen.getByLabelText('Embedded fee collection');
  fireEvent.click(screen.getByRole('button', { name: 'Show saved receipt' }));
  mocks.error = true;
  view.rerender(<StudentOnboardingFees caseId="case-1" canManage />);
  expect(screen.queryByText('Completed in Admissions')).not.toBeInTheDocument();
  expect(screen.getByText('Saved receipt preview')).toBeInTheDocument();
  expect(screen.getByLabelText('Embedded fee collection')).toBe(collection);
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Confirm fee structure' })).not.toBeInTheDocument();
  expect(shikshaMitraToast.error).toHaveBeenCalledWith(
    expect.objectContaining({
      message: 'Fee structures could not be refreshed. Retry before making changes.',
    })
  );
  expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  expect(mocks.candidatesRefetch).not.toHaveBeenCalled();
  expect(mocks.confirm).not.toHaveBeenCalled();
});
it('keeps fee confirmation unavailable to viewers', () => {
  render(<StudentOnboardingFees caseId="case-1" canManage={false} />);
  expect(screen.getByRole('button', { name: 'Confirm fee structure' })).toBeDisabled();
});

it('hides collect-later metadata without assigning or collecting a fee on view', () => {
  mocks.deferral = {
    stageId: 'payment-stage',
    reason: 'Parent will pay during Onboarding.',
    deferredAt: '2026-10-14T06:00:00Z',
    deferredBy: 'counsellor-1',
  };
  render(<StudentOnboardingFees caseId="case-1" canManage />);
  expect(screen.queryByText('Collection deferred from Admissions')).not.toBeInTheDocument();
  expect(screen.queryByText(mocks.deferral.reason)).not.toBeInTheDocument();
  expect(screen.queryByText(/^Deferred /)).not.toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Fee Structure' })).toBeVisible();
  expect(screen.queryByLabelText('Embedded fee collection')).not.toBeInTheDocument();
  expect(mocks.confirm).not.toHaveBeenCalled();
});
it('keeps activated fee snapshots read-only', () => {
  mocks.enrolled = true;
  render(<StudentOnboardingFees caseId="case-1" canManage />);
  expect(screen.getByRole('button', { name: 'Confirm fee structure' })).toBeDisabled();
});
it('reports failed fee reads through the standard toast and blocks confirmation', () => {
  mocks.error = true;
  render(<StudentOnboardingFees caseId="case-1" canManage />);
  expect(shikshaMitraToast.error).toHaveBeenCalledWith(
    expect.objectContaining({
      message: 'Fee structures could not be refreshed. Retry before making changes.',
    })
  );
  expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  expect(mocks.candidatesRefetch).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Confirm fee structure' })).toBeDisabled();
  expect(mocks.confirm).not.toHaveBeenCalled();
});

it('keeps the mounted receipt preview and saved snapshot when a post-payment context refresh fails', () => {
  mocks.selected = true;
  const view = render(<StudentOnboardingFees caseId="case-1" canManage />);
  fireEvent.click(screen.getByRole('button', { name: 'Show saved receipt' }));
  const collection = screen.getByLabelText('Embedded fee collection');
  mocks.locked = true;
  mocks.error = true;
  view.rerender(<StudentOnboardingFees caseId="case-1" canManage />);
  expect(screen.getByText('Saved receipt preview')).toBeInTheDocument();
  expect(screen.getByLabelText('Embedded fee collection')).toBe(collection);
  expect(collection).toHaveAttribute('data-disabled', 'true');
  expect(shikshaMitraToast.error).toHaveBeenCalledWith(
    expect.objectContaining({
      message: 'Fee structures could not be refreshed. Retry before making changes.',
    })
  );
  expect(screen.getByText('CBSE English Class 1 · Revision 1')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Confirm fee structure' })).toBeDisabled();
  fireEvent.submit(screen.getByRole('button', { name: 'Confirm fee structure' }).closest('form')!);
  expect(mocks.confirm).not.toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  expect(mocks.candidatesRefetch).not.toHaveBeenCalled();
  expect(mocks.candidatesQuery).toHaveBeenLastCalledWith('case-1', { skip: true });
  mocks.error = false;
  view.rerender(<StudentOnboardingFees caseId="case-1" canManage />);
  expect(screen.getByText('Saved receipt preview')).toBeInTheDocument();
  expect(collection).toHaveAttribute('data-disabled', 'false');
});

it('shows the blocking initial error without mounting collection when there is no current-case data', () => {
  mocks.selected = true;
  mocks.error = true;
  mocks.currentDataAvailable = false;
  render(<StudentOnboardingFees caseId="case-1" canManage />);
  expect(shikshaMitraToast.error).toHaveBeenCalledWith(
    expect.objectContaining({
      message: 'Fee structures could not be loaded.',
    })
  );
  expect(screen.queryByLabelText('Embedded fee collection')).not.toBeInTheDocument();
});

it('shares the same application collection context after confirmation, including activated students', () => {
  mocks.selected = true;
  mocks.enrolled = true;
  render(<StudentOnboardingFees caseId="case-1" canManage />);
  expect(screen.getByRole('button', { name: 'Confirm fee structure' })).toBeDisabled();
  expect(screen.getByLabelText('Embedded fee collection')).toHaveAttribute(
    'data-application',
    'application-1'
  );
  expect(screen.getByLabelText('Embedded fee collection')).toHaveAttribute(
    'data-disabled',
    'false'
  );
});

it('locks paid fee selection fields while allowing the identical snapshot to be confirmed for Onboarding', async () => {
  mocks.selected = true;
  mocks.locked = true;
  render(<StudentOnboardingFees caseId="case-1" canManage />);
  expect(screen.queryByRole('combobox', { name: 'Fee structure' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Confirm fee structure' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Confirm fee structure' }));
  await waitFor(() =>
    expect(mocks.confirm).toHaveBeenCalledWith({
      id: 'case-1',
      concurrencyStamp: 'case-stamp',
      structureId: 'fee-1',
      optionalHeadIds: [],
    })
  );
});

it('confirms the historical paid snapshot when the current Finance catalog no longer lists it', async () => {
  mocks.selected = true;
  mocks.locked = true;
  mocks.currentCandidatesAvailable = false;
  render(<StudentOnboardingFees caseId="case-1" canManage />);
  expect(screen.getByText('CBSE English Class 1 · Revision 1')).toBeVisible();
  expect(screen.queryByRole('combobox', { name: 'Fee structure' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Expand Fee Structure' }));
  expect(screen.getByRole('list', { name: 'Selected fee heads' })).toHaveTextContent('Tuition');
  expect(screen.queryByText(/No fee structure available/)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Confirm fee structure' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Confirm fee structure' }));
  await waitFor(() =>
    expect(mocks.confirm).toHaveBeenCalledWith({
      id: 'case-1',
      concurrencyStamp: 'case-stamp',
      structureId: 'fee-1',
      optionalHeadIds: [],
    })
  );
});
