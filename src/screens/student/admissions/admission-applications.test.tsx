import type { ICustomizableTableProps } from 'src/components/customizabaleTable/types';

import { useEffect } from 'react';
import { Table } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { vi, it, expect, describe, beforeEach } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';
import { TableBody } from 'src/components/customizabaleTable/components/TableBody';

import AdmissionApplicationsScreen from './admission-applications';
import { preloadAdmissionApplication } from './application-detail/preload-admission-application';

vi.mock('./application-detail/preload-admission-application', () => ({
  preloadAdmissionApplication: vi.fn(),
}));

const theme = createTheme(defaultSettings);

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

const state = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  query: vi.fn(),
  refetch: vi.fn(),
  clear: vi.fn(),
  search: '',
  canView: true,
  canStart: false,
  academicYearId: 'year-1' as string | undefined,
  boardId: 'board-1',
  mediumId: 'medium-1',
  tableProps: undefined as ICustomizableTableProps | undefined,
  queryResult: {} as Record<string, unknown>,
}));
vi.mock('react-redux', () => ({
  useDispatch: () => vi.fn(),
  useSelector: () => [
    { name: 'Students.Admissions.Applications.View', isGranted: state.canView },
    { name: 'Students.Admissions.Applications.Add', isGranted: state.canStart },
  ],
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/student/admissions/applications',
  useRouter: () => ({ push: state.push, replace: state.replace }),
  useSearchParams: () => new URLSearchParams(state.search),
}));
vi.mock('next/link', () => ({
  default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a {...props}>{children}</a>
  ),
}));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({ action }: { action?: React.ReactNode }) => (
    <>
      <h1>Applications</h1>
      {action}
    </>
  ),
}));
vi.mock('./admission-direct-registration-dialog', () => ({
  default: ({
    open,
    onClose,
    academicYearId,
  }: {
    open: boolean;
    onClose: () => void;
    academicYearId: string;
  }) =>
    open ? (
      <section aria-label="Special registration" data-year={academicYearId}>
        <button type="button" onClick={onClose}>
          Close registration
        </button>
      </section>
    ) : null,
}));
vi.mock('./admission-query-error', () => ({
  AdmissionQueryError: ({ onRetry }: { onRetry: () => void }) => (
    <div>
      Unable to load applications
      <button type="button" onClick={onRetry}>
        Retry
      </button>
    </div>
  ),
}));
vi.mock('./admission-application-detail', () => ({
  default: ({
    applicationId,
    presentation,
    drawerOpen,
    returnTo,
    onClose,
  }: {
    applicationId: string;
    presentation: string;
    drawerOpen: boolean;
    returnTo: string;
    onClose: () => void;
  }) =>
    drawerOpen && presentation === 'drawer' ? (
      <section role="dialog" aria-label={`Application ${applicationId}`} data-return-to={returnTo}>
        <button type="button" onClick={onClose}>
          Close Application
        </button>
      </section>
    ) : null,
}));
vi.mock('./admission-academic-filters', () => ({
  AdmissionAcademicFilters: ({
    onLoadingChange,
    filterAction,
  }: {
    onLoadingChange?: (value: boolean) => void;
    filterAction?: React.ReactNode;
  }) => {
    useEffect(() => onLoadingChange?.(false), [onLoadingChange]);
    return (
      <div>
        Academic filters
        {filterAction}
      </div>
    );
  },
  useAdmissionAcademicFilters: () => ({
    academicYearId: state.academicYearId,
    boardId: state.boardId,
    mediumId: state.mediumId,
    standardId: '',
    dashboardScope: new URLSearchParams(state.search).has('dashboard'),
    clear: state.clear,
    update: vi.fn(),
  }),
}));
vi.mock('src/redux/student/admissions/admission-applications-api', () => ({
  useGetAdmissionApplicationsQuery: (input: unknown, options: unknown) => {
    state.query(input, options);
    return { ...state.queryResult, refetch: state.refetch };
  },
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: (props: ICustomizableTableProps) => {
    state.tableProps = props;
    return (
      <section aria-label="Applications table">
        <input
          aria-label="Search Applications"
          value={props.searchTerm}
          onChange={(event) => props.onServerSearch?.(event.target.value)}
        />
        <button type="button" onClick={() => props.onServerPagination?.(3, 25)}>
          Page three
        </button>
        <button
          type="button"
          onClick={() =>
            props.onServerSort?.('applicantName', [{ column: 'applicantName', direction: 'desc' }])
          }
        >
          Sort applicant
        </button>
        {props.errorContent ? (
          props.errorContent
        ) : props.data.length ? (
          <ThemeProvider theme={theme}>
            <Table>
              <TableBody
                isLoading={false}
                data={props.data}
                columns={props.columns}
                columnVisibility={Object.fromEntries(props.columns.map(({ id }) => [id, true]))}
                getStickyStyle={() => ({})}
                dense
                onRowClick={props.handleRowClick ?? (() => {})}
                getRowAction={props.getRowAction}
                rowProps={props.rowProps ?? (() => ({}))}
                expandedRows={{}}
                onExpandRow={() => {}}
                tableRef={600}
              />
            </Table>
          </ThemeProvider>
        ) : (
          props.noDataText
        )}
      </section>
    );
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  state.search = 'board=board-1&medium=medium-1&page=2';
  state.canView = true;
  state.canStart = false;
  state.academicYearId = 'year-1';
  state.boardId = 'board-1';
  state.mediumId = 'medium-1';
  state.tableProps = undefined;
  state.queryResult = {
    currentData: {
      totalCount: 500,
      items: [
        {
          id: 'application-1',
          applicantId: 'applicant-1',
          applicationNumber: 'APP-2026-000001',
          applicantName: 'Parth Patel',
          status: 4,
          standardName: 'Class 6',
          contactPhone: '9876543210',
          contactEmail: 'parent@example.test',
        },
      ],
    },
    isLoading: false,
    isFetching: false,
    isError: false,
  };
});

describe('Applications decision workspace', () => {
  it('keeps the row stable and accepts one navigation and preload while opening', async () => {
    let finish!: () => void;
    state.push.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        })
    );
    render(<AdmissionApplicationsScreen />);
    const row = screen.getByRole('row', { name: /Open APP-2026-000001/ });
    const openLink = screen.getByRole('link', { name: 'Parth Patel' });
    act(() => {
      fireEvent.click(row);
      fireEvent.click(openLink);
    });
    fireEvent.click(row);
    fireEvent.click(openLink);
    expect(state.push).toHaveBeenCalledTimes(1);
    expect(preloadAdmissionApplication).toHaveBeenCalledTimes(1);
    expect(preloadAdmissionApplication).toHaveBeenCalledWith(expect.any(Function), 'application-1');
    expect(row).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByRole('status', { name: 'Opening Record' })).not.toBeInTheDocument();
    expect(screen.getByText('APP-2026-000001')).toBeVisible();
    await act(async () => finish());
  });

  it('opens special registration only with the existing Start/Add permission and current academic year', () => {
    state.canStart = true;
    render(<AdmissionApplicationsScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Start Special Registration' }));
    expect(screen.getByLabelText('Special registration')).toHaveAttribute('data-year', 'year-1');
    fireEvent.click(screen.getByRole('button', { name: 'Close registration' }));
    expect(screen.queryByLabelText('Special registration')).not.toBeInTheDocument();
  });
  it('does not expose special-registration entry without Start/Add permission', () => {
    render(<AdmissionApplicationsScreen />);
    expect(
      screen.queryByRole('button', { name: 'Start Special Registration' })
    ).not.toBeInTheDocument();
  });
  it('disables special-registration entry when the academic year is missing', () => {
    state.canStart = true;
    state.academicYearId = undefined;
    render(<AdmissionApplicationsScreen />);
    expect(screen.getByRole('button', { name: 'Start Special Registration' })).toBeDisabled();
  });
  it('requests only the decision phase with correct server paging and counts', () => {
    render(<AdmissionApplicationsScreen />);
    expect(state.query).toHaveBeenCalledWith(
      expect.objectContaining({ decisionWorkspaceOnly: true, maxResultCount: 25, skipCount: 25 }),
      expect.objectContaining({ skip: false })
    );
    expect(state.tableProps).toMatchObject({
      serverSidePagination: true,
      serverSideSearch: true,
      serverSideSort: true,
      totalCount: 500,
      page: 1,
      rowsPerPage: 25,
      exportLabel: 'Export',
    });
    expect(screen.getByRole('heading', { name: 'Applications' })).toBeInTheDocument();
    expect(screen.getByText('Class 6')).toBeInTheDocument();
    expect(screen.getByText('In Review')).toBeInTheDocument();
  });
  it('links only the applicant name and keeps the current drawer and list context in the URL', () => {
    render(<AdmissionApplicationsScreen />);
    const link = screen.getByRole('link', { name: 'Parth Patel' });
    expect(screen.getAllByRole('link')).toEqual([link]);
    expect(screen.getByText('APP-2026-000001')).toBeVisible();
    expect(state.tableProps?.columns.map((column) => column.id)).not.toContain('applicationNumber');
    expect(state.tableProps?.columns.map((column) => column.id)).not.toContain('offeringCode');
    expect(state.tableProps?.columns.map((column) => column.id)).not.toContain('currentStageName');
    const url = new URL(link.getAttribute('href')!, 'https://school.test');
    expect(url.pathname).toBe('/student/admissions/applications');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      board: 'board-1',
      medium: 'medium-1',
      page: '2',
      application: 'application-1',
    });
    fireEvent.click(link, { button: 0 });
    expect(state.push).toHaveBeenCalledWith(link.getAttribute('href'), { scroll: false });
    expect(state.push).toHaveBeenCalledTimes(1);
    expect(preloadAdmissionApplication).toHaveBeenCalledWith(expect.any(Function), 'application-1');
    expect(state.tableProps?.columns.some(({ id }) => id === 'actions')).toBe(false);
  });
  it('opens the same detail and retained list context by clicking a row data cell', () => {
    render(<AdmissionApplicationsScreen />);
    fireEvent.click(screen.getByRole('cell', { name: 'Class 6' }));
    expect(state.push).toHaveBeenCalledWith(
      '/student/admissions/applications?board=board-1&medium=medium-1&page=2&application=application-1',
      { scroll: false }
    );
  });
  it.each(['Enter', ' '])('opens an application from the focused row with %s', (key) => {
    render(<AdmissionApplicationsScreen />);
    const row = screen.getByRole('row', { name: 'Open APP-2026-000001 for Parth Patel' });
    expect(row).toHaveAttribute('tabindex', '0');
    fireEvent.keyDown(row, { key });
    expect(state.push).toHaveBeenCalledOnce();
    expect(state.push.mock.calls[0][0]).toBe(
      screen.getByRole('link', { name: 'Parth Patel' }).getAttribute('href')
    );
  });
  it('allows text selection in the row without opening the application', () => {
    render(<AdmissionApplicationsScreen />);
    const cell = screen.getByRole('cell', { name: 'Class 6' });
    const selection = window.getSelection()!;
    const range = document.createRange();
    range.selectNodeContents(cell);
    selection.addRange(range);
    fireEvent.click(cell);
    expect(state.push).not.toHaveBeenCalled();
    selection.removeAllRanges();
    fireEvent.click(cell);
    expect(state.push).toHaveBeenCalledOnce();
  });
  it.each([
    { ctrlKey: true },
    { metaKey: true },
    { shiftKey: true },
    { altKey: true },
    { button: 1 },
  ])('preserves native modified navigation %s', (modifier) => {
    render(<AdmissionApplicationsScreen />);
    expect(fireEvent.click(screen.getByRole('link', { name: 'Parth Patel' }), modifier)).toBe(true);
    expect(state.push).not.toHaveBeenCalled();
  });
  it('removes old invisible filters without applying them to the request', () => {
    state.search += '&counsellor=owner-1&status=4&stage=review';
    render(<AdmissionApplicationsScreen />);
    const [input] = state.query.mock.calls[0];
    expect(input).not.toHaveProperty('assignedCounsellorId');
    expect(input.status).toBe(4);
    expect(input).not.toHaveProperty('currentStageSearch');
    expect(state.replace).toHaveBeenCalledWith(
      '/student/admissions/applications?board=board-1&medium=medium-1&page=2&status=4',
      { scroll: false }
    );
  });
  it('resets page for search and sorting while pagination preserves the search', () => {
    state.search += '&search=Riya';
    render(<AdmissionApplicationsScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Page three' }));
    expect(state.replace).toHaveBeenLastCalledWith(
      '/student/admissions/applications?board=board-1&medium=medium-1&page=3&search=Riya&size=25',
      { scroll: false }
    );
    fireEvent.change(screen.getByRole('textbox', { name: 'Search Applications' }), {
      target: { value: '9876' },
    });
    expect(state.replace).toHaveBeenLastCalledWith(
      '/student/admissions/applications?board=board-1&medium=medium-1&search=9876',
      { scroll: false }
    );
    fireEvent.click(screen.getByRole('button', { name: 'Sort applicant' }));
    expect(state.replace).toHaveBeenLastCalledWith(
      '/student/admissions/applications?board=board-1&medium=medium-1&search=Riya&sort=applicantName&direction=desc',
      { scroll: false }
    );
  });
  it('opens a bookmarked application over the table and closes to the same filters and page', () => {
    state.search += '&application=application-1';
    const { rerender } = render(<AdmissionApplicationsScreen />);
    expect(screen.getByRole('dialog', { name: 'Application application-1' })).toHaveAttribute(
      'data-return-to',
      '/student/admissions/applications?board=board-1&medium=medium-1&page=2'
    );
    const table = screen.getByLabelText('Applications table');
    expect(table).toBeInTheDocument();
    expect(screen.getByText('APP-2026-000001')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Close Application' }));
    expect(state.replace).toHaveBeenCalledWith(
      '/student/admissions/applications?board=board-1&medium=medium-1&page=2',
      { scroll: false }
    );
    state.search = 'board=board-1&medium=medium-1&page=2';
    rerender(<AdmissionApplicationsScreen />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Applications table')).toBe(table);
  });
  it('retains safe current rows while a background refresh is labelled', () => {
    state.queryResult.isFetching = true;
    render(<AdmissionApplicationsScreen />);
    expect(state.tableProps?.isRefreshing).toBe(true);
    expect(screen.getByText('Parth Patel')).toBeInTheDocument();
    expect(state.tableProps?.isLoading).toBe(false);
  });
  it('uses the table body loader for the first fetch in a scope', () => {
    state.queryResult = { currentData: undefined, isLoading: true, isFetching: true };
    render(<AdmissionApplicationsScreen />);
    expect(state.tableProps).toMatchObject({ data: [], isLoading: true, isRefreshing: false });
  });
  it('shows an error and safe retry without presenting a successful empty result', () => {
    state.queryResult.isError = true;
    render(<AdmissionApplicationsScreen />);
    expect(screen.getByText('Unable to load applications')).toBeInTheDocument();
    expect(screen.queryByText(/No Applications Have Reached/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(state.refetch).toHaveBeenCalledOnce();
  });
  it('does not fetch without View permission, and preserves the page heading', () => {
    state.canView = false;
    render(<AdmissionApplicationsScreen />);
    expect(screen.getByRole('heading', { name: 'Applications' })).toBeInTheDocument();
    expect(screen.getByText(/viewing permission is required/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Applications table')).not.toBeInTheDocument();
    expect(state.query).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ skip: true })
    );
  });
  it.each([
    ['active-applications', { activeOnly: true, decisionWorkspaceOnly: false }],
    ['admission-decisions', { pendingDecisionOnly: true, decisionWorkspaceOnly: true }],
  ])('keeps the %s dashboard population across all boards and mediums', (preset, expected) => {
    state.search = `dashboard=${preset}&year=year-1&division=division-a`;
    state.boardId = '';
    state.mediumId = '';
    render(<AdmissionApplicationsScreen />);
    expect(state.query).toHaveBeenCalledWith(
      expect.objectContaining({ ...expected, divisionId: 'division-a', academicYearId: 'year-1' }),
      expect.objectContaining({ skip: false })
    );
  });
  it('shows the correct prerequisite instead of cached rows without an academic year', () => {
    state.academicYearId = undefined;
    render(<AdmissionApplicationsScreen />);
    expect(screen.getByText('Select an Academic Year to View Applications')).toBeInTheDocument();
    expect(screen.queryByText('Parth Patel')).not.toBeInTheDocument();
    expect(state.tableProps?.totalCount).toBe(0);
    expect(state.tableProps?.isLoading).toBe(false);
  });
  it('distinguishes search-empty from an empty decision queue and clears search', () => {
    state.search += '&search=unknown';
    state.queryResult.currentData = { items: [], totalCount: 0 };
    render(<AdmissionApplicationsScreen />);
    expect(
      screen.getByText('No Applications Match the Selected Search or Filters')
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear Search' }));
    expect(state.replace).toHaveBeenLastCalledWith(
      '/student/admissions/applications?board=board-1&medium=medium-1',
      { scroll: false }
    );
  });
});

it('preserves current application rows and counts after a failed background refresh', () => {
  state.queryResult.isError = true;
  render(<AdmissionApplicationsScreen />);
  expect(screen.getByText('Parth Patel')).toBeInTheDocument();
  expect(state.tableProps?.totalCount).toBe(500);
  expect(state.tableProps?.errorContent).toBeUndefined();
});

it('restores scalar filters and explicit Draft while applying them across the server list', () => {
  const filters = [
    { column: 'standardName', type: 'equals', value: 'Class 6', valueType: 'string' },
  ];
  state.search += `&status=0&filters=${encodeURIComponent(JSON.stringify(filters))}`;
  render(<AdmissionApplicationsScreen />);
  expect(state.query).toHaveBeenLastCalledWith(
    expect.objectContaining({ status: 0, columnFilters: JSON.stringify(filters), skipCount: 25 }),
    expect.objectContaining({ skip: false })
  );
  expect(state.tableProps?.filters).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ column: 'status', value: 0, displayValue: 'Draft' }),
    ])
  );
  state.tableProps?.onServerFilter?.([
    { column: 'standardName', type: 'startsWith', value: 'Class', valueType: 'string' },
  ]);
  const target = new URL(state.replace.mock.calls.at(-1)![0], 'https://school.test');
  expect(target.searchParams.has('page')).toBe(false);
  expect(target.searchParams.has('status')).toBe(false);
  expect(JSON.parse(target.searchParams.get('filters')!)[0]).toMatchObject({
    column: 'standardName',
    type: 'startsWith',
  });
});

it('suppresses successful empty and skeleton states for an initial failed request', () => {
  state.queryResult.currentData = undefined;
  state.queryResult.isError = true;
  render(<AdmissionApplicationsScreen />);
  expect(state.tableProps?.errorContent).toBeTruthy();
  expect(state.tableProps?.isLoading).toBe(false);
  expect(screen.queryByText(/No Applications Have Reached/)).not.toBeInTheDocument();
});

it('withholds old cached argument data while the current scope has no response', () => {
  state.queryResult.data = state.queryResult.currentData;
  state.queryResult.currentData = undefined;
  state.queryResult.isFetching = true;
  render(<AdmissionApplicationsScreen />);
  expect(state.tableProps?.data).toEqual([]);
  expect(state.tableProps?.isLoading).toBe(true);
  expect(screen.queryByText('Parth Patel')).not.toBeInTheDocument();
});
