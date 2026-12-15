import type { ComponentProps } from 'react';
import type { ICustomizableTableProps } from 'src/components/customizabaleTable/types';

import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { shikshaMitraToast } from 'src/components/toast';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import CustomizableTable from 'src/components/customizabaleTable';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import StudentSetupTable from './student-setup-table';
import { studentOnboardingTestData } from './student-onboarding-test-fixtures';

import type { StudentSetupView } from './student-setup-view';
import type { StudentOnboardingItem, OnboardingChecklistItem } from './student-onboarding-model';

vi.mock('../../components/student-photo-avatar', () => ({
  default: () => <span aria-hidden />,
}));

const placements = vi.hoisted(() => ({
  query: vi.fn(),
  refetch: vi.fn(),
  isFetching: false,
  isError: false,
  options: [
    {
      id: 'division-a',
      name: 'A',
      capacity: 30,
      activeEnrollments: 28,
      liveReservations: 0,
      availableSeats: 2,
      isFull: false,
    },
    {
      id: 'division-b',
      name: 'B',
      capacity: 30,
      activeEnrollments: 0,
      liveReservations: 0,
      availableSeats: 30,
      isFull: false,
    },
    {
      id: 'division-full',
      name: 'Full section',
      capacity: 30,
      activeEnrollments: 30,
      liveReservations: 0,
      availableSeats: 0,
      isFull: true,
    },
    {
      id: 'e0170000-0111-0222-8333-044455556666',
      name: 'Current division',
      capacity: 30,
      activeEnrollments: 28,
      liveReservations: 0,
      availableSeats: 2,
      isFull: false,
    },
  ],
}));

vi.mock('src/redux/student/onboarding/student-onboarding-api', () => ({
  useGetStudentOnboardingPlacementOptionsQuery: (caseId: string, options: unknown) => {
    placements.query(caseId, options);
    return {
      currentData: placements.options,
      isFetching: placements.isFetching,
      isError: placements.isError,
      refetch: placements.refetch,
    };
  },
}));

vi.mock('src/components/iconify', () => ({
  Iconify: ({ icon }: { icon: string }) => <span data-icon={icon} />,
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: {
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    success: vi.fn(),
    dismiss: vi.fn(),
  },
}));
vi.mock('react-redux', () => ({
  useDispatch: () => vi.fn(),
  useSelector: (select: (state: unknown) => unknown) =>
    select({ confirmPopup: { isChanges: false } }),
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: vi.fn(
    ({
      columns,
      data,
      tableTitle,
      errorContent,
      noDataText,
      rowProps,
    }: ICustomizableTableProps) => (
      <table aria-label={String(tableTitle)}>
        <thead>
          <tr>
            {columns
              .filter((column) => !column.defaultHidden)
              .map((column) => (
                <th key={column.id}>{column.renderColumn?.(column) ?? column.label}</th>
              ))}
          </tr>
        </thead>
        <tbody>
          {errorContent ? (
            <tr>
              <td colSpan={columns.length}>{errorContent}</td>
            </tr>
          ) : data.length ? (
            data.map((row, index) => (
              <tr key={String(row.id)} {...rowProps?.(row, index)}>
                {columns
                  .filter((column) => !column.defaultHidden)
                  .map((column) => (
                    <td key={column.id}>
                      {column.render?.(row[column.id], row) ?? String(row[column.id] ?? '')}
                    </td>
                  ))}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={columns.length}>{noDataText}</td>
            </tr>
          )}
        </tbody>
      </table>
    )
  ),
}));

const theme = createTheme(defaultSettings);
const student = {
  ...studentOnboardingTestData[0],
  id: 'case-1',
  source: 'onboarding-case' as const,
  backendStatus: 1 as const,
};
const views: StudentSetupView[] = [
  'readiness',
  'gr-number',
  'roll-number',
  'division',
  'fees',
  'credentials',
];

const props = (view: StudentSetupView = 'readiness'): ComponentProps<typeof StudentSetupTable> => ({
  rows: [student],
  isLoading: false,
  isError: false,
  onRetry: vi.fn(),
  view,
  tableId: `student-setup-${view}-test`,
  tableTitle: 'Student Setup',
  noDataText: 'No students match the selected filters.',
  onOpen: vi.fn(),
  onOpenTask: vi.fn(),
  selectedStudentIds: [],
  onToggleSelection: vi.fn(),
  allStudentsSelected: false,
  someStudentsSelected: false,
  onToggleAll: vi.fn(),
  totalCount: 1,
  page: 1,
  rowsPerPage: 10,
  searchTerm: '',
  onPaginationChange: vi.fn(),
  onSearchChange: vi.fn(),
  columnFilters: [],
  onColumnFilterChange: vi.fn(),
  sorts: [],
  onSortChange: vi.fn(),
  placementOptions: [],
  isServerBacked: true,
});

const tableElement = (input: ComponentProps<typeof StudentSetupTable>) => (
  <ThemeProvider theme={theme}>
    <StudentSetupTable {...input} />
  </ThemeProvider>
);

const pendingCheck = (key: string, label = key): OnboardingChecklistItem => ({
  key,
  label,
  detail: '',
  status: 'pending',
  blocking: true,
  owner: 'Student onboarding',
});

describe('Student Setup table task interactions', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
    placements.isFetching = false;
    placements.isError = false;
  });

  it('gives the mobile table a practical height while preserving the desktop flex chain', () => {
    render(tableElement(props('readiness')));
    const tableProps = vi.mocked(CustomizableTable).mock.lastCall?.[0];

    expect(tableProps?.wrapperProps?.sx).toEqual({
      minWidth: 0,
      minHeight: { xs: 360, md: 0 },
      flex: 1,
    });
    expect(tableProps?.tableContainerProps?.sx).toEqual({
      minWidth: 0,
      minHeight: 0,
      height: 1,
    });
  });

  it.each(views)('does not show selection by default in %s', (view) => {
    render(tableElement(props(view)));
    expect(screen.queryByRole('checkbox', { name: /^Select/ })).not.toBeInTheDocument();
    expect(
      screen.getAllByRole('button', {
        name:
          view === 'readiness'
            ? `Review documents for ${student.studentName}`
            : `Review ${student.studentName}`,
      })
    ).toHaveLength(1);
  });

  it.each(views)('uses the concise Export label without changing %s export scope', (view) => {
    render(tableElement(props(view)));
    expect(vi.mocked(CustomizableTable).mock.lastCall?.[0]).toMatchObject({
      exportLabel: 'Export',
    });
    expect(vi.mocked(CustomizableTable).mock.lastCall?.[0].exportScope ?? 'loaded').toBe('loaded');
  });

  it.each(views)('shows the saved GR number under Student in %s', (view) => {
    render(tableElement({ ...props(view), rows: [{ ...student, grNo: 'GR-2026-101' }] }));
    const studentCell = screen.getByText(student.studentName).closest('td');
    expect(studentCell).toHaveTextContent('GR-2026-101');
    expect(studentCell).not.toHaveTextContent('GR no.');
    expect(studentCell).not.toHaveTextContent(student.applicationNumber);
  });

  it.each([true, false])(
    'shows the Division prerequisite in the Roll Number cell (can edit: %s)',
    (editable) => {
      const onAssignDivision = vi.fn();
      render(
        tableElement({
          ...props('roll-number'),
          rows: [{ ...student, divisionId: undefined, rollNo: undefined }],
          onAssignDivision: editable ? onAssignDivision : undefined,
        })
      );
      const cell = screen.getByText('Assign division first').closest('td');
      const rollColumn = screen
        .getAllByRole('columnheader')
        .findIndex((header) => header.textContent === 'Roll number');
      expect(cell?.cellIndex).toBe(rollColumn);
      const button = within(cell!).queryByRole('button', { name: 'Assign division first' });
      if (editable) {
        fireEvent.click(button!);
        expect(onAssignDivision).toHaveBeenCalledWith(student.id);
      } else {
        expect(button).not.toBeInTheDocument();
      }
    }
  );

  it('displays 0 for an assigned Division without turning it into an assigned Roll number', () => {
    render(tableElement({ ...props('roll-number'), rows: [{ ...student, rollNo: undefined }] }));
    const tableProps = vi.mocked(CustomizableTable).mock.lastCall?.[0];
    expect(tableProps?.data[0]).toMatchObject({ rollNumberTask: 0 });
    expect(tableProps?.data[0].rollNo).toBeUndefined();
    expect(screen.getByText('0')).toBeVisible();
  });

  it('keeps an assigned Roll number unchanged', () => {
    render(tableElement({ ...props('roll-number'), rows: [{ ...student, rollNo: 1 }] }));
    const tableProps = vi.mocked(CustomizableTable).mock.lastCall?.[0];
    expect(tableProps?.data[0]).toMatchObject({ rollNumberTask: 1, rollNo: 1 });
    expect(screen.getByText('1')).toBeVisible();
  });

  it('shows enrollment and onboarding status separately by default', () => {
    render(tableElement(props()));
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Student',
      'Class & Division',
      'Pending work',
      'Enrollment status',
      'Setup status',
      'Action',
    ]);
    expect(screen.queryByText(student.applicationNumber)).not.toBeInTheDocument();
    expect(screen.getByText('Documents need checking')).toBeVisible();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

    const tableProps = vi.mocked(CustomizableTable).mock.lastCall?.[0];
    expect(
      tableProps?.columns.filter((column) => column.defaultHidden).map((column) => column.id)
    ).toEqual(['admissionRoute', 'identifiers', 'accounts']);
    expect(tableProps?.columns.find((column) => column.id === 'ownerName')).toBeUndefined();
    expect(tableProps?.columns.find((column) => column.id === 'pendingWork')).toMatchObject({
      isFilter: false,
      isSort: false,
    });
    expect(tableProps?.columns.find((column) => column.id === 'actions')).toMatchObject({
      sticky: true,
      stickyPosition: 'right',
      isFilter: false,
      isSort: false,
      excludeFromExport: true,
    });
    expect(tableProps?.columns.find((column) => column.id === 'statusLabel')).toMatchObject({
      sticky: true,
      stickyPosition: 'right',
      filterType: 'enum',
    });
    expect(
      tableProps?.columns.find((column) => column.id === 'enrollmentStatusLabel')
    ).toMatchObject({
      isFilter: false,
      isSort: false,
    });
  });

  it('shows an active enrollment separately from onboarding that still needs attention', () => {
    render(
      tableElement({
        ...props(),
        rows: [
          {
            ...student,
            studentEnrollmentId: 'enrollment-1',
            status: 'action-required',
            backendStatus: 3,
          },
        ],
      })
    );

    expect(screen.getByText('Active')).toBeVisible();
    expect(screen.getByText('Needs attention')).toBeVisible();
  });

  it.each([
    ['documents', 'Review documents', 'readiness'],
    ['roll_number', 'Assign roll no.', 'roll-number'],
    ['gr_number', 'Assign GR no.', 'gr-number'],
    ['placement', 'Assign division', 'division'],
    ['accounts', 'Open App Login', 'credentials'],
    ['fee_structure', 'Open Fees', 'fees'],
    ['finance_accounts_services', 'Open Fees', 'fees'],
  ] as const)('opens the existing %s task from its labeled action', (key, action, view) => {
    const input = {
      ...props(),
      rows: [{ ...student, divisionId: null, readinessItems: [pendingCheck(key)] }],
    };
    render(tableElement(input));
    fireEvent.click(screen.getByRole('button', { name: `${action} for ${student.studentName}` }));
    expect(input.onOpenTask).toHaveBeenCalledExactlyOnceWith(student.id, view);
    expect(input.onOpen).not.toHaveBeenCalled();
  });

  it('opens the existing review for ready students without activating from the table', () => {
    const input = {
      ...props(),
      rows: [{ ...student, status: 'ready-to-activate' as const, readinessItems: [] }],
    };
    render(tableElement(input));
    expect(screen.getByText('Ready for activation review')).toBeVisible();
    expect(screen.getByText('Ready to activate')).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: `Review & activate for ${student.studentName}` })
    );
    expect(input.onOpen).toHaveBeenCalledExactlyOnceWith(student.id);
    expect(input.onOpenTask).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /^Activate Student$/ })).not.toBeInTheDocument();
  });

  it('does not suggest activation for already enrolled students with a stale ready status', () => {
    const input = {
      ...props(),
      rows: [
        {
          ...student,
          status: 'ready-to-activate' as const,
          studentEnrollmentId: 'enrollment-1',
          readinessItems: [],
        },
      ],
    };
    render(tableElement(input));
    expect(screen.queryByRole('button', { name: /Review & activate/ })).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: `Check completion for ${student.studentName}` })
    );
    expect(input.onOpen).toHaveBeenCalledExactlyOnceWith(student.id);
  });

  it.each([
    ['provisioning', 'Setup in progress', 'Completion check pending', 'Check completion'],
    ['completed', 'Setup complete', 'No pending work', 'View details'],
    ['cancelled', 'Cancelled', 'Setup cancelled', 'View details'],
  ] as const)(
    'keeps %s separate from other lifecycle states',
    (status, label, pendingText, action) => {
      const input = { ...props(), rows: [{ ...student, status, readinessItems: [] }] };
      render(tableElement(input));
      expect(screen.getByText(label)).toBeVisible();
      expect(screen.getByText(pendingText)).toBeVisible();
      fireEvent.click(screen.getByRole('button', { name: `${action} for ${student.studentName}` }));
      expect(input.onOpen).toHaveBeenCalledExactlyOnceWith(student.id);
      expect(input.onOpenTask).not.toHaveBeenCalled();
    }
  );

  it('keeps optional app login pending independently from the completed backend lifecycle', () => {
    const input = {
      ...props(),
      rows: [
        {
          ...student,
          status: 'completed' as const,
          studentEnrollmentId: 'enrollment-1',
          credentialsPending: true,
          readinessItems: [],
        },
      ],
    };
    render(tableElement(input));
    expect(screen.getByText('Setup complete')).toBeVisible();
    expect(screen.getByText('App login needs setup')).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: `Open App Login for ${student.studentName}` })
    );
    expect(input.onOpenTask).toHaveBeenCalledExactlyOnceWith(student.id, 'credentials');
    expect(input.onOpen).not.toHaveBeenCalled();
  });

  it('keeps cancelled cases in the review action and preserves access to historical checks', () => {
    const input = { ...props(), rows: [{ ...student, status: 'cancelled' as const }] };
    render(tableElement(input));
    const actionCell = screen.getAllByRole('row')[1].lastElementChild as HTMLElement;
    expect(within(actionCell).getAllByRole('button')).toHaveLength(1);
    fireEvent.click(
      within(actionCell).getByRole('button', { name: `View details for ${student.studentName}` })
    );
    expect(input.onOpen).toHaveBeenCalledExactlyOnceWith(student.id);
    expect(input.onOpenTask).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole('button', { name: `Documents need checking for ${student.studentName}` })
    );
    expect(input.onOpenTask).toHaveBeenCalledExactlyOnceWith(student.id, 'readiness');
  });

  it('shows additional pending work without hover and keeps each task reachable', () => {
    const input = {
      ...props(),
      rows: [
        {
          ...student,
          readinessItems: [
            pendingCheck('documents'),
            pendingCheck('roll_number'),
            pendingCheck('accounts'),
          ],
        },
      ],
    };
    render(tableElement(input));
    expect(
      screen.getByRole('button', { name: `Documents need checking for ${student.studentName}` })
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: `Roll no. not assigned for ${student.studentName}` })
    ).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: `Show all pending work for ${student.studentName}` })
    );
    fireEvent.click(
      screen.getByRole('button', { name: `Roll no. not assigned for ${student.studentName}` })
    );
    expect(input.onOpenTask).toHaveBeenCalledExactlyOnceWith(student.id, 'roll-number');
    expect(
      screen.getByRole('button', { name: `App login needs setup for ${student.studentName}` })
    ).toBeVisible();
  });

  it('locks next-action and pending-task navigation during a blocking operation', () => {
    const input = { ...props(), assignmentBusy: true };
    render(tableElement(input));
    const action = screen.getByRole('button', {
      name: `Review documents for ${student.studentName}`,
    });
    const task = screen.getByRole('button', {
      name: `Documents need checking for ${student.studentName}`,
    });
    expect(action).toBeDisabled();
    expect(task).toBeDisabled();
    fireEvent.click(action);
    fireEvent.click(task);
    expect(input.onOpen).not.toHaveBeenCalled();
    expect(input.onOpenTask).not.toHaveBeenCalled();
  });

  it('keeps readable status filters consistent with their rows and server callbacks', () => {
    const statuses: StudentOnboardingItem['status'][] = [
      'to-prepare',
      'awaiting-approval',
      'ready-to-activate',
      'action-required',
      'completed',
      'cancelled',
      'provisioning',
    ];
    const labels = [
      'Setup in progress',
      'Setup in progress',
      'Ready to activate',
      'Needs attention',
      'Setup complete',
      'Cancelled',
      'Setup in progress',
    ];
    const input = {
      ...props(),
      rows: statuses.map((status, index) => ({
        ...student,
        id: `case-${index}`,
        status,
        readinessItems: [],
      })),
      totalCount: 107,
      page: 3,
      searchTerm: 'Aanya',
      isLoading: true,
    };
    render(tableElement(input));
    const tableProps = vi.mocked(CustomizableTable).mock.lastCall?.[0];
    expect(tableProps?.columns.find((column) => column.id === 'statusLabel')?.enumOptions).toEqual(
      [
        'Setup in progress',
        'Needs attention',
        'Ready to activate',
        'Setup complete',
        'Cancelled',
      ].map((label) => ({ label, value: label }))
    );
    expect(tableProps?.data.map((row) => row.statusLabel)).toEqual(labels);
    expect(tableProps).toMatchObject({
      isLoading: true,
      serverSide: true,
      serverSidePagination: true,
      serverSideSearch: true,
      serverSideFilter: true,
      serverSideSort: true,
      totalCount: 107,
      page: 2,
      rowsPerPage: 10,
      searchTerm: 'Aanya',
      onServerPagination: input.onPaginationChange,
      onServerSearch: input.onSearchChange,
      onServerFilter: input.onColumnFilterChange,
    });
    const nextSorts = [{ column: 'statusLabel', direction: 'asc' as const }];
    tableProps?.onServerSort?.('statusLabel', nextSorts);
    expect(input.onSortChange).toHaveBeenCalledExactlyOnceWith(nextSorts);
  });

  it('opts Division into selection and disables ineligible or busy rows', () => {
    const input = props('division');
    input.showSelection = true;
    input.rows = [
      student,
      {
        ...student,
        id: 'active-1',
        studentName: 'Active Student',
        studentEnrollmentId: 'enrollment-1',
      },
      { ...student, id: 'completed-1', studentName: 'Completed Student', backendStatus: 4 },
      { ...student, id: 'cancelled-1', studentName: 'Cancelled Student', backendStatus: 5 },
      { ...student, id: 'provisioning-1', studentName: 'Provisioning Student', backendStatus: 6 },
    ];
    const { rerender } = render(tableElement(input));
    fireEvent.click(screen.getByRole('checkbox', { name: `Select ${student.studentName}` }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select all visible students' }));
    expect(input.onToggleSelection).toHaveBeenCalledWith(student.id);
    expect(input.onToggleAll).toHaveBeenCalledOnce();
    ['Active Student', 'Completed Student', 'Cancelled Student', 'Provisioning Student'].forEach(
      (name) => {
        expect(screen.getByRole('checkbox', { name: `Select ${name}` })).toBeDisabled();
      }
    );
    expect(input.onOpen).not.toHaveBeenCalled();

    rerender(tableElement({ ...input, assignmentBusy: true }));
    screen.getAllByRole('checkbox', { name: /^Select/ }).forEach((checkbox) => {
      expect(checkbox).toBeDisabled();
    });
  });

  it.each(['gr-number', 'roll-number', 'division'] as const)(
    'has no Actions column in %s and opens a record through its name',
    (view) => {
      const input = props(view);
      render(tableElement(input));
      expect(screen.queryByRole('columnheader', { name: 'Actions' })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: `Review ${student.studentName}` }));
      expect(input.onOpen).toHaveBeenCalledWith(student.id);
    }
  );

  it.each([
    ['gr-number', 'GR number', 'GR-2026-00991'],
    ['roll-number', 'Roll number', '17'],
  ] as const)('edits %s in the table and preserves blur validation', (view, label, value) => {
    const input = {
      ...props(view),
      manualEditing: true,
      editableIds: [student.id],
      manualValues: { [student.id]: value },
      onManualChange: vi.fn(),
      onManualBlur: vi.fn(),
    };
    render(tableElement(input));
    const field = screen.getByRole('textbox', { name: `${label} for ${student.studentName}` });
    expect(field).toHaveValue(value);
    fireEvent.change(field, { target: { value: '19' } });
    fireEvent.blur(field);
    expect(input.onManualChange).toHaveBeenCalledWith(student.id, '19');
    expect(input.onManualBlur).toHaveBeenCalledWith(student.id);
  });

  it('edits Division from live case choices, including empty divisions, and disables full divisions', async () => {
    const user = userEvent.setup();
    const input = {
      ...props('division'),
      manualEditing: true,
      editableIds: [student.id],
      manualValues: { [student.id]: 'division-a' },
      onManualChange: vi.fn(),
      onManualBlur: vi.fn(),
    };
    render(tableElement(input));
    await user.click(screen.getByRole('combobox', { name: 'Division' }));
    expect(placements.query).toHaveBeenCalledWith(student.id, {
      skip: false,
      refetchOnMountOrArgChange: true,
    });
    expect(screen.getByRole('option', { name: /Full section/ })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    await user.click(screen.getByRole('option', { name: 'B' }));
    expect(input.onManualChange).toHaveBeenCalledWith(student.id, 'division-b');
    await user.tab();
    expect(input.onManualBlur).toHaveBeenCalledWith(student.id);
  });

  it('allows an already assigned student to change division directly using scoped choices', async () => {
    const user = userEvent.setup();
    const onManualChange = vi.fn();
    render(
      tableElement({
        ...props('division'),
        rows: [{ ...student, divisionId: 'division-a' }],
        divisionEditorIds: [student.id],
        divisionChoices: [
          { id: 'division-a', name: 'A' },
          { id: 'division-b', name: 'B' },
        ],
        onManualChange,
      })
    );

    const division = screen.getByRole('combobox', { name: 'Division' });
    expect(division).toHaveTextContent('A');
    expect(placements.query).toHaveBeenCalledWith(
      student.id,
      expect.objectContaining({ skip: true })
    );
    await user.click(division);
    await user.click(screen.getByRole('option', { name: 'B' }));
    expect(onManualChange).toHaveBeenCalledWith(student.id, 'division-b');
  });

  it.each([true, false])('uses the division drawer action for an authorized enrolled row (%s)', (authorized) => {
    const onChangeEnrolledDivision = vi.fn();
    render(
      tableElement({
        ...props('division'),
        rows: [
          {
            ...student,
            backendStatus: 4,
            studentId: 'enrolled-student',
            studentEnrollmentId: 'enrollment-1',
            divisionId: 'division-a',
          },
        ],
        onChangeEnrolledDivision: authorized ? onChangeEnrolledDivision : undefined,
      })
    );

    expect(screen.queryByRole('combobox', { name: 'Division' })).not.toBeInTheDocument();
    const action = screen.queryByRole('button', { name: /Change division for/ });
    if (authorized) {
      expect(action).toHaveAttribute('aria-haspopup', 'dialog');
      fireEvent.click(action!);
      expect(onChangeEnrolledDivision).toHaveBeenCalledWith('enrolled-student');
    } else {
      expect(action).not.toBeInTheDocument();
    }
  });

  it('mounts only the Division editor without a repeated failure message', () => {
    const divisionId = 'e0170000-0111-0222-8333-044455556666';
    const input = {
      ...props('division'),
      rows: [{ ...student, divisionId, rollNo: 17 }],
      manualEditing: true,
      editableIds: [student.id],
      manualValues: { [student.id]: divisionId },
      assignmentMessages: {
        [student.id]: { status: 'failed' as const, message: 'Division could not be saved.' },
      },
      onManualChange: vi.fn(),
    };
    render(tableElement(input));

    const division = screen.getByRole('combobox', { name: 'Division' });
    expect(division).toHaveTextContent('Current division');
    expect(
      screen.queryByRole('textbox', { name: /Roll number|GR number/ })
    ).not.toBeInTheDocument();
    expect(input.onManualChange).not.toHaveBeenCalled();
    expect(
      screen.queryByText('Division could not be saved.', { exact: false })
    ).not.toBeInTheDocument();
    expect(screen.getByText('Needs attention')).toBeInTheDocument();
  });

  it('locks Division while live choices load and offers Retry in a toast on failure', async () => {
    const input = {
      ...props('division'),
      rows: [{ ...student, divisionId: 'division-a' }],
      manualEditing: true,
      editableIds: [student.id],
    };
    placements.isFetching = true;
    const { rerender } = render(tableElement(input));
    expect(screen.queryByRole('combobox', { name: 'Division' })).not.toBeInTheDocument();
    placements.isFetching = false;
    placements.isError = true;
    rerender(tableElement(input));
    expect(screen.getByRole('combobox', { name: 'Division' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    await waitFor(() =>
      expect(shikshaMitraToast.error).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Could not load available divisions.' })
      )
    );
    expect(screen.queryByText('Could not load available divisions.')).not.toBeInTheDocument();
    const alertProps = vi.mocked(shikshaMitraToast.error).mock.lastCall?.[0].alertProps;
    const action = (typeof alertProps === 'function' ? alertProps('test-toast') : alertProps)
      ?.action;
    render(<ThemeProvider theme={theme}>{action}</ThemeProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Retry divisions' }));
    expect(placements.refetch).toHaveBeenCalledOnce();
  });

  it.each(['gr-number', 'roll-number', 'division'] as const)(
    'locks the %s field and record action during assignment',
    (view) => {
      render(
        tableElement({
          ...props(view),
          manualEditing: true,
          editableIds: [student.id],
          assignmentBusy: true,
        })
      );
      expect(screen.getByRole('button', { name: `Review ${student.studentName}` })).toBeDisabled();
      if (view === 'division') {
        expect(screen.getByRole('combobox', { name: 'Division' })).toHaveAttribute(
          'aria-disabled',
          'true'
        );
      } else {
        const label = view === 'gr-number' ? 'GR number' : 'Roll number';
        expect(
          screen.getByRole('textbox', { name: `${label} for ${student.studentName}` })
        ).toBeDisabled();
      }
    }
  );

  it('keeps the invalid field state without repeated row messages', () => {
    const input = {
      ...props('gr-number'),
      manualEditing: true,
      editableIds: [student.id],
      manualErrors: { [student.id]: 'GR number is required.' },
      assignmentMessages: {
        [student.id]: { status: 'failed' as const, message: 'GR number is already assigned.' },
      },
    };
    const { rerender } = render(tableElement(input));
    expect(
      screen.getByRole('textbox', { name: `GR number for ${student.studentName}` })
    ).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByText('GR number is required.')).not.toBeInTheDocument();
    expect(
      screen.queryByText('GR number is already assigned.', { exact: false })
    ).not.toBeInTheDocument();

    rerender(
      tableElement({
        ...input,
        manualErrors: {},
        assignmentMessages: { [student.id]: { status: 'saved', message: 'GR number saved.' } },
      })
    );
    expect(screen.queryByText('GR number saved.')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('preserves empty-filter recovery and reports list failures through the standard toast', async () => {
    const input = {
      ...props('division'),
      rows: [],
      totalCount: 0,
      onClearWorklistFilters: vi.fn(),
    };
    const { rerender } = render(tableElement(input));
    expect(screen.getByText(input.noDataText)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(input.onClearWorklistFilters).toHaveBeenCalledOnce();

    rerender(tableElement({ ...input, isError: true }));
    await waitFor(() =>
      expect(shikshaMitraToast.error).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'The student setup list could not be loaded. Refresh the page.',
        })
      )
    );
    expect(
      screen.queryByText('The student setup list could not be loaded. Refresh the page.')
    ).not.toBeInTheDocument();
    expect(screen.queryByText(input.noDataText)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
    expect(input.onRetry).not.toHaveBeenCalled();
  });

  it.each(['division', 'gr-number', 'roll-number'] as const)(
    'keeps %s focused on the assignment status',
    (view) => {
      render(tableElement(props(view)));
      const columns = vi.mocked(CustomizableTable).mock.lastCall?.[0].columns ?? [];
      expect(columns.find((column) => column.id === 'ownerName')).toBeUndefined();
      expect(columns.find((column) => column.id === 'statusLabel')).toBeUndefined();
      expect(columns.find((column) => column.id === 'assignmentStatus')).toMatchObject({
        defaultHidden: false,
        sticky: true,
        stickyPosition: 'right',
        isFilter: false,
        isSort: false,
      });
      expect(screen.getAllByRole('columnheader', { name: 'Status' })).toHaveLength(1);
      expect(screen.queryByRole('columnheader', { name: 'Owner' })).not.toBeInTheDocument();
    }
  );

  it.each(['gr-number', 'roll-number'] as const)(
    'keeps %s status tied to the saved value while editing a draft',
    (view) => {
      render(
        tableElement({
          ...props(view),
          manualEditing: true,
          editableIds: [student.id],
          manualValues: { [student.id]: view === 'gr-number' ? 'GR-NEW' : '27' },
        })
      );
      expect(screen.queryByText('Not saved')).not.toBeInTheDocument();
      const row = vi.mocked(CustomizableTable).mock.lastCall?.[0].data[0];
      expect(row?.assignmentStatus).toBe(
        (view === 'gr-number' ? student.grNo : student.rollNo) == null ? 'Not assigned' : 'Assigned'
      );
    }
  );

  it.each(['division', 'gr-number', 'roll-number'] as const)(
    'shows only the three assignment statuses in %s',
    (view) => {
      const unassigned = {
        ...student,
        divisionId: null,
        divisionName: 'Pending',
        grNo: null,
        rollNo: null,
      };
      const assigned = {
        ...student,
        id: 'assigned',
        divisionId: 'division-a',
        divisionName: 'A',
        grNo: 'GR-1',
        rollNo: 1,
        grNumberLocked: true,
        rollNumberLocked: true,
      };
      render(
        tableElement({
          ...props(view),
          rows: [
            unassigned,
            assigned,
            { ...assigned, id: 'failed', grNumberLocked: false, rollNumberLocked: false },
          ],
          assignmentMessages: { failed: { status: 'failed', message: 'Review this assignment.' } },
        })
      );

      const table = vi.mocked(CustomizableTable).mock.lastCall?.[0];
      expect(table?.data.map(({ assignmentStatus }) => assignmentStatus)).toEqual([
        'Not assigned',
        'Assigned',
        'Needs attention',
      ]);
      if (view !== 'division') {
        const number = view === 'gr-number' ? 'GR number' : 'Roll number';
        expect(screen.getByRole('img', { name: `${number} is locked` })).toBeVisible();
      }
    }
  );

  it('shows fee confirmation, pending confirmation, and a failed confirmation', () => {
    render(
      tableElement({
        ...props('fees'),
        rows: [
          { ...student, feeStructureConfirmed: false, readinessItems: [] },
          { ...student, id: 'confirmed', feeStructureConfirmed: true, readinessItems: [] },
          { ...student, id: 'failed', feeStructureConfirmed: false, readinessItems: [] },
        ],
        feeConfirmationErrors: { failed: true },
      })
    );
    const table = vi.mocked(CustomizableTable).mock.lastCall?.[0];
    expect(table?.data.map(({ feesTask }) => feesTask)).toEqual([
      'Not confirmed',
      'Confirmed',
      'Needs attention',
    ]);
    expect(table?.columns.some(({ id }) => id === 'statusLabel')).toBe(false);
  });

  it('shows Finance assignment status for enrolled students regardless of Admission confirmation', () => {
    render(tableElement({
      ...props('fees'),
      rows: [
        { ...student, id: 'first', studentId: 's1', studentEnrollmentId: 'e1', feeStructureConfirmed: false },
        { ...student, id: 'second', studentId: 's2', studentEnrollmentId: 'e2', feeStructureConfirmed: true },
        { ...student, id: 'third', studentId: 's3', studentEnrollmentId: 'e3', feeStructureConfirmed: true },
      ],
      feeAssignments: new Map([['s1', 'Assigned'], ['s2', 'Unassigned']]),
    }));
    expect(vi.mocked(CustomizableTable).mock.lastCall?.[0].data.map(({ feesTask }) => feesTask))
      .toEqual(['Assigned', 'Not assigned', 'Unavailable']);
  });

  it('shows App Login status per recipient and keeps exemptions as plain text', () => {
    render(
      tableElement({
        ...props('credentials'),
        rows: [
          {
            ...student,
            studentAccountStatus: 'ready',
            guardianAccountStatus: 'not-required',
            readinessItems: [],
          },
          {
            ...student,
            id: 'pending',
            studentAccountStatus: 'pending',
            guardianAccountStatus: 'pending',
            readinessItems: [{ ...pendingCheck('guardian-account'), status: 'failed' }],
          },
        ],
      })
    );
    expect(screen.getByText('Not required').tagName).toBe('P');
    ['Ready', 'Pending', 'Needs attention'].forEach((label) =>
      expect(screen.getByText(label)).toBeVisible()
    );
    expect(screen.queryByRole('columnheader', { name: 'Setup status' })).not.toBeInTheDocument();
  });

  it('keeps Division selection fixed while a Manual draft is open', () => {
    render(tableElement({ ...props('division'), showSelection: true, manualEditing: true }));
    screen.getAllByRole('checkbox').forEach((checkbox) => expect(checkbox).toBeDisabled());
  });

  it('does not offer the removed student-scope action for an empty assignment list', () => {
    render(tableElement({ ...props('gr-number'), rows: [], totalCount: 0 }));
    expect(screen.queryByRole('button', { name: 'View all students' })).not.toBeInTheDocument();
  });
});
