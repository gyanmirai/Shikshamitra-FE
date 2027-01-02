import { it, vi, expect, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, screen, waitFor, fireEvent, render as renderView } from '@testing-library/react';

import StudentOnboardingWorkflowDocuments from './student-onboarding-workflow-documents';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const render = (view: React.ReactNode) =>
  renderView(<ThemeProvider theme={createTheme(defaultSettings)}>{view}</ThemeProvider>);
vi.mock('src/components/iconify', () => ({ Iconify: () => <span /> }));

const mocks = vi.hoisted(() => ({
  empty: false,
  loading: false,
  original: vi.fn(() => ({ unwrap: () => Promise.resolve() })),
  receipt: vi.fn(() => ({ unwrap: () => Promise.resolve() })),
  checkOriginal: vi.fn(() => ({ unwrap: () => Promise.resolve() })),
  upload: vi.fn(() => ({ unwrap: () => Promise.resolve() })),
  checklist: vi.fn(),
  summary: {
    applicationId: 'app-1',
    stageInstanceId: 'stage-1',
    concurrencyStamp: 'app-stamp',
    policy: null,
    requirements: [{ code: 'birth', name: 'Birth certificate', evidence: [], canCheckPhysicalOriginal: true, canRecordPhysicalReceipt: true }],
  },
}));
vi.mock('./student-onboarding-document-workspace', () => ({
  StudentOnboardingDocumentWorkspace: ({
    onCheckOriginal,
    onRecordPhysicalReceipt,
    checkOriginalDisabled,
  }: {
    onCheckOriginal?: (requirement: (typeof mocks.summary.requirements)[number]) => void;
    onRecordPhysicalReceipt?: (requirement: (typeof mocks.summary.requirements)[number]) => void;
    checkOriginalDisabled: boolean;
  }) => (<>
    <button
      type="button"
      disabled={checkOriginalDisabled}
      onClick={() => {
        onCheckOriginal?.(mocks.summary.requirements[0]);
        onCheckOriginal?.(mocks.summary.requirements[0]);
      }}
    >
      Mark original checked
    </button>
    <button type="button" onClick={() => onRecordPhysicalReceipt?.(mocks.summary.requirements[0])}>Mark physical copy received</button>
  </>),
}));
vi.mock('src/redux/student/admissions/admission-document-verification-api', () => ({
  useRecordAdmissionDocumentPhysicalReceiptMutation: () => [vi.fn(), { isLoading: false }],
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
vi.mock('./student-onboarding-documents', () => ({
  default: () => <div>Legacy requirements</div>,
}));
vi.mock('src/screens/student/admissions/document-verification/use-document-permissions', () => ({
  useDocumentPermissions: () => ({
    view: true,
    upload: true,
    original: true,
    review: true,
    waive: true,
    download: true,
  }),
}));
vi.mock('src/screens/student/admissions/document-verification/document-checklist-content', () => ({
  DocumentChecklistContent: ({
    permissions,
    readOnly,
    onAction,
  }: {
    permissions: { waive: boolean };
    readOnly: boolean;
    onAction: (action: string, requirement: unknown) => void;
  }) => {
    mocks.checklist({ permissions, readOnly, onAction });
    return (
      <div>
        Birth certificate
        {!readOnly && (
          <>
            <button type="button" onClick={() => onAction('upload', mocks.summary.requirements[0])}>
              Upload document
            </button>
          </>
        )}
      </div>
    );
  },
}));
vi.mock('src/components/customDialog', () => ({
  default: ({
    children,
    formProps,
  }: {
    children: React.ReactNode;
    formProps?: { onSubmit?: React.FormEventHandler<HTMLFormElement> };
  }) => (
    <div role="dialog">
      <form onSubmit={formProps?.onSubmit}>{children}</form>
    </div>
  ),
  DialogScrollContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('src/redux/student/onboarding/student-onboarding-api', () => ({
  useGetStudentOnboardingWorkflowDocumentsQuery: () => ({
    currentData: mocks.loading ? undefined : mocks.empty ? [] : [mocks.summary],
    isFetching: mocks.loading,
  }),
  useRecordStudentOnboardingWorkflowOriginalMutation: () => [mocks.original],
  useRecordStudentOnboardingWorkflowPhysicalReceiptMutation: () => [mocks.receipt],
  useCheckStudentOnboardingPhysicalOriginalMutation: () => [mocks.checkOriginal],
  useUploadStudentOnboardingWorkflowDocumentMutation: () => [mocks.upload],
  useReviewStudentOnboardingWorkflowDocumentMutation: () => [vi.fn()],
}));
beforeEach(() => {
  mocks.empty = false;
  mocks.loading = false;
  mocks.checklist.mockClear();
  mocks.original.mockClear();
  mocks.receipt.mockClear();
  mocks.checkOriginal.mockClear();
  mocks.upload.mockClear();
});
it('renders the common table headers and loading rows before the workflow documents arrive', () => {
  mocks.loading = true;
  render(<StudentOnboardingWorkflowDocuments caseId="case-1" canManage presentation="workspace" />);
  const table = screen.getByRole('table');
  expect(table).toHaveAttribute('aria-busy', 'true');
  expect(screen.getByText('Document Name')).toBeVisible();
  expect(screen.getByText('Format')).toBeVisible();
  expect(screen.getByText('Physical Copy')).toBeVisible();
  expect(screen.getByText('Status')).toBeVisible();
  expect(screen.queryByText('No Applicable Document Requirements.')).not.toBeInTheDocument();
});
it('confirms physical copy receipt through the Onboarding endpoint without recording original evidence', async () => {
  render(<StudentOnboardingWorkflowDocuments caseId="case-1" canManage presentation="workspace" />);
  fireEvent.click(screen.getByRole('button', { name: 'Mark physical copy received' }));
  expect(screen.getByText('Mark Physical Copy Received')).toBeVisible();
  expect(mocks.receipt).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Mark received' }));
  await waitFor(() => expect(mocks.receipt).toHaveBeenCalledExactlyOnceWith({ id: 'case-1', stageId: 'stage-1', code: 'birth', concurrencyStamp: 'app-stamp' }));
  expect(mocks.original).not.toHaveBeenCalled();
  expect(mocks.checkOriginal).not.toHaveBeenCalled();
});
it('sends one physical check even if triggered twice before repaint and permits retry on failure', async () => {
  let rejectCheck!: (error: Error) => void;
  mocks.checkOriginal.mockReturnValueOnce({
    unwrap: () => new Promise<void>((_resolve, reject) => { rejectCheck = reject; }),
  });
  render(<StudentOnboardingWorkflowDocuments caseId="case-1" canManage presentation="workspace" />);
  const action = screen.getByRole('button', { name: 'Mark original checked' });
  fireEvent.click(action);
  expect(action).toBeDisabled();
  expect(mocks.checkOriginal).toHaveBeenCalledExactlyOnceWith({
    id: 'case-1',
    stageId: 'stage-1',
    code: 'birth',
  });
  await act(async () => rejectCheck(new Error('network')));
  expect(action).toBeEnabled();
  fireEvent.click(action);
  await waitFor(() => expect(action).toBeEnabled());
  expect(mocks.checkOriginal).toHaveBeenCalledTimes(2);
  expect(mocks.original).not.toHaveBeenCalled();
});
it('reuses Offering requirements and disables the waiver capability', () => {
  render(<StudentOnboardingWorkflowDocuments caseId="case-1" canManage />);
  expect(screen.getByText('Birth certificate')).toBeInTheDocument();
  expect(mocks.checklist).toHaveBeenCalledWith(
    expect.objectContaining({ permissions: expect.objectContaining({ waive: false }) })
  );
});
it('retains document notes on Cancel and only closes after an explicit discard', () => {
  render(<StudentOnboardingWorkflowDocuments caseId="case-1" canManage />);
  fireEvent.click(screen.getByRole('button', { name: 'Upload document' }));
  fireEvent.change(screen.getByLabelText('Notes'), {
    target: { value: 'Keep these notes' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.getByLabelText('Notes')).toHaveValue('Keep these notes');
  fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
  expect(screen.getByLabelText('Notes')).toHaveValue('Keep these notes');
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
  expect(screen.queryByLabelText('Notes')).not.toBeInTheDocument();
  expect(mocks.upload).not.toHaveBeenCalled();
});
it('exposes no retired original recording action to an editable case', () => {
  render(<StudentOnboardingWorkflowDocuments caseId="case-1" canManage />);
  expect(screen.queryByRole('button', { name: 'Record physical original' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Upload document' })).toBeEnabled();
  expect(mocks.original).not.toHaveBeenCalled();
});

it('shows the selected file before submitting through the shared Admission upload fields', async () => {
  render(<StudentOnboardingWorkflowDocuments caseId="case-1" canManage />);
  fireEvent.click(screen.getByRole('button', { name: 'Upload document' }));
  const file = new File(['birth certificate'], 'birth-certificate.pdf', {
    type: 'application/pdf',
  });
  const fileInput = screen
    .getByRole('group', { name: 'Document' })
    .querySelector('input[type="file"]');
  expect(fileInput).not.toBeNull();
  fireEvent.change(fileInput!, { target: { files: [file] } });
  expect(screen.getByRole('status')).toHaveTextContent('Selected file: birth-certificate.pdf');
  expect(mocks.upload).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() =>
    expect(mocks.upload).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'case-1',
        stageId: 'stage-1',
        code: 'birth',
        concurrencyStamp: 'app-stamp',
        file,
      })
    )
  );
});
it('keeps the document and notes available to retry after an upload outage', async () => {
  mocks.upload.mockReturnValueOnce({
    unwrap: vi.fn().mockRejectedValue({
      status: 503,
      data: { detail: 'File uploads are temporarily unavailable.' },
    }),
  });
  render(<StudentOnboardingWorkflowDocuments caseId="case-1" canManage />);
  fireEvent.click(screen.getByRole('button', { name: 'Upload document' }));
  const file = new File(['certificate'], 'birth.pdf', { type: 'application/pdf' });
  const input = screen.getByRole('group', { name: 'Document' }).querySelector('input[type="file"]');
  fireEvent.change(input!, { target: { files: [file] } });
  fireEvent.change(screen.getByLabelText('Notes'), { target: { value: 'Keep these notes' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() => expect(mocks.upload).toHaveBeenCalledTimes(1));
  expect(screen.getByLabelText('Notes')).toHaveValue('Keep these notes');
  expect(screen.getByRole('status')).toHaveTextContent('Selected file: birth.pdf');
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() => expect(mocks.upload).toHaveBeenCalledTimes(2));
  expect(mocks.upload).toHaveBeenLastCalledWith(expect.objectContaining({ file, notes: 'Keep these notes' }));
});

it('shows a read-only checklist to Onboarding viewers', () => {
  render(<StudentOnboardingWorkflowDocuments caseId="case-1" canManage={false} />);
  expect(
    screen.queryByRole('button', { name: 'Upload document' })
  ).not.toBeInTheDocument();
});
it('keeps a frozen empty Offering checklist separate from legacy school requirements', () => {
  mocks.empty = true;
  render(
    <StudentOnboardingWorkflowDocuments caseId="case-1" canManage hasDocumentRequirementsSnapshot />
  );
  expect(
    screen.getByText('This Offering has no required documents.', { exact: false })
  ).toBeVisible();
  expect(screen.queryByText('Legacy requirements')).not.toBeInTheDocument();
  expect(mocks.checklist).not.toHaveBeenCalled();
});
it('uses the legacy checklist only for a case without a frozen document snapshot', () => {
  mocks.empty = true;
  render(
    <StudentOnboardingWorkflowDocuments
      caseId="case-1"
      canManage
      hasDocumentRequirementsSnapshot={false}
    />
  );
  expect(screen.getByText('Legacy requirements')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
