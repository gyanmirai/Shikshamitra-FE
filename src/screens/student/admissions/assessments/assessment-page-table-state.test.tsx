import type { ReactNode } from 'react';
import type { ICustomizableTableProps } from 'src/components/customizabaleTable/types';

import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';
import { assessmentResponse } from 'src/redux/student/admissions/assessment-test-fixture';

import AdmissionAssessmentsScreen from '../admission-assessments';

const mocks = vi.hoisted(() => ({
  book: false,
  record: false,
  advance: false,
  canViewApplication: false,
  manage: false,
  start: vi.fn(),
  select: undefined as ((rows: any[], checked: boolean) => void) | undefined,
  selectedIds: new Set<string>() as ReadonlySet<string>,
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
vi.mock('src/redux/student/admissions/admission-assessments-api', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('src/redux/student/admissions/admission-assessments-api')
  >()),
  useBookAssessmentAttemptMutation: () => [mocks.start],
}));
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
  useAssessmentPermissions: () => ({
    view: true,
    book: mocks.book,
    manageSessions: mocks.manage,
    attendance: mocks.record,
    results: mocks.record,
  }),
  canAdvanceAssessmentApplications: () => mocks.advance,
}));
vi.mock('./assessment-workspace-controls', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./assessment-workspace-controls')>()),
  AssessmentWorkspaceControls: () => <div role="group" aria-label="Assessment academic filters" />,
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
    selectedIds,
    onDetails,
    onOpenSlot,
    onAction,
  }: {
    items: { applicantName: string }[];
    errorContent?: ReactNode;
    noDataText?: ReactNode;
    onSelectionChange?: (rows: any[], checked: boolean) => void;
    selectedIds: ReadonlySet<string>;
    onAction?: (row: any, action: 'book') => void;
    onOpenSlot?: (slotId: string) => void;
    onDetails?: (row: any) => void;
  } & Pick<ICustomizableTableProps, 'filters' | 'onServerFilter' | 'onClearCriteria'>) => {
    mocks.table = { filters, onServerFilter, onClearCriteria };
    mocks.select = onSelectionChange;
    mocks.selectedIds = selectedIds;
    return (
      <div>
        {items.map((row) => (
          <span key={row.applicantName}>
            {row.applicantName}
            <button type="button" onClick={() => onDetails?.(row)}>
              View assessment
            </button>
            <button type="button" onClick={() => onOpenSlot?.('slot-1')}>
              Open slot
            </button>
            <button type="button" onClick={() => onAction?.(row, 'book')}>
              Assign individual slot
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
vi.mock('./assessment-action-dialog', () => ({
  AssessmentActionDialog: ({
    action,
    assessment,
  }: {
    action: string;
    assessment: typeof assessmentResponse;
  }) => (
    <div role="dialog" aria-label={action === 'book' ? 'Book existing slot' : action}>
      {assessment.attempts[0]?.id}
    </div>
  ),
}));
vi.mock('./assessment-scheduled-slot-dialog', () => ({
  AssessmentScheduledSlotDialog: ({ id, onClose }: { id: string; onClose: () => void }) => (
    <div role="dialog" aria-label="Scheduled Slot">
      {id}
      <button type="button" onClick={onClose}>
        Close slot
      </button>
    </div>
  ),
}));
vi.mock('./assessment-slot-assignment-dialog', () => ({
  AssessmentSlotAssignmentDialog: ({
    rows,
    onSaved,
  }: {
    rows: { applicantName: string; assessment: { canBook: boolean } }[];
    onSaved: () => void;
  }) => (
    <div role="dialog" aria-label="Assign Slot" data-testid="student-booking">
      {rows.map((row) => row.applicantName).join(', ')}
      <span data-testid="booking-capability">
        {rows.map((row) => String(row.assessment.canBook)).join(', ')}
      </span>
      <button type="button" onClick={onSaved}>
        Save assignments
      </button>
    </div>
  ),
}));

beforeEach(() => {
  mocks.manage = true;
  mocks.workbench.academic.standardId = '';
  mocks.book = false;
  mocks.start.mockReset();
  mocks.record = false;
  mocks.advance = false;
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
  expect(screen.getByRole('heading', { name: 'Assessments' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Close application' }));
  expect(screen.queryByRole('dialog', { name: 'Application workspace' })).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Assessments' })).toBeVisible();
});

it('shows the student status card directly below the academic filters', () => {
  mocks.book = true;
  renderPage();
  const statusFilter = screen.getByRole('tablist', { name: 'Assessment Status Filter' });
  const academicFilters = screen.getByRole('group', { name: 'Assessment academic filters' });
  expect(academicFilters.nextElementSibling).toContainElement(statusFilter);
  expect(academicFilters.nextElementSibling).toContainElement(
    screen.getByRole('button', { name: 'Assign Slot (0)' })
  );
});

it('counts only missing required attendance and keeps recorded students eligible for results', () => {
  mocks.record = true;
  mocks.advance = true;
  const attempt = {
    id: 'attempt',
    attemptNumber: 1,
    attendance: 'pending',
    status: 'pending',
    outcome: 'pending',
    concurrencyStamp: 'stamp',
    createdAt: '2026-11-15T09:00:00Z',
  } as const;
  const row = {
    applicationId: 'app',
    stageInstanceId: 'stage',
    applicantName: 'QA Student',
    isActive: true,
    assessment: {
      ...assessmentResponse,
      policy: { ...assessmentResponse.policy!, attendanceRequired: true },
      attempts: [attempt],
      canRecordAttendance: true,
    },
  };
  const present = {
    ...row,
    applicationId: 'present-app',
    stageInstanceId: 'present-stage',
    applicantName: 'Present student',
    assessment: {
      ...row.assessment,
      attempts: [{ ...attempt, attendance: 'present' as const }],
      canRecordResult: true,
    },
  };
  const optional = {
    ...row,
    applicationId: 'optional-app',
    stageInstanceId: 'optional-stage',
    applicantName: 'Optional attendance',
    assessment: {
      ...row.assessment,
      policy: { ...assessmentResponse.policy!, attendanceRequired: false },
      canRecordResult: true,
    },
  };
  const rows = [row, present, optional];
  mocks.workbench.applicants.currentData = { items: rows, totalCount: rows.length };
  renderPage();
  act(() => mocks.select!(rows, true));

  const actions = screen.getByRole('group', { name: 'Student assessment actions' });
  const statuses = screen.getByRole('tablist', { name: 'Assessment Status Filter' });
  expect(statuses.closest('.MuiCard-root')).toContainElement(actions);
  expect(within(actions).getByRole('button', { name: 'Attendance (1)' })).toBeEnabled();
  expect(within(actions).getByRole('button', { name: 'Results (2)' })).toBeEnabled();
  expect(
    within(actions).queryByRole('button', { name: 'Clear Selection' })
  ).not.toBeInTheDocument();
  expect(within(actions).queryByText('1 Selected')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^Continue \(/ })).not.toBeInTheDocument();

  act(() => mocks.select!([row], false));
  expect(within(actions).getByRole('button', { name: 'Attendance (0)' })).toBeDisabled();
  act(() => mocks.select!([present, optional], false));
  expect(screen.queryByRole('button', { name: /^Attendance \(/ })).not.toBeInTheDocument();
});

it('lets Book-only staff assign an existing dated slot individually', () => {
  mocks.book = true;
  mocks.manage = false;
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
  expect(screen.getAllByRole('tablist')).toEqual([
    screen.getByRole('tablist', { name: 'Assessment Status Filter' }),
  ]);
  expect(mocks.select).toBeUndefined();
  expect(
    screen.queryByRole('group', { name: 'Student assessment actions' })
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Assign individual slot' }));
  expect(screen.getByRole('dialog', { name: 'Book existing slot' })).toBeVisible();
});

it('assigns selected students with reusable slots for staff with scheduling permission', () => {
  mocks.book = true;
  mocks.manage = true;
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
  act(() => mocks.select!([row], true));
  fireEvent.click(screen.getByRole('button', { name: 'Assign Slot (1)' }));
  const dialog = screen.getByRole('dialog', { name: 'Assign Slot' });
  expect(dialog).toHaveTextContent('Sweta');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save assignments' }));
  expect(screen.queryByRole('dialog', { name: 'Assign Slot' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Assign Slot (0)' })).toBeDisabled();
});

it.each([true, false])(
  'starts an unscheduled attempt once and opens the next task (attendance required %s)',
  async (attendanceRequired) => {
    mocks.book = true;
    mocks.record = true;
    const assessment = {
      ...assessmentResponse,
      policy: { ...assessmentResponse.policy!, schedulingEnabled: false, attendanceRequired },
      canBook: true,
    };
    const row = {
      applicationId: assessment.applicationId,
      stageInstanceId: assessment.stageInstanceId,
      applicantName: 'QA Student',
      isActive: true,
      assessment,
    };
    mocks.workbench.applicants.currentData = { items: [row], totalCount: 1 };
    mocks.start.mockReturnValue({
      unwrap: async () => ({
        ...assessment,
        canBook: false,
        canRecordAttendance: true,
        canRecordResult: !attendanceRequired,
        attempts: [
          {
            id: 'new-attempt',
            attemptNumber: 1,
            attendance: 'pending',
            status: 'pending',
            outcome: 'pending',
          },
        ],
      }),
    });
    renderPage();
    const start = screen.getByRole('button', { name: 'Assign individual slot' });
    fireEvent.click(start);
    fireEvent.click(start);
    await waitFor(() => {
      expect(
        screen.getByRole('dialog', { name: attendanceRequired ? 'attendance' : 'result' })
      ).toHaveTextContent('new-attempt');
    });
    expect(mocks.start).toHaveBeenCalledExactlyOnceWith({
      applicationId: assessment.applicationId,
      stageInstanceId: assessment.stageInstanceId,
      concurrencyStamp: assessment.concurrencyStamp,
    });
    expect(screen.queryByRole('dialog', { name: 'Book existing slot' })).not.toBeInTheDocument();
  }
);

it('opens the student list and scheduled-slot popup from a legacy session link', () => {
  mocks.workbench.state.tab = 'sessions';
  mocks.workbench.applicants.currentData = {
    items: [{ applicantName: 'QA Student', applicationId: 'app-1' }],
    totalCount: 1,
  };
  renderPage();
  expect(screen.getAllByRole('tablist')).toEqual([
    screen.getByRole('tablist', { name: 'Assessment Status Filter' }),
  ]);
  expect(screen.getByText('QA Student')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Open slot' }));
  expect(screen.getByRole('dialog', { name: 'Scheduled Slot' })).toHaveTextContent('slot-1');
  fireEvent.click(screen.getByRole('button', { name: 'Close slot' }));
  expect(screen.queryByRole('dialog', { name: 'Scheduled Slot' })).not.toBeInTheDocument();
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

it('excludes already-booked selections from bulk slot assignment', () => {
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
  expect(screen.getAllByRole('tablist')).toEqual([
    screen.getByRole('tablist', { name: 'Assessment Status Filter' }),
  ]);
  act(() => mocks.select!([row], true));
  expect(screen.getByRole('button', { name: 'Assign Slot (0)' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Assign Slot (0)' }));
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
  expect(mocks.selectedIds.size).toBe(2);
  expect(screen.getByRole('button', { name: 'Assign Slot (0)' })).toBeDisabled();
  const explanation = screen.getByLabelText('Why Slot Assignment Is Unavailable');
  expect(explanation).toHaveAttribute('tabindex', '0');
  fireEvent.mouseOver(explanation);
  expect(await screen.findByRole('tooltip')).toHaveTextContent(
    'This assessment does not require a session.'
  );
  fireEvent.click(screen.getByRole('button', { name: 'Assign Slot (0)' }));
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
  expect(mocks.selectedIds.size).toBe(3);
  const book = screen.getByRole('button', { name: 'Assign Slot (1)' });
  expect(book).toBeEnabled();
  fireEvent.click(book);
  const drawer = screen.getByTestId('student-booking');
  expect(drawer).toHaveTextContent('Eligible');
  expect(drawer).not.toHaveTextContent('No session');
  expect(drawer).not.toHaveTextContent('Completed');
  expect(mocks.selectedIds.size).toBe(3);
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
  expect(screen.getByRole('button', { name: 'Assign Slot (0)' })).toBeDisabled();
  const refreshed = { ...row, assessment: { ...row.assessment, canBook: true } };
  mocks.workbench.applicants.currentData = {
    items: [refreshed],
    totalCount: 1,
  };
  page.rerenderPage();
  fireEvent.click(screen.getByRole('button', { name: 'Assign Slot (1)' }));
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
    expect(screen.getByRole('button', { name: 'Assign Slot (1)' })).toBeEnabled();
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
    expect(mocks.selectedIds.size).toBe(1);
    expect(screen.getByRole('button', { name: 'Assign Slot (0)' })).toBeDisabled();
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
    expect(screen.getByRole('button', { name: 'Assign Slot (0)' })).toBeDisabled();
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
    expect(screen.getByRole('button', { name: 'Assign Slot (1)' })).toBeEnabled();
  }
);
