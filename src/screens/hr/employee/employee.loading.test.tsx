import { vi, it, expect, describe } from 'vitest';
import { hrPermissions } from 'src/constants/hr-menus';
import { act, render, screen } from '@testing-library/react';

import HrEmployee from './employee';

const state = vi.hoisted(() => ({
  query: { currentData: undefined as any, data: undefined as any, isFetching: true },
  params: { employee: '' } as Record<string, string>,
  useQuery: vi.fn(),
  byId: vi.fn((): object => ({})),
  table: vi.fn(),
  permissions: [] as { name: string; isGranted: boolean }[],
}));

vi.mock('react-redux', () => ({
  useSelector: (select: any) =>
    select({ auth: { permissions: state.permissions }, confirmPopup: {}, globalState: {} }),
  useDispatch: () => vi.fn(),
}));
vi.mock('src/routes/hooks', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('./employee-form', () => ({
  default: ({ createOnly }: { createOnly: boolean }) => (
    <span>{createOnly ? 'Personal details only' : 'All profile steps'}</span>
  ),
}));
vi.mock('src/hooks/use-search-param', () => ({
  useCustomSearchParams: () => ({
    getAllParams: () => state.params,
    setParam: vi.fn(),
    deleteParam: vi.fn(),
  }),
}));
vi.mock('src/screens/hr/hooks/useAcademicOrganizationOptions', () => ({
  useAcademicOrganizationOptions: () => ({ options: [], isLoading: false }),
}));
vi.mock('src/screens/hr/hooks/use-hr-table-export', () => ({ useHrTableExport: () => vi.fn() }));
vi.mock('src/redux/hr/employeeApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('src/redux/hr/employeeApi')>()),
  useGetEmployeeQuery: vi.fn(),
  useGetEmployeeByIdQuery: state.byId,
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: (options: any) => {
    state.useQuery(options);
    return { ...state.query, refetch: vi.fn() };
  },
}));
vi.mock('src/components/custom-breadcrumbs', () => ({ CustomBreadcrumbs: ({ action }: any) => action ?? null }));
vi.mock('src/components/custom-select', () => ({ default: () => null }));
vi.mock('src/components/customDialog', () => ({ default: () => null }));
vi.mock('src/components/student-popover', () => ({ default: () => null }));
vi.mock('./chnage-status-form', () => ({ default: () => null }));
vi.mock('src/components/customizabaleTable', () => ({
  default: (props: any) => {
    state.table(props);
    return (
      <div>
        {props.isLoading ? (
          <span>Loading staff</span>
        ) : (
          props.data.map((row: any) => <span key={row.id}>{row.fullName}</span>)
        )}
        <button type="button" disabled={props.paginationDisabled}>
          Next page
        </button>
      </div>
    );
  },
}));

describe('staff directory loading', () => {
  const rehire = 'bf3b30a4-1fa1-4176-9122-a0a4e192b323';
  const grants = ['View', 'Add', 'Edit'].map((action) => ({
    name: `${hrPermissions.employee.list}.${action}`,
    isGranted: true,
  }));

  it.each(['View', 'Add', 'Edit', 'mixed', 'invalid'])(
    'skips the previous record lookup for an invalid link or missing permission (%s)',
    (denial) => {
      state.params = { mode: 'form', rehire: denial === 'invalid' ? '../invalid' : rehire };
      if (denial === 'mixed') state.params.editEmployee = rehire;
      state.permissions = grants.filter(({ name }) => !name.endsWith(`.${denial}`));
      try {
        render(<HrEmployee />);
        expect(screen.getByText(/Unable to verify the previous employment/)).toBeVisible();
        expect(state.byId).toHaveBeenLastCalledWith(state.params.rehire, expect.objectContaining({ skip: true }));
      } finally {
        state.permissions = [];
        state.params = { employee: '' };
      }
    }
  );

  it('prevents direct edits to the personal details of a previous period', () => {
    state.params = { mode: 'form', editEmployee: rehire };
    state.permissions = grants;
    state.byId.mockReturnValueOnce({ currentData: { id: rehire, status: 2, hasSubsequentEmployment: true } });
    try {
      render(<HrEmployee />);
      expect(screen.getByText(/Open the current record to update personal details/)).toBeVisible();
    } finally {
      state.permissions = [];
      state.params = { employee: '' };
    }
  });

  it('rejects a previous employment with a more recent appointment', () => {
    state.params = { mode: 'form', rehire };
    state.permissions = grants;
    state.byId.mockReturnValueOnce({ currentData: { id: rehire, status: 3, hasSubsequentEmployment: true } });
    try {
      render(<HrEmployee />);
      expect(screen.getByText(/A later employment period already exists/)).toBeVisible();
    } finally {
      state.permissions = [];
      state.params = { employee: '' };
    }
  });

  it.each([false, true])('limits the wizard to permitted steps with Edit granted: %s', async (edit) => {
    state.params = { employee: '', mode: 'form' };
    state.permissions = [
      { name: `${hrPermissions.employee.list}.Add`, isGranted: true },
      { name: `${hrPermissions.employee.list}.Edit`, isGranted: edit },
    ];
    try {
      render(<HrEmployee />);
      expect(await screen.findByText(edit ? 'All profile steps' : 'Personal details only')).toBeVisible();
    } finally {
      state.permissions = [];
      state.params = { employee: '' };
    }
  });

  it('clears directory criteria without losing the selected page size', () => {
    state.query = { currentData: { items: [], totalCount: 0 }, data: undefined, isFetching: false };
    state.params = { employee: '', reportingManagerStatus: 'missing' };
    render(<HrEmployee />);
    const table = () => state.table.mock.lastCall![0];
    expect(table().externalFiltersActive).toBe(true);
    act(() => table().onServerPagination(2, 25));
    act(() => table().onClearCriteria());
    expect(table().externalFiltersActive).toBe(false);
    expect(table().page).toBe(0);
    expect(table().rowsPerPage).toBe(25);
    expect(table().emptyAction).toBeFalsy();
    state.params = { employee: '' };
  });

  it('keeps the Add Staff action visibly labelled when records already exist', () => {
    state.query = {
      currentData: { items: [{ id: '1', fullName: 'Current staff' }], totalCount: 1 },
      data: undefined,
      isFetching: false,
    };
    state.permissions = [{ name: `${hrPermissions.employee.list}.Add`, isGranted: true }];
    render(<HrEmployee />);
    expect(screen.getByRole('button', { name: 'Add Staff' })).toHaveTextContent('Add Staff');
    state.permissions = [];
  });

  it('gives every directory data column a global sort/filter capability and useful categorical options', () => {
    state.query = { currentData: { items: [], totalCount: 0 }, data: undefined, isFetching: false };
    render(<HrEmployee />);
    const props = state.table.mock.lastCall![0];
    expect(props.serverSideSort).toBe(true);
    expect(props.serverSideFilter).toBe(true);
    const expected = [
      'fullName',
      'roleValue',
      'organization',
      'shiftName',
      'mobileNo',
      'email',
      'isTeaching',
      'doi',
      'dob',
      'genderValue',
      'statusValue',
    ];
    expect(
      props.columns.filter((column: any) => column.id !== 'actions').map((column: any) => column.id)
    ).toEqual(expected);
    expected.forEach((id) => expect(props.serverColumnTypes).toHaveProperty(id));
    expect(props.serverColumnTypes).not.toHaveProperty('actions');
    expect(
      props.columns
        .find((column: any) => column.id === 'genderValue')
        .enumOptions.map((option: any) => option.label)
    ).toEqual(['Male', 'Female']);
    expect(
      props.columns
        .find((column: any) => column.id === 'isTeaching')
        .enumOptions.map((option: any) => option.value)
    ).toEqual([true, false]);
    expect(
      props.columns
        .find((column: any) => column.id === 'statusValue')
        .enumOptions.map((option: any) => option.value)
    ).toContain('Upcoming');
    expect(props.serverColumnTypes.dob).toBe('date');
    expect(props.serverColumnTypes.doi).toBe('date');
  });

  it('keeps cached rows visible during a background refresh and blocks page changes', () => {
    state.query = {
      currentData: { items: [{ id: '1', fullName: 'Current staff' }], totalCount: 1 },
      data: undefined,
      isFetching: true,
    };
    render(<HrEmployee />);
    expect(screen.getByText('Current staff')).toBeVisible();
    expect(screen.queryByText('Loading staff')).not.toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Refreshing staff directory' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
    expect(state.useQuery.mock.lastCall?.[0].options).toEqual({
      skip: false,
      refetchOnMountOrArgChange: 30,
    });
  });

  it('does not display another page of staff while the requested page is loading', () => {
    state.query = {
      currentData: undefined,
      data: { items: [{ id: 'old', fullName: 'Previous page staff' }] },
      isFetching: true,
    };
    render(<HrEmployee />);
    expect(screen.getByText('Loading staff')).toBeVisible();
    expect(screen.queryByText('Previous page staff')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('progressbar', { name: 'Refreshing staff directory' })
    ).not.toBeInTheDocument();
  });

  it('removes refresh progress and unlocks pagination when the request settles', () => {
    state.query = {
      currentData: { items: [{ id: '1', fullName: 'Current staff' }], totalCount: 1 },
      data: undefined,
      isFetching: true,
    };
    const { rerender } = render(<HrEmployee />);
    expect(screen.getByRole('progressbar', { name: 'Refreshing staff directory' })).toBeVisible();

    state.query = { ...state.query, isFetching: false };
    rerender(<HrEmployee />);
    expect(screen.getByText('Current staff')).toBeVisible();
    expect(
      screen.queryByRole('progressbar', { name: 'Refreshing staff directory' })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeEnabled();
  });
});

vi.mock('src/redux/hr/hrOperationalTableApi', () => ({
  useHrOperationalTableQuery: () => ({
    currentData: undefined,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));
