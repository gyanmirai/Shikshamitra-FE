import { createRef } from 'react';
import { vi, it, expect, beforeEach } from 'vitest';
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react';
import { FormPrerequisiteNavigationContext } from 'src/components/form-prerequisites';

import StudentOnboardingFees from './student-onboarding-fees';

import type { StudentOnboardingFeesHandle } from './student-onboarding-fees';

vi.mock('./student-enrollment-payment-status', () => ({ StudentEnrollmentPaymentStatus: () => null }));

vi.mock('src/components/iconify', () => ({
  Iconify: ({ icon }: { icon: string }) => <span aria-hidden="true" data-icon={icon} />,
}));

const mocks = vi.hoisted(() => ({
  confirm: vi.fn(),
  refreshCase: vi.fn(),
  refreshCandidates: vi.fn(),
  state: vi.fn(),
  confirmed: false,
  automatic: false,
  candidates: true,
  failing: false,
  readingError: false,
  selectionError: false,
  optional: false,
}));
const structure = {
  structureId: 'structure-1',
  structureName: 'Class 1',
  revisionNumber: 2,
  heads: [{ feeHeadId: 'tuition', feeHeadName: 'Tuition', isOptional: false }],
};
const unconfirmed = {
  onboardingConfirmed: false,
  automaticallyConfirmedFromAdmissions: false,
  isLocked: false,
  selection: undefined,
};
const confirmed = {
  onboardingConfirmed: true,
  automaticallyConfirmedFromAdmissions: true,
  isLocked: true,
  selection: structure,
};
const manuallyConfirmed = { ...confirmed, automaticallyConfirmedFromAdmissions: false };
const optionalStructure = {
  ...structure,
  heads: [...structure.heads, { feeHeadId: 'trip', feeHeadName: 'Trip', isOptional: true }],
};
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: {
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    dismiss: vi.fn(),
    success: vi.fn(),
  },
}));
vi.mock('src/components/shaking-text-field', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('src/components/custom-select', () => ({
  default: ({
    label,
    value,
    options,
    disabled,
    onChange,
    multiple,
  }: {
    label: string;
    value: string | string[];
    options: { value: string; label: string }[];
    disabled: boolean;
    onChange: (value: string | string[]) => void;
    multiple?: boolean;
  }) => (
    <select
      aria-label={label}
      value={value}
      disabled={disabled}
      multiple={multiple}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="" />
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  ),
}));
vi.mock('../../admissions/fee-selection/admission-fee-collection-panel', () => ({
  default: ({
    onOpenChange,
    disabled,
  }: {
    onOpenChange: (open: boolean) => void;
    disabled: boolean;
  }) => (
    <button type="button" disabled={disabled} onClick={() => onOpenChange(true)}>
      Collect fees
    </button>
  ),
}));
vi.mock('src/redux/student/onboarding/student-onboarding-api', () => ({
  useGetStudentOnboardingCaseQuery: () => ({
    currentData: {
      id: 'case-1',
      concurrencyStamp: 'cached-stamp',
      status: 0,
      applicationId: 'app-1',
      intendedBoardName: 'CBSE',
      intendedMediumName: 'English',
      intendedStandardName: 'Class 2',
      academicYearName: '2026-2027',
    },
    refetch: mocks.refreshCase,
    isError: mocks.readingError,
    isFetching: false,
  }),
  useGetStudentOnboardingFeeStructureQuery: () => ({
    currentData: mocks.confirmed ? (mocks.automatic ? confirmed : manuallyConfirmed) : unconfirmed,
    isError: mocks.selectionError,
    isFetching: false,
  }),
  useGetStudentOnboardingFeeCandidatesQuery: () => ({
    currentData: mocks.candidates ? [mocks.optional ? optionalStructure : structure] : [],
    refetch: mocks.refreshCandidates,
    isError: false,
    isFetching: false,
    isLoading: false,
  }),
  useConfirmStudentOnboardingFeeStructureMutation: () => [mocks.confirm, { isLoading: false }],
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.confirmed = false;
  mocks.automatic = false;
  mocks.candidates = true;
  mocks.failing = false;
  mocks.readingError = false;
  mocks.selectionError = false;
  mocks.optional = false;
  mocks.refreshCase.mockReturnValue({
    unwrap: () => Promise.resolve({ concurrencyStamp: 'fresh-stamp', status: 0 }),
  });
  mocks.confirm.mockReturnValue({ unwrap: () => Promise.resolve({}) });
});

function setup(
  props: {
    disabled?: boolean;
    canManage?: boolean;
    onOpenAssignment?: () => void;
    onConfirmationErrorChange?: (caseId: string, hasError: boolean) => void;
  } = {}
) {
  const editorRef = createRef<StudentOnboardingFeesHandle>();
  render(
    <StudentOnboardingFees
      caseId="case-1"
      canManage
      compact
      editorRef={editorRef}
      onStateChange={mocks.state}
      {...props}
    />
  );
  return editorRef;
}

it('saves the selected fee using a fresh case stamp from the parent footer', async () => {
  const ref = setup({ disabled: true });
  expect(screen.getByRole('button', { name: 'Assign fee structure' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Fee structure'), { target: { value: 'structure-1' } });
  await waitFor(() => expect(screen.getByText('Class 1 · Revision 2')).toBeVisible());
  const changeStructure = screen.getByRole('button', { name: 'Change fee structure' });
  expect(changeStructure.querySelector('[data-icon="solar:pen-bold"]')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Confirm fee structure' })).not.toBeInTheDocument();
  await act(() => ref.current!.save());
  expect(mocks.refreshCase).toHaveBeenCalledOnce();
  expect(mocks.confirm).toHaveBeenCalledWith({
    id: 'case-1',
    concurrencyStamp: 'fresh-stamp',
    structureId: 'structure-1',
    optionalHeadIds: [],
  });
  expect(mocks.state).toHaveBeenLastCalledWith(
    expect.objectContaining({ dirty: false, busy: false })
  );
});

it('submits a chosen fee structure from the standalone editor footer', async () => {
  render(
    <>
      <StudentOnboardingFees caseId="case-1" canManage compact formId="fees-editor" />
      <button type="submit" form="fees-editor">
        Confirm fee structure
      </button>
    </>
  );

  const structurePicker = screen.getByLabelText('Fee structure');
  expect(structurePicker).toHaveValue('');
  fireEvent.change(structurePicker, { target: { value: 'structure-1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm fee structure' }));

  await waitFor(() =>
    expect(mocks.confirm).toHaveBeenCalledExactlyOnceWith({
      id: 'case-1',
      concurrencyStamp: 'fresh-stamp',
      structureId: 'structure-1',
      optionalHeadIds: [],
    })
  );
});

it('uses the shared assignment sections and confirms selected optional heads via Onboarding before activation', async () => {
  mocks.optional = true;
  render(
    <>
      <StudentOnboardingFees caseId="case-1" canManage compact formId="fees-editor" financeDrawerLayout />
      <button type="submit" form="fees-editor">Confirm fee structure</button>
    </>
  );
  fireEvent.change(screen.getByLabelText('Fee structure'), { target: { value: 'structure-1' } });
  expect(screen.getByText('Mandatory Fee Heads')).toBeVisible();
  expect(screen.getByText('Tuition')).toBeVisible();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Trip' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm fee structure' }));
  await waitFor(() => expect(mocks.confirm).toHaveBeenCalledExactlyOnceWith({
    id: 'case-1',
    concurrencyStamp: 'fresh-stamp',
    structureId: 'structure-1',
    optionalHeadIds: ['trip'],
  }));
});

it('shows the shared Finance prerequisite and supports in-place settings and refresh without an enrollment', () => {
  mocks.candidates = false;
  const open = vi.fn();
  render(
    <FormPrerequisiteNavigationContext.Provider value={{ href: '/finance/settings/fee-structure', open }}>
      <StudentOnboardingFees caseId="case-1" canManage compact formId="fees-editor" financeDrawerLayout />
    </FormPrerequisiteNavigationContext.Provider>
  );
  expect(screen.getByText('Publish a fee structure first')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Set up fee structure' }));
  expect(open).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Refresh options' }));
  expect(mocks.refreshCandidates).toHaveBeenCalledOnce();
  expect(mocks.confirm).not.toHaveBeenCalled();
});

it('keeps fee structure settings unavailable without the Finance setup grant', () => {
  mocks.candidates = false;
  const open = vi.fn();
  render(
    <FormPrerequisiteNavigationContext.Provider value={{ href: '/finance/settings/fee-structure', open, disabled: true }}>
      <StudentOnboardingFees caseId="case-1" canManage compact formId="fees-editor" financeDrawerLayout />
    </FormPrerequisiteNavigationContext.Provider>
  );
  expect(screen.getByRole('button', { name: 'Set up fee structure' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Refresh options' })).toBeEnabled();
  expect(open).not.toHaveBeenCalled();
});

it('assigns the selected fee structure before activation from the Enrollment fees section', async () => {
  setup();
  const action = screen.getByRole('button', { name: 'Assign fee structure' });
  expect(action).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Collapse Fee Structure' }));
  expect(screen.getByRole('button', { name: 'Expand Fee Structure' })).toBeInTheDocument();
  fireEvent.click(action);
  expect(screen.getByRole('button', { name: 'Collapse Fee Structure' })).toBeInTheDocument();
  const confirmAction = screen.getByRole('button', { name: 'Confirm fee structure' });
  expect(confirmAction).toBeDisabled();
  expect(mocks.confirm).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Fee structure'), { target: { value: 'structure-1' } });
  await waitFor(() => expect(confirmAction).toBeEnabled());
  fireEvent.click(confirmAction);
  await waitFor(() => expect(mocks.confirm).toHaveBeenCalledExactlyOnceWith({
    id: 'case-1',
    concurrencyStamp: 'fresh-stamp',
    structureId: 'structure-1',
    optionalHeadIds: [],
  }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Assign fee structure' })).not.toBeInTheDocument());
});

it('opens assignment before activation but prevents confirmation with no published structure', () => {
  mocks.candidates = false;
  setup();
  const action = screen.getByRole('button', { name: 'Assign fee structure' });
  expect(action).toBeEnabled();
  fireEvent.click(action);
  expect(screen.queryByRole('button', { name: 'Confirm fee structure' })).not.toBeInTheDocument();
  expect(screen.getByText('No fee structure available')).toBeVisible();
  expect(screen.getByText('CBSE · English · Class 2 · 2026-2027')).toBeVisible();
  expect(screen.getByText(/You can complete enrollment and assign fees later/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Refresh fee structures' })).toBeEnabled();
  expect(mocks.state).toHaveBeenLastCalledWith(expect.objectContaining({ hasMatchingStructures: false }));
  expect(mocks.confirm).not.toHaveBeenCalled();
});

it.each([true, false])('opens the drawer from the Enrollment summary with matching candidates: %s', async (hasCandidates) => {
  mocks.candidates = hasCandidates;
  const onOpenAssignment = vi.fn();
  const ref = setup({ onOpenAssignment });
  fireEvent.click(screen.getByRole('button', { name: 'Assign fee structure' }));
  expect(onOpenAssignment).toHaveBeenCalledOnce();
  expect(screen.queryByLabelText('Fee structure')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Confirm fee structure' })).not.toBeInTheDocument();
  if (!hasCandidates) expect(screen.getByText('No fee structure available')).toBeVisible();
  await act(() => ref.current!.save({ allowIncomplete: true }));
  expect(mocks.confirm).not.toHaveBeenCalled();
});

it('does not reconfirm a completed Admissions selection even without manage permission', async () => {
  mocks.confirmed = true;
  mocks.automatic = true;
  const ref = setup({ canManage: false });
  await act(() => ref.current!.save());
  expect(mocks.refreshCase).not.toHaveBeenCalled();
  expect(mocks.confirm).not.toHaveBeenCalled();
});

it('allows optional blank fees but validates an explicit standalone confirmation', async () => {
  mocks.candidates = false;
  const ref = setup();
  await act(() => ref.current!.save({ allowIncomplete: true }));
  await act(async () => {
    await expect(ref.current!.save()).rejects.toThrow('Choose a published fee structure.');
  });
  expect(mocks.confirm).not.toHaveBeenCalled();
  expect(screen.getByRole('alert')).toHaveTextContent('No fee structure available');
});

it('allows optional empty fees through the activation save without confirming or reading a new case stamp', async () => {
  mocks.candidates = false;
  const ref = setup();
  await act(() => ref.current!.save({ allowIncomplete: true }));
  expect(mocks.confirm).not.toHaveBeenCalled();
  expect(mocks.refreshCase).not.toHaveBeenCalled();
});

it('does not let an untouched unavailable fee read block activation when no fee is being changed', async () => {
  mocks.candidates = false;
  mocks.readingError = true;
  const ref = setup();
  await act(() => ref.current!.save({ allowIncomplete: true }));
  expect(mocks.confirm).not.toHaveBeenCalled();
});

it('keeps a single available fee structure optional until staff select it', async () => {
  const ref = setup();
  expect(screen.getByLabelText('Fee structure')).toHaveValue('');
  await act(() => ref.current!.save({ allowIncomplete: true }));
  expect(mocks.confirm).not.toHaveBeenCalled();
});

it('allows untouched confirmed fees through activation after an independent fee refresh fails', async () => {
  mocks.confirmed = true;
  mocks.selectionError = true;
  const ref = setup();
  await act(() => ref.current!.save({ allowIncomplete: true }));
  expect(mocks.confirm).not.toHaveBeenCalled();
  expect(mocks.refreshCase).not.toHaveBeenCalled();
});

it('retains the draft and exposes server failure to the parent', async () => {
  const onConfirmationErrorChange = vi.fn();
  mocks.confirm.mockReturnValue({
    unwrap: () =>
      Promise.reject(
        Object.assign(new Error('Structure changed.'), { data: { detail: 'Structure changed.' } })
      ),
  });
  const ref = setup({ onConfirmationErrorChange });
  fireEvent.change(screen.getByLabelText('Fee structure'), { target: { value: 'structure-1' } });
  await waitFor(() => expect(screen.getByText('Class 1 · Revision 2')).toBeVisible());
  await act(async () => {
    await expect(ref.current!.save({ allowIncomplete: true })).rejects.toMatchObject({
      data: { detail: 'Structure changed.' },
    });
  });
  expect(screen.getByText('Class 1 · Revision 2')).toBeVisible();
  expect(screen.getByText('Structure changed.', { exact: false })).toBeVisible();
  expect(mocks.state).toHaveBeenLastCalledWith(
    expect.objectContaining({ dirty: true, busy: false })
  );
  expect(onConfirmationErrorChange).toHaveBeenLastCalledWith('case-1', true);
  mocks.confirm.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  await act(async () => {
    await ref.current!.save();
  });
  expect(onConfirmationErrorChange).toHaveBeenLastCalledWith('case-1', false);
});

it('reports collection dialog busy and prevents a simultaneous confirmation', async () => {
  mocks.confirmed = true;
  const ref = setup();
  fireEvent.click(screen.getByRole('button', { name: 'Expand Fee Structure' }));
  fireEvent.click(screen.getByRole('button', { name: 'Collect fees' }));
  expect(screen.getByRole('button', { name: 'Collect fees' })).toBeEnabled();
  expect(mocks.state).toHaveBeenLastCalledWith(expect.objectContaining({ busy: true }));
  await act(async () => {
    await expect(ref.current!.save()).rejects.toThrow('Wait for the current fee action');
  });
  expect(mocks.confirm).not.toHaveBeenCalled();
});

it('rejects fee confirmation when query refresh failed', async () => {
  mocks.readingError = true;
  const ref = setup();
  await act(async () => {
    await expect(ref.current!.save()).rejects.toThrow('Refresh fee structures before saving.');
  });
  expect(mocks.confirm).not.toHaveBeenCalled();
});

it('does not submit an unconfirmed structure without manage permission', async () => {
  const ref = setup({ canManage: false });
  expect(screen.queryByRole('button', { name: 'Assign fee structure' })).not.toBeInTheDocument();
  await act(async () => {
    await expect(ref.current!.save()).rejects.toThrow('You do not have permission');
  });
  expect(mocks.confirm).not.toHaveBeenCalled();
});

it('guards repeated parent saves while the first confirmation is running', async () => {
  let finish!: () => void;
  mocks.confirm.mockReturnValue({
    unwrap: () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  });
  const ref = setup();
  fireEvent.change(screen.getByLabelText('Fee structure'), { target: { value: 'structure-1' } });
  await waitFor(() => expect(screen.getByText('Class 1 · Revision 2')).toBeVisible());
  let first!: ReturnType<StudentOnboardingFeesHandle['save']>;
  await act(async () => {
    first = ref.current!.save();
  });
  await act(async () => {
    await expect(ref.current!.save()).rejects.toThrow('Wait for the current fee action');
  });
  await act(async () => {
    finish();
    await first;
  });
  expect(mocks.confirm).toHaveBeenCalledOnce();
});

it('combines required and optional fee heads in one dropdown after the structure is chosen', async () => {
  mocks.optional = true;
  setup();
  fireEvent.change(screen.getByLabelText('Fee structure'), { target: { value: 'structure-1' } });
  await waitFor(() => expect(screen.getByText('Class 1 · Revision 2')).toBeVisible());
  expect(screen.getAllByRole('listbox')).toHaveLength(1);
  expect(screen.getByLabelText('Fee heads')).toHaveValue(['tuition']);
  expect(screen.getByRole('option', { name: 'Tuition' })).toBeInTheDocument();
  expect(screen.getByRole('option', { name: 'Trip' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Fee Details' })).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Optional fee heads')).not.toBeInTheDocument();
});

it('places the collection action inside Fee Structure in compact mode', () => {
  mocks.confirmed = true;
  setup();
  const structureCard = screen.getByRole('region', { name: /^Fee Structure$/ });
  fireEvent.click(screen.getByRole('button', { name: 'Expand Fee Structure' }));
  const collectButton = screen.getByRole('button', { name: 'Collect fees' });
  expect(collectButton).toBeVisible();
  expect(structureCard).toContainElement(collectButton);
});
