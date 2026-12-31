import type { ComponentProps } from 'react';

import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, within, render, screen, waitFor, fireEvent } from '@testing-library/react';

import StudentSetupScreen from './index';
import { preloadStudentSetup } from './preload-student-setup';
import { UNASSIGNED_DIVISION } from './student-setup-academic-filters';
import { useStudentSetupAssignment } from './use-student-setup-assignment';
import { studentOnboardingTestData } from './student-onboarding-test-fixtures';

import type StudentSetupTable from './student-setup-table';

vi.mock('./preload-student-setup', () => ({ preloadStudentSetup: vi.fn() }));

const mocks = vi.hoisted(() => ({
  params: new URLSearchParams(),
  rows: [] as unknown[],
  dirty: false,
  manualEditing: false,
  needsReason: false,
  reason: '',
  submitAssignment: vi.fn(),
  validateManualValues: vi.fn(),
  casesAvailable: true,
  casesFetching: false,
  casesError: false,
  optionsFetching: false,
  optionsAvailable: true,
  focusedCaseFetching: false,
  focusedCaseError: false,
  toastError: vi.fn(),
  refetchCase: vi.fn(),
  permissions: [{ name: 'Students.Onboarding.Add', isGranted: true }],
  cancel: vi.fn(),
  clearResults: vi.fn(),
  startManual: vi.fn(),
  runAutomatic: vi.fn(),
  retainAutomaticPage: vi.fn(),
  applyRollBatchRows: vi.fn(),
  rollBatches: [] as Array<{
    id: string;
    status: string;
    caseIds?: string[] | null;
    canDecide?: boolean;
    canApply?: boolean;
  }>,
  replace: vi.fn(),
  query: vi.fn(),
  refetchList: vi.fn(),
  push: vi.fn(),
  options: {
    academicYears: [],
    boards: [{ id: 'board-cbse', name: 'CBSE' }],
    mediums: [{ id: 'medium-cbse-english', name: 'English', parentId: 'board-cbse' }],
    standards: [
      { id: 'grade-6', name: 'Grade 6', parentId: 'medium-cbse-english' },
      { id: 'grade-7', name: 'Grade 7', parentId: 'medium-cbse-english' },
    ],
    divisions: [
      {
        id: 'division-a',
        name: 'A',
        parentId: 'grade-6',
        grNumberLocked: true,
        rollNumberLocked: false,
      },
      {
        id: 'division-b',
        name: 'B',
        parentId: 'grade-6',
        grNumberLocked: false,
        rollNumberLocked: true,
      },
      { id: 'division-d', name: 'D', parentId: 'grade-7' },
    ],
  },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace, push: mocks.push }),
  usePathname: () => '/student/onboarding/setup',
  useSearchParams: () => mocks.params,
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: {
    error: mocks.toastError,
    success: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    dismiss: vi.fn(),
  },
}));
vi.mock('src/redux/student/onboarding/student-roll-number-batches-api', () => ({
  useGetRollNumberBatchContextQuery: () => ({
    currentData: { unassignedCount: 83, canAssignMissing: true, batches: mocks.rollBatches },
    isFetching: false,
    isError: false,
  }),
}));
vi.mock('src/redux/finance/studentFeeAssignment', () => ({
  useAssignmentContextsQuery: () => ({}),
}));
vi.mock('./student-roll-number-workspace', () => ({
  default: ({ caseIds, presentation, scope, onApplied }: any) => (
    <>
      <output data-testid="roll-targets">{JSON.stringify({ caseIds, presentation, scope })}</output>
      <button
        type="button"
        onClick={() => onApplied([{ studentId: 'student-1', proposedRollNumber: 1 }])}
      >
        Confirm applied Roll result
      </button>
    </>
  ),
}));
vi.mock('react-redux', () => ({
  useDispatch: () => vi.fn(),
  useSelector: (select: (state: unknown) => unknown) =>
    select({
      globalState: { currentYear: { id: 'year-1' } },
      auth: { permissions: mocks.permissions },
      confirmPopup: { isChanges: false },
    }),
}));
vi.mock('src/components/iconify', () => ({
  Iconify: ({ icon }: { icon: string }) => <span data-icon={icon} />,
}));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({
    heading,
    isBack,
    onBack,
  }: {
    heading: string;
    isBack?: boolean;
    onBack?: () => void;
  }) => (
    <header>
      {isBack && (
        <button type="button" onClick={onBack}>
          Back
        </button>
      )}
      <h1>{heading}</h1>
    </header>
  ),
}));
vi.mock('../onboarding-settings-context', () => ({
  useOnboardingSettings: () => ({ settings: { grNumber: { assignmentMode: 'both' } } }),
}));
vi.mock('src/redux/student/onboarding/student-onboarding-api', () => ({
  useGetStudentOnboardingCasesQuery: (args: unknown, options: unknown) => {
    mocks.query(args, options);
    return {
      currentData: mocks.casesAvailable
        ? { items: mocks.rows, totalCount: mocks.rows.length }
        : undefined,
      isLoading: false,
      isFetching: mocks.casesFetching,
      isError: mocks.casesError,
      refetch: mocks.refetchList,
    };
  },
  useGetStudentOnboardingCaseQuery: () => ({
    currentData: undefined,
    isFetching: mocks.focusedCaseFetching,
    isError: mocks.focusedCaseError,
    refetch: mocks.refetchCase,
  }),
  useGetStudentOnboardingFilterOptionsQuery: () => ({
    currentData: mocks.optionsAvailable ? mocks.options : undefined,
    isLoading: false,
    isFetching: mocks.optionsFetching,
    isError: false,
  }),
  useActivateStudentOnboardingMutation: () => [vi.fn(), { isLoading: false }],
  useRefreshStudentOnboardingReadinessMutation: () => [vi.fn(), { isLoading: false }],
}));
vi.mock('./student-onboarding-model', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./student-onboarding-model')>()),
  mapOnboardingCaseToItem: (row: unknown) => row,
}));
vi.mock('./use-student-setup-assignment', () => ({
  useStudentSetupAssignment: vi.fn(({ rows }: { rows: unknown[] }) => ({
    displayedRows: rows,
    busy: false,
    manualEditing: mocks.manualEditing,
    changedCount: 1,
    editableIds: [],
    manualErrors: {},
    messages: {},
    results: [],
    needsReason: mocks.needsReason,
    eligible: (_mode: string, targets: unknown[]) => targets,
    clearResults: mocks.clearResults,
    startManual: mocks.startManual,
    validateManualValues: mocks.validateManualValues,
    cancel: mocks.cancel,
    runAutomatic: mocks.runAutomatic,
    retainAutomaticPage: mocks.retainAutomaticPage,
    applyRollBatchRows: mocks.applyRollBatchRows,
    form: {
      dirty: mocks.dirty,
      values: { reason: mocks.reason, values: {} },
      touched: {},
      errors: {},
      submitCount: 0,
      submitForm: mocks.submitAssignment,
      setFieldValue: vi.fn(),
      setFieldTouched: vi.fn(),
    },
  })),
}));
vi.mock('./student-setup-drawer', () => ({
  default: ({
    canCancel,
    exiting,
    open,
    onClose,
    onExited,
    presentation,
    taskView,
    feeAssignmentLayout,
  }: {
    canCancel: boolean;
    exiting: boolean;
    open: boolean;
    onClose: () => void;
    onExited?: () => void;
    presentation?: string;
    taskView?: string;
    feeAssignmentLayout?: boolean;
  }) => (
    <>
      <output data-testid="cancel-onboarding-permission">{String(canCancel)}</output>
      {open && (
        <section
          role="dialog"
          aria-label={presentation === 'task' ? taskView : 'Details & History'}
          data-finance-layout={feeAssignmentLayout}
        >
          <button type="button" onClick={onClose}>
            Close history
          </button>
        </section>
      )}
      {exiting && onExited && (
        <button type="button" onClick={onExited}>
          Complete drawer exit
        </button>
      )}
    </>
  ),
}));
vi.mock('./student-quick-setup-page', () => ({
  default: ({
    student,
    initialSection,
    onClose,
    onStateChange,
    onShowDetails,
    onShowFees,
  }: {
    student: { id: string };
    initialSection?: string;
    onClose: () => void;
    onStateChange: (state: { dirty: boolean; busy: boolean }) => void;
    onShowDetails: () => void;
    onShowFees: () => void;
  }) => (
    <section aria-label="Quick student setup">
      <output data-testid="quick-case">{student.id}</output>
      <output data-testid="quick-section">{initialSection}</output>
      <input aria-label="Quick setup draft" defaultValue="" />
      <button type="button" onClick={onClose}>
        Close quick setup
      </button>
      <button type="button" onClick={() => onStateChange({ dirty: true, busy: false })}>
        Edit quick setup
      </button>
      <button type="button" onClick={() => onStateChange({ dirty: false, busy: true })}>
        Start quick save
      </button>
      <button type="button" onClick={onShowDetails}>
        Details & History
      </button>
      <button type="button" onClick={onShowFees}>
        Assign fee structure
      </button>
    </section>
  ),
}));
vi.mock('./student-onboarding-operation-dialog', () => ({ default: () => null }));
vi.mock('./student-identifier-lock-controls', () => ({
  default: ({ isLocked }: { isLocked?: boolean }) => (
    <output aria-label="Division lock state">{String(isLocked)}</output>
  ),
}));
vi.mock('./student-setup-auto-assignment-dialog', () => ({
  default: ({ students, onClose }: { students: Array<{ id: string }>; onClose: () => void }) => (
    <div role="dialog" aria-label="Auto assignment">
      <output data-testid="auto-targets">{students.map((student) => student.id).join(',')}</output>
      <button type="button" onClick={onClose}>
        Close Auto
      </button>
    </div>
  ),
}));
vi.mock('./student-setup-table', () => ({
  default: ({
    showSelection,
    rows,
    selectedStudentIds,
    onToggleSelection,
    onPaginationChange,
    page,
    onColumnFilterChange,
    columnFilters,
    isLoading,
    isRefreshing,
    onOpen,
    onOpenTask,
    divisionEditorIds = [],
    onManualChange,
    onAssignDivision,
    toolbarFilters,
  }: ComponentProps<typeof StudentSetupTable>) => (
    <section
      data-testid="worklist"
      data-selection={String(showSelection)}
      data-page={page}
      data-loading={String(isLoading)}
      data-refreshing={String(isRefreshing)}
    >
      <input aria-label="Search table" />
      {toolbarFilters}
      <output data-testid="selected-students">{selectedStudentIds.join(',')}</output>
      <output data-testid="column-filters">{JSON.stringify(columnFilters)}</output>
      {rows.map((row) => (
        <span key={`open-${row.id}`}>
          <button type="button" onClick={() => onOpen(row.id)}>
            Open setup {row.id}
          </button>
          <button type="button" onClick={() => onOpenTask(row.id, 'fees')}>
            Open fees {row.id}
          </button>
          <button type="button" onClick={() => onOpenTask(row.id, 'credentials')}>
            Open credentials {row.id}
          </button>
          {divisionEditorIds.includes(row.id) && (
            <button type="button" onClick={() => onManualChange?.(row.id, 'division-b')}>
              Move {row.id} to B
            </button>
          )}
          {onAssignDivision && (
            <button type="button" onClick={() => onAssignDivision(row.id)}>
              Assign division {row.id}
            </button>
          )}
        </span>
      ))}
      <button
        type="button"
        onClick={() =>
          onColumnFilterChange([
            {
              column: 'statusLabel',
              type: 'equals',
              value: 'Pending',
              valueType: 'enum',
            },
          ])
        }
      >
        Filter setup in progress
      </button>
      <button
        type="button"
        onClick={() =>
          onColumnFilterChange([
            { column: 'statusLabel', type: 'equals', value: 'Cancelled', valueType: 'enum' },
          ])
        }
      >
        Filter cancelled
      </button>
      {showSelection &&
        rows.map((row) => (
          <button key={row.id} type="button" onClick={() => onToggleSelection(row.id)}>
            Select {row.id}
          </button>
        ))}
      <button type="button" onClick={() => onPaginationChange(2, 25)}>
        Next page
      </button>
      <button type="button" onClick={() => onPaginationChange(1, 100)}>
        Change page size
      </button>
      <button
        type="button"
        onClick={() =>
          onColumnFilterChange([
            ...columnFilters.filter(({ column }) => column !== 'ownerName'),
            { column: 'ownerName', type: 'contains', value: 'Neha', valueType: 'string' },
          ])
        }
      >
        Filter owner
      </button>
    </section>
  ),
}));

const theme = createTheme(defaultSettings);
const element = (
  <ThemeProvider theme={theme}>
    <StudentSetupScreen />
  </ThemeProvider>
);
const setRoute = (view = 'division', classes = 'grade-6') => {
  mocks.params = new URLSearchParams({ view, board: 'board-cbse', medium: 'medium-cbse-english' });
  if (classes) mocks.params.set('class', classes);
  if (classes === 'grade-6') mocks.params.set('division', 'division-a');
};

describe('Student Setup workspace selection wiring', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.permissions = [{ name: 'Students.Onboarding.Add', isGranted: true }];
    mocks.dirty = false;
    mocks.runAutomatic.mockResolvedValue([]);
    mocks.rollBatches = [];
    mocks.manualEditing = false;
    mocks.needsReason = false;
    mocks.validateManualValues.mockResolvedValue(true);
    mocks.reason = '';
    mocks.casesAvailable = true;
    mocks.casesFetching = false;
    mocks.casesError = false;
    mocks.optionsFetching = false;
    mocks.optionsAvailable = true;
    mocks.focusedCaseFetching = false;
    mocks.focusedCaseError = false;
    mocks.rows = [
      {
        ...studentOnboardingTestData[0],
        id: 'case-1',
        source: 'onboarding-case',
        backendStatus: 1,
      },
      {
        ...studentOnboardingTestData[0],
        id: 'case-2',
        source: 'onboarding-case',
        backendStatus: 1,
      },
    ];
    setRoute();
    mocks.replace.mockImplementation((href: string) => {
      mocks.params = new URLSearchParams(href.split('?')[1] ?? '');
    });
    mocks.cancel.mockImplementation(() => {
      mocks.dirty = false;
      mocks.manualEditing = false;
    });
  });

  it.each([true, false])(
    'prepares the selected case only with the existing View grant (%s)',
    async (canView) => {
      setRoute('readiness');
      mocks.permissions.push({ name: 'Students.Onboarding.View', isGranted: canView });
      render(element);
      await userEvent.click(screen.getByRole('button', { name: 'Open setup case-1' }));
      expect(preloadStudentSetup).toHaveBeenCalledTimes(canView ? 1 : 0);
      if (canView) expect(preloadStudentSetup).toHaveBeenCalledWith(expect.any(Function), 'case-1');
    }
  );

  it('does not prepare case endpoints for a legacy student row', async () => {
    setRoute('readiness');
    mocks.permissions.push({ name: 'Students.Onboarding.View', isGranted: true });
    mocks.rows = [{ ...studentOnboardingTestData[0], id: 'legacy-1', source: 'legacy-student' }];
    render(element);
    await userEvent.click(screen.getByRole('button', { name: 'Open setup legacy-1' }));
    expect(preloadStudentSetup).not.toHaveBeenCalled();
  });

  it.each(['readiness', 'fees', 'credentials'])('shows prerequisite loading for %s', (view) => {
    setRoute(view);
    mocks.optionsAvailable = false;
    mocks.optionsFetching = true;
    render(element);
    expect(screen.getByTestId('worklist')).toHaveAttribute('data-loading', 'true');
  });

  it('shows refreshing while keeping valid worklist rows', () => {
    mocks.casesFetching = true;
    render(element);
    expect(screen.getByTestId('worklist')).toHaveAttribute('data-loading', 'false');
    expect(screen.getByTestId('worklist')).toHaveAttribute('data-refreshing', 'true');
  });

  it('uses table skeletons when a refresh has no visible rows to retain', () => {
    mocks.rows = [];
    mocks.casesFetching = true;
    render(element);
    expect(screen.getByTestId('worklist')).toHaveAttribute('data-loading', 'true');
  });

  it('suspends hidden worklist polling while the student workspace is open', async () => {
    setRoute('readiness');
    mocks.rows = [
      {
        ...studentOnboardingTestData[0],
        id: 'case-1',
        source: 'onboarding-case',
        studentEnrollmentId: 'enrollment',
        credentialsPending: true,
        status: 3,
      },
    ];
    vi.useFakeTimers();
    try {
      const view = render(element);
      fireEvent.click(screen.getByRole('button', { name: 'Open setup case-1' }));
      view.rerender(element);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(30_000);
      });
      expect(mocks.refetchList).not.toHaveBeenCalled();
      view.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it('filters the in-progress group across all three underlying statuses', () => {
    setRoute('readiness');
    const { rerender } = render(element);
    fireEvent.click(screen.getByRole('button', { name: 'Filter setup in progress' }));
    expect(mocks.params.get('status')).toBe('1');
    expect(mocks.params.get('board')).toBe('board-cbse');
    expect(mocks.params.get('class')).toBe('grade-6');
    rerender(
      <ThemeProvider theme={theme}>
        <StudentSetupScreen />
      </ThemeProvider>
    );
    expect(mocks.query).toHaveBeenLastCalledWith(expect.objectContaining({ statuses: [0, 1, 6] }), {
      skip: false,
    });
  });

  it('keeps cancelled cases in their own scope and preserves that scope across column filters', () => {
    setRoute('readiness');
    const { rerender } = render(element);
    expect(mocks.query).toHaveBeenLastCalledWith(
      expect.objectContaining({ statuses: [0, 1, 6, 3, 2, 4] }),
      { skip: false }
    );
    expect(screen.queryByRole('switch', { name: 'Cancelled only' })).not.toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: 'Added today' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Filter cancelled' }));
    expect(mocks.params.get('status')).toBe('5');
    rerender(
      <ThemeProvider theme={theme}>
        <StudentSetupScreen />
      </ThemeProvider>
    );
    expect(mocks.query).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 5, statuses: undefined }),
      { skip: false }
    );
    fireEvent.click(screen.getByRole('button', { name: 'Filter owner' }));
    expect(mocks.params.get('status')).toBe('5');
  });

  it('applies both readiness filters and individually removes a filter chip', () => {
    setRoute('readiness');
    const { rerender } = render(element);
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Added today' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Physical originals pending' }));
    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
    rerender(element);
    expect(mocks.query).toHaveBeenLastCalledWith(
      expect.objectContaining({ enteredToday: true, physicalOriginalsPending: true }),
      { skip: false }
    );
    fireEvent.keyUp(screen.getByRole('button', { name: 'Remove Added today filter' }), {
      key: 'Delete',
    });
    rerender(element);
    expect(mocks.query).toHaveBeenLastCalledWith(
      expect.objectContaining({ enteredToday: undefined, physicalOriginalsPending: true }),
      { skip: false }
    );
  });

  it.each([3, 4] as const)(
    'refreshes pending credential delivery for setup status %s',
    async (status) => {
      setRoute('readiness');
      mocks.rows = [
        {
          ...studentOnboardingTestData[0],
          id: 'case-pending-credentials',
          studentEnrollmentId: 'enrollment-1',
          credentialsPending: true,
          status,
        },
      ];
      vi.useFakeTimers();
      const { unmount } = render(element);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(15_000);
      });

      expect(mocks.refetchList).toHaveBeenCalledOnce();
      unmount();
      vi.useRealTimers();
    }
  );

  it('opens a pending task in the full-page workspace without changing the worklist tab', () => {
    setRoute('readiness');
    render(element);
    fireEvent.click(screen.getByRole('button', { name: 'Open fees case-1' }));
    expect(mocks.params.get('view')).toBe('readiness');
    expect(mocks.params.get('case')).toBe('case-1');
    expect(screen.getByTestId('quick-section')).toHaveTextContent('fees');
    expect(screen.getByTestId('quick-case')).toHaveTextContent('case-1');
  });

  it('keeps the hidden worklist mounted and returns to its page and filters through Breadcrumb Back', () => {
    mocks.params.set('search', 'Aarav');
    render(element);
    const worklist = screen.getByTestId('worklist');
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(worklist).toHaveAttribute('data-page', '2');
    fireEvent.click(screen.getByRole('button', { name: 'Open setup case-1' }));
    expect(screen.getByTestId('worklist')).toBe(worklist);
    expect(screen.getByTestId('student-setup-worklist')).not.toBeVisible();
    expect(screen.queryByRole('button', { name: 'Next page' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByTestId('student-setup-worklist')).toBeVisible();
    expect(screen.getByTestId('worklist')).toBe(worklist);
    expect(worklist).toHaveAttribute('data-page', '2');
    expect(mocks.params.get('case')).toBeNull();
    expect(mocks.params.get('search')).toBe('Aarav');
    expect(mocks.params.get('view')).toBe('division');
    expect(mocks.params.get('class')).toBe('grade-6');
  });

  it('guards Breadcrumb Back for unsaved work and disables it during a save', () => {
    render(element);
    fireEvent.click(screen.getByRole('button', { name: 'Open setup case-1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit quick setup' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('dialog', { name: 'Discard Unsaved Changes?' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(screen.getByTestId('quick-case')).toHaveTextContent('case-1');
    fireEvent.click(screen.getByRole('button', { name: 'Start quick save' }));
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();
    expect(screen.getByTestId('student-setup-worklist')).not.toBeVisible();
  });

  it('keeps the full-page draft mounted behind Details & History without asking to discard it', () => {
    render(element);
    fireEvent.click(screen.getByRole('button', { name: 'Open setup case-1' }));
    const draft = screen.getByRole('textbox', { name: 'Quick setup draft' });
    fireEvent.change(draft, { target: { value: 'Unsaved GR change' } });
    fireEvent.click(screen.getByRole('button', { name: 'Edit quick setup' }));
    fireEvent.click(screen.getByRole('button', { name: 'Details & History' }));
    expect(screen.getByRole('dialog', { name: 'Details & History' })).toBeInTheDocument();
    expect(
      screen.queryByRole('dialog', { name: 'Discard Unsaved Changes?' })
    ).not.toBeInTheDocument();
    expect(draft).toBeInTheDocument();
    expect(draft).toHaveValue('Unsaved GR change');
    expect(screen.getByTestId('student-setup-worklist')).not.toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Close history' }));
    expect(draft.closest('[inert]')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Complete drawer exit' }));
    expect(draft.closest('[inert]')).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Quick setup draft' })).toBe(draft);
    expect(draft).toHaveValue('Unsaved GR change');
    expect(screen.getByTestId('quick-case')).toHaveTextContent('case-1');
  });

  it('opens the Fees task drawer from the case and returns to the same unsaved setup', () => {
    render(element);
    fireEvent.click(screen.getByRole('button', { name: 'Open setup case-1' }));
    const draft = screen.getByRole('textbox', { name: 'Quick setup draft' });
    fireEvent.change(draft, { target: { value: 'Unsaved division' } });
    fireEvent.click(screen.getByRole('button', { name: 'Edit quick setup' }));
    fireEvent.click(screen.getByRole('button', { name: 'Assign fee structure' }));
    expect(screen.getByRole('dialog', { name: 'fees' })).toHaveAttribute('data-finance-layout', 'true');
    expect(screen.queryByRole('dialog', { name: 'Discard Unsaved Changes?' })).not.toBeInTheDocument();
    expect(draft.closest('[inert]')).toBeInTheDocument();
    expect(screen.getByTestId('student-setup-worklist')).not.toBeVisible();
    expect(mocks.params.get('case')).toBe('case-1');
    fireEvent.click(screen.getByRole('button', { name: 'Close history' }));
    fireEvent.click(screen.getByRole('button', { name: 'Complete drawer exit' }));
    expect(draft.closest('[inert]')).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Quick setup draft' })).toBe(draft);
    expect(draft).toHaveValue('Unsaved division');
    expect(mocks.params.get('case')).toBe('case-1');
  });

  it('keeps a deep-linked loading case in full-page mode with a usable Back action', () => {
    mocks.params.set('case', 'outside-current-page');
    mocks.focusedCaseFetching = true;
    render(element);
    expect(screen.getByRole('status', { name: 'Loading student setup' })).toBeInTheDocument();
    expect(screen.getByTestId('student-setup-worklist')).not.toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(mocks.params.get('case')).toBeNull();
    expect(screen.getByTestId('student-setup-worklist')).toBeVisible();
  });

  it('keeps a failed deep link separate from the worklist with a standard error toast and Back', () => {
    mocks.params.set('case', 'outside-current-page');
    mocks.focusedCaseError = true;
    render(element);
    expect(mocks.toastError).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Student setup could not be loaded. Refresh the page.',
      })
    );
    expect(screen.getByTestId('student-setup-worklist')).not.toBeVisible();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
    expect(mocks.refetchCase).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(mocks.params.get('case')).toBeNull();
  });

  it('restores focus after the retained worklist becomes visible on a deep-link return', async () => {
    mocks.params.set('case', 'outside-current-page');
    mocks.focusedCaseError = true;
    render(element);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Search table' })).toHaveFocus()
    );
  });

  it('retains the open case when assignment removes it from the pending worklist', () => {
    setRoute('fees');
    const { rerender } = render(element);
    fireEvent.click(screen.getByRole('button', { name: 'Open setup case-1' }));
    mocks.rows = [];
    rerender(
      <ThemeProvider theme={theme}>
        <StudentSetupScreen />
      </ThemeProvider>
    );
    expect(screen.getByTestId('quick-case')).toHaveTextContent('case-1');
    fireEvent.click(screen.getByRole('button', { name: 'Close quick setup' }));
    expect(screen.queryByTestId('quick-case')).not.toBeInTheDocument();
    expect(mocks.params.get('case')).toBeNull();
  });

  it('protects quick-setup drafts and blocks dismissal while saving', () => {
    render(element);
    fireEvent.click(screen.getByRole('button', { name: 'Open setup case-1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit quick setup' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close quick setup' }));
    expect(screen.getByRole('dialog', { name: 'Discard Unsaved Changes?' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(screen.getByTestId('quick-case')).toHaveTextContent('case-1');
    fireEvent.click(screen.getByRole('button', { name: 'Start quick save' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close quick setup' }));
    expect(
      screen.queryByRole('dialog', { name: 'Discard Unsaved Changes?' })
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('quick-case')).toHaveTextContent('case-1');
  });

  it.each([
    { action: 'Add', canCancel: true },
    { action: 'Delete', canCancel: false },
    { action: 'View', canCancel: false },
  ])(
    'requires Add/Update for Onboarding cancellation with $action access',
    ({ action, canCancel }) => {
      mocks.permissions = [{ name: `Students.Onboarding.${action}`, isGranted: true }];
      render(element);
      expect(screen.getByTestId('cancel-onboarding-permission')).toHaveTextContent(
        String(canCancel)
      );
    }
  );

  it.each([
    ['readiness', 'Pending'],
    ['division', null],
    ['fees', null],
  ] as const)('only shows lifecycle filter chips within Setup Status (%s)', (view, label) => {
    setRoute(view);
    mocks.params.set('status', '0');
    render(element);
    const filters = JSON.parse(screen.getByTestId('column-filters').textContent!);
    if (label)
      expect(filters).toContainEqual(
        expect.objectContaining({ column: 'statusLabel', value: label, displayValue: label })
      );
    else expect(filters).not.toContainEqual(expect.objectContaining({ column: 'statusLabel' }));
  });

  it.each([
    ['Class', 'class', 'grade-7'],
    ['Division', 'division', 'division-b'],
    ['table filter', 'ownerName', 'Neha'],
    ['table search', 'search', 'Sharma'],
  ] as const)(
    'changes the controller context for an external %s URL change',
    async (_label, key, value) => {
      mocks.manualEditing = true;
      mocks.dirty = true;
      const { rerender } = render(element);
      const initialKey = vi.mocked(useStudentSetupAssignment).mock.lastCall?.[0].contextKey;
      expect(initialKey).toEqual(expect.any(String));

      const next = new URLSearchParams(mocks.params);
      next.set(key, value);
      mocks.params = next;
      rerender(
        <ThemeProvider theme={theme}>
          <StudentSetupScreen />
        </ThemeProvider>
      );

      await waitFor(() => {
        const nextKey = vi.mocked(useStudentSetupAssignment).mock.lastCall?.[0].contextKey;
        expect(nextKey).toEqual(expect.any(String));
        expect(nextKey).not.toBe(initialKey);
      });
    }
  );

  it.each(['Next page', 'Change page size'])(
    'changes the controller context after %s',
    (action) => {
      render(element);
      const initialKey = vi.mocked(useStudentSetupAssignment).mock.lastCall?.[0].contextKey;
      expect(initialKey).toEqual(expect.any(String));
      fireEvent.click(screen.getByRole('button', { name: action }));
      const nextKey = vi.mocked(useStudentSetupAssignment).mock.lastCall?.[0].contextKey;
      expect(nextKey).toEqual(expect.any(String));
      expect(nextKey).not.toBe(initialKey);
    }
  );

  it('shows table loading when current data is missing during a fetch even if isLoading is false', () => {
    mocks.params.set('division', 'division-a');
    mocks.casesAvailable = false;
    mocks.casesFetching = true;
    render(element);

    expect(screen.getByTestId('worklist')).toHaveAttribute('data-loading', 'true');
    expect(screen.getByRole('button', { name: 'Assign' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it.each(['fetching', 'error'] as const)(
    'disables starting assignments during a read %s with retained rows',
    (state) => {
      mocks.params.set('division', 'division-a');
      mocks.casesFetching = state === 'fetching';
      mocks.casesError = state === 'error';
      render(element);

      expect(screen.getByTestId('worklist')).toHaveAttribute('data-loading', 'false');
      const auto = screen.getByRole('button', { name: 'Assign' });
      expect(auto).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
      fireEvent.click(auto);
      expect(mocks.clearResults).not.toHaveBeenCalled();
      expect(screen.queryByTestId('auto-targets')).not.toBeInTheDocument();
    }
  );

  it.each([
    ['division', true],
    ['gr-number', true],
    ['roll-number', true],
    ['fees', false],
    ['credentials', false],
  ] as const)('defaults Class and Division on the %s tab', (view, selectionEnabled) => {
    setRoute(view, '');
    render(element);
    expect(screen.getByRole('combobox', { name: 'Class' })).toHaveTextContent(/^Grade 6$/);
    expect(screen.getByRole('combobox', { name: 'Division' })).toHaveTextContent(/^A$/);
    expect(screen.getByTestId('worklist')).toHaveAttribute(
      'data-selection',
      String(selectionEnabled)
    );
    expect(mocks.query).toHaveBeenLastCalledWith(
      expect.objectContaining({ standardId: 'grade-6', divisionId: 'division-a' }),
      { skip: false }
    );
    expect(mocks.replace).toHaveBeenCalledOnce();
  });

  it('loads all classes and divisions in Setup Status on first entry', () => {
    mocks.params = new URLSearchParams();
    render(element);
    expect(screen.getByRole('combobox', { name: 'Class' })).toHaveTextContent(/^All Classes$/);
    expect(screen.getByRole('combobox', { name: 'Division' })).toHaveTextContent(/^All Divisions$/);
    expect(screen.getByRole('combobox', { name: 'Division' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    expect(mocks.query).toHaveBeenLastCalledWith(
      expect.objectContaining({
        academicYearId: 'year-1',
        boardId: 'board-cbse',
        mediumId: 'medium-cbse-english',
        standardId: undefined,
        divisionId: undefined,
        unassignedDivisionOnly: undefined,
      }),
      { skip: false }
    );
    expect(screen.getByTestId('worklist')).toHaveAttribute('data-selection', 'false');
    expect(screen.getByRole('button', { name: 'Open setup case-1' })).toBeVisible();
    expect(mocks.params.has('class')).toBe(false);
    expect(mocks.params.has('division')).toBe(false);
  });

  it('resets the Setup Status division when changing class and can return to all classes', async () => {
    setRoute('readiness');
    const user = userEvent.setup();
    const { rerender } = render(element);
    await user.click(screen.getByRole('combobox', { name: 'Class' }));
    await user.click(screen.getByRole('option', { name: 'Grade 7' }));
    rerender(element);
    expect(screen.getByRole('combobox', { name: 'Division' })).toHaveTextContent(/^All Divisions$/);
    expect(mocks.query).toHaveBeenLastCalledWith(
      expect.objectContaining({ standardId: 'grade-7', divisionId: undefined }),
      { skip: false }
    );
    await user.click(screen.getByRole('combobox', { name: 'Division' }));
    await user.click(screen.getByRole('option', { name: 'Unassigned' }));
    rerender(element);
    expect(mocks.query).toHaveBeenLastCalledWith(
      expect.objectContaining({
        standardId: 'grade-7',
        divisionId: undefined,
        unassignedDivisionOnly: true,
      }),
      { skip: false }
    );
    await user.click(screen.getByRole('combobox', { name: 'Class' }));
    await user.click(screen.getByRole('option', { name: 'All Classes' }));
    rerender(element);
    expect(screen.getByRole('combobox', { name: 'Division' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    expect(mocks.query).toHaveBeenLastCalledWith(
      expect.objectContaining({
        standardId: undefined,
        divisionId: undefined,
        unassignedDivisionOnly: undefined,
      }),
      { skip: false }
    );
  });

  it('waits for academic filter options before loading the broad Setup Status worklist', () => {
    mocks.params = new URLSearchParams();
    mocks.optionsAvailable = false;
    mocks.optionsFetching = true;
    const { rerender } = render(element);
    expect(mocks.query).toHaveBeenLastCalledWith(expect.any(Object), { skip: true });
    expect(screen.getByTestId('worklist')).toHaveAttribute('data-loading', 'true');
    mocks.optionsAvailable = true;
    mocks.optionsFetching = false;
    rerender(
      <ThemeProvider theme={theme}>
        <StudentSetupScreen />
      </ThemeProvider>
    );
    expect(mocks.query).toHaveBeenLastCalledWith(
      expect.objectContaining({ standardId: undefined, divisionId: undefined }),
      { skip: false }
    );
  });

  it('limits Assign to chosen rows in the Division view', () => {
    mocks.params.set('division', 'division-a');
    render(element);
    fireEvent.click(screen.getByRole('button', { name: 'Select case-1' }));
    expect(screen.getByTestId('selected-students')).toHaveTextContent(/^case-1$/);
    fireEvent.click(screen.getByRole('button', { name: 'Assign' }));
    expect(screen.getByTestId('auto-targets')).toHaveTextContent(/^case-1$/);
    expect(mocks.clearResults).toHaveBeenCalledOnce();
  });

  it('includes unassigned students in a named Division worklist and edits a move from the table', () => {
    mocks.params.set('division', 'division-a');
    render(element);

    expect(mocks.query).toHaveBeenCalledWith(
      expect.objectContaining({
        divisionId: 'division-a',
        includeUnassignedDivisions: true,
        useCurrentPlacement: true,
      }),
      { skip: false }
    );
    fireEvent.click(screen.getByRole('button', { name: 'Move case-1 to B' }));
    expect(mocks.startManual).toHaveBeenCalledWith(mocks.rows, {
      id: 'case-1',
      value: 'division-b',
    });
  });

  it('opens Division for an unplaced Roll Number row with its academic context intact', () => {
    setRoute('roll-number');
    mocks.params.set('division', UNASSIGNED_DIVISION);
    render(element);

    expect(mocks.query).toHaveBeenCalledWith(
      expect.objectContaining({ unassignedDivisionOnly: true, useCurrentPlacement: true }),
      { skip: false }
    );
    fireEvent.click(screen.getByRole('button', { name: 'Assign division case-1' }));
    const href = mocks.push.mock.lastCall?.[0] as string;
    const params = Object.fromEntries(new URLSearchParams(href.split('?')[1]));
    expect(params).toMatchObject({
      view: 'division',
      board: 'board-cbse',
      medium: 'medium-cbse-english',
      class: 'grade-6',
      divisionStudent: 'case-1',
      studentNameOp: 'equals',
    });
    expect(params).not.toHaveProperty('division');
  });

  it.each(['fees', 'credentials'] as const)('opens %s without leaving its worklist', (view) => {
    setRoute(view);
    mocks.params.set('division', 'division-a');
    render(element);
    fireEvent.click(screen.getByRole('button', { name: `Open ${view} case-1` }));

    expect(screen.getByRole('dialog', { name: view })).toBeVisible();
    expect(screen.getByTestId('worklist')).toBeVisible();
    expect(screen.queryByLabelText('Quick student setup')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Auto' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Manual' })).not.toBeInTheDocument();
    expect(mocks.params.get('setupTask')).toBe(view);
    expect(mocks.params.get('division')).toBe('division-a');
  });

  it.each(['gr-number', 'roll-number'])(
    'opens every eligible %s editor even when one row is checked',
    (view) => {
      setRoute(view);
      render(element);
      fireEvent.click(screen.getByRole('button', { name: 'Select case-1' }));
      fireEvent.click(screen.getByRole('button', { name: 'Manual' }));
      expect(mocks.startManual).toHaveBeenCalledWith(mocks.rows);
    }
  );

  it('keeps Division row selection usable without a selection strip', () => {
    render(element);
    const rowSelection = screen.getByRole('button', { name: 'Select case-1' });
    const assignSelected = screen.getByRole('button', { name: 'Assign' });
    fireEvent.click(rowSelection);
    expect(screen.queryByText('1 selected')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear selection' })).not.toBeInTheDocument();
    expect(assignSelected).toBeEnabled();
    fireEvent.click(rowSelection);
    expect(screen.getByTestId('selected-students')).toBeEmptyDOMElement();
    expect(assignSelected).toBeDisabled();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it('loads the worklist without rendering a pending-count summary', () => {
    mocks.casesAvailable = false;
    mocks.casesFetching = true;
    render(element);
    expect(screen.getByTestId('worklist')).toHaveAttribute('data-loading', 'true');
    expect(screen.queryByLabelText('Loading pending count')).not.toBeInTheDocument();
    expect(screen.queryByText('0 pending')).not.toBeInTheDocument();
  });

  it('targets only selected students missing a Roll Number in the chosen Class/Division', () => {
    setRoute('roll-number', 'grade-6');
    mocks.params.set('division', 'division-a');
    mocks.rows = [
      {
        ...studentOnboardingTestData[0],
        id: 'page-case',
        source: 'onboarding-case',
        standardId: 'grade-6',
        divisionId: 'division-a',
        rollNo: null,
      },
      {
        ...studentOnboardingTestData[0],
        id: 'already-assigned',
        source: 'onboarding-case',
        standardId: 'grade-6',
        divisionId: 'division-a',
        rollNo: 1,
      },
      {
        ...studentOnboardingTestData[0],
        id: 'other-division',
        source: 'onboarding-case',
        standardId: 'grade-6',
        divisionId: 'division-b',
        rollNo: null,
      },
    ];
    render(element);
    ['page-case', 'already-assigned', 'other-division'].forEach((id) => {
      fireEvent.click(screen.getByRole('button', { name: `Select ${id}` }));
    });
    fireEvent.click(screen.getByRole('button', { name: 'Auto' }));
    expect(JSON.parse(screen.getByTestId('roll-targets').textContent!)).toEqual({
      caseIds: ['page-case'],
      presentation: 'quick',
      scope: { academicYearId: 'year-1', standardId: 'grade-6', divisionId: 'division-a' },
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByTestId('auto-targets')).not.toBeInTheDocument();
    expect(mocks.clearResults).not.toHaveBeenCalled();
    expect(mocks.retainAutomaticPage).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm applied Roll result' }));
    expect(mocks.applyRollBatchRows).toHaveBeenCalledExactlyOnceWith([
      { studentId: 'student-1', proposedRollNumber: 1 },
    ]);
    expect(screen.queryByRole('button', { name: 'Manage Roll Numbers' })).not.toBeInTheDocument();
  });

  it('saves automatic GR numbers only after Save is clicked', async () => {
    setRoute('gr-number', 'grade-6');
    mocks.params.set('division', UNASSIGNED_DIVISION);
    render(element);
    fireEvent.click(screen.getByRole('button', { name: 'Select case-1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Auto' }));
    expect(mocks.runAutomatic).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Clear selection' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(mocks.runAutomatic).toHaveBeenCalledOnce());
    expect(mocks.runAutomatic).toHaveBeenCalledWith([mocks.rows[0]]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByTestId('auto-targets')).not.toBeInTheDocument();
  });

  it('cancels staged GR Auto without assigning numbers', () => {
    setRoute('gr-number', 'grade-6');
    mocks.params.set('division', 'division-a');
    render(element);
    fireEvent.click(screen.getByRole('button', { name: 'Select case-1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Auto' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(mocks.runAutomatic).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Auto' })).toBeEnabled();
  });

  it('checks invalid identifier edits before asking for the correction reason', async () => {
    setRoute('gr-number', 'grade-6');
    mocks.manualEditing = true;
    mocks.needsReason = true;
    mocks.validateManualValues.mockResolvedValueOnce(false);
    render(element);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(mocks.validateManualValues).toHaveBeenCalledOnce());
    expect(screen.queryByRole('dialog', { name: 'Save number changes' })).not.toBeInTheDocument();
    expect(mocks.submitAssignment).not.toHaveBeenCalled();
  });

  it('asks for a required number correction reason only when saving', async () => {
    setRoute('gr-number', 'grade-6');
    mocks.params.set('division', 'division-a');
    mocks.manualEditing = true;
    mocks.needsReason = true;
    const { rerender } = render(element);
    expect(screen.queryByRole('textbox', { name: 'Correction reason' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    const dialog = await screen.findByRole('dialog', { name: 'Save number changes' });
    expect(within(dialog).getByRole('textbox', { name: 'Correction reason' })).toBeRequired();
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(mocks.submitAssignment).not.toHaveBeenCalled();

    mocks.reason = 'Corrected the school register';
    rerender(
      <ThemeProvider theme={theme}>
        <StudentSetupScreen />
      </ThemeProvider>
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(mocks.submitAssignment).toHaveBeenCalledOnce());
  });

  it.each([null, ['case-1', 'off-page-case']])(
    'does not expose off-page or legacy approval batches in the quick page action',
    (caseIds) => {
      setRoute('roll-number', 'grade-6');
      mocks.params.set('division', 'division-a');
      mocks.rollBatches = [{ id: 'unsafe-batch', status: 'Approved', caseIds, canApply: true }];
      render(element);
      expect(screen.queryByRole('button', { name: 'Apply approved' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Review approval' })).not.toBeInTheDocument();
    }
  );

  it('opens only a fully current-page policy batch with explicit target verification', () => {
    setRoute('roll-number', 'grade-6');
    mocks.params.set('division', 'division-a');
    mocks.rollBatches = [
      {
        id: 'page-batch',
        status: 'PendingApproval',
        caseIds: ['case-1', 'case-2'],
        canDecide: true,
      },
    ];
    render(element);
    fireEvent.click(screen.getByRole('button', { name: 'Review approval' }));
    expect(JSON.parse(screen.getByTestId('roll-targets').textContent!)).toMatchObject({
      caseIds: ['case-1', 'case-2'],
      presentation: 'quick',
    });
  });

  it('updates an invalid bookmarked Class and Division to the first available scope', () => {
    setRoute('division', 'grade-6,grade-7');
    mocks.params.set('division', 'unavailable');
    render(element);
    expect(mocks.params.get('class')).toBe('grade-6');
    expect(mocks.params.get('division')).toBe('division-a');
    expect(mocks.query).toHaveBeenLastCalledWith(
      expect.objectContaining({ standardId: 'grade-6', divisionId: 'division-a' }),
      { skip: false }
    );
  });

  it.each(['gr-number', 'roll-number'])(
    'uses a single division and no All option in %s',
    async (view) => {
      setRoute(view);
      const user = userEvent.setup();
      const { rerender } = render(element);
      const expectActions = (visible: boolean) => {
        ['Auto', 'Manual'].forEach((name) => {
          const action = screen.queryByRole('button', { name });
          if (visible) expect(action).toBeVisible();
          else expect(action).not.toBeInTheDocument();
        });
      };
      expectActions(true);

      const selectDivision = async (name: string) => {
        await user.click(screen.getByRole('combobox', { name: 'Division' }));
        await user.click(screen.getByRole('option', { name }));
        rerender(element);
      };
      await selectDivision('B');
      await waitFor(() => expectActions(true));
      expect(mocks.params.get('division')).toBe('division-b');
      await user.click(screen.getByRole('combobox', { name: 'Division' }));
      expect(screen.queryByRole('option', { name: 'All Divisions' })).not.toBeInTheDocument();
      await user.click(screen.getByRole('option', { name: 'Unassigned' }));
      rerender(element);
      await waitFor(() => expectActions(view === 'gr-number'));
    }
  );

  it('defaults to one division when a task URL contains multiple divisions', () => {
    setRoute('gr-number');
    mocks.params.set('division', 'division-a,division-b');
    render(element);

    expect(screen.getByRole('combobox', { name: 'Division' })).toHaveTextContent(/^A$/);
    expect(mocks.query).toHaveBeenLastCalledWith(
      expect.objectContaining({ divisionId: 'division-a' }),
      { skip: false }
    );
    expect(screen.getByRole('button', { name: 'Auto' })).toBeVisible();
  });

  it('clears selection on page, column-filter and task-view changes', async () => {
    const { rerender } = render(element);
    fireEvent.click(screen.getByRole('button', { name: 'Select case-1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(screen.getByTestId('worklist')).toHaveAttribute('data-page', '2');
    expect(screen.getByTestId('selected-students')).toBeEmptyDOMElement();
    fireEvent.click(screen.getByRole('button', { name: 'Select case-1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Filter owner' }));
    expect(screen.getByTestId('selected-students')).toBeEmptyDOMElement();
    fireEvent.click(screen.getByRole('button', { name: 'Select case-1' }));
    setRoute('gr-number');
    rerender(
      <ThemeProvider theme={theme}>
        <StudentSetupScreen />
      </ThemeProvider>
    );
    await waitFor(() => expect(screen.getByTestId('selected-students')).toBeEmptyDOMElement());
    expect(screen.getByTestId('worklist')).toHaveAttribute('data-selection', 'true');
    setRoute();
    rerender(
      <ThemeProvider theme={theme}>
        <StudentSetupScreen />
      </ThemeProvider>
    );
    expect(screen.getByTestId('selected-students')).toBeEmptyDOMElement();
  });

  it('clears the selection and defaults to a division in the new class', async () => {
    const user = userEvent.setup();
    const { rerender } = render(element);
    fireEvent.click(screen.getByRole('button', { name: 'Select case-1' }));
    await user.click(screen.getByRole('combobox', { name: 'Class' }));
    await user.click(screen.getByRole('option', { name: 'Grade 7' }));
    rerender(
      <ThemeProvider theme={theme}>
        <StudentSetupScreen />
      </ThemeProvider>
    );
    expect(screen.getByTestId('selected-students')).toBeEmptyDOMElement();
    expect(screen.getByRole('combobox', { name: 'Class' })).toHaveTextContent(/^Grade 7$/);
    expect(screen.getByRole('combobox', { name: 'Division' })).toHaveTextContent(/^D$/);
    expect(mocks.params.get('division')).toBe('division-d');
  });

  it.each(
    ['division', 'gr-number', 'roll-number', 'fees', 'credentials'].flatMap((view) =>
      [null, 'pending', 'all'].map((scope) => ({ view, scope }))
    )
  )('does not narrow $view for legacy scope $scope', ({ view, scope }) => {
    setRoute(view);
    mocks.params.set('division', 'division-a');
    if (scope) mocks.params.set('scope', scope);
    render(element);
    expect(screen.queryByRole('button', { name: 'All Students' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remaining Students' })).not.toBeInTheDocument();
    expect(mocks.query).toHaveBeenCalledWith(
      expect.objectContaining({ pendingTask: undefined, maxResultCount: 25 }),
      expect.objectContaining({ skip: false })
    );
    expect(mocks.query).not.toHaveBeenCalledWith(
      expect.objectContaining({ pendingTask: view, maxResultCount: 1 }),
      expect.objectContaining({ skip: false })
    );
  });

  it('keeps the unsaved-edit guard when changing task tabs', () => {
    mocks.dirty = true;
    mocks.manualEditing = true;
    render(element);
    fireEvent.click(screen.getByRole('tab', { name: 'GR Number' }));
    expect(screen.getByRole('dialog', { name: 'Discard Unsaved Changes?' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(mocks.cancel).not.toHaveBeenCalled();
    expect(mocks.params.get('view')).toBe('division');
    fireEvent.click(screen.getByRole('tab', { name: 'GR Number' }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(mocks.push).toHaveBeenCalledWith(expect.stringContaining('view=gr-number'));
    expect(mocks.cancel).toHaveBeenCalledOnce();
  });

  it.each([
    ['gr-number', 'division-a', 'true'],
    ['gr-number', 'division-b', 'false'],
    ['roll-number', 'division-a', 'false'],
    ['roll-number', 'division-b', 'true'],
  ])('reads the %s lock from %s scope options', (view, division, expected) => {
    setRoute(view);
    mocks.params.set('division', division);
    render(element);
    expect(screen.getByLabelText('Division lock state')).toHaveTextContent(expected);
  });

  it.each(['division', 'gr-number', 'roll-number', 'fees', 'credentials'])(
    'keeps the %s controls compact without static helper copy',
    (view) => {
      setRoute(view, '');
      render(element);
      expect(screen.queryByText(/Choose one Class to use checkboxes/)).not.toBeInTheDocument();
      expect(screen.queryByText(/eligible for Auto/)).not.toBeInTheDocument();
      expect(screen.queryByText(/Open a student using Review/)).not.toBeInTheDocument();
      expect(screen.queryByText(/Choose one Division to lock/)).not.toBeInTheDocument();
      expect(screen.queryByText('Automatic + manual')).not.toBeInTheDocument();
    }
  );

  it.each([
    'unfinished',
    'attention',
    'overdue',
    'ready',
    'documents',
    'credentials',
    'division',
    'gr-number',
    'roll-number',
  ])('preserves the %s dashboard queue without default narrowing', (queue) => {
    mocks.params = new URLSearchParams(`dashboard=${queue}&year=year-2`);
    render(element);
    expect(screen.getByText(`Worklist: ${queue.replaceAll('-', ' ')}`)).toBeVisible();
    expect(screen.queryByText(/Dashboard worklist:/)).not.toBeInTheDocument();
    expect(mocks.query).toHaveBeenCalledWith(
      expect.objectContaining({ academicYearId: 'year-2', dashboardQueue: queue }),
      expect.objectContaining({ skip: false })
    );
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it('uses the real unsaved-navigation guard before abandoning manual edits', () => {
    mocks.dirty = true;
    mocks.manualEditing = true;
    render(element);
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(screen.getByRole('dialog', { name: 'Discard Unsaved Changes?' })).toBeInTheDocument();
    expect(screen.getByTestId('worklist')).toHaveAttribute('data-page', '1');
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(screen.getByTestId('worklist')).toHaveAttribute('data-page', '1');
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(screen.getByTestId('worklist')).toHaveAttribute('data-page', '2');
    expect(mocks.cancel).toHaveBeenCalledOnce();
  });
});
