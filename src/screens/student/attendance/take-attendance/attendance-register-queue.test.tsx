import type { ICustomizableTableProps } from 'src/components/customizabaleTable/types';

import { vi, it, expect, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { expectStudentErrorToast } from 'src/test/student-toast-test-fixture';
import TakeAttendancePage from 'src/app/(auth-route)/student/attendance/take-attendance/page';

import AttendanceRegisterQueue from './attendance-register-queue';
import { renderAttendanceErrorRecovery } from '../attendance-toast-test-fixture';

const mocks = vi.hoisted(() => ({
  params: new URLSearchParams(),
  query: vi.fn(),
  replace: vi.fn(),
  retry: vi.fn(),
  error: false,
  contextError: false,
  contextRetry: vi.fn(),
  filterQuery: vi.fn(),
  loadMarkingScreen: vi.fn(),
  href: '/student/attendance/take-attendance?year=year&class=class&division=division&date=2026-10-14',
  status: 'draft',
  table: undefined as ICustomizableTableProps | undefined,
}));
vi.mock('./index', () => {
  mocks.loadMarkingScreen();
  return { default: () => <h1>Daily Attendance</h1> };
});
vi.mock('next/navigation', () => ({
  useSearchParams: () => mocks.params,
  usePathname: () => '/student/attendance/take-attendance',
  useRouter: () => ({ replace: mocks.replace }),
}));
vi.mock('react-redux', () => ({
  useSelector: (fn: (value: unknown) => unknown) =>
    fn({ auth: { permissions: [] }, globalState: { currentYear: { id: 'current-year' } } }),
}));
vi.mock('next-auth/react', () => ({
  useSession: () => ({ data: { profile: { sub: 'principal-1', tenantid: 'tenant' } } }),
}));
vi.mock('src/redux/student/dashboard/student-module-dashboard-api', () => ({
  useGetStudentModuleDashboardFiltersQuery: (input: unknown, options: unknown) => {
    mocks.filterQuery(input, options);
    return {
      currentData: {
        boards: [{ id: 'board', name: 'CBSE' }],
        mediums: [{ id: 'medium', name: 'English', parentId: 'board' }],
        standards: [{ id: 'class', name: 'Class 5', parentId: 'medium' }],
        divisions: [{ id: 'division', name: 'A', parentId: 'class' }],
      },
      isFetching: false,
      isError: mocks.contextError,
      refetch: mocks.contextRetry,
    };
  },
}));
vi.mock('src/redux/student/take-attendance/attendance-register-queue-api', () => ({
  useGetAttendanceRegisterQueueQuery: (input: unknown, options: unknown) => {
    mocks.query(input, options);
    return {
      currentData: {
        items: [
          {
            standardId: 'class',
            divisionId: 'division',
            className: 'Class 5',
            divisionName: 'A',
            date: '2026-10-14',
            status: mocks.status,
            href: mocks.href,
          },
        ],
        totalCount: 31,
      },
      isError: mocks.error,
      isFetching: false,
      isLoading: false,
      refetch: mocks.retry,
    };
  },
}));
vi.mock('src/screens/student/records/student-directory-filter-fields', () => ({
  default: ({ options }: { options?: { divisions?: { name: string }[] } }) => (
    <div>{options?.divisions?.map(({ name }) => name).join(', ')}</div>
  ),
}));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({ heading }: { heading: string }) => <h1>{heading}</h1>,
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: (props: ICustomizableTableProps) => {
    mocks.table = props;
    return (
      <div>
        {props.errorContent}
        {props.data.map((row) => (
          <div key={row.divisionId}>
            {row.className} / {row.divisionName}
            {props.columns.find((column) => column.id === 'actions')?.render?.(undefined, row)}
          </div>
        ))}
        <button type="button" onClick={() => props.onServerPagination?.(1, 25)}>
          Next page
        </button>
      </div>
    );
  },
}));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.params = new URLSearchParams(
    'dashboard=pending-registers&year=year&board=board&medium=medium&class=class&division=division'
  );
  mocks.error = false;
  mocks.contextError = false;
  mocks.href =
    '/student/attendance/take-attendance?year=year&class=class&division=division&date=2026-10-14';
  mocks.status = 'draft';
});

it('requests exactly the dashboard population and preserves scope while paging', () => {
  render(<AttendanceRegisterQueue />);
  expect(mocks.query).toHaveBeenCalledWith(
    expect.objectContaining({
      academicYearId: 'year',
      boardId: 'board',
      mediumId: 'medium',
      standardId: 'class',
      divisionId: 'division',
      identityKey: 'principal-1:tenant:',
      skipCount: 0,
      maxResultCount: 25,
    }),
    expect.objectContaining({ skip: false })
  );
  expect(mocks.table?.totalCount).toBe(31);
  expect(screen.getByRole('link', { name: 'Open register' })).toHaveAttribute(
    'href',
    expect.stringContaining('date=2026-10-14')
  );
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
  expect(mocks.replace).toHaveBeenCalledWith(
    expect.stringContaining('class=class&division=division&page=1&size=25'),
    { scroll: false }
  );
});

it('uses the dashboard academic scope for filters and shows read-only registers without a link', () => {
  mocks.href = '';
  render(<AttendanceRegisterQueue />);
  expect(mocks.filterQuery).toHaveBeenCalledWith(
    { academicYearId: 'year', identityKey: 'principal-1:tenant:' },
    expect.objectContaining({ skip: false })
  );
  expect(screen.getByText('A')).toBeVisible();
  expect(screen.getByText('Class 5 / A')).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Open register' })).not.toBeInTheDocument();
});

it('clears protected cached rows when a queue request fails and retries from its toast', async () => {
  mocks.error = true;
  render(<AttendanceRegisterQueue />);
  expect(screen.queryByText('Class 5 / A')).not.toBeInTheDocument();
  expect(mocks.table?.totalCount).toBe(0);
  await expectStudentErrorToast(
    'Pending registers could not be loaded. Check your access or retry.'
  );
  expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  const recovery = renderAttendanceErrorRecovery();
  fireEvent.click(within(recovery.container).getByRole('button', { name: 'Retry' }));
  expect(mocks.retry).toHaveBeenCalledOnce();
  expect(mocks.contextRetry).not.toHaveBeenCalled();
  expect(mocks.table?.data).toEqual([]);
});

it('sends the not-started filter to the server before pagination', () => {
  mocks.params.set('status', 'missing');
  mocks.params.set('date', '2026-10-14');
  mocks.params.set('page', '2');
  render(<AttendanceRegisterQueue />);
  expect(mocks.query).toHaveBeenCalledWith(
    expect.objectContaining({
      status: 'missing',
      date: '2026-10-14',
      skipCount: 50,
      maxResultCount: 25,
    }),
    expect.objectContaining({ skip: false })
  );
  expect(screen.getByRole('heading', { name: 'Attendance registers not started' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
  expect(mocks.replace).toHaveBeenCalledWith(
    expect.stringContaining('status=missing&date=2026-10-14'),
    {
      scroll: false,
    }
  );
});

it('shows the full register list for the Principal dashboard and preserves its date when paging', () => {
  mocks.params.set('status', 'all');
  mocks.params.set('date', '2026-10-14');
  mocks.status = 'submitted';
  render(<AttendanceRegisterQueue />);

  expect(screen.getByRole('heading', { name: 'Attendance registers' })).toBeVisible();
  expect(mocks.query).toHaveBeenCalledWith(
    expect.objectContaining({ status: 'all', date: '2026-10-14', standardId: 'class' }),
    expect.objectContaining({ skip: false })
  );
  const row = mocks.table?.data[0];
  const status = mocks.table?.columns.find((item) => item.id === 'status');
  render(<>{status?.render?.(row?.status, row!)}</>);
  expect(screen.getByText('Submitted')).toBeVisible();

  fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
  expect(mocks.replace).toHaveBeenCalledWith(
    expect.stringContaining('status=all&date=2026-10-14'),
    { scroll: false }
  );
});

it('opens the scoped Principal register list without loading the marking screen', () => {
  mocks.params.set('status', 'all');
  mocks.params.set('date', '2026-10-14');
  render(<TakeAttendancePage />);

  expect(screen.getByRole('heading', { name: 'Attendance registers' })).toBeVisible();
  expect(mocks.loadMarkingScreen).not.toHaveBeenCalled();
  expect(mocks.query).toHaveBeenCalledWith(
    expect.objectContaining({
      status: 'all',
      date: '2026-10-14',
      academicYearId: 'year',
      boardId: 'board',
      mediumId: 'medium',
      standardId: 'class',
      divisionId: 'division',
    }),
    expect.objectContaining({ skip: false })
  );
});

it('loads the marking screen for a link to an individual register', async () => {
  mocks.params = new URL(mocks.href, 'http://localhost').searchParams;
  render(<TakeAttendancePage />);

  expect(await screen.findByRole('heading', { name: 'Daily Attendance' })).toBeVisible();
  expect(mocks.query).not.toHaveBeenCalled();
});

it('retries failed academic filters from the toast without refetching the queue', async () => {
  mocks.contextError = true;
  render(<AttendanceRegisterQueue />);
  await expectStudentErrorToast('Academic filters could not be loaded.');
  expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  const recovery = renderAttendanceErrorRecovery();
  fireEvent.click(within(recovery.container).getByRole('button', { name: 'Retry' }));
  expect(mocks.contextRetry).toHaveBeenCalledOnce();
  expect(mocks.retry).not.toHaveBeenCalled();
});

it('displays numeric register dates while retaining the ISO day in its navigation target', () => {
  render(<AttendanceRegisterQueue />);
  const row = mocks.table?.data[0];
  const column = mocks.table?.columns.find((item) => item.id === 'date');
  expect(column?.render?.(row?.date, row!)).toBe('14/10/2026');
  expect(screen.getByRole('link', { name: 'Open register' })).toHaveAttribute(
    'href',
    expect.stringContaining('date=2026-10-14')
  );
});
