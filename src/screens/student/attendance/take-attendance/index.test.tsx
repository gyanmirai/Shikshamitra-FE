import type {
  AttendanceDay,
  AttendanceContext,
} from 'src/redux/student/take-attendance/attendance-types';

import { shikshaMitraToast } from 'src/components/toast';
import { vi, it, expect, describe, afterEach, beforeEach } from 'vitest';
import { act, render, screen, within, cleanup, waitFor, fireEvent } from '@testing-library/react';

import TakeAttendanceScreen from './index';
import { renderAttendanceErrorRecovery } from '../attendance-toast-test-fixture';

vi.mock('src/redux/year/yearApi', () => ({
  useGetYearByIdQuery: () => ({
    currentData: mocks.yearData,
    isError: mocks.yearError,
    refetch: mocks.yearRetry,
  }),
}));

const mocks = vi.hoisted(() => ({
  params: new URLSearchParams('date=2026-09-30&organization=level&class=class&division=division'),
  replace: vi.fn(),
  push: vi.fn(),
  refetch: vi.fn(),
  mark: vi.fn(),
  lock: vi.fn(),
  unlock: vi.fn(),
  query: {} as Record<string, unknown>,
  context: {} as Record<string, unknown>,
  workspace: {} as Record<string, unknown>,
  workspaceArgs: vi.fn(),
  exportTable: vi.fn(),
  exportWorkspace: vi.fn(),
  tableProps: vi.fn(),
  globalReady: true,
  permissions: [{ name: 'Students.Attendance.MarkAttendance.Add', isGranted: true }],
  queryArgs: vi.fn(),
  queryOptions: vi.fn(),
  workspaceOptions: vi.fn(),
  yearData: undefined as Record<string, unknown> | undefined,
  yearError: false,
  yearRetry: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace, push: mocks.push }),
  usePathname: () => '/student/attendance/take-attendance',
  useSearchParams: () => mocks.params,
}));
vi.mock('react-redux', () => ({
  useDispatch: () => (action: unknown) => action,
  useSelector: (select: (state: unknown) => unknown) =>
    select({
      globalState: {
        currentYear: {
          id: 'year',
          startDate: '2026-01-01',
          endDate: '2026-12-31',
          boards: [
            {
              id: 'board',
              name: 'CBSE',
              educationMediums: [
                {
                  id: 'medium',
                  name: 'English',
                  educationMediumStages: [
                    {
                      id: 'level',
                      name: 'Primary',
                      standards: [
                        {
                          id: 'class',
                          name: 'Class 1',
                          divisions: [{ id: 'division', name: 'A' }],
                        },
                      ],
                    },
                  ],
                },
                { id: 'medium-2', name: 'Hindi', educationMediumStages: [] },
              ],
            },
            { id: 'board-2', name: 'State Board', educationMediums: [] },
          ],
        },
        currentBoard: { id: 'board', name: 'CBSE' },
        currentMedium: {
          id: 'medium',
          educationMediumStages: [
            {
              id: 'level',
              name: 'Primary',
              standards: [
                { id: 'class', name: 'Class 1', divisions: [{ id: 'division', name: 'A' }] },
              ],
            },
          ],
        },
        ...(!mocks.globalReady ? { currentYear: {}, currentBoard: {}, currentMedium: {} } : {}),
      },
      auth: { permissions: mocks.permissions },
    }),
}));
vi.mock('src/components/customizabaleTable/table-export', () => ({
  exportTable: mocks.exportTable,
}));
vi.mock('src/redux/student/take-attendance/take-attendace-api', () => ({
  StudentTakeAttendanceApi: {
    endpoints: { getAttendanceWorkspace: { initiate: mocks.exportWorkspace } },
  },
  useGetAttendanceContextQuery: () => mocks.context,
  useGetAttendanceWorkspaceQuery: (args: unknown, options: unknown) => {
    mocks.workspaceArgs(args);
    mocks.workspaceOptions(options);
    return mocks.workspace;
  },
  useGetAttendanceByFilterQuery: (args: unknown, options: unknown) => {
    mocks.queryArgs(args);
    mocks.queryOptions(options);
    return mocks.query;
  },
  useMarkAttendanceMutation: () => [mocks.mark, { isLoading: false }],
  useLockAttendanceMutation: () => [mocks.lock, { isLoading: false }],
  useUnlockAttendanceMutation: () => [mocks.unlock, { isLoading: false }],
}));
vi.mock('src/hooks/use-student-academic-scope', () => {
  const currentMedium = {
    id: 'medium',
    name: 'English',
    educationMediumStages: [
      {
        id: 'level',
        name: 'Primary',
        standards: [{ id: 'class', name: 'Class 1', divisions: [{ id: 'division', name: 'A' }] }],
      },
    ],
  };
  const currentBoard = {
    id: 'board',
    name: 'CBSE',
    educationMediums: [currentMedium, { id: 'medium-2', name: 'Hindi', educationMediumStages: [] }],
  };
  const currentYear = {
    id: 'year',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    boards: [currentBoard, { id: 'board-2', name: 'State Board', educationMediums: [] }],
  };
  return {
    useStudentAcademicScope: () => ({
      currentYear,
      currentMedium,
      currentBoard,
      boards: [currentBoard],
      mediums: [currentMedium],
      isError: false,
    }),
  };
});
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({ heading, action }: { heading: string; action?: React.ReactNode }) => (
    <header>
      <h1>{heading}</h1>
      {action}
    </header>
  ),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/redux/student/records/student-record-photo-api', () => ({
  useGetStudentRecordPhotoQuery: () => ({}),
}));
vi.mock('src/components/label', () => ({
  Label: ({
    children,
    'aria-label': ariaLabel,
  }: {
    children: React.ReactNode;
    'aria-label'?: string;
  }) => <span aria-label={ariaLabel}>{children}</span>,
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: {
    warning: vi.fn(),
    info: vi.fn(),
    dismiss: vi.fn(),
    success: vi.fn(),
    error: vi.fn(),
  },
}));
vi.mock('src/components/custom-select', () => ({
  default: ({
    label,
    value,
    onChange,
    options,
    disabled,
  }: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    options: { id: string; name: string }[];
    disabled: boolean;
  }) => (
    <label htmlFor={label}>
      {label}
      <select
        id={label}
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Choose</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
    </label>
  ),
}));
vi.mock('@mui/x-date-pickers', () => ({
  DatePicker: ({
    value,
    onChange,
    slotProps,
  }: {
    value: { format: (value: string) => string } | null;
    onChange: (value: unknown) => void;
    slotProps?: { textField?: { error?: boolean; helperText?: string } };
  }) => (
    <>
      <input
        aria-label="Date"
        aria-invalid={slotProps?.textField?.error || undefined}
        aria-describedby={slotProps?.textField?.helperText ? 'date-help' : undefined}
        value={value?.format('YYYY-MM-DD') ?? ''}
        onChange={(event) => onChange({ isValid: () => true, format: () => event.target.value })}
      />
      {slotProps?.textField?.helperText && (
        <span id="date-help">{slotProps.textField.helperText}</span>
      )}
    </>
  ),
}));
vi.mock('src/components/three-dots-actions', () => ({
  default: ({
    directActions,
  }: {
    directActions: { id: string; label: string; disabled: boolean; onClick: () => void }[];
  }) => (
    <>
      {directActions.map((action) => (
        <button
          key={action.id}
          type="button"
          aria-label={action.label}
          disabled={action.disabled}
          onClick={action.onClick}
        >
          {action.label}
        </button>
      ))}
    </>
  ),
}));
vi.mock('./attendance-details-dialog', () => ({ default: () => null }));
vi.mock('./attendance-correction-dialog', () => ({
  default: () => (
    <div role="dialog" aria-label="Request attendance correction">
      Request attendance correction
    </div>
  ),
}));
vi.mock('src/components/confirm-dialog', () => ({
  ConfirmDialog: ({
    open,
    title,
    content,
    action,
    onClose,
  }: {
    open: boolean;
    title: string;
    content?: React.ReactNode;
    action: React.ReactNode;
    onClose: () => void;
  }) =>
    open ? (
      <div role="dialog" aria-label={title}>
        {content}
        {action}
        <button type="button" onClick={onClose}>
          Cancel
        </button>
      </div>
    ) : null,
}));
vi.mock('src/hooks/use-unsaved-navigation', () => ({
  useUnsavedNavigation: () => ({
    requestNavigation: (proceed: () => void) => proceed(),
    confirmation: null,
  }),
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({
    data,
    columns,
    isLoading,
    wrapperProps,
    tableContainerProps,
    noDataText,
    errorContent,
    toolbarFilters,
    ...rest
  }: {
    data: Record<string, unknown>[];
    columns: {
      id: string;
      label?: React.ReactNode;
      render?: (value: unknown, row: unknown) => React.ReactNode;
    }[];
    isLoading: boolean;
    wrapperProps: { sx: { height: number; minHeight: number } };
    tableContainerProps: { sx: { height: number } };
    noDataText: React.ReactNode;
    errorContent?: React.ReactNode;
    toolbarFilters?: React.ReactNode;
    [key: string]: unknown;
  }) => {
    mocks.tableProps({ columns, data, ...rest });
    return (
      <div
        data-testid="register"
        data-height={wrapperProps.sx.height}
        data-minheight={wrapperProps.sx.minHeight}
        data-containerheight={tableContainerProps.sx.height}
      >
        {toolbarFilters}
        {columns.map((column) => (
          <div key={column.id}>{column.label}</div>
        ))}
        {errorContent ||
          (isLoading
            ? 'Loading register'
            : data.length
              ? data.map((row) => (
                  <div key={String(row.studentId)}>
                    {columns.map((column) => (
                      <div key={column.id}>{column.render?.(row[column.id], row)}</div>
                    ))}
                  </div>
                ))
              : noDataText)}
      </div>
    );
  },
}));

const day = (patch: Partial<AttendanceDay> = {}): AttendanceDay => ({
  date: '2026-09-30',
  isLocked: false,
  isSubmitted: false,
  revision: 'first',
  rosterRevision: 'roster',
  canMark: true,
  canSubmit: true,
  canLock: true,
  isExpected: true,
  policy: { allowLate: true, allowHalfDay: true, lateCredit: 1, halfDayCredit: 0.5 },
  students: [
    {
      studentId: 'one',
      enrollmentId: 'e-one',
      firstName: 'Aarav',
      status: 0,
      isExpected: true,
      late: false,
      halfDay: false,
    },
    {
      studentId: 'two',
      enrollmentId: 'e-two',
      firstName: 'Meera',
      status: 0,
      isExpected: true,
      late: false,
      halfDay: false,
    },
  ],
  ...patch,
});
afterEach(async () => {
  cleanup();
  // Let StudentFeedback release its shared StrictMode deduplication entries.
  await new Promise((resolve) => setTimeout(resolve, 0));
});

function expectNoticeToast(message: string, severity: 'info' | 'warning' = 'info') {
  expect(shikshaMitraToast[severity]).toHaveBeenCalledWith(expect.objectContaining({ message }));
  expect(
    within(screen.getByRole('region', { name: 'Attendance controls' })).queryByText(message)
  ).not.toBeInTheDocument();
}
beforeEach(() => {
  mocks.yearData = undefined;
  mocks.yearError = false;
  mocks.yearRetry.mockClear();
  mocks.globalReady = true;
  vi.clearAllMocks();
  mocks.params = new URLSearchParams(
    'date=2026-09-30&organization=level&class=class&division=division'
  );
  mocks.permissions = [{ name: 'Students.Attendance.MarkAttendance.Add', isGranted: true }];
  mocks.context = {
    currentData: {
      isAdmin: true,
      schoolToday: '2026-09-30',
      canManageLock: true,
      options: {
        academicYears: [{ id: 'year', name: '2026' }],
        boards: [
          { id: 'board', name: 'CBSE' },
          { id: 'board-2', name: 'State Board' },
        ],
        mediums: [
          { id: 'medium', name: 'English', parentId: 'board' },
          { id: 'medium-2', name: 'Hindi', parentId: 'board' },
        ],
        standards: [{ id: 'class', name: 'Class 1', parentId: 'medium' }],
        divisions: [{ id: 'division', name: 'A', parentId: 'class' }],
      },
      assignedClasses: [],
    },
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: mocks.refetch,
  };
  mocks.workspace = {
    currentData: { items: [], totalCount: 0 },
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: mocks.refetch,
  };
  mocks.query = {
    currentData: day(),
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: mocks.refetch,
  };
  mocks.mark.mockImplementation(() => ({
    unwrap: () => Promise.resolve({ revision: 'saved', isSubmitted: false }),
  }));
});
describe('Daily Attendance workspace', () => {
  it('updates mutually exclusive header counts immediately for each individual mark', async () => {
    render(<TakeAttendanceScreen />);
    const summary = within(await screen.findByRole('group', { name: 'Class attendance counts' }));
    const header = screen.getByRole('group', { name: /^Attendance$/ });
    expect(within(header).queryByText('Attendance')).not.toBeInTheDocument();
    const bulkActions = within(screen.getByRole('group', { name: 'Bulk attendance actions' }));
    const rowActions = within(screen.getByRole('group', { name: 'Attendance: Aarav' }));
    expect(bulkActions.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual(
      ['Present', 'Half-day', 'Pending', 'Absent'].map((mark) => `Mark all eligible students as ${mark}`)
    );
    expect(rowActions.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual(
      ['Present', 'Half-day', 'Pending', 'Absent'].map((mark) => `${mark}: Aarav`)
    );
    const expectCounts = (present: number, half: number, pending: number, absent: number) => {
      [
        `Present: ${present}`,
        `Half-day: ${half}`,
        `Pending: ${pending}`,
        `Absent: ${absent}`,
      ].forEach((label) => expect(summary.getByLabelText(label)).toBeVisible());
    };
    expectCounts(0, 0, 2, 0);
    expect(bulkActions.getByRole('button', { name: 'Mark all eligible students as Pending' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Present: Aarav' }));
    expectCounts(1, 0, 1, 0);
    expect(bulkActions.queryByRole('button', { pressed: true })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Half-day: Aarav' }));
    expectCounts(0, 1, 1, 0);
    fireEvent.click(screen.getByRole('button', { name: 'Absent: Aarav' }));
    expectCounts(0, 0, 1, 1);
    fireEvent.click(screen.getByRole('button', { name: 'Pending: Aarav' }));
    expectCounts(0, 0, 2, 0);
    expect(mocks.mark).not.toHaveBeenCalled();
  });

  it('counts the full class register even when the search hides a student', async () => {
    mocks.params = new URLSearchParams(
      'date=2026-09-30&class=class&division=division&search=Aarav'
    );
    render(<TakeAttendanceScreen />);
    const summary = within(await screen.findByRole('group', { name: 'Class attendance counts' }));
    expect(summary.getByLabelText('Pending: 2')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Present: Meera' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Absent: Aarav' }));
    expect(summary.getByLabelText('Pending: 1')).toBeVisible();
    expect(summary.getByLabelText('Absent: 1')).toBeVisible();
  });

  it('applies all four header actions to the full editable class draft', async () => {
    mocks.params = new URLSearchParams(
      'date=2026-09-30&class=class&division=division&search=Aarav'
    );
    const register = day();
    register.students[1].status = 2;
    mocks.query = { ...mocks.query, currentData: register };
    render(<TakeAttendanceScreen />);
    const summary = within(await screen.findByRole('group', { name: 'Class attendance counts' }));
    expect(screen.queryByRole('button', { name: 'Present: Meera' })).not.toBeInTheDocument();
    ['Present', 'Half-day', 'Absent', 'Pending'].forEach((status) => {
      fireEvent.click(
        screen.getByRole('button', { name: `Mark all eligible students as ${status}` })
      );
      expect(summary.getByLabelText(`${status}: 2`)).toBeVisible();
      expect(screen.getByRole('button', { name: `${status}: Aarav` })).toHaveAttribute(
        'aria-pressed',
        'true'
      );
      expect(within(screen.getByRole('group', { name: 'Bulk attendance actions' })).getByRole('button', { pressed: true })).toHaveAccessibleName(`Mark all eligible students as ${status}`);
    });
    expect(mocks.mark).not.toHaveBeenCalled();
  });

  it('skips protected rows and respects school policy for bulk marks', async () => {
    const register = day({ isSubmitted: true });
    register.policy.allowHalfDay = false;
    register.students[1].approvedLeaveId = 'leave';
    register.students.push(
      {
        ...register.students[0],
        studentId: 'approval',
        firstName: 'Approval',
        requiresCorrectionApproval: true,
      },
      {
        ...register.students[0],
        studentId: 'credit',
        firstName: 'Credit',
        needsCreditCorrection: true,
      },
      {
        ...register.students[0],
        studentId: 'ineligible',
        firstName: 'Ineligible',
        isExpected: false,
      }
    );
    mocks.query = { ...mocks.query, currentData: register };
    render(<TakeAttendanceScreen />);
    const summary = within(await screen.findByRole('group', { name: 'Class attendance counts' }));
    expect(
      screen.getByRole('button', { name: 'Mark all eligible students as Half-day' })
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Mark all eligible students as Pending' })
    ).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Mark all eligible students as Present' }));
    expect(summary.getByLabelText('Present: 1')).toBeVisible();
    expect(summary.getByLabelText('Pending: 3')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Mark all eligible students as Present' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Pending: Meera' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });
  it('uses the HR marking order and keeps the selected status explicit', async () => {
    render(<TakeAttendanceScreen />);
    const group = await screen.findByRole('group', { name: 'Attendance: Aarav' });
    expect(
      within(group)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label'))
    ).toEqual(['Present: Aarav', 'Half-day: Aarav', 'Pending: Aarav', 'Absent: Aarav']);
    expect(within(group).getByRole('button', { name: 'Pending: Aarav' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    fireEvent.click(within(group).getByRole('button', { name: 'Half-day: Aarav' }));
    expect(within(group).getByRole('button', { name: 'Half-day: Aarav' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(within(group).getByRole('button', { name: 'Pending: Aarav' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
  });

  it('groups the register buttons in an accessible controls card', () => {
    render(<TakeAttendanceScreen />);
    const controls = within(screen.getByRole('region', { name: 'Attendance controls' }));
    expect(
      screen.queryByRole('button', { name: 'Mark pending as Present' })
    ).not.toBeInTheDocument();
    const actions = within(controls.getByRole('group', { name: 'Attendance actions' }));
    expect(actions.getAllByRole('button')).toEqual([
      actions.getByRole('button', { name: 'Draft' }),
      actions.getByRole('button', { name: 'Lock' }),
      actions.getByRole('button', { name: 'Submit' }),
    ]);
    expect(mocks.tableProps.mock.lastCall?.[0]).toMatchObject({
      showColumns: true,
      showExport: true,
      showFullScreen: true,
      exportScope: 'all',
    });
  });

  it('exports the full matching class register with the current attendance marks', async () => {
    const register = day();
    register.students = Array.from({ length: 11 }, (_, index) => ({
      ...register.students[0],
      studentId: `student-${index}`,
      firstName: `Student ${index + 1}`,
    }));
    mocks.params.set('pageSize', '10');
    mocks.query = { ...mocks.query, currentData: register };
    render(<TakeAttendanceScreen />);
    fireEvent.click(await screen.findByRole('button', { name: 'Present: Student 1' }));
    const table = mocks.tableProps.mock.lastCall?.[0];
    expect(table.data).toHaveLength(10);
    const status = table.columns.find((column: { id: string }) => column.id === 'statusLabel');
    await table.onExport({ format: 'excel', columns: [status] });
    expect(mocks.exportWorkspace).not.toHaveBeenCalled();
    expect(mocks.exportTable).toHaveBeenCalledWith(expect.objectContaining({
      columns: [expect.objectContaining({ label: 'Attendance' })],
      rows: expect.arrayContaining([expect.objectContaining({ studentId: 'student-0', statusLabel: 'Present' })]),
    }));
    expect(mocks.exportTable.mock.lastCall?.[0].rows).toHaveLength(11);
    expect(mocks.mark).not.toHaveBeenCalled();
  });

  it('exports every page of an authorized broader attendance workspace', async () => {
    const students = day().students;
    const view = (items: typeof students) => ({
      unwrap: async () => ({ items, totalCount: 2 }),
      abort: vi.fn(),
      unsubscribe: vi.fn(),
    });
    mocks.exportWorkspace.mockReturnValueOnce(view([students[0]])).mockReturnValueOnce(view([students[1]]));
    mocks.workspace.currentData = { items: [students[0]], totalCount: 2 };
    render(<TakeAttendanceScreen />);
    await screen.findByRole('button', { name: 'Present: Aarav' });
    fireEvent.change(screen.getByLabelText('Board'), { target: { value: 'board-2' } });
    const table = mocks.tableProps.mock.lastCall?.[0];
    const status = table.columns.find((column: { id: string }) => column.id === 'statusLabel');
    await table.onExport({ format: 'excel', columns: [status] });
    expect(mocks.exportWorkspace).toHaveBeenCalledTimes(2);
    expect(mocks.exportWorkspace.mock.calls[0][0]).toMatchObject({ boardId: 'board-2', skipCount: 0 });
    expect(mocks.exportWorkspace.mock.calls[1][0]).toMatchObject({ boardId: 'board-2', skipCount: 1 });
    expect(mocks.exportTable.mock.lastCall?.[0].rows).toHaveLength(2);
  });

  it('uses the shared refresh while keeping existing register rows visible', async () => {
    mocks.query = { ...mocks.query, isFetching: true };
    render(<TakeAttendanceScreen />);
    await screen.findByRole('group', { name: 'Attendance: Aarav' });
    expect(mocks.tableProps.mock.calls.at(-1)![0]).toMatchObject({
      isRefreshing: true,
    });
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('offers only individual academic choices and enables children after their parents', () => {
    mocks.params = new URLSearchParams('date=2026-09-30');
    render(<TakeAttendanceScreen />);
    expect(
      screen.queryAllByRole('option', { name: /^All (boards|mediums|classes|divisions)$/i })
    ).toHaveLength(0);
    expect(screen.getByLabelText('Board')).toBeEnabled();
    fireEvent.change(screen.getByLabelText('Board'), { target: { value: 'board-2' } });
    expect(screen.getByLabelText('Medium')).toHaveValue('');
    expect(screen.getByLabelText('Class')).toHaveValue('');
    expect(screen.getByLabelText('Division')).toHaveValue('');
    expect(screen.getByLabelText('Class')).toBeDisabled();
    expect(screen.getByLabelText('Division')).toBeDisabled();
    expect(
      screen.queryByText('Select a class and division to take attendance.')
    ).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Board'), { target: { value: 'board' } });
    expect(screen.getByLabelText('Medium')).toBeEnabled();
    expect(screen.getByLabelText('Class')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Medium'), { target: { value: 'medium' } });
    expect(screen.getByLabelText('Class')).toBeEnabled();
    expect(screen.getByLabelText('Division')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Class'), { target: { value: 'class' } });
    expect(screen.getByLabelText('Division')).toBeEnabled();
    expect(screen.getByLabelText('Division')).toHaveValue('division');
  });

  it.each([true, false])('selects the first permitted division after changing class (admin: %s)', async (isAdmin) => {
    const context = mocks.context.currentData as AttendanceContext;
    context.isAdmin = isAdmin;
    context.options.standards.push({ id: 'class-2', name: 'Class 2', parentId: 'medium' });
    context.options.divisions.push(
      { id: 'class-2-a', name: 'A', parentId: 'class-2' },
      { id: 'class-2-b', name: 'B', parentId: 'class-2' }
    );
    context.assignedClasses = [
      { standardId: 'class', divisionId: 'division' },
      { standardId: 'class-2', divisionId: 'class-2-b' },
    ];
    render(<TakeAttendanceScreen />);
    await screen.findByRole('button', { name: 'Present: Aarav' });
    mocks.workspaceOptions.mockClear();
    const expectedDivision = isAdmin ? 'class-2-a' : 'class-2-b';
    fireEvent.change(screen.getByLabelText('Class'), { target: { value: 'class-2' } });
    expect(screen.getByLabelText('Division')).toHaveValue(expectedDivision);
    expect(mocks.queryArgs).toHaveBeenLastCalledWith(
      expect.objectContaining({ StandardId: 'class-2', DivisionId: expectedDivision, Date: '2026-09-30' })
    );
    expect(mocks.workspaceOptions).not.toHaveBeenCalledWith(expect.objectContaining({ skip: false }));
    const href = mocks.replace.mock.lastCall?.[0] as string;
    expect(new URL(href, 'http://localhost').searchParams.get('division')).toBe(expectedDivision);
    if (isAdmin) {
      fireEvent.change(screen.getByLabelText('Division'), { target: { value: 'class-2-b' } });
      expect(screen.getByLabelText('Division')).toHaveValue('class-2-b');
    }
  });

  it('leaves division blank and keeps marking unavailable for a class without divisions', async () => {
    const context = mocks.context.currentData as AttendanceContext;
    context.options.standards.push({ id: 'class-2', name: 'Class 2', parentId: 'medium' });
    render(<TakeAttendanceScreen />);
    await screen.findByRole('button', { name: 'Present: Aarav' });
    fireEvent.change(screen.getByLabelText('Class'), { target: { value: 'class-2' } });
    expect(screen.getByLabelText('Division')).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
    expect(mocks.queryOptions).toHaveBeenLastCalledWith(expect.objectContaining({ skip: true }));
  });

  it('restores the parent choices for a bookmarked class register', () => {
    render(<TakeAttendanceScreen />);
    expect(screen.getByLabelText('Board')).toHaveValue('board');
    expect(screen.getByLabelText('Medium')).toHaveValue('medium');
    expect(screen.getByLabelText('Class')).toHaveValue('class');
    expect(screen.getByLabelText('Division')).toHaveValue('division');
  });

  it('keeps dependent fields and marking disabled for an invalid parent in a saved URL', () => {
    mocks.params = new URLSearchParams(
      'date=2026-09-30&board=not-in-scope&medium=medium&class=class&division=division'
    );
    render(<TakeAttendanceScreen />);
    expect(screen.getByLabelText('Medium')).toBeDisabled();
    expect(screen.getByLabelText('Class')).toBeDisabled();
    expect(screen.getByLabelText('Division')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Present: Aarav' })).not.toBeInTheDocument();
  });
  it('requests daily facts without waiting for unused cumulative annual statistics', async () => {
    render(<TakeAttendanceScreen />);
    await screen.findByRole('button', { name: 'Present: Aarav' });
    expect(mocks.queryArgs).toHaveBeenLastCalledWith(
      expect.objectContaining({
        IncludeCumulativeSummary: false,
        Date: '2026-09-30',
        StandardId: 'class',
        DivisionId: 'division',
      })
    );
  });
  it('restores the requested class register when the shell academic context hydrates after reload', async () => {
    mocks.globalReady = false;
    const view = render(<TakeAttendanceScreen />);
    mocks.globalReady = true;
    view.rerender(<TakeAttendanceScreen />);
    await screen.findByRole('button', { name: 'Present: Aarav' });
    expect(screen.getByLabelText('Class')).toHaveValue('class');
    expect(screen.getByLabelText('Division')).toHaveValue('division');
    const restored = new URL(mocks.replace.mock.calls.at(-1)![0], 'http://localhost');
    expect(Object.fromEntries(restored.searchParams)).toMatchObject({
      date: '2026-09-30',
      board: 'board',
      medium: 'medium',
      class: 'class',
      division: 'division',
    });
  });
  it('keeps Attendance rightmost and sticky without an actions column or Draft breadcrumb', async () => {
    mocks.permissions.push({ name: 'Students.Attendance.LeaveAndAbsent.Add', isGranted: true });
    mocks.query = { ...mocks.query, currentData: day({ attendanceDayId: 'day' }) };
    render(<TakeAttendanceScreen />);
    await screen.findByRole('button', { name: 'Present: Aarav' });
    const { columns } = mocks.tableProps.mock.calls.at(-1)![0];
    expect(columns.at(-1)).toMatchObject({
      id: 'statusLabel',
      sticky: true,
      stickyPosition: 'right',
    });
    expect(columns.some((column: { id: string }) => ['actions', 'edit'].includes(column.id))).toBe(
      false
    );
    expect(screen.queryByRole('button', { name: 'Request correction' })).not.toBeInTheDocument();
    expect(screen.getByRole('banner')).not.toHaveTextContent('Draft');
    expect(
      screen.queryByRole('button', { name: /Edit attendance details/ })
    ).not.toBeInTheDocument();
  });
  it('shows optional inline remarks for Absent and includes them in the saved row', async () => {
    render(<TakeAttendanceScreen />);
    await screen.findByRole('button', { name: 'Present: Aarav' });
    expect(screen.queryByRole('textbox', { name: 'Remarks: Aarav' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Absent: Aarav' }));
    const remarks = screen.getByRole('textbox', { name: 'Remarks: Aarav' });
    expect(remarks).toHaveAttribute('maxlength', '500');
    expect(remarks).not.toBeRequired();
    fireEvent.change(remarks, { target: { value: 'Unwell today' } });
    fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
    await waitFor(() => expect(mocks.mark).toHaveBeenCalledOnce());
    expect(mocks.mark.mock.calls[0][0].entries).toContainEqual(
      expect.objectContaining({ studentId: 'one', status: 2, remarks: 'Unwell today' })
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('accepts an absent mark without remarks', async () => {
    render(<TakeAttendanceScreen />);
    fireEvent.click(await screen.findByRole('button', { name: 'Absent: Aarav' }));
    fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
    await waitFor(() => expect(mocks.mark).toHaveBeenCalledOnce());
    expect(mocks.mark.mock.calls[0][0].entries).toContainEqual(
      expect.objectContaining({ studentId: 'one', status: 2 })
    );
  });
  it('keeps remarks and all mark controls read-only on locked attendance', async () => {
    const register = day({ isLocked: true, canMark: false, canSubmit: false });
    register.students[0] = { ...register.students[0], status: 2, remarks: 'Medical leave', guardianAbsenceReason: 'Doctor appointment' };
    mocks.query = { ...mocks.query, currentData: register };
    render(<TakeAttendanceScreen />);
    expect(await screen.findByRole('textbox', { name: 'Remarks: Aarav' })).toBeDisabled();
    expect(screen.getByRole('textbox', { name: 'Remarks: Aarav' })).toHaveValue('Medical leave');
    expect(screen.getByText('Doctor appointment', { exact: false })).toBeVisible();
    expect(screen.queryByText('Absent', { exact: true })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Absent: Aarav' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Absent: Aarav' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Present: Meera' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Draft' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
    expectNoticeToast('This attendance register is locked.');
  });
  it('does not submit a complete-looking search result when hidden students are still Pending', async () => {
    mocks.params = new URLSearchParams(
      'date=2026-09-30&class=class&division=division&search=Aarav'
    );
    render(<TakeAttendanceScreen />);
    fireEvent.click(await screen.findByRole('button', { name: 'Present: Aarav' }));
    expect(screen.queryByRole('button', { name: 'Present: Meera' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
    expect(screen.getByLabelText('Pending: 1')).toBeVisible();
    expect(shikshaMitraToast.info).not.toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Mark pending students before submitting.' })
    );
    expect(mocks.mark).not.toHaveBeenCalled();
  });
  it.each([false, undefined])(
    'fails closed when submission capability is %s',
    async (canSubmit) => {
      const register = day({ canSubmit });
      register.students.forEach((row) => {
        row.status = 1;
      });
      mocks.query = { ...mocks.query, currentData: register };
      render(<TakeAttendanceScreen />);
      await screen.findByRole('button', { name: 'Present: Aarav' });
      expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
      expect(mocks.mark).not.toHaveBeenCalled();
    }
  );
  it('keeps individual marks independent and excludes ineligible students from header counts', async () => {
    const register = day();
    register.students = [
      ...register.students,
      {
        ...register.students[0],
        studentId: 'leave',
        firstName: 'Leave student',
        approvedLeaveId: 'leave-id',
      },
      {
        ...register.students[0],
        studentId: 'ineligible',
        firstName: 'Not scheduled',
        isExpected: false,
        notExpectedReason: 'Attendance has not started',
      },
    ];
    mocks.query = { ...mocks.query, currentData: register };
    render(<TakeAttendanceScreen />);
    fireEvent.click(await screen.findByRole('button', { name: 'Absent: Aarav' }));
    fireEvent.click(screen.getByRole('button', { name: 'Present: Meera' }));
    const summary = within(screen.getByRole('group', { name: 'Class attendance counts' }));
    expect(summary.getByLabelText('Present: 1')).toBeVisible();
    expect(summary.getByLabelText('Pending: 1')).toBeVisible();
    expect(summary.getByLabelText('Absent: 1')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Absent: Aarav' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: 'Present: Meera' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: 'Pending: Leave student' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: 'Pending: Not scheduled' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Present: Not scheduled' })).toBeDisabled();
  });
  it('does not expose lock controls when the server denies the assigned teacher scope', async () => {
    mocks.context.currentData = {
      ...(mocks.context.currentData as object),
      isAdmin: false,
      canManageLock: false,
    };
    render(<TakeAttendanceScreen />);
    await screen.findByRole('button', { name: 'Present: Aarav' });
    expect(screen.getByRole('button', { name: 'Submit' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Lock' })).not.toBeInTheDocument();
  });
  it('does not expose Lock without both the server capability and frontend permission', async () => {
    mocks.permissions = [{ name: 'Students.Attendance.MarkAttendance.Delete', isGranted: true }];
    render(<TakeAttendanceScreen />);
    await screen.findByRole('button', { name: 'Present: Aarav' });
    expect(screen.queryByRole('button', { name: 'Lock' })).not.toBeInTheDocument();
  });
  it('allows an assigned teacher to lock with Add/Update and current server scope authority', async () => {
    mocks.permissions = [{ name: 'Students.Attendance.MarkAttendance.Add', isGranted: true }];
    mocks.context.currentData = {
      ...(mocks.context.currentData as object),
      isAdmin: false,
      canManageLock: true,
    };
    const registered = day({ isSubmitted: true, attendanceDayId: 'day' });
    registered.students.forEach((student) => {
      student.status = 1;
    });
    mocks.query = { ...mocks.query, currentData: registered };
    render(<TakeAttendanceScreen />);
    expect(await screen.findByRole('button', { name: 'Lock' })).toBeEnabled();
  });
  it('routes same-day submitted marks through the correction request dialog', async () => {
    mocks.permissions.push({ name: 'Students.Attendance.LeaveAndAbsent.Add', isGranted: true });
    const register = day({ isSubmitted: true, attendanceDayId: 'day' });
    register.students.forEach((row) => {
      row.status = 1;
      row.requiresCorrectionApproval = true;
    });
    mocks.query = { ...mocks.query, currentData: register };
    render(<TakeAttendanceScreen />);
    expect(await screen.findByRole('button', { name: 'Absent: Aarav' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Draft' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
    expect(mocks.tableProps.mock.lastCall?.[0].columns.map((column: { id: string }) => column.id)).not.toContain('actions');
    fireEvent.click(screen.getAllByRole('button', { name: 'Request correction' })[0]);
    expect(
      screen.getByRole('dialog', { name: 'Request attendance correction' })
    ).toBeInTheDocument();
    expect(mocks.mark).not.toHaveBeenCalled();
  });
  it('opens a teachers single assigned register when no academic filters are selected', async () => {
    mocks.params = new URLSearchParams('date=2026-09-30');
    mocks.context.currentData = {
      ...(mocks.context.currentData as object),
      isAdmin: false,
      canManageLock: false,
      assignedClasses: [{ standardId: 'class', divisionId: 'division' }],
    };
    render(<TakeAttendanceScreen />);
    await screen.findByRole('button', { name: 'Present: Aarav' });
    expect(mocks.queryArgs).toHaveBeenLastCalledWith(
      expect.objectContaining({
        AcademicYearId: 'year',
        StandardId: 'class',
        DivisionId: 'division',
        Date: '2026-09-30',
      })
    );
    expect(screen.getByLabelText('Class')).toHaveValue('class');
    expect(screen.getByLabelText('Division')).toHaveValue('division');
  });
  it('defaults a teacher with several assignments to an assigned division in the visible scope', async () => {
    mocks.params = new URLSearchParams('date=2026-09-30&class=class');
    const context = mocks.context.currentData as AttendanceContext;
    context.isAdmin = false;
    context.options.divisions.unshift({ id: 'unassigned', name: 'AA', parentId: 'class' });
    context.options.divisions.push({ id: 'division-b', name: 'B', parentId: 'class' });
    context.assignedClasses = [
      { standardId: 'class', divisionId: 'division-b' },
      { standardId: 'class', divisionId: 'division' },
    ];

    render(<TakeAttendanceScreen />);
    expect(await screen.findByRole('button', { name: 'Present: Aarav' })).toBeEnabled();
    expect(screen.getByLabelText('Division')).toHaveValue('division');
    expect(mocks.queryArgs).toHaveBeenLastCalledWith(
      expect.objectContaining({ DivisionId: 'division' })
    );
  });
  it('opens an available class register by default for admins without querying the broad list', async () => {
    mocks.params = new URLSearchParams();
    const { options } = mocks.context.currentData as AttendanceContext;
    options.mediums.push({ id: 'other-medium', name: 'English', parentId: 'board-2' });
    options.standards.unshift({ id: 'other-class', name: 'Class 1', parentId: 'other-medium' });
    options.divisions.unshift({ id: 'other-division', name: 'A', parentId: 'other-class' });
    render(<TakeAttendanceScreen />);
    expect(await screen.findByRole('button', { name: 'Present: Aarav' })).toBeEnabled();
    expect(screen.getByLabelText('Board')).toHaveValue('board');
    expect(screen.getByLabelText('Medium')).toHaveValue('medium');
    expect(screen.getByLabelText('Class')).toHaveValue('class');
    expect(screen.getByLabelText('Division')).toHaveValue('division');
    expect(mocks.queryArgs).toHaveBeenLastCalledWith(
      expect.objectContaining({ Date: '2026-09-30', StandardId: 'class', DivisionId: 'division' })
    );
    expect(mocks.workspaceOptions).not.toHaveBeenCalledWith(
      expect.objectContaining({ skip: false })
    );
    expect(
      screen.queryByText('Select a class and division to take attendance.')
    ).not.toBeInTheDocument();
  });

  it('keeps the broad read-only list after manually switching to a board without a selected register', async () => {
    mocks.workspace.currentData = { items: day().students, totalCount: 82 };
    render(<TakeAttendanceScreen />);
    await screen.findByRole('button', { name: 'Present: Aarav' });
    fireEvent.change(screen.getByLabelText('Board'), { target: { value: 'board-2' } });
    await screen.findByText('Aarav');
    expect(screen.queryByRole('button', { name: 'Present: Aarav' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Draft' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Lock' })).toBeDisabled();
    expect(mocks.tableProps.mock.calls.at(-1)![0]).toMatchObject({
      serverSidePagination: true,
      serverSideSearch: true,
    });
    expect(mocks.workspaceArgs).toHaveBeenLastCalledWith(
      expect.objectContaining({
        academicYearId: 'year',
        date: '2026-09-30',
        skipCount: 0,
        maxResultCount: 25,
      })
    );
    expect(mocks.mark).not.toHaveBeenCalled();
  });
  it('preserves a recorded historical mark when the current placement is no longer applicable', async () => {
    mocks.params = new URLSearchParams('date=2026-09-30&board=board-2');
    const recorded = {
      ...day().students[0],
      isExpected: false,
      status: 2,
      remarks: 'Saved before division transfer',
      notExpectedReason: 'No eligible placement for this date',
    };
    mocks.workspace.currentData = { items: [recorded], totalCount: 1 };
    render(<TakeAttendanceScreen />);
    expect(await screen.findByText('Absent')).toBeVisible();
    expect(screen.getByText('Not applicable')).toBeVisible();
    expect(screen.getByText('Saved before division transfer')).toBeVisible();
    expect(screen.queryByLabelText('Remarks: Aarav')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Present: Aarav' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Draft' })).toBeDisabled();
    expect(mocks.mark).not.toHaveBeenCalled();
  });
  it('restores legacy Roll number sorting in a class register and compares numeric values', async () => {
    mocks.params = new URLSearchParams(
      `date=2026-09-30&class=class&division=division&sorts=${encodeURIComponent(JSON.stringify([{ column: 'rollNo', direction: 'asc' }]))}`
    );
    const register = day();
    register.students[0].rollNo = 10;
    register.students[1].rollNo = 2;
    mocks.query = { ...mocks.query, currentData: register };
    render(<TakeAttendanceScreen />);
    await screen.findByRole('button', { name: 'Present: Aarav' });
    const table = mocks.tableProps.mock.calls.at(-1)![0];
    expect(table.data.map((row: { studentId: string }) => row.studentId)).toEqual(['two', 'one']);
    expect(table.columns.find((column: { id: string }) => column.id === 'rollNo')).toMatchObject({
      isSort: true,
    });
    expect(table.sorts).toEqual([{ column: 'rollNo', direction: 'asc' }]);
  });
  it('does not send unsupported legacy Roll number sorting to the broad students API', async () => {
    mocks.params = new URLSearchParams(
      `date=2026-09-30&board=board-2&sorts=${encodeURIComponent(JSON.stringify([{ column: 'rollNo', direction: 'desc' }]))}`
    );
    mocks.workspace.currentData = { items: day().students, totalCount: 2 };
    render(<TakeAttendanceScreen />);
    await screen.findByText('Aarav');
    expect(mocks.workspaceArgs).toHaveBeenLastCalledWith(
      expect.objectContaining({ sorting: undefined })
    );
    const table = mocks.tableProps.mock.calls.at(-1)![0];
    expect(table.sorts).toEqual([]);
    expect(table.columns.find((column: { id: string }) => column.id === 'rollNo')).toMatchObject({
      isSort: false,
    });
  });
  it('shows four attendance choices and keeps half day behind the school policy', async () => {
    const register = day();
    register.policy.allowHalfDay = false;
    mocks.query = { ...mocks.query, currentData: register };
    render(<TakeAttendanceScreen />);
    expect(await screen.findByRole('button', { name: 'Present: Aarav' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Half-day: Aarav' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Absent: Aarav' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Pending: Aarav' })).toBeEnabled();
  });
  it('enables present and absent for an eligible current-day roster', async () => {
    const date = '2026-09-30';
    mocks.params = new URLSearchParams(
      `date=${date}&organization=level&class=class&division=division`
    );
    mocks.query = { ...mocks.query, currentData: day({ date, canMark: true, isExpected: true }) };
    render(<TakeAttendanceScreen />);
    expect(await screen.findByRole('button', { name: 'Present: Aarav' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Absent: Aarav' })).toBeEnabled();
  });
  it('saves a half-day mark with present status and half-day credit', async () => {
    render(<TakeAttendanceScreen />);
    fireEvent.click(await screen.findByRole('button', { name: 'Half-day: Aarav' }));
    fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
    await waitFor(() => expect(mocks.mark).toHaveBeenCalledOnce());
    expect(mocks.mark.mock.calls[0][0]).toMatchObject({
      submit: false,
      entries: expect.arrayContaining([
        expect.objectContaining({ studentId: 'one', status: 1, halfDay: true, late: false }),
      ]),
    });
  });
  it('does not allow future attendance even when the URL contains a future date', async () => {
    mocks.params = new URLSearchParams(
      'date=2026-10-01&organization=level&class=class&division=division'
    );
    render(<TakeAttendanceScreen />);
    expect(screen.getByRole('button', { name: 'Draft' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Lock' })).toBeDisabled();
    expect(screen.getByRole('textbox', { name: 'Date' })).toHaveAccessibleDescription(
      'Attendance cannot be taken for a future date.'
    );
    expect(screen.getAllByText('Attendance cannot be taken for a future date.')).toHaveLength(1);
    expect(shikshaMitraToast.warning).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  it('shows Student List filters and clears dependent choices when either changes', () => {
    mocks.params = new URLSearchParams(
      'date=2026-09-30&board=board&medium=medium&class=class&division=division'
    );
    render(<TakeAttendanceScreen />);
    expect(screen.getByLabelText('Board')).toHaveValue('board');
    expect(screen.getByLabelText('Medium')).toHaveValue('medium');
    expect(screen.queryByLabelText('School level')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Medium'), { target: { value: 'medium-2' } });
    expect(screen.getByLabelText('Class')).toHaveValue('');
    expect(screen.getByLabelText('Division')).toHaveValue('');
    expect(mocks.replace).toHaveBeenLastCalledWith(expect.stringContaining('medium=medium-2'), {
      scroll: false,
    });
    fireEvent.change(screen.getByLabelText('Board'), { target: { value: 'board-2' } });
    expect(screen.getByLabelText('Medium')).toHaveValue('');
    expect(screen.getByLabelText('Class')).toHaveValue('');
    expect(mocks.replace).toHaveBeenLastCalledWith(expect.stringContaining('board=board-2'), {
      scroll: false,
    });
  });
  it('preserves the leave-credit correction boundary without adding correction actions', async () => {
    const registered = day({ isSubmitted: true, needsReview: true, attendanceDayId: 'day' });
    registered.students[0] = {
      ...registered.students[0],
      status: 1,
      approvedLeaveId: 'leave',
      needsCreditCorrection: true,
    };
    registered.students[1].status = 1;
    mocks.query = { ...mocks.query, currentData: registered };
    render(<TakeAttendanceScreen />);
    expect(await screen.findByText('Leave correction needed')).toBeVisible();
    expectNoticeToast('Review the leave correction before submitting.', 'warning');
    expect(screen.queryByText(/Roster changed after submission/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Present: Aarav' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Absent: Aarav' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Lock' })).toBeDisabled();
    expect(
      screen.queryByRole('button', { name: /Request attendance correction/ })
    ).not.toBeInTheDocument();
    expect(mocks.mark).not.toHaveBeenCalled();
  });
  it('saves other editable rows without including a submitted row needing leave-credit correction', async () => {
    const registered = day({ isSubmitted: true, needsReview: true, attendanceDayId: 'day' });
    registered.policy.sameDayCorrectionRequiresReason = false;
    registered.students[0] = {
      ...registered.students[0],
      status: 1,
      approvedLeaveId: 'leave',
      needsCreditCorrection: true,
    };
    mocks.query = { ...mocks.query, currentData: registered };
    render(<TakeAttendanceScreen />);
    fireEvent.click(await screen.findByRole('button', { name: 'Present: Meera' }));
    expect(screen.getByRole('button', { name: 'Draft' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Lock' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
    await waitFor(() => expect(mocks.mark).toHaveBeenCalledOnce());
    expect(mocks.mark.mock.calls[0][0]).toMatchObject({
      submit: false,
      entries: [{ studentId: 'two', status: 1 }],
    });
    expect(mocks.mark.mock.calls[0][0].entries).toHaveLength(1);
  });
  it('keeps already-recorded rows read-only when approval is required while unmarked rows remain markable', async () => {
    mocks.permissions.push({ name: 'Students.Attendance.LeaveAndAbsent.Add', isGranted: true });
    const registered = day({ attendanceDayId: 'day' });
    registered.students[0] = {
      ...registered.students[0],
      status: 1,
      requiresCorrectionApproval: true,
    };
    mocks.query = { ...mocks.query, currentData: registered };
    render(<TakeAttendanceScreen />);
    expect(await screen.findByRole('button', { name: 'Absent: Aarav' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Present: Meera' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Request correction' })).toBeEnabled();
  });
  it('keeps recorded readonly marks protected without a correction dialog', async () => {
    const registered = day({ canMark: false, canSubmit: false, attendanceDayId: 'day' });
    registered.students[0].status = 1;
    mocks.query = { ...mocks.query, currentData: registered };
    render(<TakeAttendanceScreen />);
    expect(await screen.findByRole('button', { name: 'Absent: Aarav' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Present: Meera' })).toBeDisabled();
    expect(
      screen.queryByRole('dialog', { name: 'Request attendance correction' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Request attendance correction/ })
    ).not.toBeInTheDocument();
  });
  it('allows complete submitted attendance to be reviewed and resubmitted when the server flags a changed roster', async () => {
    const registered = day({ isSubmitted: true, needsReview: true });
    registered.students.forEach((row) => {
      row.status = 1;
    });
    mocks.query = { ...mocks.query, currentData: registered };
    render(<TakeAttendanceScreen />);
    await screen.findByRole('button', { name: 'Present: Aarav' });
    expectNoticeToast('Review the updated student list before submitting again.', 'warning');
    expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Lock' })).toBeDisabled();
  });
  it('keeps heading and flex table geometry during initial loading', () => {
    mocks.query = { ...mocks.query, currentData: undefined, isLoading: true };
    render(<TakeAttendanceScreen />);
    expect(screen.getByRole('heading', { name: 'Daily Attendance' })).toBeVisible();
    expect(screen.getByText('Loading register')).toBeVisible();
    expect(screen.getByTestId('register')).toHaveAttribute('data-height', '1');
    expect(screen.getByTestId('register')).toHaveAttribute('data-minheight', '0');
  });
  it('shows loading instead of a false empty result while fetching a new filter selection', () => {
    mocks.params = new URLSearchParams('date=2026-09-30&board=board-2');
    mocks.workspace = {
      ...mocks.workspace,
      currentData: undefined,
      isLoading: false,
      isFetching: true,
    };
    render(<TakeAttendanceScreen />);
    expect(screen.getByText('Loading register')).toBeVisible();
    expect(screen.queryByText('No students match your search or filters.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Draft' })).toBeDisabled();
  });
  it('saves a partial draft but requires the complete eligible roster before submit', async () => {
    render(<TakeAttendanceScreen />);
    fireEvent.click(await screen.findByRole('button', { name: 'Present: Aarav' }));
    expect(screen.getByRole('button', { name: 'Lock' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
    await waitFor(() => expect(mocks.mark).toHaveBeenCalled());
    expect(mocks.mark.mock.calls[0][0]).toMatchObject({
      submit: false,
      date: '2026-09-30',
      rosterRevision: 'roster',
      entries: [
        { studentId: 'one', status: 1 },
        { studentId: 'two', status: 0 },
      ],
    });
    expect(mocks.mark.mock.calls[0][0].operationId).toMatch(/^[0-9a-f-]{36}$/);
  });
  it('submits complete attendance without locking the register', async () => {
    render(<TakeAttendanceScreen />);
    fireEvent.click(await screen.findByRole('button', { name: 'Absent: Aarav' }));
    fireEvent.click(screen.getByRole('button', { name: 'Present: Meera' }));
    expect(screen.getByRole('button', { name: 'Lock' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(screen.getByRole('dialog', { name: 'Submit Attendance?' })).toBeVisible();
    expect(screen.getByRole('dialog', { name: 'Submit Attendance?' })).toHaveTextContent(
      '30/09/2026'
    );
    fireEvent.click(screen.getAllByRole('button', { name: 'Submit' }).at(-1)!);
    await waitFor(() => expect(mocks.mark).toHaveBeenCalledOnce());
    expect(mocks.mark.mock.calls[0][0]).toMatchObject({
      submit: true,
      date: '2026-09-30',
      entries: [
        { studentId: 'one', status: 2 },
        { studentId: 'two', status: 1 },
      ],
    });
    expect(mocks.lock).not.toHaveBeenCalled();
  });
  it('locks an already submitted complete register without submitting again', async () => {
    mocks.permissions.push({ name: 'Students.Attendance.MarkAttendance.Delete', isGranted: true });
    mocks.lock.mockImplementation(() => ({ unwrap: () => Promise.resolve() }));
    const registered = day({ isSubmitted: true, attendanceDayId: 'day' });
    registered.students.forEach((student) => {
      student.status = 1;
    });
    mocks.query = { ...mocks.query, currentData: registered };
    render(<TakeAttendanceScreen />);
    fireEvent.click(await screen.findByRole('button', { name: 'Lock' }));
    expect(screen.getByRole('dialog', { name: 'Lock Attendance?' })).toHaveTextContent(
      '30/09/2026'
    );
    fireEvent.click(screen.getAllByRole('button', { name: 'Lock' }).at(-1)!);
    await waitFor(() => expect(mocks.lock).toHaveBeenCalledOnce());
    expect(mocks.mark).not.toHaveBeenCalled();
  });
  it('uses server authority for read-only marking and explains the boundary', async () => {
    mocks.query = { ...mocks.query, currentData: day({ canMark: false }) };
    render(<TakeAttendanceScreen />);
    expect(await screen.findByRole('button', { name: 'Present: Aarav' })).toBeDisabled();
    expectNoticeToast('Marking is unavailable for this register.');
    expect(
      screen.queryByText(/Your permission, teacher assignment or school policy/)
    ).not.toBeInTheDocument();
  });
  it('shows pending counts without a toast and allows a complete register to submit after the cutoff', async () => {
    mocks.query = { ...mocks.query, currentData: day({ isPastMarkingCutoff: true }) };
    render(<TakeAttendanceScreen />);
    await screen.findByRole('button', { name: 'Present: Aarav' });
    expect(screen.getByLabelText('Pending: 2')).toBeVisible();
    expect(shikshaMitraToast.info).not.toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Mark pending students before submitting.' })
    );
    expect(screen.queryByText('Past cutoff')).not.toBeInTheDocument();
    expect(shikshaMitraToast.warning).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Mark all eligible students as Present' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Submit Attendance?' })).getByRole('button', {
        name: 'Submit',
      })
    );
    await waitFor(() =>
      expect(mocks.mark).toHaveBeenCalledWith(
        expect.objectContaining({ submit: true, date: '2026-09-30' })
      )
    );
  });
  it.each([
    { isExpected: false, isSubmitted: false },
    { isExpected: true, isSubmitted: true },
    { canMark: false },
  ])('does not warn about cutoff for completed or ineligible days: %j', async (flags) => {
    mocks.query = {
      ...mocks.query,
      currentData: day({ ...flags, isPastMarkingCutoff: true }),
    };
    render(<TakeAttendanceScreen />);
    await screen.findByRole('button', { name: 'Present: Aarav' });
    expect(screen.queryByText(/school marking cutoff has passed/)).not.toBeInTheDocument();
    expect(screen.queryByText('Past cutoff')).not.toBeInTheDocument();
    expect(shikshaMitraToast.warning).not.toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.stringMatching(/school marking cutoff has passed/),
      })
    );
  });
  it('shows only the four mark choices for an ineligible day and disables them', async () => {
    const closed = day({ isExpected: false, canMark: false, notExpectedReason: 'Weather closure' });
    closed.students = closed.students.map((student) => ({
      ...student,
      isExpected: false,
      notExpectedReason: 'Weather closure',
    }));
    closed.students[1].notExpectedReason = 'Already recorded in another division for this date';
    mocks.query = { ...mocks.query, currentData: closed };
    render(<TakeAttendanceScreen />);
    await screen.findByRole('button', { name: 'Present: Aarav' });
    ['Present', 'Half-day', 'Pending', 'Absent'].forEach((choice) => {
      expect(screen.getByRole('button', { name: `${choice}: Aarav` })).toBeDisabled();
    });
    expect(screen.queryByText('Not expected')).not.toBeInTheDocument();
    expectNoticeToast('Weather closure');
    expect(screen.queryByText(/Weather closure/)).not.toBeInTheDocument();
    expect(screen.getByText('Already recorded in another division for this date')).toBeVisible();
    expect(screen.queryByText('Marking is unavailable for this register.')).not.toBeInTheDocument();
  });
  it('preserves local marks when a refreshed roster conflicts with the draft', async () => {
    const view = render(<TakeAttendanceScreen />);
    fireEvent.click(await screen.findByRole('button', { name: 'Present: Aarav' }));
    mocks.query = {
      ...mocks.query,
      currentData: day({ revision: 'newer', rosterRevision: 'changed' }),
    };
    view.rerender(<TakeAttendanceScreen />);
    expect(screen.getByRole('button', { name: 'Present: Aarav' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: 'Draft' })).toBeDisabled();
    expectNoticeToast('The register changed. Review the latest version before saving.', 'warning');
    expect(screen.queryByRole('button', { name: 'Review latest' })).not.toBeInTheDocument();
    const refresh = screen.getByRole('button', { name: 'Refresh attendance register' });
    expect(refresh).toBeEnabled();
    expect(
      within(screen.getByRole('region', { name: 'Attendance controls' })).queryByRole('button', {
        name: 'Refresh attendance register',
      })
    ).not.toBeInTheDocument();
    const recovery = renderAttendanceErrorRecovery('warning');
    fireEvent.click(recovery.getByRole('button', { name: 'Review latest' }));
    expect(mocks.refetch).toHaveBeenCalledOnce();
    expect(mocks.mark).not.toHaveBeenCalled();
  });
  it.each([
    { patch: { students: [] }, message: 'No students are expected for attendance on this date.' },
    { patch: { canSubmit: false }, message: 'Submission is unavailable for this register.' },
    { patch: { isExpected: false, canMark: false }, message: 'Attendance is not expected on this date.' },
  ])('shows register guidance through toast: $message', async ({ patch, message }) => {
    mocks.query = { ...mocks.query, currentData: day(patch) };
    render(<TakeAttendanceScreen />);
    await waitFor(() => expectNoticeToast(message));
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  });
  it('shows a toast when all expected students are excluded from bulk marking', async () => {
    const register = day();
    register.students = register.students.map((student) => ({ ...student, approvedLeaveId: 'leave' }));
    mocks.query = { ...mocks.query, currentData: register };
    render(<TakeAttendanceScreen />);
    await waitFor(() => expectNoticeToast('No students are available for bulk marking.'));
    expect(screen.getByRole('button', { name: 'Mark all eligible students as Present' })).toBeDisabled();
  });
  it('retains the failed draft and reuses the operation id on a safe retry', async () => {
    mocks.mark.mockImplementationOnce(() => ({
      unwrap: () =>
        Promise.reject(
          Object.assign(new Error('Connection interrupted'), {
            data: { detail: 'Connection interrupted' },
          })
        ),
    }));
    render(<TakeAttendanceScreen />);
    fireEvent.click(await screen.findByRole('button', { name: 'Present: Aarav' }));
    fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
    await waitFor(() => expect(shikshaMitraToast.error).toHaveBeenCalledOnce());
    expect(shikshaMitraToast.error).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Connection interrupted' })
    );
    expect(screen.queryByText(/Connection interrupted/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Present: Aarav' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
    await waitFor(() => expect(mocks.mark).toHaveBeenCalledTimes(2));
    expect(mocks.mark.mock.calls[1][0].operationId).toBe(mocks.mark.mock.calls[0][0].operationId);
  });

  it('shows a submit failure once without closing the confirmation or losing the marks', async () => {
    mocks.mark.mockImplementationOnce(() => ({
      unwrap: () =>
        Promise.reject(
          Object.assign(new Error('Submit could not be completed.'), {
            data: { detail: 'Submit could not be completed.' },
          })
        ),
    }));
    render(<TakeAttendanceScreen />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Mark all eligible students as Present' })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Submit Attendance?' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Submit' }));

    await waitFor(() => expect(shikshaMitraToast.error).toHaveBeenCalledOnce());
    expect(shikshaMitraToast.error).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Submit could not be completed.' })
    );
    expect(screen.queryByText('Submit could not be completed.')).not.toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Submit' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Present: Aarav' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });
  it('restores URL-selected date after history navigation', async () => {
    const view = render(<TakeAttendanceScreen />);
    mocks.params = new URLSearchParams(
      'date=2026-09-29&organization=level&class=class&division=division'
    );
    await act(async () => view.rerender(<TakeAttendanceScreen />));
    expect(screen.getByLabelText('Date')).toHaveValue('2026-09-29');
    expect(mocks.queryArgs).toHaveBeenLastCalledWith(
      expect.objectContaining({ Date: '2026-09-29' })
    );
  });
  it('opens a dated dashboard register in its explicit year without changing global context', () => {
    mocks.params.set('year', 'linked-year');
    mocks.yearData = {
      id: 'linked-year',
      name: 'Linked year',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
    };
    render(<TakeAttendanceScreen />);
    expect(mocks.queryArgs).toHaveBeenLastCalledWith(
      expect.objectContaining({
        AcademicYearId: 'linked-year',
        StandardId: 'class',
        DivisionId: 'division',
        Date: '2026-09-30',
      })
    );
    expect(screen.getByTestId('register')).toBeVisible();
  });

  it('waits for the requested year before mounting a register instead of querying the global year', () => {
    mocks.params.set('year', 'linked-year');
    render(<TakeAttendanceScreen />);
    expect(screen.getByLabelText('Loading register academic year')).toBeVisible();
    expect(mocks.queryArgs).not.toHaveBeenCalled();
  });

  it('retries the failed linked year from its toast before mounting a register', () => {
    mocks.params.set('year', 'linked-year');
    mocks.yearError = true;
    render(<TakeAttendanceScreen />);
    expect(shikshaMitraToast.error).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'The academic year for this register could not be loaded.',
      })
    );
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
    expect(mocks.queryArgs).not.toHaveBeenCalled();
    const recovery = renderAttendanceErrorRecovery();
    fireEvent.click(recovery.getByRole('button', { name: 'Retry' }));
    expect(mocks.yearRetry).toHaveBeenCalledOnce();
    expect(mocks.queryArgs).not.toHaveBeenCalled();
  });

  it('shows failed reads as errors with a retry rather than a successful empty register', () => {
    mocks.query = {
      ...mocks.query,
      currentData: undefined,
      isError: true,
      error: { data: { detail: 'Unavailable' } },
    };
    render(<TakeAttendanceScreen />);
    expect(shikshaMitraToast.error).toHaveBeenCalledOnce();
    expect(shikshaMitraToast.error).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Attendance could not be loaded. Unavailable' })
    );
    expect(screen.queryByText(/Attendance could not be loaded/)).not.toBeInTheDocument();
    expect(screen.queryByText(/No students match/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
    const recovery = renderAttendanceErrorRecovery();
    fireEvent.click(recovery.getByRole('button', { name: 'Retry' }));
    expect(mocks.refetch).toHaveBeenCalledOnce();
  });
});
