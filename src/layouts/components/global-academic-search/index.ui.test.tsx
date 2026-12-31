import type { UserScopeHierarchy } from 'src/redux/userScope/types';

import { it, vi, expect, describe, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import GlobalAcademicSearch from './index';

import type { GlobalAcademicSearchOption } from './types';

const mocks = vi.hoisted(() => ({
  pathname: '/student/onboarding/setup',
  confirm: vi.fn().mockResolvedValue(false),
  dispatch: vi.fn(),
  scopeArgs: vi.fn(),
  boardOptions: vi.fn(),
  options: [] as GlobalAcademicSearchOption[],
  selectedOption: null as GlobalAcademicSearchOption | null,
  currentYear: { id: 'year-a', name: '2026-2027' } as { id?: string; name?: string },
  attendanceYearError: false,
  attendanceYears: [] as { id: string; name: string }[],
  isLoading: false,
  years: {
    items: [
      { id: 'year-a', name: '2026-2027' },
      { id: 'year-b', name: '2027-2028' },
    ],
  },
  boards: { items: [] },
  scope: {
    userId: 'staff-user',
    userName: 'staff',
    isAdmin: true,
    fromCache: false,
    generatedAt: '',
    accessibleHierarchy: [],
  } as UserScopeHierarchy,
}));

vi.mock('next/navigation', () => ({ usePathname: () => mocks.pathname }));
vi.mock('next-auth/react', () => ({
  useSession: () => ({
    data: {
      accessToken: 'test-session',
      profile: { sub: 'staff-user', tenantid: 'school' },
    },
  }),
}));
vi.mock('react-redux', () => ({
  useDispatch: () => mocks.dispatch,
  useSelector: (select: (state: unknown) => unknown) =>
    select({
      auth: {
        permissions: [{ name: 'ShikshaMitra.Module.Transport.Attendance.View', isGranted: true }],
      },
      globalState: { currentYear: mocks.currentYear, currentBoard: {}, currentMedium: {} },
    }),
}));
vi.mock('src/hooks/use-confirm-dialog', () => ({ useConfirmDialog: () => [mocks.confirm, null] }));
vi.mock('src/redux/transport/attendance-api', () => ({
  useGetAttendanceYearsQuery: (_owner: string, { skip }: { skip: boolean }) => ({
    currentData: skip ? undefined : mocks.attendanceYears,
    isError: !skip && mocks.attendanceYearError,
  }),
}));
vi.mock('src/redux/year/yearApi', () => ({ useGetYearQuery: 'years' }));
vi.mock('src/redux/board/boardApi', () => ({ useGetBoardsQuery: 'boards' }));
vi.mock('src/redux/userScope/userScopeApi', () => ({
  useGetUserScopeHierarchyQuery: (args: unknown) => {
    mocks.scopeArgs(args);
    return { currentData: mocks.scope };
  },
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ currentQueryAndMutation, options }: {
    currentQueryAndMutation: string;
    options: { skip: boolean };
  }) => {
    if (currentQueryAndMutation === 'boards') mocks.boardOptions(options);
    return {
      data: options.skip ? undefined : currentQueryAndMutation === 'years' ? mocks.years : mocks.boards,
      isLoading: mocks.isLoading,
    };
  },
}));
vi.mock('src/utils/driverBtnConfig', () => ({ setDriverNextEnabled: vi.fn() }));
vi.mock('src/utils/academicHierarchyUtils', () => ({
  getScopedAcademicData: (data: unknown) => data,
  getScopedAcademicYears: (data: unknown) => data,
  getGlobalAcademicSearchOptions: () => mocks.options,
  getValidGlobalAcademicSelection: () => null,
  getScopedSelectedAcademicOption: () => mocks.selectedOption,
}));

describe('Global academic context confirmation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.attendanceYearError = false;
    mocks.attendanceYears = [];
    mocks.scope.isAdmin = true;
    mocks.scope.accessibleHierarchy = [];
    mocks.options = [];
    mocks.selectedOption = null;
    mocks.currentYear = mocks.years.items[0];
    mocks.isLoading = false;
  });

  it.each(['/hr/leave-balance', '/finance/proration-policy', '/finance/refund-policy',
    '/finance/concession-policy', '/finance/collection-policy'])(
    'requests year scope without boards at %s and restores full requests outside it', (path) => {
    mocks.pathname = path;
    const view = render(<GlobalAcademicSearch />);
    expect(mocks.boardOptions).toHaveBeenLastCalledWith(expect.objectContaining({ skip: true }));
    expect(mocks.scopeArgs).toHaveBeenLastCalledWith({
      userId: 'staff-user', cacheTenantId: 'school', yearsOnly: true,
    });
    expect(screen.getByRole('combobox', { name: 'Academic Year' })).toHaveValue('2026-2027');
    mocks.pathname = '/academic/curriculumSubjects';
    view.rerender(<GlobalAcademicSearch />);
    expect(mocks.boardOptions).toHaveBeenLastCalledWith(expect.objectContaining({ skip: false }));
    expect(mocks.scopeArgs).toHaveBeenLastCalledWith({ userId: 'staff-user', cacheTenantId: 'school' });
    view.unmount();
  });

  it('offers the assigned year only on the attendance route without academic access', async () => {
    mocks.pathname = '/transport/attendance';
    mocks.currentYear = {};
    mocks.scope.isAdmin = false;
    mocks.attendanceYears = [{ id: 'older-year', name: '2024-2025' }];
    const view = render(<GlobalAcademicSearch />);
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Academic Year' }));
    expect(await screen.findByRole('option', { name: '2024-2025' })).toBeVisible();
    expect(screen.queryByRole('option', { name: '2026-2027' })).not.toBeInTheDocument();
    mocks.pathname = '/transport/routeManagement';
    view.rerender(<GlobalAcademicSearch />);
    expect(screen.queryByRole('option', { name: '2024-2025' })).not.toBeInTheDocument();
  });

  it('keeps an empty attendance year list empty even with broad academic scope', async () => {
    mocks.pathname = '/transport/attendance';
    mocks.scope.isAdmin = true;
    mocks.currentYear = {};
    render(<GlobalAcademicSearch />);
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Academic Year' }));
    expect(
      await screen.findByText(
        'No attendance year is available. Check your assignment with the transport office.'
      )
    ).toBeVisible();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });

  it('shows an office year returned by attendance even when the general hierarchy omits it', async () => {
    mocks.pathname = '/transport/attendance';
    mocks.currentYear = {};
    mocks.scope.isAdmin = false;
    mocks.attendanceYears = [mocks.years.items[1]];
    render(<GlobalAcademicSearch />);
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Academic Year' }));
    expect(await screen.findByRole('option', { name: '2027-2028' })).toBeVisible();
    expect(screen.queryByRole('option', { name: '2026-2027' })).not.toBeInTheDocument();
  });

  it('does not offer office years when the attendance year lookup fails', async () => {
    mocks.pathname = '/transport/attendance';
    mocks.currentYear = {};
    mocks.attendanceYearError = true;
    mocks.scope.isAdmin = true;
    render(<GlobalAcademicSearch />);
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Academic Year' }));
    expect(
      await screen.findByText('Attendance years could not be loaded. Refresh to try again.')
    ).toBeVisible();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });

  it('resolves a yearless Student context only after the academic lookups finish', () => {
    mocks.pathname = '/student/profile';
    mocks.currentYear = {};
    mocks.scope.isAdmin = false;
    mocks.scope.accessibleHierarchy = [];
    mocks.isLoading = true;
    const view = render(<GlobalAcademicSearch />);
    expect(mocks.dispatch).not.toHaveBeenCalled();

    mocks.isLoading = false;
    view.rerender(<GlobalAcademicSearch />);
    expect(mocks.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: 'globalState/academicYearResolved',
      payload: undefined,
    });
  });

  it('initializes an empty academic context on the Finance Dashboard', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-17T12:00:00Z'));
    try {
      mocks.pathname = '/finance/dashboard';
      mocks.currentYear = {};
      render(<GlobalAcademicSearch />);
      expect(screen.getByRole('combobox', { name: 'Academic Year' })).toBeVisible();
      await waitFor(() =>
        expect(mocks.dispatch).toHaveBeenCalledWith(
          expect.objectContaining({
            type: 'globalState/setCurrentYear',
            payload: expect.objectContaining({ id: 'year-a' }),
          })
        )
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('updates the shared academic year after confirmation on the Finance Dashboard', async () => {
    mocks.pathname = '/finance/dashboard';
    mocks.confirm.mockResolvedValueOnce(true);
    render(<GlobalAcademicSearch />);
    const selector = screen.getByRole('combobox', { name: 'Academic Year' });
    expect(selector).toHaveValue('2026-2027');
    fireEvent.mouseDown(selector);
    fireEvent.click(await screen.findByRole('option', { name: '2027-2028' }));

    await waitFor(() =>
      expect(mocks.dispatch).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'globalState/setCurrentYear',
          payload: expect.objectContaining(mocks.years.items[1]),
        })
      )
    );
  });

  it.each(['/academic/curriculumSubjects', '/student/setup', '/student/setup/'])(
    'sets a complete context on %s without claiming a year-only state is the current context',
    async (pathname) => {
      mocks.pathname = pathname;
      mocks.options = [
        {
          label: '2025-2026 / GSEB / Gujarati',
          value: 'previous-gseb-gujarati',
          academicYear: { id: 'year-2025', name: '2025-2026' },
          board: { id: 'gseb', name: 'GSEB' },
          medium: { id: 'gujarati', name: 'Gujarati' },
        } as GlobalAcademicSearchOption,
      ];
      render(<GlobalAcademicSearch />);
      const selector = screen.getByRole('combobox', { name: 'Academic Year, Board and Medium' });
      expect(selector).toHaveValue('');
      mocks.dispatch.mockClear();
      fireEvent.mouseDown(selector);
      fireEvent.click(await screen.findByRole('option', { name: mocks.options[0].label }));
      await waitFor(() =>
        expect(mocks.confirm).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Change Academic Year, Board and Medium',
            confirmText: undefined,
            message:
              'Are you sure you want to set academic year, board and medium to 2025-2026 / GSEB / Gujarati?',
          })
        )
      );
      expect(selector).toHaveValue('');
      expect(mocks.dispatch).not.toHaveBeenCalled();
    }
  );

  it('uses the visible complete context for the change message', async () => {
    mocks.pathname = '/academic/curriculumSubjects';
    const makeOption = (id: string, label: string) =>
      ({
        value: id,
        label,
        academicYear: { id, name: label.split(' / ')[0] },
        board: { id: `${id}-board`, name: label.split(' / ')[1] },
        medium: { id: `${id}-medium`, name: label.split(' / ')[2] },
      }) as GlobalAcademicSearchOption;
    mocks.selectedOption = makeOption('year-a', '2026-2027 / CBSE / English');
    mocks.options = [mocks.selectedOption, makeOption('year-b', '2025-2026 / GSEB / Gujarati')];
    render(<GlobalAcademicSearch />);
    const selector = screen.getByRole('combobox', { name: 'Academic Year, Board and Medium' });
    expect(selector).toHaveValue(mocks.selectedOption.label);
    fireEvent.mouseDown(selector);
    fireEvent.click(await screen.findByRole('option', { name: mocks.options[1].label }));
    await waitFor(() =>
      expect(mocks.confirm).toHaveBeenCalledWith(
        expect.objectContaining({
          message:
            'Are you sure you want to change academic year, board and medium from 2026-2027 / CBSE / English to 2025-2026 / GSEB / Gujarati?',
        })
      )
    );
    expect(selector).toHaveValue(mocks.selectedOption.label);
    expect(mocks.dispatch).not.toHaveBeenCalled();
  });

  it('omits unassigned hierarchy years and selects the authorized year on Student entry', async () => {
    mocks.pathname = '/student/dashboard';
    mocks.scope.isAdmin = false;
    mocks.scope.accessibleHierarchy = [
      {
        academicYearId: 'year-a',
        academicYearName: '2026-2027',
        hasFullBoardAccess: false,
        boards: [],
      },
      {
        academicYearId: 'year-b',
        academicYearName: '2027-2028',
        hasFullBoardAccess: true,
        boards: [],
      },
    ];
    render(<GlobalAcademicSearch />);
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Academic Year' }));
    expect(await screen.findByRole('option', { name: '2027-2028' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: '2026-2027' })).not.toBeInTheDocument();
    await waitFor(() =>
      expect(mocks.dispatch).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'globalState/setCurrentYear',
          payload: expect.objectContaining(mocks.years.items[1]),
        })
      )
    );
  });

  it.each([
    '/student',
    '/student/onboarding/setup',
    '/student/admissions/forms',
    '/communication',
    '/communication/settings/announcementType',
    '/communication/announcement',
    '/transport',
    '/transport/reports-analytics',
    '/transport/settings/vehicle',
  ])('uses year-only copy on %s and preserves selection when cancelled', async (pathname) => {
    mocks.pathname = pathname;
    render(<GlobalAcademicSearch />);
    const selector = screen.getByRole('combobox', { name: 'Academic Year' });
    fireEvent.mouseDown(selector);
    fireEvent.click(await screen.findByRole('option', { name: '2027-2028' }));
    await waitFor(() =>
      expect(mocks.confirm).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Change academic year',
          confirmText: 'Change year',
        })
      )
    );
    expect(mocks.dispatch).not.toHaveBeenCalled();
    expect(
      screen.queryByRole('combobox', { name: 'Academic Year, Board and Medium' })
    ).not.toBeInTheDocument();
  });

  it.each(['/finance/fee-collection', '/hr/dashboard'])(
    'leaves existing confirmation behavior unchanged on %s',
    async (pathname) => {
      mocks.pathname = pathname;
      render(<GlobalAcademicSearch />);
      fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Academic Year' }));
      fireEvent.click(await screen.findByRole('option', { name: '2027-2028' }));
      await waitFor(() =>
        expect(mocks.confirm).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Change Academic Year, Board and Medium',
            confirmText: undefined,
          })
        )
      );
      expect(mocks.dispatch).not.toHaveBeenCalled();
    }
  );
});
