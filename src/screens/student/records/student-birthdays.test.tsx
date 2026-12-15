import type { ReactNode } from 'react';
import type { DateRangePickerProps } from 'src/components/custom-date-range-picker';
import type { ICustomizableTableProps } from 'src/components/customizabaleTable/types';

import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { vi, it, expect, describe, beforeEach } from 'vitest';
import { studentPermissions } from 'src/constants/student-menu';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, fireEvent } from '@testing-library/react';

import StudentBirthdays from './student-birthdays';

const mocks = vi.hoisted(() => ({
  params: new URLSearchParams(),
  push: vi.fn(),
  replace: vi.fn(),
  year: 'year1',
  permissions: [] as { name: string; isGranted: boolean }[],
  options: {} as Record<string, unknown>,
  optionsInput: {} as Record<string, unknown>,
  optionsSkip: false,
  query: {} as Record<string, unknown>,
  queryInput: {} as Record<string, unknown>,
  querySkip: false,
  refetch: vi.fn(),
  toastInfo: vi.fn(),
  toastError: vi.fn(
    (_payload: { message: ReactNode; alertProps: (id: string) => { action: ReactNode } }) =>
      'toast-id'
  ),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, replace: mocks.replace }),
  usePathname: () => '/student/records/birthdays',
  useSearchParams: () => mocks.params,
}));

vi.mock('react-redux', () => ({
  useSelector: (select: (state: unknown) => unknown) =>
    select({
      auth: { permissions: mocks.permissions },
      globalState: { currentYear: mocks.year ? { id: mocks.year } : null },
    }),
}));

vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { error: mocks.toastError, info: mocks.toastInfo, dismiss: vi.fn() },
}));

vi.mock('src/routes/components', () => ({
  RouterLink: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({
    heading,
    links,
  }: {
    heading: string;
    links: { name: string; href?: string }[];
  }) => (
    <>
      <h1>{heading}</h1>
      <nav aria-label="Breadcrumb">
        {links.map(({ name, href }) =>
          href ? (
            <a href={href} key={name}>
              {name}
            </a>
          ) : (
            <span key={name}>{name}</span>
          )
        )}
      </nav>
    </>
  ),
}));

vi.mock('src/components/custom-date-range-picker', () => ({
  CustomDateRangePicker: ({
    label,
    helperText,
    value,
    shortcuts,
    onChange,
  }: DateRangePickerProps) => (
    <div>
      {label} {helperText}
      <output aria-label="Selected birthday range">
        {value?.map((date) => date?.format('YYYY-MM-DD')).join(' to ')}
      </output>
      {shortcuts?.map((shortcut) => (
        <button type="button" key={shortcut.label} onClick={() => onChange?.(shortcut.getValue())}>
          {shortcut.label}
        </button>
      ))}
    </div>
  ),
}));

vi.mock('src/redux/student/records/student-birthdays-api', () => ({
  useGetStudentBirthdayOptionsQuery: (
    input: Record<string, unknown>,
    { skip }: { skip: boolean }
  ) => {
    mocks.optionsInput = input;
    mocks.optionsSkip = skip;
    return mocks.options;
  },
  useGetStudentBirthdaysQuery: (query: Record<string, unknown>, { skip }: { skip: boolean }) => {
    mocks.queryInput = query;
    mocks.querySkip = skip;
    return mocks.query;
  },
}));

vi.mock('src/components/customizabaleTable', () => ({
  default: (props: ICustomizableTableProps) => (
    <section aria-label="Student birthdays">
      <button type="button" onClick={() => props.onServerSearch?.('Diya')}>
        Search Diya
      </button>
      {props.isRefreshing && <span>Refreshing birthdays</span>}
      {props.errorContent ||
        (props.isLoading
          ? 'Loading birthdays'
          : props.data.map((row) => (
              <div key={row.id}>
                {props.columns[0].render?.(row.studentName, row)}
                {props.columns.find((column) => column.id === 'actions')?.render?.(null, row)}
              </div>
            )))}
    </section>
  ),
}));

const options = {
  boards: [{ id: 'board1', name: 'CBSE' }],
  mediums: [{ id: 'medium1', name: 'English', parentId: 'board1' }],
  standards: [{ id: 'class1', name: 'Class 1', parentId: 'medium1' }],
  divisions: [{ id: 'division1', name: 'A', parentId: 'class1' }],
};

const roster = {
  schoolDate: '2026-11-25',
  startDate: '2026-11-25',
  endDate: '2026-11-25',
  totalCount: 2,
  items: [
    {
      studentId: 'student1',
      studentName: 'Diya Patel',
      occurrenceDate: '2026-11-25',
      canOpenProfile: true,
    },
    {
      studentId: 'student2',
      studentName: 'Kavya Desai',
      occurrenceDate: '2026-11-25',
      canOpenProfile: false,
    },
  ],
};

const renderBirthdays = () =>
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <StudentBirthdays />
    </ThemeProvider>
  );

const pushedParams = () =>
  new URL(mocks.push.mock.calls.at(-1)?.[0], 'https://school.test').searchParams;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.params = new URLSearchParams({ year: 'year1' });
  mocks.year = 'year1';
  mocks.permissions = [{ name: studentPermissions.records.birthdays, isGranted: true }];
  mocks.options = { currentData: options, isError: false, refetch: mocks.refetch };
  mocks.query = { currentData: roster, isError: false, refetch: mocks.refetch };
});

describe('Student Birthday workspace', () => {
  it('uses the selected academic scope and the school date preset', () => {
    renderBirthdays();

    expect(mocks.optionsSkip).toBe(false);
    expect(mocks.querySkip).toBe(false);
    expect(mocks.queryInput).toMatchObject({
      academicYearId: 'year1',
      boardId: 'board1',
      mediumId: 'medium1',
      period: 'today',
      skipCount: 0,
      maxResultCount: 25,
    });
    expect(screen.getByText('Birthday dates')).toBeVisible();
    expect(screen.getByLabelText('Selected birthday range')).toHaveTextContent(
      '2026-11-25 to 2026-11-25'
    );
    expect(screen.queryByText(/Birthday period|All Divisions/)).toBeNull();
    expect(screen.queryByRole('link', { name: 'Diya Patel' })).toBeNull();
    expect(screen.queryByRole('link', { name: /^Student$/ })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Student Records' })).toBeNull();
  });

  it('keeps all filters in one group with Birthday dates last', () => {
    renderBirthdays();

    const filters = within(screen.getByRole('group', { name: 'Birthday filters' }));
    const division = filters.getByRole('combobox', { name: 'Division' });
    const birthdayDates = filters.getByText('Birthday dates');
    expect(filters.getAllByRole('combobox')).toEqual([
      filters.getByRole('combobox', { name: 'Board' }),
      filters.getByRole('combobox', { name: 'Medium' }),
      filters.getByRole('combobox', { name: 'Class' }),
      division,
    ]);
    expect(division.compareDocumentPosition(birthdayDates)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('applies tomorrow as a school calendar date and clears paging', () => {
    mocks.params.set('page', '1');
    mocks.query.currentData = { ...roster, totalCount: 60 };
    renderBirthdays();
    fireEvent.click(screen.getByRole('button', { name: 'Tomorrow' }));
    expect(pushedParams().get('period')).toBe('custom');
    expect(pushedParams().get('startDate')).toBe('2026-11-26');
    expect(pushedParams().get('endDate')).toBe('2026-11-26');
    expect(pushedParams().has('page')).toBe(false);
  });

  it('uses the current school day for shortcuts even when the selected custom results are older', () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-25T18:30:00Z'));
    mocks.params = new URLSearchParams({
      year: 'year1',
      period: 'custom',
      startDate: '2026-11-25',
      endDate: '2026-11-25',
    });

    try {
      renderBirthdays();
      fireEvent.click(screen.getByRole('button', { name: 'Tomorrow' }));
      expect(pushedParams().get('startDate')).toBe('2026-11-27');
      expect(pushedParams().get('endDate')).toBe('2026-11-27');
    } finally {
      now.mockRestore();
    }
  });

  it('shows skeleton states for both initial reads and keeps valid rows during refresh', () => {
    mocks.options = { isFetching: true };
    const view = renderBirthdays();
    expect(screen.queryByRole('combobox', { name: 'Board' })).not.toBeInTheDocument();
    expect(screen.getByText('Loading birthdays')).toBeVisible();
    expect(mocks.querySkip).toBe(true);
    view.unmount();

    mocks.options = { currentData: options };
    mocks.query = { isLoading: true, isFetching: true };
    const initial = renderBirthdays();
    expect(screen.getByText('Loading birthdays')).toBeVisible();
    expect(screen.queryByText('Diya Patel')).toBeNull();
    initial.unmount();

    mocks.query = { currentData: roster, isFetching: true };
    renderBirthdays();
    expect(screen.getByText('Refreshing birthdays')).toBeVisible();
    expect(screen.getByText('Diya Patel')).toBeVisible();
  });

  it('shows Coming soon for a birthday wish without trying to send it', () => {
    renderBirthdays();
    fireEvent.click(screen.getByRole('button', { name: /Send birthday wish to Diya Patel/ }));
    expect(mocks.toastInfo).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Birthday wishes are coming soon.' })
    );
    expect(mocks.push).not.toHaveBeenCalled();
    expect(mocks.refetch).not.toHaveBeenCalled();
  });

  it('opens only profiles allowed by both the actual permission and the server row', () => {
    mocks.permissions.push(
      { name: studentPermissions.records.studentList, isGranted: true },
      { name: studentPermissions.dashboard, isGranted: true }
    );
    renderBirthdays();

    expect(screen.getByRole('link', { name: /^Student$/ })).toHaveAttribute(
      'href',
      '/student/dashboard'
    );
    expect(screen.getByRole('link', { name: 'Diya Patel' })).toHaveAttribute(
      'href',
      '/student/profile?student=student1&view=overview'
    );
    expect(screen.getByText('Kavya Desai')).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Kavya Desai' })).toBeNull();
  });

  it('resets the page while keeping class and period filters in the URL for search', () => {
    mocks.params = new URLSearchParams('year=year1&class=class1&period=next7Days&page=2');
    mocks.query.currentData = { ...roster, totalCount: 100 };
    renderBirthdays();

    expect(mocks.queryInput).toMatchObject({
      standardId: 'class1',
      period: 'next7Days',
      skipCount: 50,
    });
    fireEvent.click(screen.getByRole('button', { name: 'Search Diya' }));
    expect(pushedParams().get('search')).toBe('Diya');
    expect(pushedParams().get('class')).toBe('class1');
    expect(pushedParams().get('period')).toBe('next7Days');
    expect(pushedParams().has('page')).toBe(false);
  });

  it('waits for a valid custom date range and keeps older results hidden', () => {
    mocks.params = new URLSearchParams(
      'year=year1&period=custom&startDate=2026-11-25&endDate=2026-11-24'
    );
    renderBirthdays();

    expect(mocks.querySkip).toBe(true);
    expect(screen.getByText(/Choose an end date on or after/)).toBeVisible();
    expect(screen.queryByText('Diya Patel')).toBeNull();
  });

  it('moves a stale page into range while keeping its active search and class', () => {
    mocks.params = new URLSearchParams('year=year1&class=class1&search=Diya&page=5');
    mocks.query.currentData = { ...roster, items: [], totalCount: 31 };
    renderBirthdays();

    expect(mocks.replace).toHaveBeenCalledWith(
      '/student/records/birthdays?year=year1&class=class1&search=Diya&page=1',
      { scroll: false }
    );
  });

  it('clears academic filters from a different year before reading new results', () => {
    mocks.params = new URLSearchParams('year=year0&class=oldClass&page=2&period=thisMonth');
    renderBirthdays();

    expect(mocks.querySkip).toBe(true);
    expect(mocks.replace).toHaveBeenCalledWith(
      '/student/records/birthdays?year=year1&period=thisMonth',
      { scroll: false }
    );
    expect(screen.queryByText('Diya Patel')).toBeNull();
  });

  it('keeps the linked year and all-permitted scope from the dashboard', () => {
    mocks.params = new URLSearchParams('dashboard=birthdays&year=year0');
    renderBirthdays();
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(mocks.querySkip).toBe(false);
    expect(mocks.queryInput).toMatchObject({
      academicYearId: 'year0',
      boardId: undefined,
      mediumId: undefined,
      period: 'today',
    });
  });

  it('keeps a dashboard class and division even without explicit board or medium', () => {
    mocks.params = new URLSearchParams(
      'dashboard=birthdays&year=year1&class=class1&division=division1'
    );
    renderBirthdays();
    expect(mocks.querySkip).toBe(false);
    expect(mocks.queryInput).toMatchObject({
      academicYearId: 'year1',
      boardId: undefined,
      mediumId: undefined,
      standardId: 'class1',
      divisionId: 'division1',
      period: 'today',
    });
  });

  it('keeps the Class Teacher birthday preset restricted to assigned classes', () => {
    mocks.params = new URLSearchParams(
      'dashboard=birthdays&assignedOnly=1&year=year1&period=next7Days'
    );
    renderBirthdays();
    expect(mocks.optionsInput).toMatchObject({ academicYearId: 'year1', assignedOnly: true });
    expect(mocks.queryInput).toMatchObject({
      academicYearId: 'year1',
      assignedOnly: true,
      period: 'next7Days',
      boardId: undefined,
      divisionId: undefined,
    });
  });

  it('skips both reads when Birthday View is missing', () => {
    mocks.permissions = [];
    renderBirthdays();

    expect(mocks.optionsSkip).toBe(true);
    expect(mocks.querySkip).toBe(true);
    expect(screen.getByText('You do not have access to student birthdays.')).toBeVisible();
    expect(screen.queryByText('Diya Patel')).toBeNull();
  });

  it('handles server access changes and request failures without showing old records', () => {
    mocks.query = { ...mocks.query, isError: true, error: { status: 403 } };
    const view = renderBirthdays();
    expect(screen.getByText('You do not have access to student birthdays.')).toBeVisible();
    expect(screen.queryByText('Diya Patel')).toBeNull();
    view.unmount();

    mocks.query = { ...mocks.query, error: { status: 500 } };
    renderBirthdays();
    expect(screen.queryByText('Birthdays could not be loaded.')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(mocks.toastError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Birthdays could not be loaded.' })
    );
    const { action } = mocks.toastError.mock.calls[0][0].alertProps('toast-id');
    render(<ThemeProvider theme={createTheme(defaultSettings)}>{action}</ThemeProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mocks.refetch).toHaveBeenCalledOnce();
    expect(screen.queryByText('Diya Patel')).toBeNull();
  });
});
