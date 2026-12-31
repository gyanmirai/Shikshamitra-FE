import type { StudentOnboardingCase } from 'src/redux/student/onboarding/student-onboarding-types';

import { ValidationError } from 'yup';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import StudentQuickSetupPage from './student-quick-setup-page';
import { mapOnboardingCaseToItem } from './student-onboarding-model';

const mocks = vi.hoisted(() => ({
  current: undefined as StudentOnboardingCase | undefined,
  academicLoading: false,
  academicBusy: false,
  academicDirty: true,
  grFormatError: undefined as string | undefined,
  feeLoading: false,
  readError: false,
  permissionDenied: false,
  documentsBlocked: false,
  originalsPending: false,
  documentStageBlockers: [] as string[],
  saveAcademic: vi.fn(),
  saveFees: vi.fn(),
  getCase: vi.fn(),
  previewActivation: vi.fn(),
  activate: vi.fn(),
  refresh: vi.fn(),
  refreshLogin: vi.fn(),
  deliverySent: false,
  sendCredentials: vi.fn(),
  credentialSelection: { selectedCount: 0, canSend: false, parentSelected: false } as {
    selectedCount: number;
    canSend: boolean;
    parentSelected?: boolean;
  },
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
  refreshPlacements: vi.fn(),
  events: [] as string[],
  parentContext: undefined as
    | {
        loaded: boolean;
        blockedReason?: string;
        selection?: {
          relationship: 'father' | 'mother';
          expectedEmail: string;
          expectedUserId: string;
        };
      }
    | undefined,
}));

vi.mock('src/components/iconify', () => ({
  Iconify: () => <span />,
}));
vi.mock('../../components/student-photo-avatar', () => ({
  default: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));
vi.mock('src/components/scrollbar', async () => {
  const { forwardRef } = await import('react');
  return {
    Scrollbar: forwardRef<HTMLDivElement, { children: React.ReactNode }>(({ children }, ref) => (
      <div ref={ref}>{children}</div>
    )),
  };
});
vi.mock('src/components/form-section-card', () => ({
  FormSectionHeader: ({
    title,
    action,
    description,
  }: {
    title: string;
    action?: React.ReactNode;
    description?: string;
  }) => (
    <div>
      <h3>{title}</h3>
      {description}
      {action}
    </div>
  ),
  FormSectionCard: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section aria-label={title}>
      <h3>{title}</h3>
      {children}
    </section>
  ),
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: {
    error: mocks.error,
    warning: mocks.warning,
    info: vi.fn(),
    dismiss: vi.fn(),
    success: mocks.success,
  },
}));
vi.mock('src/redux/student/onboarding/student-onboarding-api', () => ({
  useLazyGetStudentOnboardingCaseQuery: () => [mocks.getCase],
  useLazyPreviewStudentOnboardingActivationQuery: () => [mocks.previewActivation],
  useActivateStudentOnboardingMutation: () => [mocks.activate],
  useRefreshStudentOnboardingReadinessMutation: () => [mocks.refresh],
  useGetStudentOnboardingCredentialsQuery: () => ({
    currentData: {
      recipients: [
        { email: 'student@example.test' },
        {
          email: 'parent@example.test',
          delivery: { status: mocks.deliverySent ? 'Sent' : 'NotRequested' },
        },
      ],
    },
  }),
  useGetStudentOnboardingWorkflowDocumentsQuery: () => ({
    currentData: [
      {
        isActive: false,
        requirements: [
          {
            status: mocks.documentsBlocked ? 'rejected' : 'accepted',
            isRequired: true,
            collectionMode: 'upload',
            physicalOriginalRequired: mocks.originalsPending,
            blockers: [],
          },
        ],
        blockers: mocks.documentStageBlockers,
      },
    ],
  }),
}));
vi.mock('./use-student-quick-setup-academic', () => ({
  useStudentQuickSetupAcademic: () => ({
    caseData: mocks.current,
    busy: mocks.academicBusy,
    loading: mocks.academicLoading,
    dirty: mocks.academicDirty,
    grFormatError: mocks.grFormatError,
    readError: mocks.readError,
    permissionDenied: mocks.permissionDenied,
    retry: vi.fn(),
    placements: { refetch: mocks.refreshPlacements },
    save: mocks.saveAcademic,
  }),
}));
vi.mock('./student-quick-setup-academic', () => ({
  default: () => (
    <section aria-label="Class & Numbers">
      <h3>Class & Numbers</h3>
    </section>
  ),
}));
vi.mock('./student-onboarding-fees', async () => {
  const { useEffect, useImperativeHandle } = await import('react');
  return {
    default: function MockFeeEditor({
      editorRef,
      onStateChange,
      onOpenAssignment,
    }: {
      editorRef: React.Ref<{ save: typeof mocks.saveFees }>;
      onOpenAssignment: () => void;
      onStateChange: (state: {
        dirty: boolean;
        busy: boolean;
        loading: boolean;
        canSave: boolean;
      }) => void;
    }) {
      useImperativeHandle(editorRef, () => ({ save: mocks.saveFees }));
      useEffect(() => {
        onStateChange({ dirty: false, busy: false, loading: mocks.feeLoading, canSave: true });
      }, [onStateChange]);
      return (
        <>
          <p>Published fee structure</p>
          <button type="button" onClick={onOpenAssignment}>Assign fee structure</button>
        </>
      );
    },
  };
});
vi.mock('./student-onboarding-portal-accounts', async () => {
  const { forwardRef, useEffect, useImperativeHandle } = await import('react');
  return {
    default: forwardRef(
      (
        {
          onBusyChange,
          onParentStateChange,
          onSelectionStateChange,
          student,
          canManage,
        }: {
          onBusyChange: (busy: boolean) => void;
          canManage: boolean;
          student: { id: string };
          onParentStateChange: (state: { caseId: string; loaded: boolean }) => void;
          onSelectionStateChange: (state: { selectedCount: number; canSend: boolean }) => void;
        },
        ref
      ) => {
        useImperativeHandle(ref, () => ({
          refresh: mocks.refreshLogin,
          sendSelected: async (afterActivation = false) => {
            mocks.events.push(afterActivation ? 'send-after-activation' : 'send-selected');
            return mocks.sendCredentials();
          },
        }));
        useEffect(() => {
          onParentStateChange({ caseId: student.id, ...(mocks.parentContext || { loaded: true }) });
        }, [onParentStateChange, student.id]);
        useEffect(() => {
          onSelectionStateChange?.(mocks.credentialSelection);
        }, [onSelectionStateChange]);
        return (
          <>
            <button type="button" disabled={!canManage} onClick={mocks.sendCredentials}>
              Send Credentials
            </button>
            <button type="button" onClick={() => onBusyChange(true)}>
              Start credential request
            </button>
            <button type="button" onClick={() => onBusyChange(false)}>
              Finish credential request
            </button>
          </>
        );
      }
    ),
  };
});
vi.mock('./student-onboarding-workflow-documents', () => ({
  default: () => <p>Admission document verification</p>,
}));

const makeCase = (overrides: Partial<StudentOnboardingCase> = {}): StudentOnboardingCase => ({
  id: 'case-1',
  documentUploadsEnabled: true,
  concurrencyStamp: 'initial-stamp',
  applicationId: 'application-1',
  applicationNumber: 'APP-2026-000005',
  applicantId: 'applicant-1',
  studentId: 'student-1',
  studentName: 'Aarav UXTest',
  offeringId: 'offering-1',
  offeringCode: 'OFFER-1',
  academicYearId: 'year-1',
  academicYearName: '2026-2027',
  intendedBoardId: 'board-1',
  intendedBoardName: 'CBSE',
  intendedMediumId: 'medium-1',
  intendedMediumName: 'English',
  intendedStageId: 'stage-1',
  intendedStandardId: 'class-1',
  intendedStandardName: 'Class 1',
  status: 1,
  dueAt: '2026-10-19T00:00:00Z',
  isHistoricalBackfill: false,
  divisionId: 'division-a',
  divisionName: 'A',
  grNumber: 'GR-0001',
  rollNumber: 8,
  progressPercent: 80,
  isOverdue: false,
  steps: [],
  events: [],
  ...overrides,
});

const renderPage = (overrides = {}) => {
  const props = {
    student: mapOnboardingCaseToItem(makeCase()),
    canManage: true,
    academicYearId: 'year-1',
    onClose: vi.fn(),
    onShowDetails: vi.fn(),
    onShowFees: vi.fn(),
    onStateChange: vi.fn(),
    ...overrides,
  };
  return { ...render(<StudentQuickSetupPage {...props} />), props };
};

describe('single-student setup page', () => {
  it('delegates the pending fee action to the Enrollment Fees drawer', () => {
    const { props } = renderPage({ initialSection: 'fees' });
    fireEvent.click(screen.getByRole('button', { name: 'Assign fee structure' }));
    expect(props.onShowFees).toHaveBeenCalledOnce();
    expect(mocks.saveFees).not.toHaveBeenCalled();
  });
  it('shows a disabled send action in open App Login when no eligible recipient is selected', () => {
    mocks.current = makeCase({ studentEnrollmentId: 'enrollment-1', status: 4 });
    mocks.deliverySent = true;
    renderPage();
    const toggle = screen.getByRole('button', { name: 'Expand App Login' });
    expect(toggle).toHaveTextContent('1 login sent');
    expect(screen.queryByRole('button', { name: 'Refresh App Login' })).not.toBeInTheDocument();
    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh App Login' }));
    expect(mocks.refreshLogin).toHaveBeenCalledOnce();
    const send = screen.getByRole('button', { name: 'Send Login Details' });
    expect(send).toBeDisabled();
    fireEvent.click(send);
    expect(mocks.sendCredentials).not.toHaveBeenCalled();
  });

  it('reopens App Login when a selected login request fails from the footer', async () => {
    mocks.current = makeCase({ studentEnrollmentId: 'enrollment-1', status: 4 });
    mocks.credentialSelection = { selectedCount: 1, canSend: true };
    mocks.sendCredentials.mockResolvedValue({ requested: 1, submitted: 0, queued: 0, failed: 1 });
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Send Login Details' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Collapse App Login' })).toHaveAttribute(
        'aria-expanded',
        'true'
      )
    );
    expect(mocks.activate).not.toHaveBeenCalled();
  });

  it('reveals unresolved required documents and reopens them after a blocked activation', async () => {
    mocks.documentsBlocked = true;
    mocks.previewActivation.mockReturnValue({
      unwrap: async () => makeCase({ lastError: 'Verify the required transfer certificate.' }),
    });
    renderPage();
    expect(screen.getByText('Pending')).toBeVisible();
    expect(screen.queryByText('Approved', { exact: true })).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Collapse Admission & Documents' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save & Activate' }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: 'Collapse Admission & Documents' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
    expect(mocks.activate).not.toHaveBeenCalled();
  });

  it('explains and retains separate physical-original follow-ups across activation', async () => {
    mocks.originalsPending = true;
    renderPage();

    expect(screen.getByText('1 original pending')).toBeVisible();
    expect(screen.getByText('Separate original checks can be completed here after activation.'))
      .toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Save & Activate' }));

    expect(await screen.findByText('Student active')).toBeVisible();
    expect(screen.getByText('1 original pending')).toBeVisible();
  });
  it.each([
    'This document verification stage is read-only.',
    'Documents can be prepared now. Continue admission from the current journey stage.',
  ])('shows approved documents without a warning for the stage notice "%s"', (notice) => {
    mocks.current = makeCase({ admissionConfirmed: true, studentEnrollmentId: 'enrollment-1' });
    mocks.documentStageBlockers = [notice];
    renderPage();
    expect(screen.getByText('Approved', { exact: true })).toBeVisible();
    expect(screen.queryByText('Admission approved')).not.toBeInTheDocument();
    expect(screen.queryByText('Review documents')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Expand Admission & Documents' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
  });

  it('still shows a stage blocker alongside the inactive-stage notice', () => {
    mocks.documentStageBlockers = [
      'This document verification stage is read-only.',
      'Verify the required transfer certificate.',
    ];
    renderPage();
    expect(screen.getByText('Pending review')).toBeVisible();
    expect(screen.queryByText('Approved', { exact: true })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Collapse Admission & Documents' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
  });

  it('keeps the App Login header free of the saved-email count', () => {
    renderPage();
    expect(screen.queryByText('2 email addresses saved')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Expand App Login' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    expect(screen.getByRole('button', { name: 'Expand Admission & Documents' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Expand App Login' }));
    expect(screen.getByRole('button', { name: 'Send Credentials' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Collapse App Login' }));
    expect(mocks.sendCredentials).not.toHaveBeenCalled();
    expect(mocks.activate).not.toHaveBeenCalled();
  });
  it('lets staff recheck an active case left unfinished by historical login requirements', async () => {
    mocks.current = makeCase({ status: 3, studentEnrollmentId: 'enrollment-1' });
    mocks.refresh.mockReturnValue({
      unwrap: async () => makeCase({ status: 4, studentEnrollmentId: 'enrollment-1' }),
    });
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Check completion' }));
    await waitFor(() =>
      expect(mocks.refresh).toHaveBeenCalledWith({
        id: 'case-1',
        concurrencyStamp: mocks.current?.concurrencyStamp,
      })
    );
  });
  beforeEach(() => {
    mocks.documentsBlocked = false;
    mocks.originalsPending = false;
    mocks.documentStageBlockers = [];
    mocks.feeLoading = false;
    mocks.readError = false;
    mocks.permissionDenied = false;
    vi.clearAllMocks();
    mocks.current = makeCase();
    mocks.academicLoading = false;
    mocks.academicBusy = false;
    mocks.academicDirty = true;
    mocks.grFormatError = undefined;
    mocks.deliverySent = false;
    mocks.events = [];
    mocks.credentialSelection = { selectedCount: 0, canSend: false };
    mocks.parentContext = undefined;
    mocks.saveAcademic.mockImplementation(async () => {
      mocks.events.push('academic');
      return makeCase({ concurrencyStamp: 'academic-stamp' });
    });
    mocks.saveFees.mockImplementation(async () => {
      mocks.events.push('fees');
    });
    mocks.getCase.mockImplementation(() => ({
      unwrap: async () => {
        mocks.events.push('reload');
        return mocks.current;
      },
    }));
    mocks.previewActivation.mockImplementation(() => ({
      unwrap: async () => {
        mocks.events.push('preview');
        return makeCase({ status: 2, concurrencyStamp: 'preview-stamp' });
      },
    }));
    mocks.activate.mockImplementation(() => ({
      unwrap: async () => {
        mocks.events.push('activate');
        mocks.current = makeCase({ studentEnrollmentId: 'enrollment-1', status: 4 });
        return mocks.current;
      },
    }));
  });

  it('blocks both save actions while the manual GR format is invalid', () => {
    mocks.grFormatError = 'Enter a GR number in the published format.';
    renderPage();

    expect(screen.getByRole('button', { name: 'Save for Later' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save & Activate' })).toBeDisabled();
    expect(mocks.saveAcademic).not.toHaveBeenCalled();
  });

  it('shows active enrollment and onboarding attention as separate statuses', () => {
    mocks.current = makeCase({ status: 3, studentEnrollmentId: 'enrollment-1' });
    renderPage({ student: mapOnboardingCaseToItem(mocks.current) });

    expect(screen.getByText('Student active')).toBeInTheDocument();
    expect(screen.getByText('Needs attention')).toBeInTheDocument();
  });

  it('shows setup complete after required onboarding work is reconciled', () => {
    mocks.current = makeCase({ status: 4, studentEnrollmentId: 'enrollment-1' });
    renderPage({ student: mapOnboardingCaseToItem(mocks.current) });

    expect(screen.getByText('Student active')).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
  });

  it('keeps academic fields, fees and App Login in one page with the lifecycle actions', () => {
    const { container } = renderPage();
    expect(screen.getByRole('heading', { name: 'Aarav UXTest' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Class & Numbers' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Fees' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'App Login' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save for Later' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Save & Activate' })).toBeEnabled();
    expect(
      screen.queryByRole('button', { name: 'Save, Activate & Send Login Details' })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Admission & Documents' })).toBeInTheDocument();
    expect(screen.queryByText(/Route:/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Back to Students' })).toBeEnabled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(container.querySelector('[aria-modal]')).toBeNull();
    expect(mocks.sendCredentials).not.toHaveBeenCalled();
  });
  it('validates the parent choice before any academic or fee save and preserves manual credentials', async () => {
    mocks.credentialSelection = { selectedCount: 1, canSend: true, parentSelected: true };
    mocks.parentContext = {
      loaded: true,
      blockedReason: 'Choose Father or Mother in App Login before activating.',
    };
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Save, Activate & Send Login Details' }));
    expect(mocks.saveAcademic).not.toHaveBeenCalled();
    expect(mocks.saveFees).not.toHaveBeenCalled();
    expect(mocks.activate).not.toHaveBeenCalled();
    expect(mocks.sendCredentials).not.toHaveBeenCalled();
  });
  it('activates without a parent choice or sending when no login is selected', async () => {
    const selection = {
      relationship: 'mother' as const,
      expectedEmail: 'mother@example.com',
      expectedUserId: 'parent-2',
    };
    mocks.parentContext = { loaded: true, selection, blockedReason: 'Review parent access.' };
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Save & Activate' }));
    await waitFor(() =>
      expect(mocks.activate).toHaveBeenCalledWith(
        expect.objectContaining({
          siblingParentSelection: undefined,
          guardianAccessSelection: undefined,
        })
      )
    );
    expect(mocks.sendCredentials).not.toHaveBeenCalled();
  });

  it('activates first and sends selected login details only after activation succeeds', async () => {
    mocks.credentialSelection = { selectedCount: 2, canSend: true };
    mocks.sendCredentials.mockResolvedValue({ requested: 2, submitted: 2, queued: 0, failed: 0 });
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Save, Activate & Send Login Details' }));

    await waitFor(() =>
      expect(mocks.events).toEqual([
        'academic',
        'fees',
        'preview',
        'activate',
        'send-after-activation',
      ])
    );
    expect(screen.getByText('Student active')).toBeInTheDocument();
    expect(mocks.activate).toHaveBeenCalledOnce();
    expect(mocks.sendCredentials).toHaveBeenCalledOnce();
  });

  it('does not send credentials if activation fails', async () => {
    mocks.credentialSelection = { selectedCount: 1, canSend: true };
    mocks.previewActivation.mockImplementation(() => ({
      unwrap: async () => makeCase({ status: 1, primaryBlocker: 'Verify the required document.' }),
    }));
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Save, Activate & Send Login Details' }));

    await waitFor(() => expect(mocks.error).toHaveBeenCalled());
    expect(mocks.events).not.toContain('send-after-activation');
    expect(mocks.sendCredentials).not.toHaveBeenCalled();
  });

  it('disables the combined action when a selected recipient needs review', () => {
    mocks.credentialSelection = { selectedCount: 1, canSend: false };
    renderPage();

    expect(
      screen.getByRole('button', { name: 'Save, Activate & Send Login Details' })
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save for Later' })).toBeEnabled();
  });

  it('keeps the student active when credential sending fails after activation', async () => {
    mocks.credentialSelection = { selectedCount: 1, canSend: true };
    mocks.sendCredentials.mockRejectedValueOnce(new Error('email sender unavailable'));
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Save, Activate & Send Login Details' }));

    await waitFor(() => expect(mocks.events).toContain('send-after-activation'));
    expect(screen.getByText('Student active')).toBeInTheDocument();
    expect(mocks.activate).toHaveBeenCalledOnce();
  });

  it('offers the selected-login action instead of reactivation for an already active student', async () => {
    mocks.current = makeCase({ studentEnrollmentId: 'enrollment-1', status: 4 });
    mocks.credentialSelection = { selectedCount: 1, canSend: true };
    mocks.sendCredentials.mockResolvedValue({ requested: 1, submitted: 1, queued: 0, failed: 0 });
    renderPage();

    const send = screen.getByRole('button', { name: 'Send Login Details' });
    expect(send).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Save & Activate' })).not.toBeInTheDocument();
    fireEvent.click(send);
    await waitFor(() => expect(mocks.events).toContain('send-selected'));
    expect(mocks.activate).not.toHaveBeenCalled();
  });

  it('returns keyboard focus to the initiating action after the page unmounts', async () => {
    const opener = document.createElement('button');
    opener.textContent = 'Open setup';
    document.body.append(opener);
    opener.focus();
    const { unmount } = renderPage();
    unmount();
    await waitFor(() => expect(opener).toHaveFocus());
    opener.remove();
  });

  it('places Details & History in the student name plate and opens it without submitting', () => {
    const { props } = renderPage();
    const namePlate = screen.getByRole('heading', { name: 'Aarav UXTest' }).closest('header')!;
    const openDetails = within(namePlate).getByRole('button', { name: 'Details & History' });
    expect(within(namePlate).getByText('Pending')).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Admission & Documents' })).queryByRole('button', {
        name: 'Details & History',
      })
    ).not.toBeInTheDocument();
    fireEvent.click(openDetails);
    expect(props.onShowDetails).toHaveBeenCalledOnce();
    expect(mocks.saveAcademic).not.toHaveBeenCalled();
    expect(mocks.activate).not.toHaveBeenCalled();
    expect(mocks.sendCredentials).not.toHaveBeenCalled();
  });

  it('locks Details & History while a request is pending or admission details fail to load', () => {
    const { rerender, props } = renderPage({ initialSection: 'credentials' });
    fireEvent.click(screen.getByRole('button', { name: 'Start credential request' }));
    expect(screen.getByRole('button', { name: 'Details & History' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Finish credential request' }));
    mocks.readError = true;
    rerender(<StudentQuickSetupPage {...props} />);
    expect(screen.getByRole('button', { name: 'Details & History' })).toBeDisabled();
  });

  it('stacks compact academic, App Login, Fees and Documents sections without stretched side-by-side cards', () => {
    const { container } = renderPage();
    const academic = container.querySelector('#quick-setup-academic')!;
    const login = container.querySelector('#quick-setup-login')!;
    const fees = container.querySelector('#quick-setup-fees')!;
    const documents = screen.getByRole('region', { name: 'Admission & Documents' });

    expect(academic.parentElement).toBe(login.parentElement);
    expect(fees.parentElement).toBe(academic.parentElement);
    expect(academic.compareDocumentPosition(login)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(login.compareDocumentPosition(fees)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(fees.compareDocumentPosition(documents)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('withholds saved student details and forms when case access is denied', () => {
    mocks.permissionDenied = true;
    mocks.readError = true;
    renderPage();
    expect(screen.queryByText('Aarav UXTest')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'App Login' })).not.toBeInTheDocument();
    expect(screen.getByText('no longer available', { exact: false })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Back to Students' })).toBeEnabled();
    expect(mocks.activate).not.toHaveBeenCalled();
  });

  it('disables saving when a cached case refresh fails', () => {
    mocks.readError = true;
    renderPage();
    expect(screen.getByRole('button', { name: 'Save & Activate' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save for Later' })).toBeDisabled();
  });

  it('allows activation while untouched optional fee data is loading', async () => {
    mocks.feeLoading = true;
    renderPage();
    expect(screen.getByRole('button', { name: 'Save & Activate' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Save & Activate' }));
    await waitFor(() => expect(mocks.activate).toHaveBeenCalledOnce());
    expect(mocks.sendCredentials).not.toHaveBeenCalled();
    mocks.feeLoading = false;
  });

  it('saves and activates in order using the fresh preview stamp, keeps the page open and never sends credentials automatically', async () => {
    const { props } = renderPage({ initialSection: 'credentials' });
    fireEvent.click(screen.getByRole('button', { name: 'Save & Activate' }));
    await waitFor(() => expect(screen.getByText('Student active')).toBeInTheDocument());

    expect(mocks.events).toEqual(['academic', 'fees', 'preview', 'activate']);
    expect(mocks.saveFees).toHaveBeenCalledWith({ allowIncomplete: true });
    expect(mocks.previewActivation).toHaveBeenCalledWith('case-1', false);
    expect(mocks.activate).toHaveBeenCalledWith({
      id: 'case-1',
      concurrencyStamp: 'preview-stamp',
      idempotencyKey: expect.any(String),
    });
    expect(props.onClose).not.toHaveBeenCalled();
    expect(mocks.sendCredentials).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Send Credentials' }));
    expect(mocks.sendCredentials).toHaveBeenCalledOnce();
  });

  it('Save for Later persists work and reloads without activation or credential delivery', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Save for Later' }));
    await waitFor(() =>
      expect(mocks.success).toHaveBeenCalledWith({ message: 'Student setup saved.' })
    );

    expect(mocks.saveFees).toHaveBeenCalledWith({ allowIncomplete: true });
    expect(mocks.getCase).toHaveBeenCalledWith('case-1', false);
    expect(mocks.previewActivation).not.toHaveBeenCalled();
    expect(mocks.activate).not.toHaveBeenCalled();
    expect(mocks.sendCredentials).not.toHaveBeenCalled();
  });

  it('does not send selected credentials when staff chooses Save for Later', async () => {
    mocks.credentialSelection = { selectedCount: 1, canSend: true };
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Save for Later' }));

    await waitFor(() => expect(mocks.getCase).toHaveBeenCalledWith('case-1', false));
    expect(mocks.activate).not.toHaveBeenCalled();
    expect(mocks.sendCredentials).not.toHaveBeenCalled();
  });

  it('shows save errors, leaves the page open and permits an explicit retry', async () => {
    const { props } = renderPage();
    mocks.saveAcademic.mockRejectedValueOnce(
      new Error('Choose a division with available capacity.')
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save & Activate' }));
    await waitFor(() =>
      expect(mocks.error).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining('Choose a division with available capacity.'),
        })
      )
    );
    expect(
      screen.queryByText('Choose a division with available capacity.', { exact: false })
    ).not.toBeInTheDocument();
    expect(mocks.saveFees).not.toHaveBeenCalled();
    expect(mocks.activate).not.toHaveBeenCalled();
    expect(props.onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Save & Activate' }));
    await waitFor(() => expect(screen.getByText('Student active')).toBeInTheDocument());
    expect(mocks.activate).toHaveBeenCalledOnce();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(mocks.success).toHaveBeenCalledWith({ message: 'Student is now active.' });
  });

  it('keeps fee field validation in Fees without repeating it below the student header or in a toast', async () => {
    renderPage();
    mocks.saveFees.mockRejectedValueOnce(
      new ValidationError('Choose a published fee structure.', '', 'structureId')
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save & Activate' }));
    await waitFor(() => expect(mocks.saveFees).toHaveBeenCalledOnce());
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Save & Activate' })).toBeEnabled()
    );
    expect(screen.queryByText('Choose a published fee structure.')).not.toBeInTheDocument();
    expect(mocks.error).not.toHaveBeenCalled();
    expect(mocks.activate).not.toHaveBeenCalled();
  });

  it('reports request failure once through the standard toast while preserving entered setup', async () => {
    const { props } = renderPage();
    mocks.saveAcademic.mockRejectedValueOnce({
      status: 500,
      data: { detail: 'System.InvalidOperationException: internal failure' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save & Activate' }));
    await waitFor(() =>
      expect(mocks.error).toHaveBeenCalledWith({
        message: 'Changes could not be saved. Try again.',
        alertProps: expect.any(Function),
      })
    );
    expect(screen.queryByText(/internal failure/)).not.toBeInTheDocument();
    expect(screen.queryByText('Changes could not be saved. Try again.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save & Activate' })).toBeEnabled();
    expect(mocks.activate).not.toHaveBeenCalled();
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('shows authoritative activation blockers without activating the student', async () => {
    renderPage();
    mocks.previewActivation.mockImplementation(() => ({
      unwrap: async () =>
        makeCase({
          status: 1,
          lastError: 'Verify the required transfer certificate.',
        }),
    }));
    fireEvent.click(screen.getByRole('button', { name: 'Save & Activate' }));
    await waitFor(() =>
      expect(mocks.error).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Verify the required transfer certificate.' })
      )
    );
    expect(
      screen.queryByText('Verify the required transfer certificate.', { exact: false })
    ).not.toBeInTheDocument();
    expect(mocks.activate).not.toHaveBeenCalled();
  });

  it('warns once when the saved division is full and leaves another division for staff to choose', async () => {
    mocks.credentialSelection = { selectedCount: 1, canSend: true };
    mocks.previewActivation.mockReturnValueOnce({
      unwrap: async () =>
        makeCase({
          status: 1,
          divisionName: '8-A',
          activationBlockerCode: 'Students.Onboarding.DivisionFull',
        }),
    });
    const { props } = renderPage();

    const activateButton = screen.getByRole('button', { name: 'Save, Activate & Send Login Details' });
    fireEvent.click(activateButton);

    await waitFor(() => expect(activateButton).toBeEnabled());
    expect(mocks.warning).toHaveBeenCalledExactlyOnceWith({
      message: 'Division 8-A is full. Select another division and try again.',
    });
    expect(mocks.refreshPlacements).toHaveBeenCalledOnce();
    expect(screen.getByText('Pending')).toBeInTheDocument();
    expect(mocks.error).not.toHaveBeenCalled();
    expect(mocks.success).not.toHaveBeenCalled();
    expect(mocks.activate).not.toHaveBeenCalled();
    expect(mocks.sendCredentials).not.toHaveBeenCalled();
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it.each(['placement', 'activation'] as const)(
    'warns if the division fills before the %s request',
    async (request) => {
      mocks.credentialSelection = { selectedCount: 1, canSend: true };
      const problem = {
        status: 400,
        data: {
          errorCode: 'Students.Onboarding.DivisionFull',
          data: { DivisionName: '8-A' },
        },
      };
      if (request === 'placement') {
        mocks.saveAcademic.mockRejectedValueOnce(problem);
      } else {
        mocks.activate.mockReturnValueOnce({ unwrap: async () => Promise.reject(problem) });
      }
      renderPage();

      const activateButton = screen.getByRole('button', {
        name: 'Save, Activate & Send Login Details',
      });
      fireEvent.click(activateButton);

      await waitFor(() => expect(activateButton).toBeEnabled());
      expect(mocks.warning).toHaveBeenCalledExactlyOnceWith({
        message: 'Division 8-A is full. Select another division and try again.',
      });
      expect(mocks.refreshPlacements).toHaveBeenCalledOnce();
      expect(screen.getByText('Pending')).toBeInTheDocument();
      expect(mocks.error).not.toHaveBeenCalled();
      expect(mocks.success).not.toHaveBeenCalled();
      expect(mocks.activate).toHaveBeenCalledTimes(request === 'placement' ? 0 : 1);
      expect(mocks.sendCredentials).not.toHaveBeenCalled();
    }
  );

  it('does not expose activation actions without management permission', () => {
    renderPage({ canManage: false, initialSection: 'credentials' });
    expect(screen.queryByRole('button', { name: 'Save & Activate' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save for Later' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Back to Students' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Send Credentials' })).toBeDisabled();
    expect(mocks.activate).not.toHaveBeenCalled();
  });

  it('locks dismissal and footer actions during a credential request and restores them afterwards', () => {
    const { props } = renderPage({ initialSection: 'credentials' });
    fireEvent.click(screen.getByRole('button', { name: 'Start credential request' }));
    expect(screen.getByRole('button', { name: 'Back to Students' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save & Activate' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save for Later' })).toBeDisabled();
    expect(props.onStateChange).toHaveBeenLastCalledWith({ dirty: true, busy: true });
    expect(props.onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Finish credential request' }));
    expect(screen.getByRole('button', { name: 'Back to Students' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Save & Activate' })).toBeEnabled();
  });

  it('locks close and duplicate submissions while Save & Activate is pending', async () => {
    const { props } = renderPage();
    let resolveAcademic!: (value: StudentOnboardingCase) => void;
    mocks.saveAcademic.mockReturnValue(
      new Promise<StudentOnboardingCase>((resolve) => {
        resolveAcademic = resolve;
      })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save & Activate' }));
    expect(screen.getByRole('button', { name: 'Back to Students' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save for Later' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save & Activate' })).toBeDisabled();
    expect(within(screen.getByRole('button', { name: 'Save & Activate' })).getByRole('progressbar'))
      .toBeInTheDocument();
    expect(
      screen.getByRole('status', { name: 'Saving and activating student' })
    ).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Class & Numbers' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save & Activate' }));
    expect(mocks.saveAcademic).toHaveBeenCalledOnce();
    expect(props.onClose).not.toHaveBeenCalled();
    await act(async () => resolveAcademic(makeCase()));
    await waitFor(() => expect(screen.getByText('Student active')).toBeInTheDocument());
  });

  it('disables saves and credentials when the selected academic year no longer matches', () => {
    renderPage({ academicYearId: 'different-year', initialSection: 'credentials' });
    expect(
      screen.getByText(
        'The academic year changed. Close this student and reopen it in the correct year.'
      )
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save & Activate' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save for Later' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Send Credentials' })).toBeDisabled();
    expect(mocks.activate).not.toHaveBeenCalled();
  });

  it('retains active enrollment with access pending and offers Next Student without repeating activation', async () => {
    const onNext = vi.fn();
    mocks.current = makeCase({ studentEnrollmentId: 'enrollment-1', status: 3 });
    renderPage({ onNext });
    expect(screen.getByText('Student active')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save & Activate' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next Student' }));
    expect(onNext).toHaveBeenCalledOnce();
    expect(mocks.activate).not.toHaveBeenCalled();
    expect(mocks.sendCredentials).not.toHaveBeenCalled();
  });
});
