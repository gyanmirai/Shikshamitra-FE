import type { IColumn, ICustomizableTableProps } from 'src/components/customizabaleTable/types';
import type {
  HouseDivision,
  HouseCataloguePage,
} from 'src/redux/student/house-management/house-management-types';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { configureStore } from '@reduxjs/toolkit';
import userEvent from '@testing-library/user-event';
import { vi, it, expect, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import HouseManagement from '.';

const fixture = vi.hoisted(() => ({
  query: 'tab=students',
  permissions: ['Students.Records.HouseManagement.View'],
  push: vi.fn(),
  replace: vi.fn(),
  input: vi.fn(),
  divisionInput: vi.fn(),
  divisions: [] as HouseDivision[],
  houseCapability: false,
  houses: null as HouseCataloguePage | null,
  housesFetching: false,
  housesError: false,
  academicError: false,
  scopeRevision: 'original-scope',
  studentTotal: 1,
  withUnassigned: false,
  secondStudentAssigned: false,
  studentIsDivisionLeader: true,
  canAssignDivision: true,
  divisionStudentCount: 1,
  studentsMissing: false,
  studentsFetching: false,
  studentsError: false,
  columns: vi.fn<(columns: IColumn[]) => void>(),
  updateHouse: vi.fn(),
  previewMembership: vi.fn(),
  setDivisionLeader: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(fixture.query),
  usePathname: () => '/student/records/houses',
  useRouter: () => ({ push: fixture.push, replace: fixture.replace }),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/hooks/use-student-academic-scope', () => {
  const english = {
    id: 'm1',
    name: 'English',
    educationMediumStages: [
      {
        standards: [
          { id: 'c1', name: '6', divisions: [{ id: 'd1', name: 'A' }] },
          { id: 'c2', name: '7', divisions: [{ id: 'd2', name: 'B' }] },
        ],
      },
    ],
  };
  const board = { id: 'b1', name: 'Board', educationMediums: [english] };
  return {
    useStudentAcademicScope: () => ({
      currentYear: { id: 'y1' },
      currentBoard: board,
      currentMedium: english,
      boards: [
        board,
        {
          id: 'b2',
          name: 'Board 2',
          educationMediums: [{ id: 'm2', name: 'Hindi', educationMediumStages: [] }],
        },
      ],
      isLoading: false,
      isError: fixture.academicError,
      scopeRevision: fixture.scopeRevision,
    }),
  };
});
vi.mock('src/routes/components', () => ({
  RouterLink: ({ children, href, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({
    columns,
    data,
    isLoading,
    isRefreshing,
    noDataText,
    headerContent,
    rowProps,
  }: {
    columns: IColumn[];
    data: Record<string, unknown>[];
    isLoading: boolean;
    isRefreshing: boolean;
    noDataText: React.ReactNode;
    headerContent: ICustomizableTableProps['headerContent'];
    rowProps: ICustomizableTableProps['rowProps'];
  }) => {
    fixture.columns(columns);
    return (
      <section aria-label="Records">
        {headerContent}
        {columns.map((column) =>
          column.isFilter && column.onFilterClick && typeof column.label === 'string' ? (
            <button key={column.id} type="button" onClick={column.onFilterClick}>
              Filter {column.label}
            </button>
          ) : null
        )}
        {isLoading && <div role="progressbar" aria-label="Loading records" />}
        {isRefreshing && <span>Refreshing records</span>}
        {!isLoading && !data.length && noDataText}
        {columns.find(({ id }) => id === 'selected')?.label}
        {data.map((row, index) => (
          <div key={index} data-leadership={rowProps?.(row, index)?.['data-leadership']}>
            {columns.map((column) => (
              <span key={column.id}>
                {column.render
                  ? column.render(row[column.id] ?? '-', row)
                  : String(row[column.id] ?? '')}
              </span>
            ))}
          </div>
        ))}
      </section>
    );
  },
}));
vi.mock('./house-pickers', () => ({ HousePicker: () => null, LeaderStudentPicker: () => null }));
vi.mock('src/redux/student/house-management/house-management-api', () => {
  const result = {
    currentData: { items: [], totalCount: 0 },
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  };
  const mutation = () => [vi.fn(() => ({ unwrap: vi.fn() })), { isLoading: false }];
  const studentData = {
    items: [
      {
        enrollmentId: 'e1',
        studentId: 's1',
        studentName: 'Riya',
        standardName: '6',
        divisionId: 'd1',
        divisionName: 'A',
        houseId: 'h1',
        houseName: 'Falcon',
        isHouseLeader: true,
        isDivisionLeader: true,
      },
    ],
    totalCount: 1,
  };
  let studentPage = studentData;
  const houseData = [
    { items: [], totalCount: 0, canManage: false },
    { items: [], totalCount: 0, canManage: true },
  ];
  return {
    useGetManagedHousesQuery: () => ({
      ...result,
      currentData: fixture.houses ?? houseData[fixture.houseCapability ? 1 : 0],
      isFetching: fixture.housesFetching,
      isError: fixture.housesError,
    }),
    useGetHouseLogoQuery: () => ({ currentData: undefined }),
    useGetHouseDivisionsQuery: () => ({
      ...result,
      currentData: {
        items: [
          {
            id: 'd1',
            canManage: fixture.canAssignDivision,
            studentCount: fixture.divisionStudentCount,
          },
        ],
      },
    }),
    useUploadHouseLogoMutation: mutation,
    useLazyGetHouseDivisionsQuery: () => [
      fixture.divisionInput,
      { ...result, data: { items: [], totalCount: 0 } },
    ],
    useGetHouseStudentsQuery: (input: unknown) => {
      fixture.input(input);
      if (
        studentPage.totalCount !== fixture.studentTotal ||
        studentPage.items.some((student) => student.enrollmentId === 'e2') !==
          (fixture.withUnassigned && fixture.studentTotal > 0) ||
        (studentPage.items.length > 1 &&
          Boolean(studentPage.items[1].houseId) !== fixture.secondStudentAssigned) ||
        (studentPage.items.length > 0 &&
          studentPage.items[0].isDivisionLeader !== fixture.studentIsDivisionLeader)
      ) {
        studentPage = {
          totalCount: fixture.studentTotal,
          items:
            fixture.studentTotal > 0
              ? [
                  { ...studentData.items[0], isDivisionLeader: fixture.studentIsDivisionLeader },
                  ...(fixture.withUnassigned
                    ? [
                        {
                          ...studentData.items[0],
                          enrollmentId: 'e2',
                          studentId: 's2',
                          studentName: 'Dia',
                          houseId: fixture.secondStudentAssigned ? 'h1' : '',
                          houseName: fixture.secondStudentAssigned ? 'Falcon' : '',
                          isHouseLeader: false,
                          isDivisionLeader: false,
                        },
                      ]
                    : []),
                ]
              : [],
        };
      }
      return {
        ...result,
        currentData: fixture.studentsMissing ? undefined : studentPage,
        isFetching: fixture.studentsFetching,
        isError: fixture.studentsError,
      };
    },
    useCreateManagedHouseMutation: mutation,
    useUpdateManagedHouseMutation: () => [fixture.updateHouse, { isLoading: false }],
    useDeleteManagedHouseMutation: mutation,
    usePreviewHouseAssignmentMutation: () => [fixture.previewMembership, { isLoading: false }],
    useCommitHouseAssignmentMutation: mutation,
    useSetHouseLeaderMutation: mutation,
    useSetDivisionLeaderMutation: () => [fixture.setDivisionLeader, { isLoading: false }],
  };
});
function workspace() {
  return (
    <Provider
      store={configureStore({
        reducer: {
          auth: () => ({
            permissions: fixture.permissions.map((name) => ({ name, isGranted: true })),
          }),
          confirmPopup: () => ({ isChanges: false }),
          [api.reducerPath]: api.reducer,
        },
        middleware: (defaults) => defaults().concat(api.middleware),
      })}
    >
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <HouseManagement
          workspace={
            new URLSearchParams(fixture.query).get('tab') === 'houses' ? 'catalogue' : 'operations'
          }
        />
      </ThemeProvider>
    </Provider>
  );
}
function mount() {
  return render(workspace());
}
beforeEach(() => {
  fixture.query = 'tab=students';
  fixture.permissions = ['Students.Records.HouseManagement.View'];
  fixture.houseCapability = false;
  fixture.houses = null;
  fixture.divisions = [];
  fixture.housesFetching = false;
  fixture.housesError = false;
  fixture.academicError = false;
  fixture.scopeRevision = 'original-scope';
  fixture.studentTotal = 1;
  fixture.withUnassigned = false;
  fixture.secondStudentAssigned = false;
  fixture.studentIsDivisionLeader = true;
  fixture.canAssignDivision = true;
  fixture.divisionStudentCount = 1;
  fixture.studentsMissing = false;
  fixture.studentsFetching = false;
  fixture.studentsError = false;
  vi.clearAllMocks();
  fixture.updateHouse.mockImplementation(() => ({ unwrap: () => Promise.resolve() }));
  fixture.previewMembership.mockImplementation(() => ({
    unwrap: () =>
      Promise.resolve({ previewToken: 'preview-token', students: [], clearedHouseLeaders: [] }),
  }));
  fixture.divisionInput.mockImplementation(() => ({
    unwrap: () =>
      Promise.resolve({ items: fixture.divisions, totalCount: fixture.divisions.length }),
  }));
  fixture.setDivisionLeader.mockImplementation(() => ({ unwrap: () => Promise.resolve() }));
});
it('lets House-only viewers read the scoped roster without exposing write actions', () => {
  mount();
  expect(screen.getAllByRole('tab')).toHaveLength(2);
  expect(screen.getByRole('tab', { name: 'Assign Leaders' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  expect(screen.getByText('Riya')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Assign or move' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Remove Riya as division leader' })).toBeNull();
  expect(screen.queryByRole('checkbox', { name: 'Select Riya' })).toBeNull();
  expect(fixture.input).toHaveBeenCalledWith(expect.objectContaining({ academicMediumId: 'm1' }));
});

it('defaults to one class and division and places membership actions beside the tabs', () => {
  fixture.permissions.push('Students.Records.HouseManagement.Add');
  fixture.query = 'tab=assign';
  mount();
  expect(screen.getByRole('combobox', { name: 'Class' })).toHaveTextContent('6');
  expect(screen.getByRole('combobox', { name: 'Division' })).toHaveTextContent('A');
  expect(fixture.input).toHaveBeenLastCalledWith(
    expect.objectContaining({ standardId: 'c1', divisionId: 'd1' })
  );
  expect(screen.queryByText('Select a division to change house membership.')).toBeNull();
  const tabBar = screen.getByRole('tablist').closest('.MuiCard-root')!;
  expect(
    within(tabBar as HTMLElement).getByRole('button', { name: 'Assign or move' })
  ).toBeDisabled();
  expect(within(tabBar as HTMLElement).getAllByRole('button')).toHaveLength(1);

  fireEvent.click(screen.getByRole('checkbox', { name: 'Select Riya' }));
  expect(screen.getByRole('button', { name: 'Remove' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
  const dialog = screen.getByRole('dialog', { name: 'Change House Membership' });
  fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: 'Change' }));
  expect(screen.getByRole('option', { name: 'Remove from house' })).toBeVisible();
});

it('bulk selects a fully assigned page and previews removal for every selected student', async () => {
  fixture.permissions.push('Students.Records.HouseManagement.Add');
  fixture.query = 'tab=assign';
  fixture.studentTotal = 2;
  fixture.withUnassigned = true;
  fixture.secondStudentAssigned = true;
  mount();
  const header = screen.getByRole('checkbox', { name: 'Select students on this page' });
  fireEvent.click(header);
  expect(screen.getByRole('checkbox', { name: 'Select Riya' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'Select Dia' })).toBeChecked();
  fireEvent.click(header);
  expect(screen.getByRole('checkbox', { name: 'Select Riya' })).not.toBeChecked();
  expect(screen.getByRole('button', { name: 'Assign or move' })).toBeDisabled();
  fireEvent.click(header);
  fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
  const dialog = screen.getByRole('dialog', { name: 'Change House Membership' });
  expect(within(dialog).getByRole('combobox', { name: 'Change' })).toHaveTextContent(
    'Remove from house'
  );
  fireEvent.click(within(dialog).getByRole('button', { name: 'Preview change' }));
  await waitFor(() =>
    expect(fixture.previewMembership).toHaveBeenCalledExactlyOnceWith({
      academicMediumId: 'm1',
      divisionId: 'd1',
      houseId: null,
      enrollmentIds: ['e1', 'e2'],
    })
  );
});

it('disables entire-division assignment when the division has no enrolled students', () => {
  fixture.permissions.push('Students.Records.HouseManagement.Add');
  fixture.query = 'tab=assign';
  fixture.studentTotal = 0;
  fixture.divisionStudentCount = 0;
  mount();
  expect(screen.getByText('No enrolled students in this division.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Assign or move' })).toBeDisabled();
  expect(
    screen.getByRole('checkbox', { name: 'Select unassigned students on this page' })
  ).toBeDisabled();
});

it('requires an explicit selection when the filtered table is empty', () => {
  fixture.permissions.push('Students.Records.HouseManagement.Add');
  fixture.query = 'tab=assign&search=no-match';
  fixture.studentTotal = 0;
  mount();
  expect(screen.getByText('No records match these filters.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Assign or move' })).toBeDisabled();
  expect(screen.queryByRole('button', { name: /select all .* students/i })).not.toBeInTheDocument();
});

it('keeps the roster toolbar clear and offers division scope only inside the assignment drawer', () => {
  fixture.permissions.push('Students.Records.HouseManagement.Add');
  fixture.query = 'tab=assign&class=c1&division=d1';
  fixture.divisionStudentCount = 30;
  fixture.studentTotal = 30;
  fixture.withUnassigned = true;
  mount();
  fireEvent.click(
    screen.getByRole('checkbox', { name: 'Select unassigned students on this page' })
  );
  expect(screen.getByRole('checkbox', { name: 'Select Dia' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'Select Riya' })).not.toBeChecked();
  expect(screen.queryByText('1 selected')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Clear selection' })).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Select all unassigned students in this division' })
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Assign or move' }));
  const dialog = screen.getByRole('dialog', { name: 'Change House Membership' });
  const scope = within(dialog).getByRole('checkbox', { name: 'Apply to the entire division' });
  expect(scope).not.toBeChecked();
  fireEvent.click(scope);
  expect(
    within(dialog).getByRole('checkbox', { name: 'Move students who already have a house' })
  ).not.toBeChecked();
  expect(within(dialog).getByText('6 / A')).toBeVisible();
  fireEvent.click(scope);
  expect(within(dialog).getByRole('combobox', { name: 'Change' })).toBeVisible();
});

it('keeps single-page divisions on the roster checkboxes and hides division scope', () => {
  fixture.permissions.push('Students.Records.HouseManagement.Add');
  fixture.query = 'tab=assign';
  fixture.studentTotal = 2;
  fixture.divisionStudentCount = 2;
  fixture.withUnassigned = true;
  mount();
  fireEvent.click(
    screen.getByRole('checkbox', { name: 'Select unassigned students on this page' })
  );
  expect(
    screen.queryByRole('button', { name: 'Select all unassigned students in this division' })
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Assign or move' }));
  expect(
    screen.queryByRole('checkbox', { name: 'Apply to the entire division' })
  ).not.toBeInTheDocument();
});

it('separates membership assignment from both quick leader actions', () => {
  fixture.permissions.push('Students.Records.HouseManagement.Add');
  fixture.query = 'tab=assign&class=c1&division=d1';
  fixture.canAssignDivision = false;
  const view = mount();
  expect(screen.getByRole('tab', { name: 'Assign House' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  expect(screen.queryByRole('tab', { name: 'Houses' })).not.toBeInTheDocument();
  fixture.divisionStudentCount = 30;
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select Riya' }));
  expect(screen.queryByRole('button', { name: /select all .* students/i })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Remove' })).toBeEnabled();

  fixture.query = 'tab=divisions&class=c1&division=d1';
  view.rerender(workspace());
  expect(screen.queryByRole('checkbox', { name: 'Select Riya' })).not.toBeInTheDocument();
  expect(
    screen.queryByRole('toolbar', { name: 'House membership actions' })
  ).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Remove Riya as house leader' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Remove Riya as division leader' })).toBeEnabled();
});

it('ignores a Division URL value without its parent class', () => {
  fixture.permissions.push('Students.Records.HouseManagement.Add');
  fixture.query = 'tab=assign&division=d2';
  mount();
  expect(screen.getByRole('combobox', { name: 'Division' })).toHaveTextContent('A');
  expect(fixture.input).toHaveBeenLastCalledWith(
    expect.objectContaining({ standardId: 'c1', divisionId: 'd1' })
  );
});

it('enables each academic filter only after its parent is selected', () => {
  fixture.query = 'tab=students&board=unavailable&medium=m1&class=c1&division=d1';
  const view = mount();
  const field = (name: string) => screen.getByRole('combobox', { name });
  expect(field('Medium')).toHaveAttribute('aria-disabled', 'true');
  expect(field('Class')).toHaveAttribute('aria-disabled', 'true');
  expect(field('Division')).toHaveAttribute('aria-disabled', 'true');

  fireEvent.mouseDown(field('Board'));
  fireEvent.click(screen.getByRole('option', { name: 'Board' }));
  expect(fixture.push).toHaveBeenLastCalledWith('/student/records/houses?tab=students&board=b1', {
    scroll: false,
  });
  fixture.query = 'tab=students&board=b1';
  view.rerender(workspace());
  expect(field('Medium')).not.toHaveAttribute('aria-disabled');
  expect(field('Class')).toHaveAttribute('aria-disabled', 'true');
  expect(field('Division')).toHaveAttribute('aria-disabled', 'true');
  expect(screen.getByText('Select a medium to view records.')).toBeVisible();

  fixture.query = 'tab=students&board=b1&medium=m1';
  view.rerender(workspace());
  expect(field('Class')).not.toHaveAttribute('aria-disabled');
  expect(field('Division')).not.toHaveAttribute('aria-disabled');

  fixture.query = 'tab=students&board=b1&medium=m1&class=c1&division=d1';
  view.rerender(workspace());
  expect(field('Division')).not.toHaveAttribute('aria-disabled');
  fireEvent.mouseDown(field('Board'));
  fireEvent.click(screen.getByRole('option', { name: 'Board 2' }));
  expect(fixture.push).toHaveBeenLastCalledWith('/student/records/houses?tab=students&board=b2', {
    scroll: false,
  });
});

it('shows and exports class with division under the existing class sort field', () => {
  mount();
  const columns = fixture.columns.mock.lastCall?.[0] ?? [];
  expect(columns.map((column) => column.id)).toEqual([
    'studentName',
    'admissionNumber',
    'standardName',
    'rollNumber',
    'houseName',
  ]);
  expect(columns[0]).toMatchObject({ sticky: true, stickyPosition: 'left' });
  const classColumn = columns.find((column) => column.id === 'standardName');
  expect(classColumn).toMatchObject({ label: 'Class / Division', isSort: true });
  expect(classColumn?.exportValue?.('6', { divisionName: 'A' })).toBe('6 / A');
  expect(classColumn?.exportValue?.('6', { divisionName: null })).toBe('6');
  expect(screen.getByText('6 / A')).toBeVisible();
});

it('shows separate role icons beside a dual leader with hover and keyboard tooltips', async () => {
  const user = userEvent.setup();
  mount();
  const house = screen.getByRole('img', { name: 'House leader · Falcon' });
  const division = screen.getByRole('img', { name: 'Division leader · 6 / A' });
  const identity = screen.getByText('Riya').parentElement;
  expect(identity?.closest('[data-leadership]')).toBeNull();
  expect(identity).toContainElement(house);
  expect(identity).toContainElement(division);

  await user.hover(house);
  expect(await screen.findByRole('tooltip', { name: 'House leader · Falcon' })).toBeVisible();
  await user.keyboard('{Escape}');
  await user.unhover(house);

  act(() => house.focus());
  await user.tab();
  expect(division).toHaveFocus();
  expect(await screen.findByRole('tooltip', { name: 'Division leader · 6 / A' })).toBeVisible();
});

it('clears a division appointment from the student row using the reviewed division stamp', async () => {
  fixture.permissions.push('Students.Records.HouseManagement.Add');
  fixture.query = 'tab=divisions&class=c1&division=d1';
  fixture.divisions = [
    {
      id: 'd1',
      name: 'A',
      standardId: 'c1',
      standardName: '6',
      studentCount: 20,
      leader: {
        enrollmentId: 'e1',
        studentId: 's1',
        studentName: 'Riya',
        standardId: 'c1',
        standardName: '6',
        divisionId: 'd1',
        isHouseLeader: true,
        isDivisionLeader: true,
        concurrencyStamp: 'student-v1',
      },
      concurrencyStamp: 'v1',
      canManage: true,
    },
  ];
  mount();
  expect(screen.getByRole('tab', { name: 'Assign Leaders' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  expect(fixture.divisionInput).not.toHaveBeenCalled();
  const manage = screen.getByRole('button', { name: 'Remove Riya as division leader' });
  fireEvent.click(manage);
  expect(fixture.divisionInput).toHaveBeenCalledWith(
    expect.objectContaining({ divisionId: 'd1' }),
    false
  );
  expect(manage).toBeDisabled();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  const dialog = await screen.findByRole('dialog', { name: 'Remove Division Leader?' });
  expect(within(dialog).getByText('Current leader: Riya')).toBeVisible();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));
  await waitFor(() =>
    expect(fixture.setDivisionLeader).toHaveBeenCalledWith({
      id: 'd1',
      academicMediumId: 'm1',
      enrollmentId: null,
      concurrencyStamp: 'v1',
    })
  );
});

it('reviews a replacement from the roster before sending the candidate and reviewed stamp', async () => {
  fixture.permissions.push('Students.Records.HouseManagement.Add');
  fixture.studentIsDivisionLeader = false;
  fixture.divisions = [
    {
      id: 'd1',
      name: 'A',
      standardId: 'c1',
      standardName: '6',
      studentCount: 20,
      leader: {
        enrollmentId: 'e2',
        studentId: 's2',
        studentName: 'Mira',
        standardId: 'c1',
        standardName: '6',
        divisionId: 'd1',
        isHouseLeader: false,
        isDivisionLeader: true,
        concurrencyStamp: 'student-v1',
      },
      concurrencyStamp: 'v1',
      canManage: true,
    },
  ];
  let finishLookup: (result: { items: HouseDivision[]; totalCount: number }) => void = () => {};
  fixture.divisionInput.mockImplementationOnce(() => ({
    unwrap: () =>
      new Promise<{ items: HouseDivision[]; totalCount: number }>((resolve) => {
        finishLookup = resolve;
      }),
  }));
  const view = mount();
  expect(screen.queryByRole('button', { name: 'Assign or move' })).not.toBeInTheDocument();
  const action = screen.getByRole('button', { name: 'Assign Riya as division leader' });
  fireEvent.click(action);
  expect(action).toHaveAttribute('aria-busy', 'true');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  await act(async () => finishLookup({ items: fixture.divisions, totalCount: 1 }));
  const dialog = await screen.findByRole('dialog', { name: 'Replace Division Leader?' });
  expect(dialog).toHaveTextContent('Current leader: Mira');
  expect(dialog).toHaveTextContent('New leader: Riya');
  expect(fixture.setDivisionLeader).not.toHaveBeenCalled();

  fixture.divisions = [{ ...fixture.divisions[0], concurrencyStamp: 'v2', leader: null }];
  view.rerender(workspace());
  expect(dialog).toHaveTextContent('Current leader: Mira');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Replace' }));
  await waitFor(() =>
    expect(fixture.setDivisionLeader).toHaveBeenCalledWith({
      id: 'd1',
      academicMediumId: 'm1',
      enrollmentId: 'e1',
      concurrencyStamp: 'v1',
    })
  );
});

it('releases the row action after a failed lookup and opens Assign for a vacant division on retry', async () => {
  fixture.permissions.push('Students.Records.HouseManagement.Add');
  fixture.studentIsDivisionLeader = false;
  fixture.divisions = [
    {
      id: 'd1',
      name: 'A',
      standardId: 'c1',
      standardName: '6',
      studentCount: 20,
      leader: null,
      concurrencyStamp: 'v1',
      canManage: true,
    },
  ];
  fixture.divisionInput.mockImplementationOnce(() => ({
    unwrap: () => Promise.reject(new Error('Lookup failed')),
  }));
  mount();
  const action = screen.getByRole('button', { name: 'Assign Riya as division leader' });
  fireEvent.click(action);
  expect(action).toBeDisabled();
  await waitFor(() => expect(action).toBeEnabled());
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  fireEvent.click(action);
  const dialog = await screen.findByRole('dialog', { name: 'Assign Division Leader?' });
  expect(within(dialog).getByRole('button', { name: 'Assign' })).toBeEnabled();
  expect(fixture.setDivisionLeader).not.toHaveBeenCalled();
});

it('uses a simple unassigned label and a short tooltip for catalogue actions', async () => {
  fixture.permissions.push('Students.Records.HouseManagement.Add');
  fixture.query = 'tab=houses';
  fixture.houses = {
    items: [
      {
        id: 'h1',
        name: 'Falcon',
        color: '#123456',
        memberCount: 1,
        houseLeaderCount: 0,
        leader: null,
        concurrencyStamp: 'v1',
        canManage: true,
      },
    ],
    totalCount: 1,
    canManage: true,
  };
  mount();
  expect(screen.getByText('Not assigned')).toBeVisible();
  await userEvent.hover(screen.getByRole('button', { name: 'Edit Falcon' }));
  expect(await screen.findByRole('tooltip', { name: 'Edit' })).toBeVisible();
});

it('opens the house members drawer and manages the house incumbent from there', () => {
  fixture.permissions.push(
    'Students.Records.HouseManagement.Add',
    'Students.Records.HouseManagement.Delete'
  );
  fixture.query = 'tab=houses';
  fixture.houses = {
    items: [
      {
        id: 'h1',
        name: 'Falcon',
        color: '#123456',
        memberCount: 1,
        houseLeaderCount: 1,
        leader: {
          enrollmentId: 'e2',
          studentId: 's2',
          studentName: 'Mira',
          standardId: 'c1',
          standardName: '6',
          houseName: 'Falcon',
          isHouseLeader: true,
          isDivisionLeader: false,
          concurrencyStamp: 'v1',
        },
        concurrencyStamp: 'v1',
        canManage: true,
      },
    ],
    totalCount: 1,
    canManage: true,
  };
  mount();
  expect(screen.getByText('Mira')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Manage house leader' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'View students in Falcon' }));
  const drawer = screen.getByRole('dialog', { name: 'Falcon' });
  const heading = within(drawer).getByRole('heading', { name: 'House Leader' });
  const manageLeader = within(drawer).getByRole('button', { name: 'Manage house leader' });
  expect(heading.parentElement?.parentElement?.parentElement).toContainElement(manageLeader);
  expect(within(drawer).queryByRole('heading', { name: 'Visible Students' })).toBeNull();
  expect(within(drawer).queryByRole('button', { name: 'Close' })).toBeNull();
  expect(within(drawer).getByRole('button', { name: 'Close Falcon' })).toBeVisible();
  expect(within(drawer).getByText('Mira')).toBeVisible();
  expect(within(drawer).getByText('Riya')).toBeVisible();
  expect(fixture.input).toHaveBeenCalledWith(
    expect.objectContaining({
      academicMediumId: 'm1',
      houseId: 'h1',
    })
  );
  fireEvent.click(manageLeader);
  expect(screen.getByRole('dialog', { name: 'Manage House Leader' })).toBeVisible();
  expect(screen.getByText(/Current leader: Mira/)).toBeVisible();
});

it('keeps class filter changes in the URL and resets the page', () => {
  fixture.query = 'tab=students&page=2';
  mount();
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Class' }));
  expect(screen.queryByRole('option', { name: 'All classes' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('option', { name: '7' }));
  expect(fixture.push).toHaveBeenCalledWith(expect.stringContaining('class=c2'), { scroll: false });
  expect(fixture.push.mock.calls.at(-1)?.[0]).not.toContain('page=2');
});
it('clears checked students and defaults the division when the class changes', () => {
  fixture.permissions.push('Students.Records.HouseManagement.Add');
  fixture.query = 'tab=assign&class=c1&division=d1';
  const view = mount();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select Riya' }));
  expect(screen.getByRole('checkbox', { name: 'Select Riya' })).toBeChecked();
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Class' }));
  fireEvent.click(screen.getByRole('option', { name: '7' }));
  expect(fixture.push).toHaveBeenLastCalledWith('/student/records/houses?tab=assign&class=c2', {
    scroll: false,
  });
  fixture.query = 'tab=assign&class=c2';
  view.rerender(workspace());
  expect(screen.getByRole('checkbox', { name: 'Select Riya' })).not.toBeChecked();
  const division = screen.getByRole('combobox', { name: 'Division' });
  expect(division).toHaveTextContent('B');
  fireEvent.mouseDown(division);
  expect(screen.queryByRole('option', { name: 'All divisions' })).not.toBeInTheDocument();
});

it('filters the scoped roster from the House column and resets pagination', () => {
  fixture.query = 'tab=assign&class=c1&division=d1&page=1';
  fixture.studentTotal = 26;
  const view = mount();
  expect(screen.queryByRole('button', { name: 'Filters' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Filter House' }));
  const menu = screen.getByRole('dialog', { name: 'Filter House' });
  fireEvent.mouseDown(within(menu).getByRole('combobox', { name: 'Assignment' }));
  fireEvent.click(screen.getByRole('option', { name: 'Unassigned only' }));
  expect(fixture.push).toHaveBeenLastCalledWith(
    '/student/records/houses?tab=assign&class=c1&division=d1&assignment=unassigned',
    { scroll: false }
  );
  fixture.query = 'tab=assign&class=c1&division=d1&assignment=unassigned';
  view.rerender(workspace());
  expect(fixture.input).toHaveBeenLastCalledWith(
    expect.objectContaining({ standardId: 'c1', divisionId: 'd1', unassignedOnly: true })
  );
});
it('requires explicit medium capability before allowing house creation with Add', () => {
  fixture.permissions.push('Students.Records.HouseManagement.Add');
  fixture.query = 'tab=houses';
  const view = mount();
  expect(screen.getByRole('button', { name: 'Create house' })).toBeDisabled();
  fixture.houseCapability = true;
  view.rerender(workspace());
  expect(screen.getByRole('button', { name: 'Create house' })).toBeEnabled();
});

it('discards an open house draft when academic access changes and keeps it closed on return', () => {
  fixture.permissions.push('Students.Records.HouseManagement.Add');
  fixture.query = 'tab=houses';
  fixture.houseCapability = true;
  const view = mount();
  fireEvent.click(screen.getByRole('button', { name: 'Create house' }));
  expect(screen.getByRole('dialog', { name: 'Add House' })).toBeVisible();

  fixture.scopeRevision = 'changed-scope';
  view.rerender(workspace());
  expect(screen.queryByRole('dialog', { name: 'Add House' })).not.toBeInTheDocument();

  fixture.scopeRevision = 'original-scope';
  view.rerender(workspace());
  expect(screen.queryByRole('dialog', { name: 'Add House' })).not.toBeInTheDocument();
});

it('shows loading records for a new query while previous-argument data is unavailable', () => {
  fixture.studentsMissing = true;
  fixture.studentsFetching = true;
  mount();
  expect(screen.getByRole('progressbar', { name: 'Loading records' })).toBeVisible();
  expect(screen.queryByText('No enrolled students in this division.')).toBeNull();
});

it('keeps current rows visible during a same-query background refresh', () => {
  fixture.studentsFetching = true;
  mount();
  expect(screen.getByText('Riya')).toBeVisible();
  expect(screen.getByText('Refreshing records')).toBeVisible();
  expect(screen.queryByRole('progressbar', { name: 'Loading records' })).toBeNull();
});

it('returns to the last valid house page only after a shrinking refresh settles', () => {
  fixture.query = 'tab=houses&page=1&pageSize=25';
  fixture.houses = { items: [], totalCount: 26, canManage: true };
  const view = mount();
  expect(fixture.replace).not.toHaveBeenCalled();
  fixture.houses = { ...fixture.houses, totalCount: 25 };
  fixture.housesFetching = true;
  view.rerender(workspace());
  expect(fixture.replace).not.toHaveBeenCalled();
  fixture.housesFetching = false;
  view.rerender(workspace());
  expect(fixture.replace).toHaveBeenCalledWith('/student/records/houses?tab=houses&pageSize=25', {
    scroll: false,
  });
});

it('keeps the house filter when membership removal shrinks the last student page', () => {
  fixture.query = 'tab=students&house=h1&houseName=Falcon&page=1&pageSize=25';
  fixture.studentTotal = 26;
  const view = mount();
  expect(fixture.replace).not.toHaveBeenCalled();
  fixture.studentTotal = 25;
  view.rerender(workspace());
  expect(fixture.replace).toHaveBeenCalledWith(
    '/student/records/houses?tab=students&house=h1&houseName=Falcon&pageSize=25',
    { scroll: false }
  );
});

it('preserves a dirty house edit and its reviewed stamp during a background refresh', async () => {
  fixture.permissions.push('Students.Records.HouseManagement.Add');
  fixture.query = 'tab=houses';
  const house = {
    id: 'h1',
    name: 'Falcon',
    color: '#123456',
    memberCount: 0,
    houseLeaderCount: 0,
    concurrencyStamp: 'reviewed-stamp',
    canManage: true,
  };
  fixture.houses = { items: [house], totalCount: 1, canManage: true };
  const view = mount();
  fireEvent.click(screen.getByRole('button', { name: 'Edit Falcon' }));
  fireEvent.change(screen.getByLabelText(/House name/), { target: { value: 'Draft name' } });
  fixture.housesFetching = true;
  view.rerender(workspace());
  fixture.houses = {
    ...fixture.houses,
    items: [{ ...house, concurrencyStamp: 'new-server-stamp' }],
  };
  fixture.housesFetching = false;
  view.rerender(workspace());
  expect(screen.getByLabelText(/House name/)).toHaveValue('Draft name');
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() =>
    expect(fixture.updateHouse).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Draft name', concurrencyStamp: 'reviewed-stamp' })
    )
  );
});

it.each(['catalogue', 'academic'] as const)(
  'preserves a dirty house edit through a transient %s read failure and recovery',
  async (failure) => {
    fixture.permissions.push('Students.Records.HouseManagement.Add');
    fixture.query = 'tab=houses';
    const house = {
      id: 'h1',
      name: 'Falcon',
      color: '#123456',
      memberCount: 0,
      houseLeaderCount: 0,
      concurrencyStamp: 'reviewed-stamp',
      canManage: true,
    };
    fixture.houses = { items: [house], totalCount: 1, canManage: true };
    const view = mount();
    fireEvent.click(screen.getByRole('button', { name: 'Edit Falcon' }));
    fireEvent.change(screen.getByLabelText(/House name/), { target: { value: 'Draft name' } });
    if (failure === 'catalogue') fixture.housesError = true;
    else fixture.academicError = true;
    view.rerender(workspace());
    expect(screen.getByLabelText(/House name/)).toHaveValue('Draft name');
    fixture.housesError = false;
    fixture.academicError = false;
    fixture.houses = {
      ...fixture.houses,
      items: [{ ...house, concurrencyStamp: 'new-server-stamp' }],
    };
    view.rerender(workspace());
    expect(screen.getByLabelText(/House name/)).toHaveValue('Draft name');
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() =>
      expect(fixture.updateHouse).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Draft name', concurrencyStamp: 'reviewed-stamp' })
      )
    );
  }
);

it('clears checked students on a failed roster refresh and keeps them clear after recovery', () => {
  fixture.permissions.push('Students.Records.HouseManagement.Add');
  fixture.query = 'tab=assign&class=c1&division=d1';
  const view = mount();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select Riya' }));
  expect(screen.getByRole('checkbox', { name: 'Select Riya' })).toBeChecked();
  fixture.studentsError = true;
  view.rerender(workspace());
  fixture.studentsError = false;
  view.rerender(workspace());
  expect(screen.getByRole('checkbox', { name: 'Select Riya' })).not.toBeChecked();
  expect(screen.getByRole('button', { name: 'Assign or move' })).toBeDisabled();
});
