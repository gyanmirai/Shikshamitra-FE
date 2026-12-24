import { createPortal } from 'react-dom';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { vi, it, expect, describe, beforeEach } from 'vitest';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import AdmissionApplicationDetailScreen from './admission-application-detail';

// Navigation/business fixtures use their existing panel doubles; browser checks
// exercise the real asynchronous code-loading boundaries.
vi.mock('./application-detail/application-workspace-panels', async () => ({
  ...(await import('./application-detail/application-runtime-form')),
  ...(await import('./application-detail/application-decision-card')),
  ...(await import('./application-detail/application-form-correction-editor')),
  loadApplicationRuntimeForm: vi.fn(async () => undefined),
}));

const push = vi.fn();
const replace = vi.fn();
let pathname = '/student/admissions/pipeline/applications/application-1';
let returnParams = new URLSearchParams();
const applicationRefetch = vi.fn();
const formRefetch = vi.fn();
const workflowRefetch = vi.fn();
let detailState: any;
let permissions = [{ name: 'Students.Admissions.Applicants.View', isGranted: true }];
const offeringContext = vi.hoisted(() => vi.fn());
const inquiryContext = vi.hoisted(() => vi.fn());
const decisionCardProps = vi.hoisted(() => ({ current: null as any }));
const responsive = vi.hoisted(() => ({ desktop: true }));
const onboardingCaseQuery = vi.hoisted(() => vi.fn());
const parentRegistrationState = vi.hoisted(() => vi.fn());
vi.mock('src/redux/student/admissions/admission-parent-registration-api', () => ({
  admissionParentRegistrationApi: {
    endpoints: { getParentRegistration: { useQueryState: parentRegistrationState } },
  },
}));
vi.mock('src/redux/student/onboarding/student-onboarding-api', () => ({
  useGetStudentOnboardingCaseQuery: onboardingCaseQuery,
}));
vi.mock('src/hooks/use-responsive', () => ({ useResponsive: () => responsive.desktop }));
beforeEach(() => {
  responsive.desktop = true;
  onboardingCaseQuery.mockReturnValue({ currentData: undefined });
  parentRegistrationState.mockReturnValue({ currentData: undefined });
});
vi.mock('src/redux/student/admissions/admission-offerings-api', () => ({
  useGetAdmissionOfferingQuery: offeringContext,
}));
vi.mock('src/redux/student/admissions/admission-inquiries-api', () => ({
  useGetAdmissionInquiryQuery: inquiryContext,
}));
beforeEach(() => {
  offeringContext.mockReturnValue({ currentData: undefined });
  inquiryContext.mockReturnValue({ currentData: undefined });
});

vi.mock('react-redux', () => ({
  useSelector: (selector: (state: unknown) => unknown) => selector({ auth: { permissions } }),
}));

vi.mock('./application-detail/application-journey-history', () => ({
  ApplicationJourneyHistory: ({ applicantId }: { applicantId: string }) => (
    <div data-testid="journey-history">Handling history for {applicantId}</div>
  ),
}));
vi.mock('./application-detail/application-activity-drawer', () => ({
  ApplicationActivityDrawer: ({ open, onClose, onBusyChange }: any) =>
    open
      ? createPortal(
          <div role="dialog" aria-label="Notes & Follow-ups">
            <button type="button" onClick={() => onBusyChange(true)}>
              Start saving note
            </button>
            <button type="button" onClick={onClose}>
              Close notes
            </button>
          </div>,
          document.body
        )
      : null,
}));
vi.mock('./application-detail/application-form-correction-editor', () => ({
  ApplicationFormCorrectionEditor: ({
    application,
    onDraftStateChange,
    onSaved,
    onRefresh,
    renderToolbarActions,
  }: any) => (
    <div data-testid="inline-correction" data-application-id={application.id}>
      {renderToolbarActions?.({
        print: <button type="button">Print</button>,
        refresh: (
          <button type="button" onClick={onRefresh}>
            Refresh
          </button>
        ),
      })}
      <button type="button" onClick={() => onDraftStateChange({ dirty: true, busy: true })}>
        Start correction save
      </button>
      <button type="button" onClick={onSaved}>
        Save correction
      </button>
    </div>
  ),
}));
vi.mock('src/screens/student/components/student-photo-avatar', () => ({
  default: ({ children, fallbackSrc }: any) => (
    <span data-testid="applicant-avatar" data-photo={fallbackSrc}>
      {children}
    </span>
  ),
}));

vi.mock('src/components/custom-tooltip', () => ({ default: ({ children }: any) => children }));
vi.mock('src/components/three-dots-actions', () => ({
  default: ({ actions }: any) => <div>{actions({ popover: { onClose: vi.fn() } })}</div>,
}));

vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden /> }));
// Exercise the screen's retry callbacks independently of the shared toast host.
vi.mock('./admission-query-error', () => ({
  AdmissionQueryError: ({ onRetry }: { onRetry: () => void }) => (
    <button type="button" onClick={onRetry}>
      Retry
    </button>
  ),
}));
vi.mock('./application-detail/application-resume-journey', () => ({
  ApplicationResumeJourney: () => (
    <div role="dialog" aria-label="Resume Admission">
      Resume preview
    </div>
  ),
}));

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'application-1' }),
  usePathname: () => pathname,
  useSearchParams: () => returnParams,
}));

vi.mock('src/routes/hooks', () => ({
  useRouter: () => ({ push, replace }),
}));

vi.mock('src/components/customDialog', () => ({
  default: ({ title, children }: { title: React.ReactNode; children: React.ReactNode }) =>
    createPortal(
      <div role="dialog" aria-label={typeof title === 'string' ? title : undefined}>
        <div>{title}</div>
        {children}
      </div>,
      document.body
    ),
  DialogScrollContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('src/components/scrollbar', () => ({
  Scrollbar: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({ heading, action, isBack, onBack, backDisabled }: any) => (
    <div>
      {isBack && (
        <button type="button" aria-label="Back" disabled={backDisabled} onClick={onBack} />
      )}
      <h1>{heading}</h1>
      {action}
    </div>
  ),
}));

vi.mock('./application-detail/use-application-detail', () => ({
  useApplicationDetail: () => detailState,
}));

vi.mock('./application-detail/application-progress-card', () => ({
  ApplicationProgressCard: () => <div>Journey workspace</div>,
}));

vi.mock('./application-detail/application-counsellor-card', () => ({
  ApplicationCounsellorCard: ({
    onBusyChange,
    presentation,
    renderHeaderAction,
    disabled,
  }: {
    onBusyChange?: (busy: boolean) => void;
    presentation?: string;
    renderHeaderAction?: (context: {
      canEdit: boolean;
      busy: boolean;
      onEdit: () => void;
    }) => React.ReactNode;
    disabled?: boolean;
  }) => (
    <div data-testid="counsellor-control" data-presentation={presentation}>
      Journey counsellor
      {renderHeaderAction?.({ canEdit: false, busy: Boolean(disabled), onEdit: vi.fn() })}
      <button type="button" onClick={() => onBusyChange?.(true)}>
        Start counsellor update
      </button>
    </div>
  ),
}));

vi.mock('./application-detail/application-current-task', () => ({
  ApplicationCurrentTask: ({ onReviewForm }: { onReviewForm: () => void }) => (
    <button type="button" onClick={onReviewForm}>
      Review form from current step
    </button>
  ),
}));

vi.mock('./application-detail/application-runtime-form', () => ({
  ApplicationRuntimeForm: ({
    readOnly,
    canSubmitForm,
    documents,
    reviewAction,
    onRefresh,
    renderToolbarActions,
  }: {
    readOnly: boolean;
    canSubmitForm: boolean;
    documents?: React.ReactNode;
    reviewAction?: React.ReactNode;
    onRefresh?: () => void;
    renderToolbarActions?: (actions: {
      print: React.ReactNode;
      refresh: React.ReactNode;
    }) => React.ReactNode;
  }) => (
    <div
      data-testid="runtime-form"
      data-read-only={String(readOnly)}
      data-can-submit={String(canSubmitForm)}
      data-has-documents={String(Boolean(documents))}
    >
      {renderToolbarActions?.({
        print: <button type="button">Print</button>,
        refresh: (
          <button type="button" onClick={onRefresh}>
            Refresh
          </button>
        ),
      })}
      Runtime application form
      {reviewAction}
    </div>
  ),
}));

vi.mock('./application-detail/parent-registration/parent-registration-panel', () => ({
  ParentRegistrationPanel: ({
    applicationId,
    canView,
    canManage,
    placement,
    formActions,
    completionStatus,
  }: any) => (
    <div
      data-testid="parent-registration-panel"
      data-application-id={applicationId}
      data-can-manage={String(canManage)}
      data-can-view={String(canView)}
      data-placement={placement}
    >
      Parent registration controls
      {completionStatus}
      {formActions?.print}
      {formActions?.refresh}
    </div>
  ),
}));

vi.mock('./application-detail/application-managed-stages', () => ({
  ApplicationManagedStages: ({
    onFeeSelectionStateChange,
    onReadinessChange,
    workflow,
    documentHeaderActions,
    paymentStageActions,
  }: {
    onFeeSelectionStateChange?: (state: { dirty: boolean; busy: boolean }) => void;
    onReadinessChange?: (state: {
      stageId: string;
      canComplete: boolean;
      busy: boolean;
      dirty?: boolean;
      documentsDeferred?: boolean;
    }) => void;
    workflow?: { stages: { paymentStageEnabled?: boolean }[] };
    documentHeaderActions?: HTMLElement | null;
    paymentStageActions?: HTMLElement | null;
  }) => (
    <>
      {documentHeaderActions &&
        createPortal(
          <button
            type="button"
            onClick={() =>
              onReadinessChange?.({
                stageId: 'documents',
                canComplete: true,
                busy: false,
                documentsDeferred: true,
              })
            }
          >
            Refresh documents
          </button>,
          documentHeaderActions
        )}
      {paymentStageActions &&
        createPortal(
          <div role="group" aria-label="Payment stage actions">
            <button type="button" aria-label="Fee Structure Information">
              Payment information
            </button>
            <button type="button">Refresh</button>
          </div>,
          paymentStageActions
        )}
      {workflow?.stages.some((stage) => stage.paymentStageEnabled) && (
        <div>
          Fee selection editor
          <button
            type="button"
            onClick={() =>
              onReadinessChange?.({
                stageId: 'payment',
                canComplete: false,
                busy: false,
                dirty: true,
              })
            }
          >
            Enter inline result
          </button>
          <button
            type="button"
            onClick={() => onFeeSelectionStateChange?.({ dirty: true, busy: false })}
          >
            Change fee selection
          </button>
          <button
            type="button"
            onClick={() => onFeeSelectionStateChange?.({ dirty: true, busy: true })}
          >
            Start saving fee selection
          </button>
        </div>
      )}
    </>
  ),
}));

vi.mock('./application-detail/application-decision-card', () => ({
  ApplicationDecisionCard: (props: any) => {
    decisionCardProps.current = props;
    return null;
  },
}));

vi.mock('./application-detail/admission-stage-completion-dialog', () => ({
  AdmissionStageCompletionDialog: () => null,
}));
vi.mock('./admission-workflow-runtime-action-dialog', () => ({
  AdmissionWorkflowRuntimeActionDialog: ({ open, action, transitions, onSubmit }: any) =>
    open ? (
      <div
        role="dialog"
        aria-label="Runtime Stage Action"
        data-action={action}
        data-transitions={transitions.length}
      >
        <button type="button" onClick={() => onSubmit({ reason: 'Approved manual skip' })}>
          Confirm stage action
        </button>
      </div>
    ) : null,
}));

const query = (overrides: Record<string, unknown> = {}) => ({
  isLoading: false,
  isError: false,
  error: undefined,
  data: undefined,
  refetch: vi.fn(),
  ...overrides,
});

describe('approval finalization handoff', () => {
  it('offers Resume only for a withdrawn application with the existing manage permission', () => {
    loadPaymentDetail();
    detailState.applicationQuery.data.status = 2;
    detailState.canEndJourney = false;
    detailState.workflowQuery.data.status = 2;
    const view = render(<AdmissionApplicationDetailScreen />);
    expect(screen.getByRole('button', { name: 'Resume Admission' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Resume Admission' }));
    expect(screen.getByRole('dialog', { name: 'Resume Admission' })).toBeVisible();
    view.unmount();
    detailState.canEdit = false;
    render(<AdmissionApplicationDetailScreen />);
    expect(screen.queryByRole('button', { name: 'Resume Admission' })).not.toBeInTheDocument();
  });
  beforeEach(() => {
    push.mockReset();
    replace.mockReset();
    permissions = [{ name: 'Students.Onboarding.View', isGranted: true }];
    pathname = '/student/admissions/applications/application-1';
    returnParams = new URLSearchParams();
    loadPaymentDetail();
    detailState.applicationQuery.data.status = 6;
    detailState.applicationQuery.data.hasReachedDecision = true;
    detailState.workflowQuery.data.currentStageInstanceId = 'decision';
    detailState.workflowQuery.data.stages = [
      {
        id: 'decision',
        code: 'VERIFY_APPROVE_ADMISSION',
        name: 'Admission decision',
        isTerminalStage: true,
        stageType: 7,
        status: 1,
      },
    ];
    decisionCardProps.current = null;
  });

  it('leaves workflow completion to the atomic command and opens the exact returned Onboarding case', () => {
    render(<AdmissionApplicationDetailScreen />);
    expect(decisionCardProps.current.onPrepareFinalization).toBeUndefined();
    expect(detailState.advance).not.toHaveBeenCalled();
    decisionCardProps.current.onFinalized({
      onboardingCaseId: 'case-finalized',
      studentId: 'student-finalized',
    });
    expect(push).toHaveBeenCalledWith('/student/onboarding/setup?case=case-finalized');
  });

  it('does not navigate to Onboarding without its View permission', () => {
    permissions = [];
    render(<AdmissionApplicationDetailScreen />);
    decisionCardProps.current.onFinalized({ onboardingCaseId: 'case-finalized' });
    expect(push).not.toHaveBeenCalled();
  });

  it('retains the existing continuation path for a nonterminal approval', () => {
    detailState.workflowQuery.data.stages[0].isTerminalStage = false;
    render(<AdmissionApplicationDetailScreen />);
    expect(decisionCardProps.current.simplified).toBe(false);
    expect(decisionCardProps.current.onPrepareFinalization).toBeDefined();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeInTheDocument();
  });

  it('opens the single review for an approved completed workflow ending at another stage type', () => {
    detailState.workflowQuery.data.status = 1;
    detailState.workflowQuery.data.currentStageInstanceId = null;
    detailState.workflowQuery.data.stages[0] = {
      id: 'last-document',
      name: 'Documents',
      stageType: 5,
      status: 2,
    };
    render(<AdmissionApplicationDetailScreen />);
    expect(decisionCardProps.current.simplified).toBe(true);
    expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
  });

  it('does not offer automatic stage completion while there are unsaved answers', () => {
    detailState.hasUnsavedAnswers = true;
    render(<AdmissionApplicationDetailScreen />);
    expect(decisionCardProps.current.onPrepareFinalization).toBeUndefined();
    expect(detailState.advance).not.toHaveBeenCalled();
  });

  it('protects an unsaved inline decision through the existing workspace navigation guard', () => {
    const onClose = vi.fn();
    render(<AdmissionApplicationDetailScreen applicationId="application-1" onClose={onClose} />);
    act(() => decisionCardProps.current.onDirtyChange(true));
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(
      screen.getByRole('dialog', { name: 'Discard Unsaved Application Changes?' })
    ).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(detailState.advance).not.toHaveBeenCalled();
  });

  it('does not offer competing journey actions in the single admission decision workspace', () => {
    render(<AdmissionApplicationDetailScreen />);
    act(() => decisionCardProps.current.onDirtyChange(true));
    expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'End Journey' })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'End Admission Journey' })).not.toBeInTheDocument();
    expect(detailState.endJourney).not.toHaveBeenCalled();
  });

  it('does not expose manual skip beside the combined decision actions', () => {
    detailState.canSkip = true;
    detailState.workflowQuery.data.stages[0].allowManualSkip = true;
    render(<AdmissionApplicationDetailScreen />);
    act(() => decisionCardProps.current.onDirtyChange(true));
    expect(screen.queryByRole('button', { name: 'Skip Current Step' })).not.toBeInTheDocument();
    expect(detailState.setRuntimeAction).not.toHaveBeenCalled();
  });
});

const baseDetail = () => ({
  applicationQuery: query({ refetch: applicationRefetch }),
  formQuery: query({ refetch: formRefetch }),
  workflowQuery: query({ refetch: workflowRefetch }),
  formStageQuery: query(),
  formHistoryQuery: query({ data: [] }),
  currentValues: {},
  hasUnsavedAnswers: false,
  discardUnsavedAnswers: vi.fn(),
  errors: [],
  fieldErrors: {},
  runtimeAction: null,
  setRuntimeAction: vi.fn(),
  updateState: { isLoading: false },
  submitState: { isLoading: false },
  advanceState: { isLoading: false },
  reopenState: { isLoading: false },
  save: vi.fn(),
  advance: vi.fn(),
  submitApplication: vi.fn(),
  reopenApplication: vi.fn(),
  validateStep: vi.fn(),
  setFieldValue: vi.fn(),
  setFieldTouched: vi.fn(),
  canAdvance: true,
  canEdit: true,
  canEndJourney: true,
  endJourneyState: { isLoading: false },
  endJourney: vi.fn(async () => true),
  canSkip: true,
  canOverride: true,
  canReopen: true,
});

const loadPaymentDetail = () => {
  detailState = {
    ...baseDetail(),
    applicationQuery: query({
      data: {
        id: 'application-1',
        applicationNumber: 'APP/2026/001',
        applicantName: 'Test applicant',
        status: 4,
      },
    }),
    formQuery: query({ data: { definition: { name: 'Application', sections: [] }, values: [] } }),
    workflowQuery: query({
      data: {
        status: 0,
        currentStageInstanceId: 'payment',
        stages: [
          {
            id: 'payment',
            name: 'Fee structure confirmation',
            displayOrder: 1,
            stageType: 4,
            status: 1,
            paymentStageEnabled: true,
          },
        ],
        availableTransitions: [],
        history: [],
      },
    }),
  };
};

const addCompletedRegistrationStage = () => {
  detailState.workflowQuery.data.stages.unshift({
    id: 'registration-review',
    name: 'Registration Form',
    stageType: 1,
    displayOrder: 0,
    status: 2,
    completedAt: '2026-11-24T08:40:00Z',
    completedByName: 'Admin DDVS',
  });
};

describe('finalized application footer onboarding status', () => {
  it.each([0, 1, 4])(
    'uses the current onboarding status %s in the actual workspace footer',
    (status) => {
      loadPaymentDetail();
      pathname = '/student/admissions/applications/application-1';
      returnParams = new URLSearchParams();
      permissions = [
        { name: 'Students.Onboarding.View', isGranted: true },
        { name: 'Students.Records.StudentList.View', isGranted: true },
      ];
      Object.assign(detailState.applicationQuery.data, {
        status: 11,
        hasReachedDecision: true,
        onboardingCaseId: 'case-1',
      });
      onboardingCaseQuery.mockReturnValue({
        currentData: {
          id: 'case-1',
          applicationId: 'application-1',
          studentId: 'student-1',
          status,
        },
      });
      render(<AdmissionApplicationDetailScreen />);
      expect(decisionCardProps.current.hideFinalizedActions).toBe(true);
      if (status === 4) {
        expect(screen.queryByRole('link', { name: 'Continue Onboarding' })).not.toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'View in Student Records' })).toHaveAttribute(
          'href',
          '/student/profile?student=student-1'
        );
      } else {
        expect(screen.getByRole('link', { name: 'Continue Onboarding' })).toHaveAttribute(
          'href',
          '/student/onboarding/setup?search=APP%2F2026%2F001'
        );
        expect(
          screen.queryByRole('link', { name: 'View in Student Records' })
        ).not.toBeInTheDocument();
      }
    }
  );
});

describe('AdmissionApplicationDetailScreen', () => {
  it('opens parent answers for review before enabling the staff submission action', () => {
    loadPaymentDetail();
    detailState.applicationQuery.data.status = 0;
    detailState.workflowQuery.data.stages[0].stageType = 1;
    detailState.workflowQuery.data.stages[0].name = 'Registration Form';
    parentRegistrationState.mockReturnValue({
      currentData: {
        request: {
          id: 'parent-request-1',
          purpose: 'initial',
          status: 'ReadyForReview',
          handedInAt: '2026-11-24T08:40:00Z',
        },
      },
    });
    render(<AdmissionApplicationDetailScreen />);

    const status = screen.getByRole('status', { name: 'Parent registration status' });
    expect(status).toHaveTextContent('Completed by parent');
    expect(screen.getByTestId('parent-registration-panel')).toContainElement(status);
    expect(status).toHaveTextContent('Ready for review');
    expect(screen.queryByRole('button', { name: 'Review registration' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
    expect(screen.getByTestId('runtime-form')).toHaveAttribute('data-read-only', 'true');
    expect(screen.getByTestId('runtime-form')).toHaveAttribute('data-can-submit', 'false');

    const startReview = screen.getByRole('button', { name: 'Start review' });
    expect(screen.getByTestId('runtime-form')).toContainElement(startReview);
    fireEvent.click(startReview);

    expect(screen.getByRole('region', { name: 'Registration answers' })).toHaveFocus();
    expect(screen.getByTestId('runtime-form')).toHaveAttribute('data-read-only', 'false');
    expect(screen.getByTestId('runtime-form')).toHaveAttribute('data-can-submit', 'true');
    expect(screen.queryByRole('button', { name: 'Start review' })).not.toBeInTheDocument();
    expect(detailState.submitApplication).not.toHaveBeenCalled();
    expect(detailState.advance).not.toHaveBeenCalled();
  });

  it.each([
    { purpose: 'initial', status: 'InProgress', handedInAt: null },
    { purpose: 'correction', status: 'ReadyForReview', handedInAt: '2026-11-24T08:40:00Z' },
  ])('keeps the staff editor available for a $purpose request in $status', (request) => {
    loadPaymentDetail();
    detailState.applicationQuery.data.status = 0;
    detailState.workflowQuery.data.stages[0].stageType = 1;
    parentRegistrationState.mockReturnValue({ currentData: { request } });
    render(<AdmissionApplicationDetailScreen />);

    expect(screen.queryByRole('button', { name: 'Start review' })).not.toBeInTheDocument();
    expect(screen.getByTestId('runtime-form')).toHaveAttribute('data-can-submit', 'true');
  });

  it('mounts one parent registration controller with Print and Refresh in the application header', () => {
    loadPaymentDetail();
    permissions.push({ name: 'Students.Admissions.Applications.View', isGranted: true });
    detailState.workflowQuery.data.stages[0].stageType = 1;
    detailState.workflowQuery.data.stages[0].name = 'Registration Form';
    render(<AdmissionApplicationDetailScreen />);

    const panel = screen.getByTestId('parent-registration-panel');
    expect(screen.getAllByTestId('parent-registration-panel')).toHaveLength(1);
    expect(panel.closest('header')).not.toBeNull();
    expect(screen.getByTestId('runtime-form')).not.toContainElement(panel);
    expect(panel).toContainElement(screen.getByRole('button', { name: 'Print' }));
    expect(panel).toContainElement(screen.getByRole('button', { name: 'Refresh' }));
    const header = screen.getByLabelText('Applicant Actions');
    expect(within(header).queryByRole('button', { name: 'Print' })).not.toBeInTheDocument();
    expect(within(header).queryByRole('button', { name: 'Refresh' })).not.toBeInTheDocument();
    fireEvent.click(within(panel).getByRole('button', { name: 'Refresh' }));
    expect(detailState.formQuery.refetch).toHaveBeenCalledOnce();
    expect(panel).toHaveAttribute('data-placement', 'header');
    expect(panel).toHaveAttribute('data-can-view', 'true');
    expect(panel).toHaveAttribute('data-application-id', 'application-1');

    fireEvent.click(screen.getByRole('button', { name: 'Expand Admission Journey' }));
    expect(screen.getAllByTestId('parent-registration-panel')).toHaveLength(1);
    expect(screen.getByTestId('parent-registration-panel')).toBe(panel);
    expect(detailState.advance).not.toHaveBeenCalled();
  });

  it('moves completed Form actions into the student bar and restores the current Form toolbar on return', async () => {
    loadPaymentDetail();
    permissions.push({ name: 'Students.Admissions.Applications.View', isGranted: true });
    detailState.workflowQuery.data.stages[0].stageType = 1;
    detailState.workflowQuery.data.stages[0].name = 'Current Registration Form';
    detailState.formQuery.data.canCorrectForm = true;
    addCompletedRegistrationStage();
    render(<AdmissionApplicationDetailScreen />);
    expect(screen.getByTestId('parent-registration-panel').closest('header')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Registration Form' }));
    expect(screen.queryByTestId('parent-registration-panel')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit form' })).not.toBeInTheDocument();
    expect(screen.getByTestId('inline-correction')).toBeVisible();
    const stage = screen.getByRole('region', { name: 'Registration Form' });
    const handler = within(stage).getByRole('heading', { name: 'Handled By: Admin DDVS' });
    const completionRow = within(handler.closest('header')!);
    expect(completionRow.getByText('Completed')).toBeVisible();
    expect(completionRow.getByText(/24\/11\/2026/)).toBeVisible();
    expect(
      within(stage).queryByRole('heading', { name: 'Registration Form' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('group', { name: 'Registration form actions' })
    ).not.toBeInTheDocument();
    const header = within(screen.getByLabelText('Applicant Actions'));
    expect(screen.getAllByRole('button', { name: 'Print' })).toEqual([
      header.getByRole('button', { name: 'Print' }),
    ]);
    expect(screen.getAllByRole('button', { name: 'Refresh' })).toEqual([
      header.getByRole('button', { name: 'Refresh' }),
    ]);
    await act(async () => fireEvent.click(header.getByRole('button', { name: 'Refresh' })));
    expect(detailState.formQuery.refetch).toHaveBeenCalledOnce();
    expect(detailState.applicationQuery.refetch).toHaveBeenCalledOnce();
    expect(detailState.workflowQuery.refetch).toHaveBeenCalledOnce();
    expect(detailState.workflowQuery.data.currentStageInstanceId).toBe('payment');
    expect(detailState.advance).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Current Registration Form' }));
    expect(header.queryByRole('button', { name: 'Print' })).not.toBeInTheDocument();
    expect(screen.getByTestId('parent-registration-panel')).toContainElement(
      screen.getByRole('button', { name: 'Print' })
    );
  });

  it('keeps skipped Form actions in the stage despite its recorded timestamp', () => {
    loadPaymentDetail();
    addCompletedRegistrationStage();
    detailState.workflowQuery.data.stages[0].status = 3;
    render(<AdmissionApplicationDetailScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Registration Form' }));

    const stage = within(screen.getByRole('region', { name: 'Registration Form' }));
    expect(stage.getByRole('heading', { name: 'Registration Form' })).toBeVisible();
    expect(stage.getByText('Skipped')).toBeVisible();
    expect(stage.getByRole('button', { name: 'Print' })).toBeVisible();
    expect(
      within(screen.getByLabelText('Applicant Actions')).queryByRole('button', { name: 'Print' })
    ).not.toBeInTheDocument();
  });

  it('shows only configured journey stages without header-popup review or route-override actions', () => {
    loadPaymentDetail();
    detailState.workflowQuery.data.stages[0].allowManualSkip = true;
    detailState.workflowQuery.data.availableTransitions = [{ id: 'alternate-route' }];
    render(<AdmissionApplicationDetailScreen />);

    expect(screen.getByRole('button', { name: 'Fee structure confirmation' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Admission Journey' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Registration Form' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Review Application Form' })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Override Route' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Skip Current Step' })).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem')).not.toBeInTheDocument();
    expect(detailState.setRuntimeAction).not.toHaveBeenCalled();
    expect(detailState.advance).not.toHaveBeenCalled();
  });

  it('retains the authorized manual skip action without exposing an override operation', async () => {
    loadPaymentDetail();
    detailState.workflowQuery.data.stages[0].stageType = 11;
    detailState.workflowQuery.data.stages[0].allowManualSkip = true;
    detailState.workflowQuery.data.availableTransitions = [{ id: 'alternate-route' }];
    const { rerender } = render(<AdmissionApplicationDetailScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Skip Current Step' }));
    expect(detailState.setRuntimeAction).toHaveBeenCalledExactlyOnceWith('skip');
    expect(detailState.advance).not.toHaveBeenCalled();
    detailState.runtimeAction = 'skip';
    rerender(<AdmissionApplicationDetailScreen />);
    expect(screen.getByRole('dialog', { name: 'Runtime Stage Action' })).toHaveAttribute(
      'data-action',
      'skip'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Confirm stage action' }));
    await waitFor(() => expect(detailState.advance).toHaveBeenCalledOnce());
    expect(detailState.advance).toHaveBeenCalledWith({
      reason: 'Approved manual skip',
      skipCurrentStage: true,
    });
    expect(screen.queryByRole('button', { name: 'Override Route' })).not.toBeInTheDocument();
    detailState.runtimeAction = 'override';
    rerender(<AdmissionApplicationDetailScreen />);
    expect(screen.queryByRole('dialog', { name: 'Runtime Stage Action' })).not.toBeInTheDocument();
  });

  it.each(['permission', 'configuration', 'payment', 'seat', 'busy', 'inactive'])(
    'keeps manual skip unavailable when blocked by %s',
    (blocker) => {
      loadPaymentDetail();
      detailState.workflowQuery.data.stages[0].stageType = 11;
      detailState.workflowQuery.data.stages[0].allowManualSkip = true;
      if (blocker === 'permission') detailState.canSkip = false;
      if (blocker === 'configuration')
        detailState.workflowQuery.data.stages[0].allowManualSkip = false;
      if (blocker === 'payment') detailState.workflowQuery.data.stages[0].stageType = 4;
      if (blocker === 'seat') detailState.workflowQuery.data.stages[0].seatStageEnabled = true;
      if (blocker === 'busy') detailState.advanceState.isLoading = true;
      if (blocker === 'inactive') detailState.workflowQuery.data.status = 1;
      render(<AdmissionApplicationDetailScreen />);
      expect(screen.queryByRole('button', { name: 'Skip Current Step' })).not.toBeInTheDocument();
      expect(detailState.setRuntimeAction).not.toHaveBeenCalled();
      expect(detailState.advance).not.toHaveBeenCalled();
    }
  );

  it('collapses the desktop journey without replacing the active form or changing its data', () => {
    loadPaymentDetail();
    render(<AdmissionApplicationDetailScreen />);
    const editor = screen.getByText('Fee selection editor');
    expect(screen.getByRole('button', { name: 'Expand Admission Journey' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Change fee selection' }));
    fireEvent.click(screen.getByRole('button', { name: 'Expand Admission Journey' }));
    fireEvent.click(screen.getByRole('button', { name: 'Collapse Admission Journey' }));
    expect(screen.getByRole('button', { name: 'Expand Admission Journey' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    expect(screen.getByText('Fee selection editor')).toBe(editor);
    expect(screen.getByRole('button', { name: 'Fee structure confirmation' })).toBeEnabled();
    expect(
      screen.queryByRole('dialog', { name: 'Discard Unsaved Fee Selection?' })
    ).not.toBeInTheDocument();
    expect(detailState.advance).not.toHaveBeenCalled();
    expect(detailState.discardUnsavedAnswers).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Expand Admission Journey' }));
    expect(screen.getByRole('button', { name: 'Collapse Admission Journey' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
    expect(screen.getByText('Fee selection editor')).toBe(editor);
  });

  it('opens labelled journey navigation from the mobile numbered rail and closes it after selection', async () => {
    responsive.desktop = false;
    loadPaymentDetail();
    render(<AdmissionApplicationDetailScreen />);
    const editor = screen.getByText('Fee selection editor');
    fireEvent.click(screen.getByRole('button', { name: 'Expand Admission Journey' }));
    expect(screen.getByRole('dialog', { name: 'Admission Journey' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Fee structure confirmation' }));
    expect(screen.getByText('Fee selection editor')).toBe(editor);
    expect(await screen.findByRole('button', { name: 'Expand Admission Journey' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    expect(detailState.advance).not.toHaveBeenCalled();
  });

  it('does not reopen the mobile journey after resizing through desktop', async () => {
    responsive.desktop = false;
    loadPaymentDetail();
    const { rerender } = render(<AdmissionApplicationDetailScreen />);
    const editor = screen.getByText('Fee selection editor');
    fireEvent.click(screen.getByRole('button', { name: 'Expand Admission Journey' }));
    expect(screen.getByRole('dialog', { name: 'Admission Journey' })).toBeInTheDocument();
    responsive.desktop = true;
    rerender(<AdmissionApplicationDetailScreen />);
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Admission Journey' })).not.toBeInTheDocument()
    );
    responsive.desktop = false;
    rerender(<AdmissionApplicationDetailScreen />);
    expect(screen.queryByRole('dialog', { name: 'Admission Journey' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Expand Admission Journey' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    expect(screen.getByText('Fee selection editor')).toBe(editor);
    expect(detailState.advance).not.toHaveBeenCalled();
  });

  it.each([1, 4, 6])(
    'edits a completed registration inline without reopening status %s',
    async (status) => {
      loadPaymentDetail();
      permissions.push({ name: 'Students.Admissions.Applications.View', isGranted: true });
      detailState.applicationQuery.data.status = status;
      detailState.formQuery.data.canCorrectForm = true;
      detailState.workflowQuery.data.stages.unshift({
        id: 'form',
        name: 'Registration Form',
        stageType: 1,
        displayOrder: 0,
        status: 2,
      });
      render(<AdmissionApplicationDetailScreen />);
      fireEvent.click(screen.getByRole('button', { name: 'Registration Form' }));
      expect(screen.queryByRole('button', { name: 'Edit form' })).not.toBeInTheDocument();
      expect(screen.getByTestId('inline-correction')).toHaveAttribute(
        'data-application-id',
        'application-1'
      );
      expect(
        screen.queryByRole('dialog', { name: 'Edit Application Form' })
      ).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Save correction' }));
      await waitFor(() => expect(detailState.applicationQuery.refetch).toHaveBeenCalled());
      expect(detailState.formQuery.refetch).toHaveBeenCalled();
      expect(detailState.workflowQuery.refetch).toHaveBeenCalled();
      expect(detailState.applicationQuery.data.status).toBe(status);
      expect(detailState.applicationQuery.data.applicationNumber).toBe('APP/2026/001');
      expect(detailState.workflowQuery.data.currentStageInstanceId).toBe('payment');
      expect(detailState.reopenApplication).not.toHaveBeenCalled();
      expect(detailState.submitApplication).not.toHaveBeenCalled();
      expect(detailState.advance).not.toHaveBeenCalled();
    }
  );

  it.each([
    { status: 6, canEdit: false, capability: true },
    { status: 6, canEdit: true, capability: false },
    { status: 11, canEdit: true, capability: true },
    { status: 2, canEdit: true, capability: true },
  ])('keeps stage corrections unavailable when blocked: %s', ({ status, canEdit, capability }) => {
    loadPaymentDetail();
    detailState.applicationQuery.data.status = status;
    detailState.canEdit = canEdit;
    detailState.formQuery.data.canCorrectForm = capability;
    detailState.workflowQuery.data.stages.unshift({
      id: 'form',
      name: 'Registration Form',
      stageType: 1,
      displayOrder: 0,
      status: 2,
    });
    render(<AdmissionApplicationDetailScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Registration Form' }));
    expect(screen.queryByRole('button', { name: 'Edit form' })).not.toBeInTheDocument();
    expect(screen.getByTestId('runtime-form')).toHaveAttribute('data-read-only', 'true');
  });

  it.each([true, false])('uses the linked inquiry photo only with Inquiry View (%s)', (canView) => {
    loadPaymentDetail();
    detailState.applicationQuery.data.inquiryId = 'inquiry-1';
    permissions = [{ name: 'Students.Admissions.Inquiries.View', isGranted: canView }];
    const photo = 'data:image/jpeg;base64,/9j/';
    inquiryContext.mockReturnValue({
      currentData: {
        id: 'inquiry-1',
        formDefinition: {
          sections: [
            {
              fields: [{ code: 'photo', bindingType: 0, bindingKey: 'Applicant.ProfilePhoto' }],
            },
          ],
        },
        formValues: [{ fieldCode: 'photo', valueJson: JSON.stringify(photo) }],
      },
    });
    render(<AdmissionApplicationDetailScreen />);

    expect(inquiryContext).toHaveBeenCalledWith('inquiry-1', { skip: !canView });
    if (canView) {
      expect(screen.getByTestId('applicant-avatar')).toHaveAttribute('data-photo', photo);
    } else {
      expect(screen.getByTestId('applicant-avatar')).not.toHaveAttribute('data-photo');
    }
  });

  it('shows document refresh and deferral guidance only while the document stage is selected', () => {
    loadPaymentDetail();
    const workflow = detailState.workflowQuery.data;
    workflow.stages.unshift({
      id: 'documents',
      name: 'Document verification',
      stageType: 5,
      documentVerificationEnabled: true,
      displayOrder: 0,
      status: 1,
    });
    workflow.currentStageInstanceId = 'documents';
    render(<AdmissionApplicationDetailScreen />);
    const applicantHeader = screen.getByTestId('applicant-avatar').closest('header')!;
    const refresh = within(applicantHeader).getByRole('button', { name: 'Refresh documents' });
    expect(refresh).toBeVisible();
    fireEvent.click(refresh);
    const continueButton = screen.getByRole('button', { name: 'Continue' });
    const reminder = 'Verify required document evidence in Student Onboarding before activation.';
    expect(continueButton).toBeEnabled();
    expect(continueButton).toHaveAccessibleDescription(reminder);
    expect(within(continueButton.closest('footer')!).getByText(reminder)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Fee structure confirmation' }));
    expect(screen.queryByRole('button', { name: 'Refresh documents' })).not.toBeInTheDocument();
    expect(screen.queryByText(reminder)).not.toBeInTheDocument();
  });

  it('groups the completed document stage handler and status above its content', () => {
    loadPaymentDetail();
    detailState.workflowQuery.data.stages.unshift({
      id: 'documents',
      name: 'Document verification',
      stageType: 5,
      displayOrder: 0,
      status: 2,
      completedAt: '2026-12-01T09:30:00Z',
      completedByName: 'Admissions staff',
    });
    render(<AdmissionApplicationDetailScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Document verification' }));

    const completion = within(screen.getByRole('group', { name: 'Stage completion' }));
    const heading = completion.getByRole('heading', { name: 'Document verification' });
    expect(completion.getByText('Handled By: Admissions staff')).toBeVisible();
    expect(completion.getByText('Completed')).toBeVisible();
    expect(within(heading.closest('header')!).getByRole('separator')).toBeVisible();
  });

  it('opens an approved record correction, locks parent navigation and refreshes the same application after saving', async () => {
    loadPaymentDetail();
    permissions.push({ name: 'Students.Admissions.Applications.View', isGranted: true });
    detailState.applicationQuery.data.status = 6;
    detailState.applicationQuery.refetch = applicationRefetch;
    detailState.formQuery.data.canCorrectForm = true;
    detailState.formQuery.refetch = formRefetch;
    detailState.workflowQuery.refetch = workflowRefetch;
    addCompletedRegistrationStage();
    render(<AdmissionApplicationDetailScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Registration Form' }));
    expect(screen.getByTestId('inline-correction')).toBeVisible();
    expect(screen.getByTestId('applicant-avatar')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Start correction save' }));
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Expand Admission Journey' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Fee structure confirmation' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Fee structure confirmation' }));
    expect(screen.getByRole('region', { name: 'Registration Form' })).toBeInTheDocument();
    expect(screen.getByTestId('inline-correction')).toBeVisible();
    expect(detailState.discardUnsavedAnswers).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Save correction' }));
    await waitFor(() => expect(applicationRefetch).toHaveBeenCalledOnce());
    expect(formRefetch).toHaveBeenCalledOnce();
    expect(workflowRefetch).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog', { name: 'Edit Application Form' })).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('group', { name: 'Application Reference' })).getByText(
        'APP-2026-000001'
      )
    ).toHaveClass('MuiTypography-caption');
    expect(detailState.applicationQuery.data.applicationNumber).toBe('APP/2026/001');
    expect(detailState.submitApplication).not.toHaveBeenCalled();
    expect(detailState.reopenApplication).not.toHaveBeenCalled();
  });

  it.each([
    { status: 6, canEdit: false, capability: true },
    { status: 6, canEdit: true, capability: false },
    { status: 6, canEdit: true, capability: undefined },
    { status: 11, canEdit: true, capability: true },
    { status: 2, canEdit: true, capability: true },
  ])(
    'keeps the record read-only when correction is unavailable: %s',
    ({ status, canEdit, capability }) => {
      loadPaymentDetail();
      detailState.applicationQuery.data.status = status;
      detailState.canEdit = canEdit;
      detailState.formQuery.data.canCorrectForm = capability;
      addCompletedRegistrationStage();
      render(<AdmissionApplicationDetailScreen />);
      fireEvent.click(screen.getByRole('button', { name: 'Registration Form' }));
      expect(screen.queryByRole('button', { name: 'Edit form' })).not.toBeInTheDocument();
      expect(screen.getByTestId('runtime-form')).toHaveAttribute('data-read-only', 'true');
    }
  );
  it('keeps the Payment scroll area bounded while the stage changes from idle to saving', () => {
    loadPaymentDetail();
    const { rerender } = render(<AdmissionApplicationDetailScreen presentation="drawer" />);
    const editor = screen.getByText('Fee selection editor');
    const fieldset = editor.closest('fieldset')!;
    const body = fieldset.parentElement!;
    expect(getComputedStyle(body).display).toBe('flex');
    expect(getComputedStyle(fieldset).display).toBe('contents');
    expect(getComputedStyle(fieldset.firstElementChild!).display).toBe('flex');
    detailState.advanceState.isLoading = true;
    rerender(<AdmissionApplicationDetailScreen presentation="drawer" />);
    expect(screen.getByText('Fee selection editor')).toBe(editor);
    expect(fieldset).toBeDisabled();
    expect(getComputedStyle(body).display).toBe('flex');
    detailState.advanceState.isLoading = false;
    rerender(<AdmissionApplicationDetailScreen presentation="drawer" />);
    expect(fieldset).not.toBeDisabled();
    expect(screen.getByText('Fee selection editor')).toBe(editor);
  });
  it('renders active Payment actions beside the Payment heading and current-step badge', () => {
    loadPaymentDetail();
    detailState.workflowQuery.data.stages[0].name = 'Payment';
    render(<AdmissionApplicationDetailScreen presentation="drawer" />);

    const paymentRegion = screen.getByRole('region', { name: 'Payment' });
    const paymentHeading = within(paymentRegion).getByRole('heading', { name: 'Payment' });
    const paymentHeader = within(paymentHeading.closest('header')!);
    const actions = paymentHeader.getByRole('group', { name: 'Payment stage actions' });

    expect(paymentHeader.getByText('Current Step')).toBeVisible();
    expect(
      within(actions).getByRole('button', { name: 'Fee Structure Information' })
    ).toBeVisible();
    expect(within(actions).getByRole('button', { name: 'Refresh' })).toBeVisible();
    expect(
      within(screen.getByLabelText('Applicant Actions')).queryByRole('button', { name: 'Refresh' })
    ).not.toBeInTheDocument();
  });
  it.each(['applicationQuery', 'workflowQuery'] as const)(
    'refreshes status with a skeleton while retaining the dirty payment editor (%s)',
    (queryName) => {
      loadPaymentDetail();
      const { rerender } = render(<AdmissionApplicationDetailScreen />);
      const editor = screen.getByText('Fee selection editor');
      fireEvent.click(screen.getByRole('button', { name: 'Change fee selection' }));
      detailState[queryName].isFetching = true;
      rerender(<AdmissionApplicationDetailScreen />);
      expect(screen.getByRole('status', { name: 'Refreshing Application Status' })).toBeVisible();
      expect(screen.getByText('Test applicant')).toBeVisible();
      expect(screen.getByText('Fee selection editor')).toBe(editor);
      expect(
        screen.queryByRole('progressbar', { name: 'Refreshing application details' })
      ).not.toBeInTheDocument();
      expect(detailState.discardUnsavedAnswers).not.toHaveBeenCalled();
      detailState[queryName].isFetching = false;
      rerender(<AdmissionApplicationDetailScreen />);
      expect(
        screen.queryByRole('status', { name: 'Refreshing Application Status' })
      ).not.toBeInTheDocument();
      expect(screen.getByText('Fee selection editor')).toBe(editor);
    }
  );
  it('expands a drawer in place without discarding or remounting the active form', () => {
    loadPaymentDetail();
    const onClose = vi.fn();
    render(
      <AdmissionApplicationDetailScreen
        applicationId="application-1"
        presentation="drawer"
        onClose={onClose}
      />
    );
    const workspace = screen.getByTestId('admission-application-workspace');
    expect(screen.getByRole('dialog', { name: 'Test applicant' })).toContainElement(workspace);
    expect(screen.queryByRole('button', { name: 'Back' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'More' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('counsellor-control')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Focus Mode' }));
    expect(screen.getByRole('button', { name: 'Exit Focus Mode' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByTestId('admission-application-workspace')).toBe(workspace);
    fireEvent.click(screen.getByRole('button', { name: 'Exit Focus Mode' }));
    expect(screen.getByTestId('admission-application-workspace')).toBe(workspace);
    expect(detailState.discardUnsavedAnswers).not.toHaveBeenCalled();
    expect(detailState.save).not.toHaveBeenCalled();
  });

  it('uses the existing unsaved guard for drawer Escape dismissal', () => {
    loadPaymentDetail();
    detailState.hasUnsavedAnswers = true;
    const onClose = vi.fn();
    render(
      <AdmissionApplicationDetailScreen
        applicationId="application-1"
        presentation="drawer"
        onClose={onClose}
      />
    );
    fireEvent.keyDown(screen.getByRole('dialog', { name: 'Test applicant' }), { key: 'Escape' });
    expect(
      screen.getByRole('dialog', { name: 'Discard Unsaved Application Changes?' })
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(screen.getByRole('button', { name: 'Focus Mode' })).toBeInTheDocument();
    expect(detailState.discardUnsavedAnswers).not.toHaveBeenCalled();
  });
  it('hands a decision-phase case back to Applications instead of keeping it in the Pipeline drawer', async () => {
    loadPaymentDetail();
    pathname = '/student/admissions/pipeline';
    detailState.applicationQuery.data.hasReachedDecision = true;
    render(
      <AdmissionApplicationDetailScreen
        applicationId="application-1"
        presentation="drawer"
        onClose={vi.fn()}
      />
    );
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(
        '/student/admissions/applications?application=application-1',
        { scroll: false }
      )
    );
  });

  it('keeps the same Pipeline drawer open when payment advances to admission decision', () => {
    loadPaymentDetail();
    pathname = '/student/admissions/pipeline';
    detailState.applicationQuery.data.hasReachedDecision = false;
    const props = { applicationId: 'application-1', presentation: 'drawer' as const, onClose: vi.fn() };
    const { rerender } = render(<AdmissionApplicationDetailScreen {...props} />);
    const drawer = screen.getByRole('dialog', { name: 'Test applicant' });

    detailState.applicationQuery.data = {
      ...detailState.applicationQuery.data,
      hasReachedDecision: true,
      currentStageInstanceId: 'decision',
    };
    const workflow = detailState.workflowQuery.data;
    detailState.workflowQuery.data = {
      ...workflow,
      currentStageInstanceId: 'decision',
      stages: [
        { ...workflow.stages[0], status: 2 },
        { id: 'decision', name: 'Admission Decision', displayOrder: 2, stageType: 7, status: 1 },
      ],
    };
    rerender(<AdmissionApplicationDetailScreen {...props} />);

    expect(screen.getByRole('dialog', { name: 'Test applicant' })).toBe(drawer);
    expect(screen.getByRole('region', { name: 'Admission Decision' })).toBeVisible();
    expect(drawer).not.toHaveAttribute('inert');
    expect(replace).not.toHaveBeenCalled();
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it.each([
    {
      origin: '/student/admissions/assessments',
      phase: 'decision',
      hasReachedDecision: true,
      status: 4,
    },
    {
      origin: '/student/admissions/assessments',
      phase: 'withdrawn',
      hasReachedDecision: false,
      status: 2,
    },
    { origin: '/student/profile', phase: 'finalized', hasReachedDecision: true, status: 6 },
  ])(
    'keeps a $phase application drawer open over $origin after it loads',
    async ({ origin, hasReachedDecision, status }) => {
      loadPaymentDetail();
      pathname = origin;
      returnParams = new URLSearchParams('assessmentStatus=complete&assessmentPage=1');
      const onClose = vi.fn();
      const drawerProps = {
        applicationId: 'application-1',
        presentation: 'drawer' as const,
        returnTo: `${pathname}?${returnParams}`,
        onClose,
      };
      detailState.applicationQuery.isFetching = true;
      const { rerender } = render(<AdmissionApplicationDetailScreen {...drawerProps} />);
      expect(screen.getByRole('dialog', { name: 'Test applicant' })).toBeVisible();

      detailState.applicationQuery.data = {
        ...detailState.applicationQuery.data,
        hasReachedDecision,
        status,
      };
      detailState.applicationQuery.isFetching = false;
      rerender(<AdmissionApplicationDetailScreen {...drawerProps} />);

      const dialog = screen.getByRole('dialog', { name: 'Test applicant' });
      expect(dialog).not.toHaveAttribute('inert');
      expect(onClose).not.toHaveBeenCalled();
      fireEvent.click(within(dialog).getByRole('button', { name: 'Close Application' }));
      await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
      expect(replace).not.toHaveBeenCalled();
      expect(push).not.toHaveBeenCalled();
    }
  );

  beforeEach(() => {
    permissions = [{ name: 'Students.Admissions.Applicants.View', isGranted: true }];
    push.mockReset();
    replace.mockReset();
    pathname = '/student/admissions/pipeline/applications/application-1';
    returnParams = new URLSearchParams();
    applicationRefetch.mockReset();
    formRefetch.mockReset();
    workflowRefetch.mockReset();
  });

  it('opens a managed stage without waiting for unrelated form data', () => {
    loadPaymentDetail();
    detailState.formQuery = query({ isLoading: true });
    render(<AdmissionApplicationDetailScreen />);
    expect(screen.getByRole('button', { name: 'Expand Admission Journey' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Fee structure confirmation' })).toBeEnabled();
  });

  it('retains the known journey and header while the selected admission form is loading', () => {
    loadPaymentDetail();
    detailState.workflowQuery.data.stages[0].stageType = 1;
    detailState.formQuery = query({ isLoading: true });
    render(<AdmissionApplicationDetailScreen />);
    expect(screen.getByRole('status', { name: 'Loading Admission Form' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Expand Admission Journey' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Expand Admission Journey' })).toBeEnabled();
  });

  it('keeps stage content accessible during a write instead of covering action feedback with a workspace overlay', () => {
    loadPaymentDetail();
    detailState.advanceState.isLoading = true;
    render(<AdmissionApplicationDetailScreen />);
    expect(screen.getByText('Fee selection editor')).toBeVisible();
    expect(screen.queryByRole('status', { name: 'Updating application…' })).not.toBeInTheDocument();
    expect(screen.getByText('Fee selection editor').closest('fieldset')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Expand Admission Journey' })).toBeDisabled();
  });

  it('shows loading instead of empty history while the on-demand history request is pending', () => {
    loadPaymentDetail();
    detailState.workflowQuery.data.stages[0].stageType = 1;
    detailState.formQuery = query({ isLoading: true });
    detailState.formHistoryQuery = query({ isLoading: true });
    render(<AdmissionApplicationDetailScreen />);
    expect(screen.getByLabelText('Loading Admission Form')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Application History' }));
    expect(screen.getByLabelText('Loading Application History')).toBeInTheDocument();
    expect(screen.queryByLabelText('Loading Admission Form')).not.toBeInTheDocument();
    expect(
      screen.queryByText('No Application History has been recorded yet.')
    ).not.toBeInTheDocument();
  });

  it.each(['page', 'drawer'] as const)(
    'keeps the activity and journey summary together in the %s history view',
    (presentation) => {
      loadPaymentDetail();
      detailState.applicationQuery.data.applicantId = 'applicant-1';
      detailState.workflowQuery.data.history = [
        {
          id: 'transition-1',
          fromStageInstanceId: 'registration',
          toStageInstanceId: 'payment',
          reason: 'Reviewed by the admissions team',
          occurredAt: '2026-10-10T12:00:00Z',
        },
      ];
      detailState.formHistoryQuery = query({
        currentData: [
          {
            id: 'form-entry',
            changeType: 'DraftSaved',
            occurredAt: '2026-10-10T11:30:00Z',
          },
        ],
      });
      render(<AdmissionApplicationDetailScreen presentation={presentation} />);
      expect(screen.getByRole('button', { name: 'End Journey' })).toBeVisible();
      fireEvent.click(screen.getByRole('button', { name: 'Application History' }));

      expect(screen.getByRole('heading', { name: 'Application History' })).toBeVisible();
      expect(screen.queryByRole('button', { name: 'End Journey' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
      expect(screen.getByText('Handling history for applicant-1')).toBeVisible();
      const currentStep = within(screen.getByRole('region', { name: 'Current Step' }));
      expect(currentStep.getByText('Fee structure confirmation')).toBeVisible();
      expect(currentStep.getByText('In progress')).toBeVisible();
      expect(screen.getByText('Reviewed by the admissions team', { exact: false })).toBeVisible();
      expect(screen.getByText('Draft saved')).toBeVisible();

      fireEvent.click(screen.getByRole('button', { name: 'Go to current step' }));
      expect(screen.getByRole('region', { name: 'Fee structure confirmation' })).toBeVisible();
      expect(
        screen.queryByRole('heading', { name: 'Application History' })
      ).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'End Journey' })).toBeVisible();
    }
  );

  it('retries failed history independently of the unopened form', () => {
    loadPaymentDetail();
    detailState.formQuery = query();
    const retry = vi.fn();
    detailState.formHistoryQuery = query({ isError: true, refetch: retry });
    render(<AdmissionApplicationDetailScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Application History' }));
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(retry).toHaveBeenCalledOnce();
    expect(formRefetch).not.toHaveBeenCalled();
  });

  it.each(['applicationQuery', 'workflowQuery'] as const)(
    'keeps one finalized profile drawer when %s finishes first',
    (firstQuery) => {
      loadPaymentDetail();
      pathname = '/student/profile';
      permissions.push({ name: 'Students.Admissions.Offerings.View', isGranted: true });
      const { applicationQuery, workflowQuery } = detailState;
      const loadedQueries = { applicationQuery, workflowQuery };
      Object.assign(applicationQuery.data, {
        admissionOfferingId: 'offering-1',
        standardName: 'Class 1',
        hasReachedDecision: true,
        status: 11,
      });
      workflowQuery.data.status = 1;
      detailState.applicationQuery = query({ isLoading: true });
      detailState.workflowQuery = query({ isLoading: true });
      const drawer = () => (
        <AdmissionApplicationDetailScreen applicationId="application-1" presentation="drawer" />
      );
      const { rerender } = render(drawer());
      const dialog = screen.getByRole('dialog', { name: 'Application Details' });
      const loading = within(dialog).getByRole('status', { name: 'Loading Application Details' });
      expect(within(dialog).getByRole('button', { name: 'Close Application' })).toBeEnabled();

      detailState[firstQuery] = loadedQueries[firstQuery];
      offeringContext.mockReturnValue({ isFetching: true });
      rerender(drawer());
      expect(screen.getByRole('dialog', { name: 'Application Details' })).toBe(dialog);
      expect(within(dialog).getByRole('status', { name: 'Loading Application Details' })).toBe(
        loading
      );

      Object.assign(detailState, loadedQueries);
      rerender(drawer());
      expect(screen.getByRole('dialog', { name: 'Test applicant' })).toBe(dialog);
      expect(loading).not.toBeInTheDocument();
      expect(within(dialog).queryByText('Class 1')).not.toBeInTheDocument();
      expect(decisionCardProps.current.application.status).toBe(11);

      offeringContext.mockReturnValue({
        currentData: { boardName: 'CBSE', mediumName: 'English' },
      });
      rerender(drawer());
      expect(screen.getByRole('dialog', { name: 'Test applicant' })).toBe(dialog);
      expect(within(dialog).getByLabelText('Application Academic Context')).toHaveTextContent(
        'CBSEEnglishClass 1'
      );
      expect(push).not.toHaveBeenCalled();
      expect(replace).not.toHaveBeenCalled();
    }
  );

  it('uses the application Offering for academic context without borrowing list-filter identity', () => {
    loadPaymentDetail();
    detailState.applicationQuery.data.admissionOfferingId = 'actual-offering';
    detailState.applicationQuery.data.standardName = 'Class 1';
    permissions.push({ name: 'Students.Admissions.Offerings.View', isGranted: true });
    offeringContext.mockReturnValue({
      currentData: { standardName: 'Class 1', boardName: 'CBSE', mediumName: 'English' },
    });
    render(<AdmissionApplicationDetailScreen />);
    expect(offeringContext).toHaveBeenCalledWith('actual-offering', { skip: false });
    expect(
      Array.from(
        screen.getByLabelText('Application Academic Context').children,
        (item) => item.textContent
      )
    ).toEqual(['CBSE', 'English', 'Class 1']);
  });

  it('keeps application access without issuing an unauthorized Offering context read', () => {
    loadPaymentDetail();
    detailState.applicationQuery.data.admissionOfferingId = 'actual-offering';
    detailState.applicationQuery.data.standardName = 'Class 1';
    offeringContext.mockReturnValue({
      currentData: { boardName: 'Cached board', mediumName: 'Cached medium' },
    });
    render(<AdmissionApplicationDetailScreen />);
    expect(offeringContext).toHaveBeenCalledWith('actual-offering', { skip: true });
    expect(screen.getByLabelText('Application Academic Context')).toHaveTextContent('Class 1');
    expect(screen.getByRole('button', { name: 'Expand Admission Journey' })).toBeEnabled();
    expect(screen.queryByText('Cached board')).not.toBeInTheDocument();
    expect(screen.queryByText('Cached medium')).not.toBeInTheDocument();
  });

  it('retains applicant notes without discarding unsaved application answers and locks navigation while saving', () => {
    loadPaymentDetail();
    detailState.applicationQuery.data.applicantId = 'applicant-1';
    detailState.hasUnsavedAnswers = true;
    render(<AdmissionApplicationDetailScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Notes & Follow-Ups' }));
    expect(screen.getByRole('dialog', { name: 'Notes & Follow-ups' })).toBeInTheDocument();
    expect(detailState.discardUnsavedAnswers).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Start saving note' }));
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Expand Admission Journey' })).toBeDisabled();
  });

  it('does not expose applicant notes without canonical applicant view access', () => {
    permissions = [{ name: 'Students.Admissions.Applications.View', isGranted: true }];
    loadPaymentDetail();
    detailState.applicationQuery.data.applicantId = 'applicant-1';
    render(<AdmissionApplicationDetailScreen />);
    expect(screen.queryByRole('button', { name: 'Notes & Follow-Ups' })).not.toBeInTheDocument();
  });

  it('keeps the current draft form read-only without application management access', () => {
    detailState = {
      ...baseDetail(),
      canAdvance: false,
      canEdit: false,
      applicationQuery: query({
        data: { id: 'application-1', status: 0, applicantName: 'QA applicant' },
      }),
      formQuery: query({ data: { definition: { sections: [] }, values: [] } }),
      workflowQuery: query({
        data: {
          status: 0,
          currentStageInstanceId: 'form',
          stages: [
            { id: 'form', name: 'Application form', displayOrder: 1, stageType: 1, status: 1 },
          ],
          availableTransitions: [],
          history: [],
        },
      }),
    };
    render(<AdmissionApplicationDetailScreen />);
    expect(screen.getByTestId('runtime-form')).toHaveAttribute('data-read-only', 'true');
    expect(detailState.save).not.toHaveBeenCalled();
    expect(detailState.submitApplication).not.toHaveBeenCalled();
  });

  it('locks page return and stage navigation while a child mutation is running', () => {
    loadPaymentDetail();
    const onClose = vi.fn();
    render(<AdmissionApplicationDetailScreen applicationId="application-1" onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Start saving fee selection' }));
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Expand Admission Journey' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps a stable loading state inside the application workspace', () => {
    detailState = {
      ...baseDetail(),
      applicationQuery: query({ isLoading: true, refetch: applicationRefetch }),
    };

    render(<AdmissionApplicationDetailScreen />);

    expect(screen.getByRole('status', { name: 'Loading Application Details' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Back' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(push).toHaveBeenCalledOnce();
  });

  it('does not redirect back into a closed workspace when its initial read arrives late', () => {
    loadPaymentDetail();
    const loaded = detailState;
    loaded.applicationQuery.data.hasReachedDecision = true;
    detailState = { ...loaded, applicationQuery: query({ isLoading: true }) };
    const view = render(<AdmissionApplicationDetailScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(push).toHaveBeenCalledOnce();
    detailState = loaded;
    view.rerender(<AdmissionApplicationDetailScreen />);
    expect(replace).not.toHaveBeenCalled();
  });

  it('retries application and workflow without refetching an unopened form', () => {
    detailState = {
      ...baseDetail(),
      applicationQuery: query({ isError: true, refetch: applicationRefetch }),
      formQuery: query({ isUninitialized: true, refetch: formRefetch }),
      workflowQuery: query({ isError: true, refetch: workflowRefetch }),
    };

    render(<AdmissionApplicationDetailScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(applicationRefetch).toHaveBeenCalledOnce();
    expect(formRefetch).not.toHaveBeenCalled();
    expect(workflowRefetch).toHaveBeenCalledOnce();
  });

  it('reviews the configured registration stage without changing the current stage', () => {
    const application = {
      id: 'application-1',
      applicationNumber: 'APP/2026/001',
      applicantId: 'applicant-1',
      applicantName: 'Parth Patel',
      admissionCycleId: 'cycle-1',
      admissionOfferingId: 'offering-1',
      status: 4,
    };
    const form = {
      formInstanceId: 'form-instance-1',
      formDefinitionId: 'form-1',
      formVersion: 1,
      status: 1,
      academicYearId: 'year-1',
      definition: { name: 'Registration form', layoutType: 0, fieldsPerRow: 1, sections: [] },
      values: [],
    };
    const stage = {
      id: 'stage-1',
      definitionStageId: 'definition-1',
      code: 'DOCUMENTS',
      name: 'Documents verified',
      stageType: 11,
      displayOrder: 1,
      status: 1,
      allowManualSkip: false,
    };
    const workflow = {
      workflowDefinitionId: 'workflow-1',
      status: 0,
      startedAt: '2026-09-18T08:00:00Z',
      currentStageInstanceId: stage.id,
      stages: [stage],
      availableTransitions: [],
      history: [],
    };
    detailState = {
      ...baseDetail(),
      applicationQuery: query({ data: application, refetch: applicationRefetch }),
      formQuery: query({ data: form, refetch: formRefetch }),
      workflowQuery: query({ data: workflow, refetch: workflowRefetch }),
    };

    addCompletedRegistrationStage();
    render(<AdmissionApplicationDetailScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Registration Form' }));

    expect(screen.getByText('Runtime application form')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Registration Form' })).toBeInTheDocument();
  });
  it('keeps unsaved fee selection mounted when a local section change is cancelled, then permits explicit discard', async () => {
    loadPaymentDetail();
    addCompletedRegistrationStage();
    render(<AdmissionApplicationDetailScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Change fee selection' }));
    fireEvent.click(screen.getByRole('button', { name: 'Application History' }));
    expect(
      screen.getByRole('dialog', { name: 'Discard Unsaved Fee Selection?' })
    ).toBeInTheDocument();
    expect(screen.getByText('Fee selection editor')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(
      await screen.findByRole('region', { name: 'Fee structure confirmation' })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Registration Form' }));
    expect(
      screen.getByRole('dialog', { name: 'Discard Unsaved Fee Selection?' })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(await screen.findByRole('region', { name: 'Registration Form' })).toBeInTheDocument();
    expect(screen.queryByText('Fee selection editor')).not.toBeInTheDocument();
  });
  it('blocks local section changes and review shortcuts while the fee selection is saving', () => {
    loadPaymentDetail();
    addCompletedRegistrationStage();
    render(<AdmissionApplicationDetailScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Start saving fee selection' }));
    expect(screen.getByRole('button', { name: 'Expand Admission Journey' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Registration Form' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Registration Form' }));
    expect(screen.queryByTestId('runtime-form')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Fee structure confirmation' })).toBeInTheDocument();
    expect(
      screen.queryByRole('dialog', { name: 'Discard Unsaved Fee Selection?' })
    ).not.toBeInTheDocument();
  });
  it('protects child stage drafts when returning to the list and keeps the panel after cancellation', () => {
    loadPaymentDetail();
    render(<AdmissionApplicationDetailScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Enter inline result' }));
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(
      screen.getByRole('dialog', { name: 'Discard Unsaved Application Changes?' })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(screen.getByText('Fee selection editor')).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });
});

describe('Application save navigation locks', () => {
  it('keeps Continue idle while the registration form is submitting', () => {
    loadPaymentDetail();
    detailState.applicationQuery.data.status = 0;
    detailState.workflowQuery.data.currentStageInstanceId = 'form';
    detailState.workflowQuery.data.stages = [
      { id: 'form', name: 'Registration', stageType: 1, displayOrder: 1, status: 1 },
    ];
    detailState.submitState.isLoading = true;

    render(<AdmissionApplicationDetailScreen />);

    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    expect(screen.getByRole('status', { name: 'Submitting application…' })).toBeInTheDocument();
  });

  it.each(['updateState', 'submitState', 'advanceState', 'reopenState'])(
    'locks workspace tabs while %s is busy and restores them afterwards',
    (state) => {
      loadPaymentDetail();
      detailState[state].isLoading = true;
      const { rerender } = render(<AdmissionApplicationDetailScreen />);
      expect(screen.getByRole('button', { name: 'Expand Admission Journey' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Fee structure confirmation' })).toBeDisabled();
      fireEvent.click(screen.getByRole('button', { name: 'Fee structure confirmation' }));
      expect(detailState.advance).not.toHaveBeenCalled();
      detailState[state].isLoading = false;
      rerender(<AdmissionApplicationDetailScreen />);
      expect(screen.getByRole('button', { name: 'Expand Admission Journey' })).toBeEnabled();
    }
  );
});

describe('Applicant 360 full-page workspace', () => {
  it('shows the closure reason and date as history even when a journey ended before its first transition', () => {
    loadPaymentDetail();
    detailState.applicationQuery.data.status = 2;
    detailState.applicationQuery.data.decisionReason = 'Parent selected another school';
    detailState.applicationQuery.data.decisionAt = '2026-10-10T12:00:00Z';
    detailState.canEdit = false;
    detailState.canEndJourney = false;
    detailState.workflowQuery.data.status = 2;
    detailState.workflowQuery.data.currentStageInstanceId = null;
    detailState.workflowQuery.data.stages = [
      { id: 'form', name: 'Application form', stageType: 1, displayOrder: 1, status: 5 },
    ];
    render(<AdmissionApplicationDetailScreen />);
    expect(screen.getByTestId('runtime-form')).toHaveAttribute('data-read-only', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Application History' }));
    expect(screen.getByText('Admission Journey Ended')).toBeInTheDocument();
    expect(screen.getByText('Parent selected another school')).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Journey Status' })).getByText('Cancelled')
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Back to journey' })).toBeVisible();
    expect(screen.getByText(/10\/10\/2026/)).toBeInTheDocument();
    expect(
      screen.queryByText('No Application History has been recorded yet.')
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Resume Admission' })).not.toBeInTheDocument();
  });

  it('permits editing a future draft form without submitting it or advancing the real current stage', () => {
    loadPaymentDetail();
    detailState.applicationQuery.data.status = 0;
    detailState.workflowQuery.data.stages.push({
      id: 'future-form',
      name: 'Registration form',
      stageType: 1,
      displayOrder: 2,
      status: 0,
    });
    render(<AdmissionApplicationDetailScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Registration form' }));
    expect(screen.getByTestId('runtime-form')).toHaveAttribute('data-read-only', 'false');
    expect(screen.getByTestId('runtime-form')).toHaveAttribute('data-can-submit', 'false');
    expect(screen.getByTestId('runtime-form')).toHaveAttribute('data-has-documents', 'false');
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    expect(detailState.workflowQuery.data.currentStageInstanceId).toBe('payment');
    expect(detailState.advance).not.toHaveBeenCalled();
  });

  it('keeps compact journey actions adjacent and requires a reason to end an application', async () => {
    loadPaymentDetail();
    render(<AdmissionApplicationDetailScreen />);
    const end = screen.getByRole('button', { name: 'End Journey' });
    const next = screen.getByRole('button', { name: 'Continue' });
    expect(end.parentElement).toBe(next.parentElement);
    expect(end).toHaveClass('MuiButton-sizeSmall');
    expect(next).toHaveClass('MuiButton-sizeSmall');
    expect(screen.queryByText('Next Action')).not.toBeInTheDocument();
    fireEvent.click(end);
    expect(screen.getByRole('dialog', { name: 'End Admission Journey' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /Reason/ })).toBeRequired();
  });

  it('does not expose ending a journey without the backend action permission', () => {
    loadPaymentDetail();
    detailState.canEndJourney = false;
    render(<AdmissionApplicationDetailScreen />);
    expect(screen.queryByRole('button', { name: 'End Journey' })).not.toBeInTheDocument();
  });

  it('locks Continue admission while the application has unsaved answers', () => {
    loadPaymentDetail();
    detailState.workflowQuery.data.stages[0].stageType = 11;
    detailState.hasUnsavedAnswers = true;
    render(<AdmissionApplicationDetailScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    expect(detailState.advance).not.toHaveBeenCalled();
  });
  it('replaces counsellor and More with named icon actions and keeps history available', () => {
    loadPaymentDetail();
    render(<AdmissionApplicationDetailScreen />);
    expect(screen.queryByTestId('counsellor-control')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'More' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Admission Journey' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('menuitem', { name: 'Review Application Form' })
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Application History' }));
    expect(screen.getByRole('button', { name: 'Application History' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.queryByTestId('counsellor-control')).not.toBeInTheDocument();
  });

  it('opens directly in History and returns to the same admission journey', () => {
    loadPaymentDetail();
    render(<AdmissionApplicationDetailScreen presentation="drawer" initialView="history" />);
    expect(screen.getByRole('button', { name: 'Application History' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Go to current step' }));
    expect(screen.getByRole('region', { name: 'Fee structure confirmation' })).toBeVisible();
    expect(detailState.advance).not.toHaveBeenCalled();
  });

  it('uses the same safe-close guard for unsaved answers and returns to its opening list', () => {
    loadPaymentDetail();
    const onClose = vi.fn();
    detailState.hasUnsavedAnswers = true;
    render(<AdmissionApplicationDetailScreen applicationId="application-1" onClose={onClose} />);
    expect(screen.queryByRole('dialog', { name: 'Applicant 360' })).not.toBeInTheDocument();
    expect(screen.getByTestId('admission-application-workspace')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(
      screen.getByRole('dialog', { name: 'Discard Unsaved Application Changes?' })
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(detailState.discardUnsavedAnswers).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();
    expect(push).not.toHaveBeenCalled();
  });

  it('allows future-stage navigation and completed-form review without changing the current stage', () => {
    loadPaymentDetail();
    detailState.workflowQuery.data.stages.unshift({
      id: 'form',
      name: 'Application form',
      stageType: 1,
      displayOrder: 0,
      status: 2,
    });
    detailState.workflowQuery.data.stages.push({
      id: 'documents',
      name: 'Document verification',
      stageType: 5,
      displayOrder: 2,
      status: 0,
    });
    render(<AdmissionApplicationDetailScreen />);
    expect(screen.getByRole('button', { name: 'Document verification' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Application form' }));
    expect(screen.getByTestId('runtime-form')).toHaveAttribute('data-read-only', 'true');
    expect(
      screen.getByRole('heading', { name: 'Handled By: Staff Name Not Recorded' })
    ).toBeVisible();
    expect(
      within(screen.getByLabelText('Applicant Actions')).getByRole('button', { name: 'Print' })
    ).toBeVisible();
    expect(detailState.workflowQuery.data.currentStageInstanceId).toBe('payment');
    expect(detailState.advance).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Document verification' }));
    expect(screen.getByRole('region', { name: 'Document verification' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Print' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  });

  it('selects the fourth stage while the Form is in progress and returns there from the toast', async () => {
    loadPaymentDetail();
    const workflow = detailState.workflowQuery.data;
    workflow.currentStageInstanceId = 'form';
    workflow.stages = [
      { id: 'form', name: 'Form', stageType: 1, displayOrder: 1, status: 1 },
      { id: 'assessment', name: 'Assessment', stageType: 3, displayOrder: 2, status: 0 },
      { id: 'documents', name: 'Documents', stageType: 5, displayOrder: 3, status: 0 },
      { id: 'decision', name: 'Admission Decision', stageType: 7, displayOrder: 4, status: 0 },
    ];
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <AdmissionApplicationDetailScreen presentation="drawer" />
      </ThemeProvider>
    );

    const formStep = screen.getByRole('button', { name: 'Form' });
    const decisionStep = screen.getByRole('button', { name: 'Admission Decision' });
    fireEvent.click(decisionStep);

    expect(decisionStep).toHaveAttribute('aria-current', 'step');
    expect(formStep).not.toHaveAttribute('aria-current');
    expect(formStep).toHaveAccessibleDescription('In progress');
    expect(screen.getByRole('region', { name: 'Admission Decision' })).toBeVisible();

    const toast = within(await screen.findByRole('alert'));
    expect(
      toast.getByText('Complete the Form step before making an admission decision.')
    ).toBeVisible();
    fireEvent.click(toast.getByRole('button', { name: 'Redirect' }));

    expect(formStep).toHaveAttribute('aria-current', 'step');
    expect(screen.getByRole('region', { name: 'Form' })).toBeVisible();
    expect(detailState.advance).not.toHaveBeenCalled();
  });

  it('guides staff back from an upcoming decision and opens review when it becomes active', async () => {
    loadPaymentDetail();
    decisionCardProps.current = null;
    const contactEmail = 'parent@example.test';
    Object.assign(detailState.applicationQuery.data, { standardName: 'Class 2', contactEmail });
    const workflow = detailState.workflowQuery.data;
    workflow.stages[0].name = 'Payment';
    const decision = {
      id: 'decision',
      name: 'Admission Decision',
      stageType: 7,
      isTerminalStage: true,
      displayOrder: 2,
      status: 0,
    };
    workflow.stages.push(decision);
    const layout = () => (
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <AdmissionApplicationDetailScreen presentation="drawer" />
      </ThemeProvider>
    );
    const view = render(layout());

    fireEvent.click(screen.getByRole('button', { name: 'Admission Decision' }));
    const drawer = within(screen.getByRole('dialog', { name: 'Test applicant' }));
    expect(screen.getByText('Upcoming')).toBeVisible();
    const summary = within(screen.getByRole('region', { name: 'Admission Summary' }));
    expect(summary.getByText('Test applicant')).toBeVisible();
    expect(summary.getByText('Class 2')).toBeVisible();
    expect(summary.getByText(contactEmail)).toBeVisible();
    expect(screen.getByText('Next in Student Onboarding')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Edit details' })).not.toBeInTheDocument();
    expect(
      drawer.queryByRole('button', { name: /^(waitlist|reject|approve & finalize)$/i })
    ).not.toBeInTheDocument();
    const toast = within(await drawer.findByRole('alert'));
    expect(
      toast.getByText('Complete the Payment step before making an admission decision.')
    ).toBeVisible();
    expect(drawer.getByRole('button', { name: 'Admission Decision' })).toHaveAttribute(
      'aria-current',
      'step'
    );
    expect(drawer.getByRole('button', { name: 'Payment' })).not.toHaveAttribute('aria-current');
    expect(decisionCardProps.current).toBeNull();
    expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
    const redirect = toast.getByRole('button', { name: 'Redirect' });
    expect(drawer.getAllByRole('button', { name: 'Redirect' })).toEqual([redirect]);
    fireEvent.click(redirect);
    expect(screen.getByRole('region', { name: 'Payment' })).toBeVisible();
    expect(drawer.getByRole('button', { name: 'Payment' })).toHaveAttribute('aria-current', 'step');
    expect(detailState.advance).not.toHaveBeenCalled();

    workflow.stages[0].status = 2;
    decision.status = 1;
    workflow.currentStageInstanceId = decision.id;
    view.rerender(layout());
    expect(screen.getByRole('region', { name: 'Admission Decision' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Redirect' })).not.toBeInTheDocument();
    expect(decisionCardProps.current).toMatchObject({ simplified: true, disabled: false });
    expect(drawer.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('Applicant 360 phase navigation', () => {
  beforeEach(() => {
    replace.mockReset();
    push.mockReset();
    pathname = '/student/admissions/pipeline/applications/application-1';
    returnParams = new URLSearchParams({
      returnTo: '/student/admissions/pipeline?page=3&stage=form',
    });
    loadPaymentDetail();
    detailState.applicationQuery.data.hasReachedDecision = true;
  });

  it('moves to Applications and returns to its decision worklist after the handoff', () => {
    render(<AdmissionApplicationDetailScreen />);
    expect(screen.getByRole('heading', { name: 'Applications' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Applicant 360' })).not.toBeInTheDocument();
    expect(replace).toHaveBeenCalledWith(
      '/student/admissions/applications?application=application-1',
      { scroll: false }
    );
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(push).toHaveBeenCalledWith('/student/admissions/applications');
  });

  it('keeps a correction in Applications even when its current task is before Decision', () => {
    pathname = '/student/admissions/applications';
    returnParams = new URLSearchParams('search=Test&application=application-1');
    render(
      <AdmissionApplicationDetailScreen
        applicationId="application-1"
        presentation="drawer"
        returnTo="/student/admissions/applications?search=Test"
      />
    );
    expect(screen.getByRole('dialog', { name: 'Test applicant' })).toBeVisible();
    expect(replace).not.toHaveBeenCalled();
  });

  it('returns to the opening Assessments context through the breadcrumb back action', () => {
    pathname = '/student/admissions/applications/application-1';
    returnParams = new URLSearchParams({
      returnTo: '/student/admissions/assessments?tab=students&search=Test',
    });
    render(<AdmissionApplicationDetailScreen />);
    expect(screen.queryByRole('button', { name: 'Back to list' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(push).toHaveBeenCalledWith('/student/admissions/assessments?tab=students&search=Test');
  });

  it('keeps a predecision withdrawn case in Applications history', () => {
    pathname = '/student/admissions/applications/application-1';
    returnParams = new URLSearchParams({
      returnTo: '/student/admissions/applications?status=2',
    });
    detailState.applicationQuery.data.hasReachedDecision = false;
    detailState.applicationQuery.data.status = 2;
    render(<AdmissionApplicationDetailScreen />);
    expect(replace).toHaveBeenCalledWith(
      '/student/admissions/applications?status=2&application=application-1',
      { scroll: false }
    );
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(push).toHaveBeenCalledWith('/student/admissions/applications?status=2');
  });

  it('moves a just-withdrawn Pipeline case to Applications history', () => {
    detailState.applicationQuery.data.hasReachedDecision = false;
    detailState.applicationQuery.data.status = 2;
    render(<AdmissionApplicationDetailScreen />);
    expect(replace).toHaveBeenCalledWith(
      '/student/admissions/applications?application=application-1',
      { scroll: false }
    );
  });

  it.each(['dirty', 'mutation', 'applicationFetch', 'workflowFetch', 'mismatchedStage'])(
    'waits before canonicalizing while %s is unresolved',
    (blocker) => {
      if (blocker === 'dirty') detailState.hasUnsavedAnswers = true;
      if (blocker === 'mutation') detailState.advanceState.isLoading = true;
      if (blocker === 'applicationFetch') detailState.applicationQuery.isFetching = true;
      if (blocker === 'workflowFetch') detailState.workflowQuery.isFetching = true;
      if (blocker === 'mismatchedStage')
        detailState.applicationQuery.data.currentStageInstanceId = 'stale';
      const { rerender } = render(<AdmissionApplicationDetailScreen />);
      expect(replace).not.toHaveBeenCalled();
      detailState.hasUnsavedAnswers = false;
      detailState.advanceState.isLoading = false;
      detailState.applicationQuery.isFetching = false;
      detailState.workflowQuery.isFetching = false;
      detailState.applicationQuery.data.currentStageInstanceId = 'payment';
      rerender(<AdmissionApplicationDetailScreen />);
      expect(replace).toHaveBeenCalledOnce();
    }
  );

  it('repairs an early-stage old Applications bookmark without changing failed or unknown state', () => {
    pathname = '/student/admissions/applications/application-1';
    returnParams = new URLSearchParams();
    detailState.applicationQuery.data.hasReachedDecision = false;
    const { rerender } = render(<AdmissionApplicationDetailScreen />);
    expect(screen.getByRole('heading', { name: 'Pipeline' })).toBeInTheDocument();
    expect(replace.mock.calls[0][0]).toContain(
      '/student/admissions/pipeline?application=application-1'
    );
    replace.mockReset();
    detailState.applicationQuery.isError = true;
    rerender(<AdmissionApplicationDetailScreen />);
    expect(replace).not.toHaveBeenCalled();
  });

  it('waits for an authoritative GET phase instead of treating an unknown mutation phase as Pipeline', () => {
    detailState.applicationQuery.data.hasReachedDecision = null;
    render(<AdmissionApplicationDetailScreen />);
    expect(replace).not.toHaveBeenCalled();
  });
});

it('opens the completed decision workspace for a rejected application so it can be reconsidered', () => {
  loadPaymentDetail();
  decisionCardProps.current = null;
  pathname = '/student/admissions/applications/application-1';
  returnParams = new URLSearchParams();
  permissions = [{ name: 'Students.Admissions.Applications.Add', isGranted: true }];
  Object.assign(detailState.applicationQuery.data, { status: 3, hasReachedDecision: true });
  Object.assign(detailState.workflowQuery.data, {
    status: 1,
    currentStageInstanceId: undefined,
    stages: [
      { id: 'payment', name: 'Payment', stageType: 4, displayOrder: 1, status: 2 },
      {
        id: 'decision',
        name: 'Admission Decision',
        stageType: 7,
        displayOrder: 2,
        status: 2,
        isTerminalStage: true,
      },
    ],
  });
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AdmissionApplicationDetailScreen presentation="drawer" />
    </ThemeProvider>
  );
  expect(screen.getByRole('button', { name: 'Admission Decision' })).toHaveAttribute(
    'aria-current',
    'step'
  );
  expect(decisionCardProps.current).toMatchObject({
    simplified: true,
    disabled: false,
    application: { status: 3 },
  });
});
