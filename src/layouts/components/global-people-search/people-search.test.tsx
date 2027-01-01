import type { AnchorHTMLAttributes } from 'react';
import type { AvatarProps } from '@mui/material/Avatar';

import { Provider } from 'react-redux';
import Avatar from '@mui/material/Avatar';
import { configureStore } from '@reduxjs/toolkit';
import { hrPermissions } from 'src/constants/hr-menus';
import { ProgressBar } from 'src/components/progress-bar';
import { it, vi, expect, describe, afterEach } from 'vitest';
import { studentPermissions } from 'src/constants/student-menu';
import { act, render, screen, within, fireEvent } from '@testing-library/react';
import confirmPopup, { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import { STUDENT_EMPTY_STATE_SRC } from 'src/assets/illustrations/student-character-asset';

import { GlobalPeopleSearch } from './index';
import { PeopleSearch } from './people-search';

const { lookup, push, studentPhoto, staffPhoto } = vi.hoisted(() => ({
  lookup: vi.fn(),
  push: vi.fn(),
  studentPhoto: vi.fn(),
  staffPhoto: vi.fn(),
}));

vi.mock('src/screens/student/components/student-photo-avatar', () => ({
  default: ({
    studentId,
    hasPhoto,
    ...props
  }: AvatarProps & { studentId: string; hasPhoto: boolean }) => {
    studentPhoto(studentId, hasPhoto);
    return <Avatar {...props} src="/student-photo.png" />;
  },
}));
vi.mock('src/screens/hr/employee/use-employee-photo', () => ({
  useEmployeePhoto: (...args: unknown[]) => staffPhoto(...args),
}));

vi.mock('next-auth/react', () => ({
  useSession: () => ({
    status: 'authenticated',
    data: { profile: { sub: 'user', tenantid: 'tenant' } },
  }),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  usePathname: () => '/dashboard',
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('next/link', () => ({
  default: ({
    href,
    onClick,
    children,
    prefetch: _prefetch,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { prefetch?: boolean }) => (
    <a
      {...props}
      href={href}
      onClick={(event) => {
        onClick?.(event);
        if (event.ctrlKey || event.metaKey) {
          event.preventDefault();
          return;
        }
        if (!event.defaultPrevented) {
          event.preventDefault();
          push(href);
        }
      }}
    >
      {children}
    </a>
  ),
}));
vi.mock('src/redux/people-search-api', () => ({
  useSearchPeopleQuery: (...args: unknown[]) => lookup(...args),
}));

function renderGlobalSearch(grants: string[]) {
  const auth = {
    user: { sub: 'user' },
    sessionContext: { accountMode: 'tenant', tenantId: 'tenant' },
    permissionsInitialized: true,
    loading: false,
    permissions: grants.map((name) => ({ name, isGranted: true })),
  };
  const store = configureStore({
    reducer: { auth: (state = auth) => state, globalState: (state = {}) => state, confirmPopup },
  });
  render(
    <Provider store={store}>
      <GlobalPeopleSearch />
      <ProgressBar />
    </Provider>
  );
  return store;
}

describe('header people search', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('debounces query changes and opens the correct same-name profile with the keyboard', () => {
    vi.useFakeTimers();
    lookup.mockReturnValue({
      currentData: {
        students: [
          { id: 'student-one', name: 'Riya Patel', identifier: '10461', boardName: 'CBSE' },
        ],
        staff: [{ id: 'employee-one', name: 'Riya Patel', identifier: 'EMP-031' }],
      },
    });
    render(<PeopleSearch owner="tenant:user" canSeeStudents canSeeStaff compact={false} />);
    const field = screen.getByRole('searchbox', { name: 'Search students or staff' });
    fireEvent.change(field, { target: { value: 'Ri' } });
    fireEvent.change(field, { target: { value: 'Riya' } });
    expect(lookup.mock.calls.some(([arg]) => arg?.query === 'Ri' || arg?.query === 'Riya')).toBe(
      false
    );
    act(() => vi.advanceTimersByTime(250));
    expect(lookup.mock.calls.some(([arg]) => arg?.query === 'Riya' && arg.scope === 'all')).toBe(
      true
    );
    expect(screen.getByText('GR 10461')).toBeInTheDocument();
    expect(screen.getByText('EMP-031')).toBeInTheDocument();
    expect(
      within(screen.getByRole('link', { name: /Riya Patel.*10461/ })).getByText('CBSE')
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('link', { name: /Riya Patel.*EMP-031/ })).queryByText('CBSE')
    ).not.toBeInTheDocument();

    fireEvent.change(field, { target: { value: 'Sara' } });
    expect(screen.queryByText('EMP-031')).not.toBeInTheDocument();
    fireEvent.change(field, { target: { value: 'Riya' } });
    fireEvent.keyDown(field, { key: 'ArrowDown' });
    fireEvent.keyDown(field, { key: 'ArrowDown' });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(push).toHaveBeenCalledWith('/hr/employee?employee=employee-one');
  });

  it('loads uploaded student and staff photos and keeps initials for records without photos', () => {
    vi.useFakeTimers();
    staffPhoto.mockReturnValue({ url: '/staff-photo.png' });
    lookup.mockReturnValue({
      currentData: {
        students: [
          { id: 'student-one', name: 'Riya Patel', identifier: '101', hasPhoto: true },
          { id: 'student-two', name: 'Ravi Patel', identifier: '102', hasPhoto: false },
        ],
        staff: [
          { id: 'staff-one', name: 'Rita Patel', identifier: 'EMP-1', hasPhoto: true },
          { id: 'staff-two', name: 'Raj Patel', identifier: 'EMP-2', hasPhoto: false },
        ],
      },
    });
    render(<PeopleSearch owner="tenant:user" canSeeStudents canSeeStaff compact={false} />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Patel' } });
    act(() => vi.advanceTimersByTime(250));
    expect(studentPhoto).toHaveBeenCalledWith('student-one', true);
    expect(staffPhoto).toHaveBeenCalledWith('staff-one', true);
    expect(studentPhoto).not.toHaveBeenCalledWith('student-two', expect.anything());
    expect(staffPhoto).not.toHaveBeenCalledWith('staff-two', expect.anything());
    expect(screen.getByRole('link', { name: /Riya Patel/ }).querySelector('img')).toHaveAttribute(
      'src',
      '/student-photo.png'
    );
    expect(screen.getByRole('link', { name: /Rita Patel/ }).querySelector('img')).toHaveAttribute(
      'src',
      '/staff-photo.png'
    );
    expect(
      within(screen.getByRole('link', { name: /Ravi Patel/ })).getByText('RP')
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('link', { name: /Raj Patel/ })).getByText('RP')
    ).toBeInTheDocument();
  });

  it('uses the table illustration for a completed student miss and clears only the query', () => {
    vi.useFakeTimers();
    lookup.mockReturnValue({ isFetching: true });
    const search = <PeopleSearch owner="tenant:user" canSeeStudents canSeeStaff compact={false} />;
    const { rerender } = render(search);
    const field = screen.getByRole('searchbox');
    fireEvent.change(field, { target: { value: 'Unmatched' } });
    fireEvent.click(screen.getByRole('button', { name: 'Students' }));
    act(() => vi.advanceTimersByTime(250));
    const results = screen.getByRole('region', { name: 'People search results' });
    expect(within(results).getByRole('status')).toHaveTextContent('Searching');
    expect(results.querySelector('svg image')).not.toBeInTheDocument();

    lookup.mockReturnValue({ currentData: { students: [], staff: [] } });
    rerender(<PeopleSearch owner="tenant:user" canSeeStudents canSeeStaff compact={false} />);
    expect(within(results).getByRole('status')).toHaveTextContent('No students found');
    expect(within(results).getByText('Try a different name or GR number.')).toBeVisible();
    expect(results.querySelector('svg image')).toHaveAttribute('href', STUDENT_EMPTY_STATE_SRC);

    fireEvent.click(within(results).getByRole('button', { name: 'Clear search' }));
    expect(field).toHaveValue('');
    expect(field).toHaveFocus();
    expect(within(results).getByRole('button', { name: 'Students' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  it('opens a full-screen phone search with the available scope', () => {
    lookup.mockReturnValue({});
    render(<PeopleSearch owner="tenant:user" canSeeStudents={false} canSeeStaff compact />);
    fireEvent.click(screen.getByRole('button', { name: 'Search staff' }));
    const dialog = screen.getByRole('dialog', { name: 'Search People' });
    expect(within(dialog).getByRole('searchbox', { name: 'Search staff' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Students' })).not.toBeInTheDocument();
  });

  it('hides search when profile modules are hidden even with their action grants', () => {
    renderGlobalSearch([
      studentPermissions.records.studentList,
      `${hrPermissions.employee.list}.View`,
    ]);
    expect(screen.queryByRole('button', { name: /search/i })).not.toBeInTheDocument();
  });

  it('preserves a dirty form on modifier-click and when current-tab navigation is canceled', async () => {
    vi.useFakeTimers();
    const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
    vi.stubGlobal('confirm', confirm);
    lookup.mockReturnValue({
      currentData: {
        students: [],
        staff: [{ id: 'staff-one', name: 'Riya Patel', identifier: 'EMP-031' }],
      },
    });
    const store = renderGlobalSearch([hrPermissions.root, `${hrPermissions.employee.list}.View`]);
    act(() => store.dispatch(setIsChanges(true)));
    fireEvent.click(screen.getByRole('button', { name: 'Search staff' }));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Patel' } });
    act(() => vi.advanceTimersByTime(250));
    const match = screen.getByRole('link', { name: /Riya Patel/ });
    await act(async () => {});

    fireEvent.click(match, { ctrlKey: true });
    expect(confirm).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    expect(store.getState().confirmPopup.isChanges).toBe(true);

    fireEvent.click(match);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
    expect(store.getState().confirmPopup.isChanges).toBe(true);

    fireEvent.click(match);
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(push).toHaveBeenCalledWith('/hr/employee?employee=staff-one');
    expect(store.getState().confirmPopup.isChanges).toBe(false);
  });
});
