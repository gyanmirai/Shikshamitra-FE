import { vi, it, expect, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';

import StudentCertificateWorkspace from './student-certificate-workspace';

const state = vi.hoisted(() => ({
  params: '',
  year: 'year-1',
  canView: true,
  canIssue: true,
  deferNavigation: false,
  nextUrl: '',
  rosterQuery: vi.fn(),
  tableProps: vi.fn(),
  exportHook: vi.fn(),
  exportRoster: vi.fn(),
  selectionQuery: vi.fn(),
  rosterFetching: false,
  rosterError: false,
  selectedError: false,
  refetchRoster: vi.fn(),
  refetchSelected: vi.fn(),
  rosterEmpty: false,
  optionsLoading: false,
  optionsError: false,
  noClasses: false,
  noDivisions: false,
  legacyGrOnly: false,
  masked: false,
  isCurrentAcademicYear: undefined as boolean | undefined,
  student: {
    id: 'ravi',
    studentId: 'ravi',
    firstName: 'Ravi',
    lastName: 'Shah',
    grNumber: 'GR-123',
    academicYearId: 'year-1',
    standardName: 'Class 5',
    divisionName: 'A',
    maskedFields: [],
  },
}));

vi.mock('next/navigation', () => {
  const navigate = (url: string) => {
    state.nextUrl = url;
    if (!state.deferNavigation) state.params = url.split('?')[1] ?? '';
  };
  return {
    usePathname: () => '/student/certificates',
    useSearchParams: () => new URLSearchParams(state.params),
    useRouter: () => ({ push: navigate, replace: navigate }),
  };
});
vi.mock('react-redux', () => ({
  useSelector: (select: any) =>
    select({
      globalState: { currentYear: { id: state.year } },
      auth: {
        permissions: [
          { name: 'Students.Records.Certificates.View', isGranted: state.canView },
          { name: 'Students.Records.Certificates.Add', isGranted: state.canIssue },
        ],
      },
    }),
}));
vi.mock('./use-student-directory-export', () => ({
  useStudentDirectoryExport: (...args: unknown[]) => {
    state.exportHook(...args);
    return state.exportRoster;
  },
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span /> }));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({ heading, action, links }: any) => (
    <header>
      <h1>{heading}</h1>
      {links.map(
        ({ name, href }: any) =>
          href && (
            <a key={name} href={href}>
              {name}
            </a>
          )
      )}
      {action}
    </header>
  ),
}));
vi.mock('src/components/custom-select', () => ({
  default: ({ label, value, options, onChange, disabled, helperText, endAdornment }: any) => (
    <>
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        {value === '' && <option value="" hidden />}
        {options.map((option: any) => (
          <option value={option.id} key={option.id}>
            {option.name}
          </option>
        ))}
      </select>
      {endAdornment}
      {helperText && <span>{helperText}</span>}
    </>
  ),
}));
vi.mock('src/components/adaptive-three-dots-actions', () => ({
  default: ({ actions }: any) =>
    actions.map((action: any) =>
      action.href ? (
        <a
          key={action.id}
          href={action.href}
          aria-label={action.ariaLabel ?? action.label}
          title={action.label}
          data-icon={action.icon}
        >
          <span aria-hidden />
        </a>
      ) : (
        <button
          key={action.id}
          aria-label={action.ariaLabel ?? action.label}
          title={action.label}
          data-icon={action.icon}
          type="button"
          disabled={action.disabled}
          onClick={action.onClick}
        >
          <span aria-hidden />
        </button>
      )
    ),
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: (props: any) => {
    state.tableProps(props);
    const {
      data,
      columns,
      isLoading,
      isSearch,
      searchTerm,
      searchFieldProps,
      onServerSearch,
      noDataText,
      emptyAction,
      errorContent,
      filters,
      onServerPagination,
    } = props;
    return (
      <section aria-label="Student roster">
        {isSearch && (
          <input
            {...searchFieldProps.inputProps}
            value={searchTerm}
            onChange={(event) => onServerSearch(event.target.value)}
          />
        )}
        <button onClick={() => onServerPagination(2, 25)} type="button">
          Next page
        </button>
        {errorContent ||
          (isLoading ? (
            <div>Loading students</div>
          ) : data.length ? (
            data.map((row: any) => (
              <div key={row.studentId}>
                {columns.map((column: any) => (
                  <div key={column.id}>
                    {column.render ? column.render(row[column.id] ?? '-', row) : row[column.id]}
                  </div>
                ))}
              </div>
            ))
          ) : searchTerm || filters.length ? (
            <span>No results found</span>
          ) : (
            <>
              {noDataText}
              {emptyAction}
            </>
          ))}
      </section>
    );
  },
}));
vi.mock('src/components/student-feedback', () => ({
  StudentFeedback: ({ role, presentation, children, action }: any) => (
    <div role={role ?? (presentation === 'toast' ? 'alert' : 'status')}>
      {children}
      {action}
    </div>
  ),
}));
vi.mock('./components/certificate-history-table', () => ({
  default: ({ studentId }: any) => <div>History for {studentId}</div>,
}));
vi.mock('./components/certificate-generation-drawer', () => ({
  default: ({ students }: any) => (
    <div role="dialog" aria-label="Generate Certificate">
      Generating for {students[0].firstName}
    </div>
  ),
}));
vi.mock('src/redux/student/records/student-records-api', () => ({
  useGetStudentRecordsDirectoryOptionsQuery: (_input: any, { skip }: any = {}) => ({
    currentData:
      skip || state.optionsLoading || state.optionsError
        ? undefined
        : {
            boards: [
              { id: 'board-1', name: 'CBSE' },
              { id: 'board-2', name: 'State board' },
            ],
            mediums: [
              { id: 'medium-1', name: 'English', parentId: 'board-1' },
              { id: 'medium-2', name: 'Gujarati', parentId: 'board-2' },
            ],
            standards: state.noClasses
              ? []
              : [{ id: 'class-5', name: 'Class 5', parentId: 'medium-1' }],
            divisions: state.noDivisions
              ? []
              : [{ id: 'division-a', name: 'A', parentId: 'class-5' }],
          },
    isLoading: state.optionsLoading,
    isError: state.optionsError,
    refetch: vi.fn(),
  }),
  useGetStudentRecordsDirectoryQuery: (input: any, options: any) => {
    const isLookup = Object.hasOwn(input, 'studentId');
    (isLookup ? state.selectionQuery : state.rosterQuery)(input, options);
    const scopedStudent = {
      ...state.student,
      isCurrentAcademicYear: state.isCurrentAcademicYear,
      ...(state.legacyGrOnly ? { grNumber: null, grNo: 42 } : {}),
    };
    const student = state.masked
      ? {
          ...scopedStudent,
          firstName: undefined,
          lastName: undefined,
          grNumber: undefined,
          maskedFields: ['Identity'],
        }
      : scopedStudent;
    return {
      currentData:
        options.skip || (!isLookup && state.rosterFetching)
          ? undefined
          : {
              items: (isLookup ? input.studentId === student.studentId : !state.rosterEmpty)
                ? [student]
                : [],
              totalCount: 1,
            },
      isFetching: !isLookup && state.rosterFetching,
      isError: isLookup ? state.selectedError : state.rosterError,
      refetch: isLookup ? state.refetchSelected : state.refetchRoster,
    };
  },
}));

beforeEach(() => {
  state.params = '';
  state.year = 'year-1';
  state.canView = true;
  state.canIssue = true;
  state.deferNavigation = false;
  state.nextUrl = '';
  state.rosterFetching = false;
  state.rosterError = false;
  state.selectedError = false;
  state.refetchRoster.mockClear();
  state.refetchSelected.mockClear();
  state.rosterEmpty = false;
  state.optionsLoading = false;
  state.optionsError = false;
  state.noClasses = false;
  state.noDivisions = false;
  state.legacyGrOnly = false;
  state.masked = false;
  state.isCurrentAcademicYear = undefined;
  state.rosterQuery.mockClear();
  state.tableProps.mockClear();
  state.exportHook.mockClear();
  state.selectionQuery.mockClear();
});

it('shows table search, dependent academic filters and icon-only student actions', () => {
  render(<StudentCertificateWorkspace />);
  expect(screen.queryByRole('link', { name: 'Student Records' })).not.toBeInTheDocument();
  expect(state.tableProps.mock.lastCall?.[0].columns[0]).toMatchObject({
    id: 'name',
    rowHeader: true,
    sticky: true,
    stickyPosition: 'left',
  });
  expect(
    within(screen.getByRole('region', { name: 'Student roster' })).getByRole('textbox', {
      name: 'Search certificate students',
    })
  ).toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Board' })).toHaveValue('board-1');
  expect(screen.getByRole('combobox', { name: 'Medium' })).toHaveValue('medium-1');
  expect(screen.getByRole('combobox', { name: 'Class' })).toHaveValue('class-5');
  expect(screen.getByRole('combobox', { name: 'Division' })).toHaveValue('division-a');
  expect(state.rosterQuery).toHaveBeenLastCalledWith(
    expect.objectContaining({ standardId: 'class-5', divisionId: 'division-a' }),
    { skip: false }
  );
  expect(screen.getByText('Ravi Shah')).toBeInTheDocument();
  expect(screen.getByText('Class 5 / A')).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Generate certificate for Ravi Shah' })
  ).toHaveTextContent('');
  expect(
    screen.getByRole('button', { name: 'Generate certificate for Ravi Shah' })
  ).toHaveAttribute('title', 'Generate certificate');
  expect(
    screen.getByRole('button', { name: 'Generate certificate for Ravi Shah' })
  ).toHaveAttribute('data-icon', 'mdi:certificate-outline');
  expect(
    screen.getByRole('link', { name: 'View certificate history for Ravi Shah' })
  ).toHaveTextContent('');
  expect(
    screen.getByRole('link', { name: 'View certificate history for Ravi Shah' })
  ).toHaveAttribute('title', 'View certificate history');
  expect(
    screen.getByRole('link', { name: 'View certificate history for Ravi Shah' })
  ).toHaveAttribute('data-icon', 'mdi:history');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByText(/History for/)).not.toBeInTheDocument();
});

it('lists only configured classes and divisions and clears each filter independently', () => {
  state.params = 'class=class-5&division=division-a&search=Ravi&page=2';
  const view = render(<StudentCertificateWorkspace />);
  const classSelect = screen.getByRole('combobox', { name: 'Class' });
  const divisionSelect = screen.getByRole('combobox', { name: 'Division' });
  expect(
    within(classSelect)
      .getAllByRole('option')
      .map((option) => option.textContent)
  ).toEqual(['Class 5']);
  expect(
    within(divisionSelect)
      .getAllByRole('option')
      .map((option) => option.textContent)
  ).toEqual(['A']);

  fireEvent.click(screen.getByRole('button', { name: 'Clear division filter' }));
  view.rerender(<StudentCertificateWorkspace />);
  expect(state.rosterQuery).toHaveBeenLastCalledWith(
    expect.objectContaining({
      standardId: 'class-5',
      divisionId: undefined,
      search: 'Ravi',
      skipCount: 0,
    }),
    { skip: false }
  );

  fireEvent.change(divisionSelect, { target: { value: 'division-a' } });
  view.rerender(<StudentCertificateWorkspace />);
  expect(new URLSearchParams(state.params).get('division')).toBe('division-a');
  fireEvent.click(screen.getByRole('button', { name: 'Clear class filter' }));
  view.rerender(<StudentCertificateWorkspace />);
  expect(state.rosterQuery).toHaveBeenLastCalledWith(
    expect.objectContaining({
      standardId: undefined,
      divisionId: undefined,
      search: 'Ravi',
      skipCount: 0,
    }),
    { skip: false }
  );
  expect(divisionSelect).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Division filter help' })).toBeEnabled();
});

it('exports the entire matching certificate roster with the shared Columns and Export tools', () => {
  state.params = 'search=Ravi&page=2&sort=name%20desc';
  render(<StudentCertificateWorkspace />);
  const [query] = state.rosterQuery.mock.lastCall!;
  expect(state.exportHook).toHaveBeenLastCalledWith(
    query,
    expect.any(Array),
    'Certificate student roster'
  );
  expect(state.tableProps.mock.lastCall?.[0]).toMatchObject({
    showColumns: true,
    showExport: true,
    exportScope: 'all',
    onExport: state.exportRoster,
  });
});

it('shows a saved legacy GR and the standard placeholder for a missing roll number', () => {
  state.legacyGrOnly = true;
  render(<StudentCertificateWorkspace />);
  expect(screen.getByText('42')).toBeVisible();
  expect(screen.getByText('—')).toBeVisible();
});

it('uses the server-backed Class / Division column filter and preserves criteria during academic recovery', () => {
  const criteria = [{ column: 'classDivision', operator: 'contains', value: 'Class 5' }];
  const params = new URLSearchParams({
    class: 'removed-class',
    search: 'Ravi',
    page: '2',
    columnFilters: JSON.stringify(criteria),
  });
  state.params = params.toString();
  const view = render(<StudentCertificateWorkspace />);
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  view.rerender(<StudentCertificateWorkspace />);
  expect(state.rosterQuery).toHaveBeenLastCalledWith(
    expect.objectContaining({
      standardId: undefined,
      search: 'Ravi',
      skipCount: 0,
      columnFilters: criteria,
    }),
    { skip: false }
  );
  expect(state.tableProps.mock.lastCall?.[0].columns).toContainEqual(
    expect.objectContaining({ id: 'classDivision', isFilter: true, filterType: 'string' })
  );
});

it('offers first-page recovery before the general filtered empty state', () => {
  state.params = 'class=class-5&search=Ravi&page=3';
  state.rosterEmpty = true;
  const view = render(<StudentCertificateWorkspace />);
  fireEvent.click(screen.getByRole('button', { name: 'First page' }));
  view.rerender(<StudentCertificateWorkspace />);
  expect(state.rosterQuery).toHaveBeenLastCalledWith(
    expect.objectContaining({ standardId: 'class-5', search: 'Ravi', skipCount: 0 }),
    { skip: false }
  );
});

it('explains unavailable class and division options', () => {
  state.noClasses = true;
  const view = render(<StudentCertificateWorkspace />);
  expect(screen.getByText('No classes are configured for this medium.')).toBeVisible();
  expect(screen.getByRole('combobox', { name: 'Class' })).toBeDisabled();
  state.noClasses = false;
  state.noDivisions = true;
  state.params = 'class=class-5';
  view.rerender(<StudentCertificateWorkspace />);
  expect(screen.getByText('No divisions are configured for this class.')).toBeVisible();
  expect(screen.getByRole('combobox', { name: 'Division' })).toBeDisabled();
});

it('searches within the selected academic scope and returns to the first page', () => {
  state.params = 'board=board-1&medium=medium-1&class=class-5&division=division-a&page=2';
  const view = render(<StudentCertificateWorkspace />);
  const search = screen.getByRole('textbox', { name: 'Search certificate students' });

  fireEvent.change(search, { target: { value: 'Ravi Shah' } });
  view.rerender(<StudentCertificateWorkspace />);
  const academicScope = {
    boardId: 'board-1',
    mediumId: 'medium-1',
    standardId: 'class-5',
    divisionId: 'division-a',
  };
  expect(state.rosterQuery).toHaveBeenLastCalledWith(
    expect.objectContaining({ ...academicScope, search: 'Ravi Shah', skipCount: 0 }),
    { skip: false }
  );
  const history = screen.getByRole('link', { name: 'View certificate history for Ravi Shah' });
  expect(new URLSearchParams(history.getAttribute('href')?.split('?')[1]).get('search')).toBe(
    'Ravi Shah'
  );

  fireEvent.change(search, { target: { value: '' } });
  view.rerender(<StudentCertificateWorkspace />);
  expect(new URLSearchParams(state.params).has('search')).toBe(false);
  expect(state.rosterQuery).toHaveBeenLastCalledWith(
    expect.objectContaining({ ...academicScope, search: undefined, skipCount: 0 }),
    { skip: false }
  );
});

it('scopes and pages the roster on the server and clears descendants when board changes', () => {
  state.params = 'board=board-1&medium=medium-1&class=class-5&division=division-a&page=2';
  const view = render(<StudentCertificateWorkspace />);
  expect(state.rosterQuery).toHaveBeenLastCalledWith(
    expect.objectContaining({
      academicYearId: 'year-1',
      boardId: 'board-1',
      mediumId: 'medium-1',
      standardId: 'class-5',
      divisionId: 'division-a',
      population: 'All',
      includeActiveStudentList: true,
      skipCount: 50,
      maxResultCount: 25,
    }),
    { skip: false }
  );
  fireEvent.change(screen.getByRole('combobox', { name: 'Board' }), {
    target: { value: 'board-2' },
  });
  view.rerender(<StudentCertificateWorkspace />);
  expect(state.params).not.toMatch(/medium=|class=|division=/);
  expect(state.rosterQuery).toHaveBeenLastCalledWith(
    expect.objectContaining({
      boardId: 'board-2',
      mediumId: 'medium-2',
      standardId: undefined,
      divisionId: undefined,
      skipCount: 0,
    }),
    { skip: false }
  );
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
  view.rerender(<StudentCertificateWorkspace />);
  expect(state.rosterQuery).toHaveBeenLastCalledWith(expect.objectContaining({ skipCount: 25 }), {
    skip: false,
  });
});

it('opens generation only for the row whose icon was clicked', () => {
  render(<StudentCertificateWorkspace />);
  fireEvent.click(screen.getByRole('button', { name: 'Generate certificate for Ravi Shah' }));
  expect(screen.getByRole('dialog')).toHaveTextContent('Generating for Ravi');
  expect(screen.queryByText(/History for/)).not.toBeInTheDocument();
});

it('preserves the roster filters when returning from an existing history deep link', () => {
  state.params = 'student=ravi&year=year-1&class=class-5&division=division-a&page=2&type=Bonafide';
  state.deferNavigation = true;
  const view = render(<StudentCertificateWorkspace />);
  expect(screen.getByText('History for ravi')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Back to students' }));
  expect(state.nextUrl).toMatch(/class=class-5&division=division-a&page=2$/);
  state.params = state.nextUrl.split('?')[1];
  view.rerender(<StudentCertificateWorkspace />);
  expect(screen.queryByText('History for ravi')).not.toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Student roster' })).toBeInTheDocument();
});

it('supports view-only history while withholding issuance and clearing selection on year change', () => {
  state.canIssue = false;
  const view = render(<StudentCertificateWorkspace />);
  expect(screen.queryByRole('button', { name: /Generate certificate/ })).not.toBeInTheDocument();
  const link = screen.getByRole('link', { name: 'View certificate history for Ravi Shah' });
  expect(link).toHaveAttribute('href', '/student/certificates?student=ravi&year=year-1');
  expect(screen.queryByText('History for ravi')).not.toBeInTheDocument();
  state.params = link.getAttribute('href')!.split('?')[1];
  view.rerender(<StudentCertificateWorkspace />);
  expect(screen.getByText('History for ravi')).toBeInTheDocument();
  state.year = 'year-2';
  view.rerender(<StudentCertificateWorkspace />);
  expect(screen.queryByText('History for ravi')).not.toBeInTheDocument();
});

it('keeps history available for a historical placement without allowing a new certificate', () => {
  state.params = 'class=class-5&division=division-a&page=2';
  state.isCurrentAcademicYear = false;
  const view = render(<StudentCertificateWorkspace />);
  expect(screen.getByText('Ravi Shah')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Generate certificate/ })).not.toBeInTheDocument();
  const link = screen.getByRole('link', { name: 'View certificate history for Ravi Shah' });
  expect(link).toHaveAttribute(
    'href',
    '/student/certificates?class=class-5&division=division-a&page=2&student=ravi&year=year-1'
  );
  state.params = link.getAttribute('href')!.split('?')[1];
  view.rerender(<StudentCertificateWorkspace />);
  expect(screen.getByText('History for ravi')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Generate certificate/ })).not.toBeInTheDocument();
});

it('blocks roster actions for masked identities and skips requests if the view grant is absent', () => {
  state.masked = true;
  const view = render(<StudentCertificateWorkspace />);
  const roster = screen.getByRole('region', { name: 'Student roster' });
  expect(within(roster).getByText('Restricted identity')).toBeInTheDocument();
  expect(
    within(roster).queryByRole('button', { name: /Generate certificate/ })
  ).not.toBeInTheDocument();
  expect(
    within(roster).queryByRole('link', { name: /View certificate history/ })
  ).not.toBeInTheDocument();
  state.canView = false;
  view.rerender(<StudentCertificateWorkspace />);
  expect(screen.queryByRole('region', { name: 'Student roster' })).not.toBeInTheDocument();
  expect(screen.getByText('You do not have access to certificates.')).toBeInTheDocument();
});

it('withholds rows during loading, invalid scope and request failure', () => {
  state.optionsLoading = true;
  const view = render(<StudentCertificateWorkspace />);
  expect(screen.getByText('Loading students')).toBeInTheDocument();
  expect(state.rosterQuery).toHaveBeenLastCalledWith(expect.anything(), { skip: true });
  state.optionsLoading = false;
  state.params = 'class=stale-class';
  view.rerender(<StudentCertificateWorkspace />);
  expect(screen.getByRole('button', { name: 'Clear filters' })).toBeInTheDocument();
  expect(state.rosterQuery).toHaveBeenLastCalledWith(expect.anything(), { skip: true });
  state.params = '';
  state.rosterError = true;
  view.rerender(<StudentCertificateWorkspace />);
  expect(screen.getByRole('alert')).toHaveTextContent('The student roster could not be loaded.');
  fireEvent.click(screen.getByRole('button', { name: 'Retry students' }));
  expect(state.refetchRoster).toHaveBeenCalledOnce();
  expect(state.tableProps.mock.lastCall?.[0]).toMatchObject({
    paginationMode: 'unknown',
    paginationDisabled: true,
    totalCount: undefined,
  });
  expect(screen.queryByText('Ravi Shah')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Generate certificate/ })).not.toBeInTheDocument();
});

it('keeps selected student history recovery available in the content region', () => {
  state.params = 'student=ravi&year=year-1';
  state.selectedError = true;
  render(<StudentCertificateWorkspace />);
  expect(screen.getByRole('alert')).toHaveTextContent('The selected student could not be loaded.');
  fireEvent.click(screen.getByRole('button', { name: 'Retry student' }));
  expect(state.refetchSelected).toHaveBeenCalledOnce();
  expect(screen.queryByText('History for ravi')).not.toBeInTheDocument();
});
