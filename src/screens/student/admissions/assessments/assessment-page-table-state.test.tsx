import type { ReactNode } from 'react';
import type { ICustomizableTableProps } from 'src/components/customizabaleTable/types';

import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { act, render, screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';
import {
  sessionResponse,
  assessmentResponse,
} from 'src/redux/student/admissions/assessment-test-fixture';

import AdmissionAssessmentsScreen from '../admission-assessments';
import { sessionBookingInput } from './assessment-student-booking-model';

import type { AssessmentSessionSetupDrawerProps } from './assessment-session-setup-drawer';

const mocks = vi.hoisted(() => ({
  book: false,
  canViewApplication: false,
  setup: null as AssessmentSessionSetupDrawerProps | null,
  confirm: vi.fn(),
  select: undefined as ((rows: any[], checked: boolean) => void) | undefined,
  table: null as Pick<
    ICustomizableTableProps,
    'filters' | 'onServerFilter' | 'onClearCriteria'
  > | null,
  workbench: {
    academic: { academicYearId: 'year', boardId: 'board-1', mediumId: 'medium-1', standardId: '' },
    scopes: {
      isError: false,
      isLoading: false,
      isFetching: false,
      currentData: [] as any[],
      refetch: vi.fn(),
    },
    state: {
      tab: 'applicants',
      sessionPage: 0,
      sessionSize: 25,
      sessionSearch: '',
      manageSessions: false,
      columnFilters: '',
      status: 'all',
      sessionId: '',
      search: '',
      page: 0,
      size: 25,
      sort: 'enteredAt',
      direction: 'desc',
    },
    applicants: {
      currentData: undefined as
        | { items: { applicantName: string; applicationId?: string }[]; totalCount: number }
        | undefined,
      isError: false,
      isFetching: false,
      refetch: vi.fn(),
    },
    updateWorkbench: vi.fn(),
    href: (values: Record<string, string>) =>
      `/student/admissions/assessments?${new URLSearchParams(values)}`,
    updateSearch: vi.fn(),
    context: {},
    scopeKey: '',
    visibleScopes: [],
    invalidSession: false,
    invalidScope: false,
    sessionLookupUnavailable: false,
  },
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/utils/permissions', () => ({ hasGrantedPermission: () => mocks.canViewApplication }));
vi.mock('../admission-application-detail', () => ({
  default: ({ applicationId, presentation, returnTo, onClose }: any) => (
    <div role="dialog" aria-label="Application workspace">
      {applicationId} · {presentation} · {returnTo}
      <button type="button" onClick={onClose}>
        Close application
      </button>
    </div>
  ),
}));
vi.mock('./assessment-workbench-drawers', () => ({
  AssessmentApplicantDrawer: ({ row, onOpenApplication }: any) => (
    <button type="button" onClick={() => onOpenApplication(row.applicationId)}>
      Open application
    </button>
  ),
}));
vi.mock('./use-assessment-workspace-data', () => ({
  useAssessmentWorkspaceData: (_canView: boolean, pause: boolean) => ({
    ...mocks.workbench,
    scopes: pause ? { ...mocks.workbench.scopes, currentData: undefined } : mocks.workbench.scopes,
    applicants: pause
      ? { ...mocks.workbench.applicants, currentData: undefined }
      : mocks.workbench.applicants,
  }),
}));
vi.mock('./use-assessment-permissions', () => ({
  useAssessmentPermissions: () => ({ view: true, book: mocks.book, manageSessions: mocks.book }),
  canAdvanceAssessmentApplications: () => false,
}));
vi.mock('./assessment-workspace-controls', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./assessment-workspace-controls')>()),
  AssessmentWorkspaceControls: () => null,
}));
vi.mock('./assessment-applicant-table', () => ({
  AssessmentApplicantTable: ({
    items,
    errorContent,
    noDataText,
    filters,
    onServerFilter,
    onClearCriteria,
    onSelectionChange,
    onDetails,
  }: {
    items: { applicantName: string }[];
    errorContent?: ReactNode;
    noDataText?: ReactNode;
    onSelectionChange?: (rows: any[], checked: boolean) => void;
    onDetails?: (row: any) => void;
  } & Pick<ICustomizableTableProps, 'filters' | 'onServerFilter' | 'onClearCriteria'>) => {
    mocks.table = { filters, onServerFilter, onClearCriteria };
    mocks.select = onSelectionChange;
    return (
      <div>
        {items.map((row) => (
          <span key={row.applicantName}>
            {row.applicantName}
            <button type="button" onClick={() => onDetails?.(row)}>
              View assessment
            </button>
          </span>
        ))}
        {errorContent || noDataText}
      </div>
    );
  },
}));
vi.mock('../admission-academic-filters', () => ({ AdmissionAcademicFilters: () => null }));
vi.mock('../admission-query-error', () => ({ AdmissionQueryError: () => null }));
vi.mock('./assessment-session-setup-drawer', () => ({
  AssessmentSessionSetupDrawer: (props: AssessmentSessionSetupDrawerProps) => {
    mocks.setup = props;
    return null;
  },
}));
vi.mock('./assessment-student-booking-drawer', () => ({
  AssessmentStudentBookingDrawer: ({ rows, scopes, onCreateSession, createdSession }: any) => (
    <div data-testid="student-booking">
      {rows.map((row: any) => row.applicantName).join(', ')} · {scopes.length} scopes
      <span data-testid="booking-capability">
        {rows.map((row: any) => String(row.assessment.canBook)).join(', ')}
      </span>
      {onCreateSession && (
        <button type="button" onClick={onCreateSession}>
          Create from booking
        </button>
      )}
      {createdSession?.name}
    </div>
  ),
}));
vi.mock('./assessment-sessions-panel', () => ({
  AssessmentSessionsPanel: ({ onSelect }: { onSelect: (session: any) => void }) => (
    <button type="button" onClick={() => onSelect({ id: 'session-1', name: 'QA Exam' })}>
      View QA Exam
    </button>
  ),
}));
vi.mock('./assessment-session-details-drawer', () => ({
  AssessmentSessionDetailsDrawer: ({ session, onClose }: { session: any; onClose: () => void }) => (
    <div role="dialog" aria-label={`Session details: ${session.name}`}>
      <button type="button" onClick={onClose}>
        Close session details
      </button>
    </div>
  ),
}));
vi.mock('src/redux/student/admissions/admission-assessment-planning-api', () => ({
  usePreviewAssessmentSessionMutation: () => [vi.fn()],
  useConfirmAssessmentSessionMutation: () => [
    (body: unknown) => ({ unwrap: () => mocks.confirm(body) }),
  ],
  useUpdateSharedAssessmentSessionMutation: () => [vi.fn()],
  useCancelSharedAssessmentSessionMutation: () => [vi.fn()],
  useLazyGetAssessmentInterviewersQuery: () => [vi.fn()],
  useGetAssessmentSessionResourcesQuery: () => ({}),
  useGetAssessmentSessionWorkbenchQuery: () => ({}),
}));

beforeEach(() => {
  mocks.setup = null;
  mocks.confirm.mockReset();
  mocks.workbench.academic.standardId = '';
  mocks.book = false;
  mocks.canViewApplication = false;
  mocks.workbench.scopes.currentData = [];
  mocks.workbench.state.status = 'all';
  mocks.workbench.state.tab = 'applicants';
  mocks.workbench.state.columnFilters = '';
  mocks.workbench.updateWorkbench.mockClear();
  mocks.workbench.scopes.isError = false;
  mocks.workbench.applicants.isError = false;
  mocks.workbench.applicants.isFetching = false;
  mocks.workbench.applicants.currentData = undefined;
});

it('opens and closes the application in a drawer without leaving assessments', () => {
  mocks.canViewApplication = true;
  mocks.workbench.applicants.currentData = {
    items: [{ applicantName: 'QA Student', applicationId: 'app-1' }],
    totalCount: 1,
  };
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: 'View assessment' }));
  fireEvent.click(screen.getByRole('button', { name: 'Open application' }));
  expect(screen.getByRole('dialog', { name: 'Application workspace' })).toHaveTextContent(
    'app-1 · drawer'
  );
  expect(screen.getByRole('dialog', { name: 'Application workspace' })).toHaveTextContent(
    '/student/admissions/assessments?'
  );
  expect(screen.getByRole('tab', { name: 'Student' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Close application' }));
  expect(screen.queryByRole('dialog', { name: 'Application workspace' })).not.toBeInTheDocument();
  expect(screen.getByRole('tab', { name: 'Student' })).toBeVisible();
});

it('shows the student status filters in the workspace row beside the booking action', () => {
  mocks.book = true;
  const page = renderPage();
  const statusFilter = screen.getByRole('group', { name: 'Assessment Status Filter' });
  const booking = screen.getByRole('button', { name: 'Book session (0)' });
  expect(statusFilter.closest('.MuiPaper-root')).toContainElement(booking);

  mocks.workbench.state.tab = 'sessions';
  page.rerenderPage();
  expect(screen.queryByRole('group', { name: 'Assessment Status Filter' })).not.toBeInTheDocument();
});

it('keeps session setup within the selected Board and Medium while allowing every class in it', () => {
  mocks.book = true;
  mocks.workbench.state.tab = 'sessions';
  mocks.workbench.academic.standardId = 'class-7';
  const english = {
    academicYearId: 'year',
    boardId: 'board-1',
    mediumId: 'medium-1',
    schedulingEnabled: true,
    className: 'Class 7',
  };
  const scopes = [
    { ...english, admissionOfferingId: 'english-7', standardId: 'class-7' },
    { ...english, admissionOfferingId: 'english-8', standardId: 'class-8', className: 'Class 8' },
    { ...english, admissionOfferingId: 'gujarati-7', mediumId: 'medium-2' },
    { ...english, admissionOfferingId: 'other-board-7', boardId: 'board-2' },
    { ...english, admissionOfferingId: 'old-year', academicYearId: 'year-0' },
    { ...english, admissionOfferingId: 'not-scheduled', schedulingEnabled: false },
  ];
  mocks.workbench.scopes.currentData = scopes;
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: 'Create session' }));
  expect(mocks.setup?.scopes).toEqual(scopes.slice(0, 2));
});

it('disables session creation if only another Medium has scheduled assessments', () => {
  mocks.book = true;
  mocks.workbench.state.tab = 'sessions';
  mocks.workbench.scopes.currentData = [
    { academicYearId: 'year', boardId: 'board-1', mediumId: 'medium-2', schedulingEnabled: true },
  ];
  renderPage();
  expect(screen.getByRole('button', { name: 'Create session' })).toBeDisabled();
});

it('carries selected students into existing-session booking under the Student tab', () => {
  mocks.book = true;
  mocks.workbench.scopes.currentData = [
    { admissionOfferingId: 'offering', workflowStageDefinitionId: 'definition' },
  ];
  const row = {
    applicationId: 'app',
    stageInstanceId: 'stage',
    applicantName: 'Sweta',
    isActive: true,
    admissionOfferingId: 'offering',
    workflowStageDefinitionId: 'definition',
    assessment: {
      ...assessmentResponse,
      policy: { ...assessmentResponse.policy!, schedulingEnabled: true },
    },
  };
  mocks.workbench.applicants.currentData = { items: [row], totalCount: 1 };
  renderPage();
  expect(screen.getByRole('tab', { name: 'Session' })).toHaveAttribute(
    'href',
    expect.stringContaining('assessmentTab=sessions')
  );
  expect(screen.getByRole('tab', { name: 'Student' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.queryByRole('button', { name: 'Create session' })).not.toBeInTheDocument();
  expect(mocks.select).toBeDefined();
  act(() => mocks.select!([row], true));
  fireEvent.click(screen.getByRole('button', { name: 'Book session (1)' }));
  expect(screen.getByTestId('student-booking')).toHaveTextContent('Sweta');
  expect(screen.getByTestId('student-booking')).toHaveTextContent('1 scopes');
  expect(screen.getByText('Sweta', { exact: true })).toBeVisible();
});

it('creates from the booking drawer and returns the saved session with the students still selected', async () => {
  mocks.book = true;
  const row = {
    admissionOfferingId: sessionResponse.admissionOfferingId,
    workflowStageDefinitionId: sessionResponse.workflowStageDefinitionId,
    applicationId: 'app',
    stageInstanceId: 'stage',
    applicantName: 'Sweta',
    isActive: true,
    assessment: {
      ...assessmentResponse,
      policy: { ...assessmentResponse.policy!, schedulingEnabled: true },
    },
  };
  const scope = {
    admissionOfferingId: row.admissionOfferingId,
    workflowStageDefinitionId: row.workflowStageDefinitionId,
    academicYearId: 'year',
    boardId: 'board-1',
    mediumId: 'medium-1',
    schedulingEnabled: true,
  };
  const created = { ...sessionResponse, name: 'New entrance exam', roomId: 'room' };
  mocks.workbench.scopes.currentData = [scope];
  mocks.workbench.applicants.currentData = { items: [row], totalCount: 1 };
  mocks.confirm.mockResolvedValue({ session: created, bookedCount: 0 });
  renderPage();
  act(() => mocks.select!([row], true));
  fireEvent.click(screen.getByRole('button', { name: 'Book session (1)' }));
  fireEvent.click(screen.getByRole('button', { name: 'Create from booking' }));
  expect(mocks.setup?.scopes).toEqual([scope]);
  expect(mocks.setup?.mode).toBe('create');
  await act(async () => {
    await mocks.setup!.onSubmit(sessionBookingInput(created), 'preview', []);
    mocks.setup!.onClose();
  });
  expect(mocks.confirm).toHaveBeenCalledWith(expect.objectContaining({ bookings: [] }));
  expect(screen.getByTestId('student-booking')).toHaveTextContent('Sweta');
  expect(screen.getByTestId('student-booking')).toHaveTextContent('New entrance exam');
  expect(screen.getByRole('tab', { name: 'Student' })).toHaveAttribute('aria-selected', 'true');
});

it('puts session creation in Session and does not render the inactive Student table', () => {
  mocks.book = true;
  mocks.workbench.state.tab = 'sessions';
  mocks.workbench.applicants.currentData = {
    items: [{ applicantName: 'Inactive panel row' }],
    totalCount: 1,
  };
  renderPage();
  expect(screen.getByRole('button', { name: 'Create session' })).toBeInTheDocument();
  expect(screen.queryByText('InActive panel row')).not.toBeInTheDocument();
  expect(screen.getByRole('tab', { name: 'Session' })).toHaveAttribute('aria-selected', 'true');
});

it('opens a Session row in its own details without switching to Student', () => {
  mocks.workbench.state.tab = 'sessions';
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: 'View QA Exam' }));
  expect(screen.getByRole('tab', { name: 'Session' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('dialog', { name: 'Session details: QA Exam' })).toBeVisible();
  expect(mocks.workbench.updateWorkbench).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Close session details' }));
  expect(
    screen.queryByRole('dialog', { name: 'Session details: QA Exam' })
  ).not.toBeInTheDocument();
});

it('keeps status tabs out of the active table filters and preserves them when clearing criteria', () => {
  mocks.workbench.state.status = 'complete';
  renderPage();
  const status = {
    column: 'status',
    type: 'equals',
    value: 'waived',
    valueType: 'enum',
    label: 'Status',
  };
  expect(mocks.table!.filters).toEqual([]);
  mocks.table!.onServerFilter!([status]);
  expect(mocks.workbench.updateWorkbench).toHaveBeenLastCalledWith({
    assessmentFilters: '[{"column":"status","type":"equals","value":"waived","valueType":"enum"}]',
    assessmentPage: 0,
  });
  mocks.table!.onClearCriteria!();
  expect(mocks.workbench.updateWorkbench).toHaveBeenLastCalledWith({
    assessmentSearch: undefined,
    assessmentFilters: undefined,
    assessmentPage: 0,
  });
});
const renderPage = () => {
  const store = configureStore({
    reducer: () => ({ auth: { permissions: [] }, confirmPopup: { isChanges: false } }),
  });
  const page = () => (
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <AdmissionAssessmentsScreen />
      </ThemeProvider>
    </Provider>
  );
  const result = render(page());
  return { ...result, rerenderPage: () => result.rerender(page()) };
};

it('does not claim no configured stages after scope lookup fails', () => {
  mocks.workbench.scopes.isError = true;
  renderPage();
  expect(
    screen.queryByText('No Assessment Stages Are Configured for This Academic Context.')
  ).not.toBeInTheDocument();
});
it('retains safe rows after a roster refresh fails', () => {
  mocks.workbench.applicants.isError = true;
  mocks.workbench.applicants.currentData = {
    items: [{ applicantName: 'Safe applicant' }],
    totalCount: 1,
  };
  renderPage();
  expect(screen.getByText('Safe applicant')).toBeInTheDocument();
});

it('puts Student first and excludes already-booked selections from bulk booking', () => {
  mocks.book = true;
  const row = {
    applicationId: 'app',
    stageInstanceId: 'active-stage',
    applicantName: 'Booked student',
    isActive: true,
    admissionOfferingId: 'offering',
    workflowStageDefinitionId: 'definition',
    assessment: {
      ...assessmentResponse,
      policy: { ...assessmentResponse.policy!, schedulingEnabled: true },
      canBook: false,
    },
  };
  mocks.workbench.applicants.currentData = { items: [row], totalCount: 1 };
  renderPage();
  expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Student', 'Session']);
  act(() => mocks.select!([row], true));
  expect(screen.getByRole('button', { name: 'Book session (0)' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Book session (0)' }));
  expect(screen.queryByTestId('student-booking')).not.toBeInTheDocument();
});

it('keeps non-session assessments selected but disables booking with an accessible explanation', async () => {
  mocks.book = true;
  const rows = ['Kavya', 'Rhea'].map((applicantName, index) => ({
    applicationId: `app-${index}`,
    stageInstanceId: `stage-${index}`,
    applicantName,
    isActive: true,
    admissionOfferingId: 'offering',
    workflowStageDefinitionId: 'definition',
    assessment: {
      ...assessmentResponse,
      policy: { ...assessmentResponse.policy!, schedulingEnabled: false },
    },
  }));
  mocks.workbench.applicants.currentData = { items: rows, totalCount: rows.length };
  renderPage();
  act(() => mocks.select!(rows, true));
  expect(screen.getByText('2 Selected')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Book session (0)' })).toBeDisabled();
  const explanation = screen.getByLabelText('Why Session Booking Is Unavailable');
  expect(explanation).toHaveAttribute('tabindex', '0');
  fireEvent.mouseOver(explanation);
  expect(await screen.findByRole('tooltip')).toHaveTextContent(
    'This assessment does not require a session.'
  );
  fireEvent.click(screen.getByRole('button', { name: 'Book session (0)' }));
  expect(screen.queryByTestId('student-booking')).not.toBeInTheDocument();
});

it('counts and opens only eligible students from a mixed selection without changing table selection', () => {
  mocks.book = true;
  const eligible = {
    applicationId: 'eligible-app',
    stageInstanceId: 'eligible-stage',
    applicantName: 'Eligible',
    admissionOfferingId: 'offering',
    workflowStageDefinitionId: 'definition',
    isActive: true,
    assessment: {
      ...assessmentResponse,
      policy: { ...assessmentResponse.policy!, schedulingEnabled: true },
    },
  };
  const noSession = {
    ...eligible,
    applicationId: 'no-session-app',
    stageInstanceId: 'no-session-stage',
    applicantName: 'No session',
    assessment: {
      ...eligible.assessment,
      policy: { ...eligible.assessment.policy, schedulingEnabled: false },
    },
  };
  const completed = {
    ...eligible,
    applicationId: 'completed-app',
    stageInstanceId: 'completed-stage',
    applicantName: 'Completed',
    assessment: { ...eligible.assessment, canBook: false },
  };
  const rows = [eligible, noSession, completed];
  mocks.workbench.applicants.currentData = { items: rows, totalCount: rows.length };
  renderPage();
  act(() => mocks.select!(rows, true));
  expect(screen.getByText('3 Selected')).toBeVisible();
  const book = screen.getByRole('button', { name: 'Book session (1)' });
  expect(book).toBeEnabled();
  fireEvent.click(book);
  const drawer = screen.getByTestId('student-booking');
  expect(drawer).toHaveTextContent('Eligible');
  expect(drawer).not.toHaveTextContent('No session');
  expect(drawer).not.toHaveTextContent('Completed');
  expect(screen.getByText('3 Selected')).toBeVisible();
});

it('uses fresh booking capability for an already-selected student after roster refresh', () => {
  mocks.book = true;
  const row = {
    applicationId: 'app',
    stageInstanceId: 'stage',
    applicantName: 'QA student',
    isActive: true,
    admissionOfferingId: 'offering',
    workflowStageDefinitionId: 'definition',
    assessment: {
      ...assessmentResponse,
      policy: { ...assessmentResponse.policy!, schedulingEnabled: true },
      canBook: false,
    },
  };
  mocks.workbench.applicants.currentData = { items: [row], totalCount: 1 };
  const page = renderPage();
  act(() => mocks.select!([row], true));
  expect(screen.getByRole('button', { name: 'Book session (0)' })).toBeDisabled();
  const refreshed = { ...row, assessment: { ...row.assessment, canBook: true } };
  mocks.workbench.applicants.currentData = {
    items: [refreshed],
    totalCount: 1,
  };
  page.rerenderPage();
  fireEvent.click(screen.getByRole('button', { name: 'Book session (1)' }));
  expect(screen.getByTestId('booking-capability')).toHaveTextContent('true');
});

it.each(['cannot-book', 'not-scheduled', 'missing-scope'])(
  'recounts eligible selection when refreshed booking eligibility changes: %s',
  (condition) => {
    mocks.book = true;
    const row = {
      applicationId: 'app',
      stageInstanceId: 'stage',
      applicantName: 'Selected student',
      admissionOfferingId: 'offering',
      workflowStageDefinitionId: 'definition',
      isActive: true,
      assessment: {
        ...assessmentResponse,
        policy: { ...assessmentResponse.policy!, schedulingEnabled: true },
      },
    };
    mocks.workbench.applicants.currentData = { items: [row], totalCount: 1 };
    const page = renderPage();
    act(() => mocks.select!([row], true));
    expect(screen.getByRole('button', { name: 'Book session (1)' })).toBeEnabled();
    const refreshed = {
      ...row,
      admissionOfferingId: condition === 'missing-scope' ? '' : row.admissionOfferingId,
      assessment: {
        ...row.assessment,
        canBook: condition !== 'cannot-book',
        policy: { ...row.assessment.policy, schedulingEnabled: condition !== 'not-scheduled' },
      },
    };
    mocks.workbench.applicants.currentData = { items: [refreshed], totalCount: 1 };
    page.rerenderPage();
    expect(screen.getByText('1 Selected')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Book session (0)' })).toBeDisabled();
  }
);

it.each(['inactive', 'missing', 'other-application', 'missing-policy'])(
  'removes a selection that is no longer selectable after a successful refresh: %s',
  (condition) => {
    mocks.book = true;
    const row = {
      applicationId: 'app',
      stageInstanceId: 'stage',
      applicantName: 'QA student',
      isActive: true,
      assessment: assessmentResponse,
    };
    mocks.workbench.applicants.currentData = { items: [row], totalCount: 1 };
    const page = renderPage();
    act(() => mocks.select!([row], true));
    const refreshed = {
      ...row,
      isActive: condition !== 'inactive',
      applicationId: condition === 'other-application' ? 'other-app' : row.applicationId,
      assessment:
        condition === 'missing-policy'
          ? { ...assessmentResponse, policy: null }
          : assessmentResponse,
    };
    mocks.workbench.applicants.currentData = {
      items: condition === 'missing' ? [] : [refreshed],
      totalCount: condition === 'missing' ? 0 : 1,
    };
    page.rerenderPage();
    expect(screen.getByRole('button', { name: 'Book session (0)' })).toBeDisabled();
  }
);

it.each(['loading', 'error', 'paused'])(
  'retains selection when current roster evidence is unavailable: %s',
  (condition) => {
    mocks.book = true;
    const row = {
      applicationId: 'app',
      stageInstanceId: 'stage',
      applicantName: 'QA student',
      isActive: true,
      admissionOfferingId: 'offering',
      workflowStageDefinitionId: 'definition',
      assessment: {
        ...assessmentResponse,
        policy: { ...assessmentResponse.policy!, schedulingEnabled: true },
      },
    };
    mocks.workbench.applicants.currentData = { items: [row], totalCount: 1 };
    const page = renderPage();
    act(() => mocks.select!([row], true));
    mocks.workbench.applicants.currentData =
      condition === 'paused' ? undefined : { items: [], totalCount: 0 };
    mocks.workbench.applicants.isFetching = condition === 'loading';
    mocks.workbench.applicants.isError = condition === 'error';
    page.rerenderPage();
    expect(screen.getByRole('button', { name: 'Book session (1)' })).toBeEnabled();
  }
);
