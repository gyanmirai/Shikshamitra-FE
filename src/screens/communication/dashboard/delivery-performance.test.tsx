import type { DateRangePickerProps } from 'src/components/custom-date-range-picker';
import type { ICustomizableTableProps } from 'src/components/customizabaleTable/types';
import type { CommunicationDeliveryPerformance } from 'src/redux/communication/communicationTypes';

import { skipToken } from '@reduxjs/toolkit/query';
import { ThemeProvider } from '@mui/material/styles';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { communicationPermissions } from 'src/constants/comminication-menu';
import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';

import CommunicationDashboard from './index';
import { DeliveryPerformanceContent } from './components/DeliveryPerformanceContent';

const {
  dashboardQuery,
  announcementQuery,
  calendarQuery,
  recentSchedulesQuery,
  appointmentQuery,
  feedbackQuery,
  groupsQuery,
  setupQuery,
  access,
  inactiveResponse,
  routerPush,
} = vi.hoisted(() => ({
  dashboardQuery: vi.fn(),
  announcementQuery: vi.fn(),
  calendarQuery: vi.fn(),
  recentSchedulesQuery: vi.fn(),
  appointmentQuery: vi.fn(),
  feedbackQuery: vi.fn(),
  groupsQuery: vi.fn(),
  setupQuery: vi.fn(),
  access: { permissions: [] as { name: string; isGranted: boolean }[], authenticated: false },
  inactiveResponse: () => ({
    isUninitialized: true,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
  routerPush: vi.fn((href: string) => {
    window.history.pushState(null, '', href);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }),
}));

vi.mock('next/navigation', async () => {
  const { useSyncExternalStore } = await import('react');
  const subscribe = (notify: () => void) => {
    window.addEventListener('popstate', notify);
    return () => window.removeEventListener('popstate', notify);
  };
  return {
    useSearchParams: () =>
      new URLSearchParams(useSyncExternalStore(subscribe, () => window.location.search)),
    usePathname: () => useSyncExternalStore(subscribe, () => window.location.pathname),
    useRouter: () => ({ push: routerPush, replace: routerPush }),
  };
});
vi.mock('next/link', async () => {
  const { forwardRef } = await import('react');
  type LinkProps = import('react').ComponentPropsWithoutRef<'a'> & { prefetch?: boolean };
  const MockLink = forwardRef<HTMLAnchorElement, LinkProps>(
    ({ href, prefetch, onClick, children, ...props }, ref) => (
      <a
        {...props}
        href={href}
        ref={ref}
        data-prefetch={prefetch}
        onClick={(event) => {
          onClick?.(event);
          if (event.defaultPrevented || !href) return;
          event.preventDefault();
          routerPush(href);
        }}
      >
        {children}
      </a>
    )
  );
  MockLink.displayName = 'MockLink';
  return { default: MockLink };
});

vi.mock('react-redux', () => ({
  useSelector: (selector: (state: unknown) => unknown) =>
    selector({
      globalState: { currentYear: { id: 'year-1', name: '2026-2027' } },
      auth: {
        permissions: access.permissions,
        sessionContext: access.authenticated
          ? { accountMode: 'tenant', tenantId: 'tenant-1' }
          : undefined,
        user: access.authenticated ? { sub: 'user-1' } : undefined,
      },
      confirmPopup: { isChanges: false },
    }),
  useDispatch: () => vi.fn(),
}));
vi.mock('src/redux/communication/communicationApi', () => ({
  useGetCommunicationDeliveryPerformanceQuery: dashboardQuery,
}));
vi.mock('src/redux/communication/dashboard/communicationDashboardApi', () => ({
  useGetAnnouncementDashboardQuery: announcementQuery,
}));
vi.mock('src/redux/communication/schoolScheduleApi', () => ({
  useGetSchoolSchedulesQuery: recentSchedulesQuery,
  useGetSchoolScheduleCalendarQuery: calendarQuery,
}));
vi.mock('src/redux/communication/appointmentApi', () => ({
  useGetAppointmentWorklistQuery: appointmentQuery,
}));
vi.mock('src/redux/communication/feedbackApi', () => ({ useGetFeedbackQueueQuery: feedbackQuery }));
vi.mock('src/redux/calendar/GroupManagement/groupManagementApi', () => ({
  useGetGroupsQuery: groupsQuery,
}));
vi.mock('src/redux/communication/setup/communicationSetupApi', () => ({
  useCommunicationSetupStateQuery: setupQuery,
}));

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/custom-date-range-picker', async () => {
  const { default: dayjs } = await import('dayjs');
  return {
    CustomDateRangePicker: ({ value, onChange, label, helperText }: DateRangePickerProps) => (
      <div>
        <span>{label}</span>
        <span>{value?.map((date) => date?.format('YYYY-MM-DD')).join(' – ')}</span>
        <button
          type="button"
          onClick={() => onChange?.([dayjs('2026-12-01'), dayjs('2026-12-10')])}
        >
          Choose activity dates
        </button>
        <button
          type="button"
          onClick={() => onChange?.([dayjs('2026-01-01'), dayjs('2026-12-10')])}
        >
          Choose oversized date range
        </button>
        {helperText}
      </div>
    ),
  };
});
vi.mock('src/components/chart', () => ({
  Chart: ({
    series,
    options,
  }: {
    series: unknown;
    options?: {
      labels?: string[];
      xaxis?: { categories?: string[] };
      highcharts?: {
        plotOptions?: {
          series?: { point?: { events?: { click?: (this: { index: number }) => void } } };
        };
      };
    };
  }) => {
    const click = options?.highcharts?.plotOptions?.series?.point?.events?.click;
    const labels = options?.labels ?? options?.xaxis?.categories ?? [];
    return (
      <div data-testid="delivery-chart">
        {JSON.stringify(series)}
        {click &&
          labels.map((label, index) => (
            <button key={label} type="button" onClick={() => click.call({ index })}>
              Select {label}
            </button>
          ))}
      </div>
    );
  },
  useChart: (options: unknown) => options,
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({ headerContent, data, columns }: ICustomizableTableProps) => (
    <>
      {headerContent}
      <table aria-label="Channel performance">
        <tbody>
          {data.map((row) => (
            <tr key={row.id}>
              {columns.map((column) => (
                <td key={column.id}>
                  {column.render ? column.render(row[column.id] ?? '-', row) : row[column.id]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  ),
}));

const data: CommunicationDeliveryPerformance = {
  fromDate: '2026-12-12',
  toDate: '2026-12-18',
  timeZone: 'Asia/Kolkata',
  generatedAt: '2026-12-18T10:00:00Z',
  totals: { attempts: 12, confirmed: 8, exceptions: 3, unconfirmed: 1 },
  daily: [
    { date: '2026-12-12', attempts: 10, confirmed: 7, exceptions: 2, unconfirmed: 1 },
    { date: '2026-12-13', attempts: 2, confirmed: 1, exceptions: 1, unconfirmed: 0 },
  ],
  channels: [
    {
      channel: CommunicationChannelType.InApp,
      attempts: 10,
      confirmed: 7,
      exceptions: 2,
      unconfirmed: 1,
    },
    {
      channel: CommunicationChannelType.WebPush,
      attempts: 2,
      confirmed: 1,
      exceptions: 1,
      unconfirmed: 0,
    },
    {
      channel: CommunicationChannelType.Email,
      attempts: 0,
      confirmed: 0,
      exceptions: 0,
      unconfirmed: 0,
    },
  ],
};

const theme = createTheme(defaultSettings);
const renderDashboard = () =>
  render(
    <ThemeProvider theme={theme}>
      <CommunicationDashboard />
    </ThemeProvider>
  );

const analysisCardTitles = [
  'Delivery activity',
  'Delivery outcomes',
  'Delivery attempts by channel',
  'Confirmed share by channel',
  'Announcements published',
  'Announcement engagement',
  'Meeting and event activity',
  'Meeting and event status',
  'Appointment decisions',
  'Suggestion feedback',
  'Audience group membership',
];

const loaded = <T,>(currentData: T) => ({
  currentData,
  isFetching: false,
  isError: false,
  isUninitialized: false,
  refetch: vi.fn(),
});

beforeEach(() => {
  window.history.replaceState(null, '', '/communication/dashboard');
  access.permissions = [];
  access.authenticated = false;
  routerPush.mockClear();
  [
    dashboardQuery,
    announcementQuery,
    calendarQuery,
    recentSchedulesQuery,
    appointmentQuery,
    feedbackQuery,
    groupsQuery,
    setupQuery,
  ].forEach((query) => {
    query.mockReset();
    query.mockImplementation(inactiveResponse);
  });
});

describe('Communication delivery performance', () => {
  it('shows information icons on every analysis chart while its data is loading', () => {
    access.authenticated = true;
    access.permissions = [
      { name: 'Communication.Dashboard.View', isGranted: true },
      { name: communicationPermissions.root, isGranted: true },
      { name: communicationPermissions.announcementView, isGranted: true },
      { name: communicationPermissions.appointmentsView, isGranted: true },
      { name: communicationPermissions.feedbackView, isGranted: true },
      { name: communicationPermissions.groupManagement, isGranted: true },
    ];
    [
      dashboardQuery,
      announcementQuery,
      calendarQuery,
      appointmentQuery,
      feedbackQuery,
      groupsQuery,
    ].forEach((query) =>
      query.mockImplementation((args) =>
        args === skipToken
          ? inactiveResponse()
          : { ...inactiveResponse(), isFetching: true, isUninitialized: false }
      )
    );
    window.history.replaceState(null, '', '/communication/dashboard?tab=analysis');
    renderDashboard();

    analysisCardTitles.forEach((title) => {
      expect(screen.getByRole('button', { name: `${title} information` })).toBeVisible();
    });
  });

  it('uses the shared activity range across tabs while preserving today and current worklists', () => {
    access.authenticated = true;
    access.permissions = [
      { name: 'Communication.Dashboard.View', isGranted: true },
      { name: communicationPermissions.root, isGranted: true },
      { name: communicationPermissions.announcementView, isGranted: true },
      { name: communicationPermissions.appointmentsView, isGranted: true },
      { name: communicationPermissions.feedbackView, isGranted: true },
    ];
    dashboardQuery.mockImplementation((args) =>
      loaded({
        ...data,
        fromDate: args.fromDate ?? data.fromDate,
        toDate: args.toDate ?? data.toDate,
      })
    );
    renderDashboard();

    fireEvent.click(screen.getByRole('button', { name: 'Choose activity dates' }));
    const range = { fromDate: '2026-12-01', toDate: '2026-12-10' };
    expect(dashboardQuery).toHaveBeenLastCalledWith(
      { academicYearId: 'year-1', ...range },
      expect.anything()
    );
    expect(announcementQuery).toHaveBeenLastCalledWith(
      { academicYearId: 'year-1', identityKey: 'tenant-1:user-1', ...range },
      expect.anything()
    );
    expect(calendarQuery).toHaveBeenLastCalledWith(
      {
        academicYearId: 'year-1',
        status: 'All',
        from: '2026-12-17T18:30:00.000Z',
        to: '2026-12-18T18:30:00.000Z',
      },
      expect.anything()
    );

    appointmentQuery.mockClear();
    fireEvent.click(screen.getByRole('tab', { name: 'Analysis' }));
    expect(new URLSearchParams(window.location.search).get('fromDate')).toBe(range.fromDate);
    expect(calendarQuery).toHaveBeenLastCalledWith(
      {
        academicYearId: 'year-1',
        status: 'All',
        from: '2026-11-30T18:30:00.000Z',
        to: '2026-12-10T18:30:00.000Z',
      },
      expect.anything()
    );
    expect(appointmentQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        createdFrom: '2026-11-30T18:30:00.000Z',
        createdTo: '2026-12-10T18:30:00.000Z',
      }),
      expect.anything()
    );
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Checklist' }));
    expect(new URLSearchParams(window.location.search).get('toDate')).toBe(range.toDate);
    expect(dashboardQuery).toHaveBeenLastCalledWith(
      { academicYearId: 'year-1', ...range },
      expect.anything()
    );
    fireEvent.click(screen.getByRole('button', { name: 'Choose oversized date range' }));
    expect(screen.getByText('Select a valid date range of up to 93 days.')).toBeVisible();
    expect(new URLSearchParams(window.location.search).get('toDate')).toBe(range.toDate);
    fireEvent.click(screen.getByRole('button', { name: 'Reset dates' }));
    expect(window.location.search).toBe('?tab=checklist');
    expect(dashboardQuery).toHaveBeenLastCalledWith(
      { academicYearId: 'year-1' },
      expect.anything()
    );
  });

  it('does not display cached delivery data after dashboard view permission is removed', () => {
    dashboardQuery.mockReturnValue({ currentData: data, isFetching: false, isError: false });
    renderDashboard();
    expect(dashboardQuery.mock.calls[0][0]).toBe(skipToken);
    expect(
      screen.getByText('Delivery performance requires Communication Dashboard view permission.')
    ).toBeInTheDocument();
    expect(screen.queryByText('Delivery Outcomes')).not.toBeInTheDocument();
  });

  it('does not offer a refresh or retry after the selected year is forbidden', () => {
    access.permissions = [{ name: 'Communication.Dashboard.View', isGranted: true }];
    dashboardQuery.mockReturnValue({
      currentData: data,
      isFetching: false,
      isError: true,
      error: { status: 403 },
    });
    try {
      renderDashboard();
      expect(screen.getByRole('button', { name: 'Refresh' })).toBeDisabled();
      expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
      expect(screen.queryByText('Delivery Outcomes')).not.toBeInTheDocument();
      expect(
        screen.getByText(/permission to view the entire selected academic year/)
      ).toBeVisible();
    } finally {
      access.permissions = [];
    }
  });

  it('uses shared tabs for overview, chart-only analysis and actionable checklist', () => {
    access.permissions = [
      { name: 'Communication.Dashboard.View', isGranted: true },
      { name: 'Communication.History.View', isGranted: true },
    ];
    dashboardQuery.mockReturnValue({
      currentData: data,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    });
    try {
      renderDashboard();
      expect(screen.getByRole('tab', { name: 'Overview' })).toHaveAttribute(
        'aria-selected',
        'true'
      );
      expect(screen.getByText('Delivery reliability')).toBeVisible();
      fireEvent.click(screen.getByRole('tab', { name: 'Analysis' }));
      expect(screen.getByRole('tab', { name: 'Analysis' })).toHaveAttribute(
        'aria-selected',
        'true'
      );
      expect(window.location.search).toBe('?tab=analysis');
      expect(screen.getAllByTestId('delivery-chart')).toHaveLength(4);
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      expect(screen.queryByText('Delivery reliability')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('tab', { name: 'Checklist' }));
      expect(screen.getByRole('tab', { name: 'Checklist' })).toHaveAttribute(
        'aria-selected',
        'true'
      );
      expect(window.location.search).toBe('?tab=checklist');
      expect(screen.getByRole('link', { name: 'Review delivery exceptions' })).toHaveAttribute(
        'href',
        '/communication/notification-history?fromDate=2026-12-12&toDate=2026-12-18&outcome=2'
      );
    } finally {
      access.permissions = [];
    }
  });

  it.each([
    ['Delivery outcomes', 'Exceptions', 'outcome=2'],
    ['Delivery attempts by channel', 'Website push', 'channel=4'],
    ['Confirmed share by channel', 'Website push', 'outcome=1&channel=4'],
  ])('opens the corresponding history from %s', (region, label, filters) => {
    access.permissions = [
      { name: 'Communication.Dashboard.View', isGranted: true },
      { name: 'Communication.History.View', isGranted: true },
    ];
    dashboardQuery.mockReturnValue(loaded(data));
    window.history.replaceState(null, '', '/communication/dashboard?tab=analysis');
    renderDashboard();

    expect(screen.getByRole('tab', { name: 'Analysis' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(
      within(screen.getByRole('region', { name: region })).getByRole('button', {
        name: `Select ${label}`,
      })
    );

    expect(routerPush).toHaveBeenLastCalledWith(
      `/communication/notification-history?fromDate=2026-12-12&toDate=2026-12-18&${filters}`
    );
  });

  it('keeps delivery charts read-only without history permission', () => {
    access.permissions = [{ name: 'Communication.Dashboard.View', isGranted: true }];
    dashboardQuery.mockReturnValue(loaded(data));
    window.history.replaceState(null, '', '/communication/dashboard?tab=analysis');
    renderDashboard();
    expect(screen.getAllByTestId('delivery-chart')).toHaveLength(4);
    expect(
      within(screen.getByRole('region', { name: 'Delivery outcomes' })).queryByRole('button', {
        name: 'Select Exceptions',
      })
    ).not.toBeInTheDocument();
    expect(routerPush).not.toHaveBeenCalled();
  });

  it('loads permission-scoped sources with count-only family requests and chart-only analysis', () => {
    access.authenticated = true;
    access.permissions = [
      'Communication.Dashboard.View',
      communicationPermissions.root,
      communicationPermissions.announcementView,
      communicationPermissions.appointmentsView,
      communicationPermissions.feedbackView,
      communicationPermissions.groupManagement,
      communicationPermissions.settings.root,
      `${communicationPermissions.settings.announcementType}.View`,
    ].map((name) => ({ name, isGranted: true }));

    const schedule = {
      id: 'schedule-1',
      title: 'Staff meeting',
      kind: 'Meeting',
      state: 'Scheduled',
      date: { key: 'occurrence-1', start: '2026-12-18T04:30:00Z', end: '2026-12-18T05:30:00Z' },
      recurring: false,
      canManage: true,
      allDay: false,
      timeZone: 'Asia/Kolkata',
      failedCount: 2,
    };
    dashboardQuery.mockReturnValue(loaded(data));
    announcementQuery.mockImplementation((args) =>
      args === skipToken
        ? inactiveResponse()
        : loaded({
            fromDate: data.fromDate,
            toDate: data.toDate,
            timeZone: data.timeZone,
            generatedAt: data.generatedAt,
            publishedToday: 2,
            scheduledToday: 1,
            draftCount: 3,
            publishedDaily: [{ date: '2026-12-18', count: 2 }],
            receipts: { inAppSentCount: 8, readCount: 6, acknowledgedCount: 4 },
            recent: [
              {
                id: 'notice-1',
                title: 'Term notice',
                publishedAt: data.generatedAt,
                status: 'Delivered',
              },
            ],
          })
    );
    appointmentQuery.mockImplementation((args) =>
      args === skipToken
        ? inactiveResponse()
        : loaded({
            items: [],
            totalCount: 3,
            counts: { Pending: 3, Approved: 2, Declined: 1, Cancelled: 0 },
          })
    );
    feedbackQuery.mockImplementation((args) =>
      args === skipToken
        ? inactiveResponse()
        : loaded({
            items: [],
            totalCount: args.hasFeedback ? 4 : 2,
          })
    );
    calendarQuery.mockImplementation((args) =>
      args === skipToken ? inactiveResponse() : loaded([schedule])
    );
    recentSchedulesQuery.mockImplementation((args) =>
      args === skipToken ? inactiveResponse() : loaded({ items: [schedule], totalCount: 1 })
    );
    groupsQuery.mockImplementation((args) =>
      args === skipToken
        ? inactiveResponse()
        : loaded({
            items: [{ id: 'group-1', name: 'School group', studentCount: 20, employeeCount: 5 }],
            totalCount: 1,
          })
    );
    setupQuery.mockImplementation((args) =>
      args === skipToken
        ? inactiveResponse()
        : loaded({
            academicYearId: 'year-1',
            concurrencyStamp: 'stamp-1',
            currentKey: null,
            reviewedAt: null,
            deferredKeys: ['announcement-types'],
            checks: [{ key: 'announcement-types', configured: false }],
          })
    );

    renderDashboard();

    expect(announcementQuery).toHaveBeenCalledWith(
      { academicYearId: 'year-1', identityKey: 'tenant-1:user-1' },
      expect.anything()
    );
    expect(appointmentQuery).toHaveBeenCalledWith(
      { status: 'Pending', skipCount: 0, maxResultCount: 1, includeItems: false },
      expect.anything()
    );
    expect(feedbackQuery).toHaveBeenCalledWith(
      { skipCount: 0, maxResultCount: 1, includeItems: false, hasFeedback: false },
      expect.anything()
    );
    expect(calendarQuery).toHaveBeenCalledWith(
      {
        academicYearId: 'year-1',
        status: 'All',
        from: '2026-12-17T18:30:00.000Z',
        to: '2026-12-18T18:30:00.000Z',
      },
      expect.anything()
    );
    expect(groupsQuery).toHaveBeenCalledWith(
      { academicYearId: 'year-1', includeDetails: false, maxResultCount: 5 },
      expect.anything()
    );
    expect(setupQuery).toHaveBeenCalledWith(
      { academicYearId: 'year-1', tenantCacheKey: 'tenant-1:user-1' },
      expect.anything()
    );
    expect(screen.getByText('Term notice')).toBeVisible();
    expect(screen.getByText('Staff meeting')).toBeVisible();
    expect(screen.getByText('Deferred · needs setup')).toBeVisible();
    [
      'Published today',
      "Today's meetings & events",
      'Pending appointments',
      'Awaiting feedback',
      'Quick Actions',
      'Needs attention',
      "Today's agenda",
      'Recent announcements',
      'Delivery reliability',
      'Confirmed delivered',
      'Delivery attempts',
      'Communication setup',
    ].forEach((title) => {
      expect(screen.getByRole('button', { name: `${title} information` })).toBeVisible();
    });

    [appointmentQuery, feedbackQuery, setupQuery, calendarQuery].forEach((query) =>
      query.mockClear()
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Analysis' }));
    const period = {
      createdFrom: '2026-12-11T18:30:00.000Z',
      createdTo: '2026-12-18T18:30:00.000Z',
    };
    expect(appointmentQuery).toHaveBeenCalledWith(
      { status: 'Pending', skipCount: 0, maxResultCount: 1, includeItems: false, ...period },
      expect.anything()
    );
    [true, false].forEach((hasFeedback) => {
      expect(feedbackQuery).toHaveBeenCalledWith(
        { skipCount: 0, maxResultCount: 1, includeItems: false, hasFeedback, ...period },
        expect.anything()
      );
    });
    expect(calendarQuery).toHaveBeenCalledWith(
      { academicYearId: 'year-1', status: 'All', from: period.createdFrom, to: period.createdTo },
      expect.anything()
    );
    expect(setupQuery).toHaveBeenLastCalledWith(skipToken, expect.anything());
    expect(screen.getAllByTestId('delivery-chart')).toHaveLength(11);
    analysisCardTitles.forEach((title) => {
      expect(screen.getByRole('button', { name: `${title} information` })).toBeVisible();
    });
    expect(
      within(screen.getByRole('region', { name: 'Appointment decisions' })).getByTestId(
        'delivery-chart'
      )
    ).toHaveTextContent('[3,2,1,0]');
    expect(
      within(screen.getByRole('region', { name: 'Suggestion feedback' })).getByTestId(
        'delivery-chart'
      )
    ).toHaveTextContent('[4,2]');
    expect(screen.queryByText('Deferred · needs setup')).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    appointmentQuery.mockClear();
    fireEvent.click(screen.getByRole('tab', { name: 'Checklist' }));
    expect(appointmentQuery).toHaveBeenCalledWith(
      {
        status: 'Pending',
        skipCount: 0,
        maxResultCount: 1,
        includeItems: false,
        startTo: '2026-12-17T18:30:00.000Z',
      },
      expect.anything()
    );
    expect(appointmentQuery).toHaveBeenCalledWith(
      {
        status: 'Pending',
        skipCount: 0,
        maxResultCount: 1,
        includeItems: false,
        startFrom: '2026-12-17T18:30:00.000Z',
        startTo: '2026-12-18T18:30:00.000Z',
      },
      expect.anything()
    );
    expect(appointmentQuery).toHaveBeenCalledWith(
      {
        status: 'Pending',
        skipCount: 0,
        maxResultCount: 1,
        includeItems: false,
        startFrom: '2026-12-18T18:30:00.000Z',
      },
      expect.anything()
    );
    expect(recentSchedulesQuery).toHaveBeenCalledWith(
      { academicYearId: 'year-1', status: 'All', skipCount: 0, maxResultCount: 5 },
      expect.anything()
    );
    expect(screen.getByText('Operational checklist')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Operational checklist information' })).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Recent schedule delivery exceptions information' })
    ).toBeVisible();
    expect(screen.getByText('Deferred · needs setup')).toBeVisible();
    expect(screen.queryByTestId('delivery-chart')).not.toBeInTheDocument();
  });

  it('uses the same period and outcome in metric, channel and history drilldowns', () => {
    render(<DeliveryPerformanceContent performance={data} canViewHistory canViewReports />);
    expect(screen.getByRole('link', { name: /View delivery exceptions, 3,/ })).toHaveAttribute(
      'href',
      '/communication/notification-history?fromDate=2026-12-12&toDate=2026-12-18&outcome=2'
    );
    expect(screen.getByRole('link', { name: /View confirmed delivered, 8,/ })).toHaveAttribute(
      'href',
      '/communication/notification-history?fromDate=2026-12-12&toDate=2026-12-18&outcome=1'
    );
    const table = screen.getByRole('table', { name: 'Channel performance' });
    expect(within(table).getByRole('link', { name: 'Website push' })).toHaveAttribute(
      'href',
      '/communication/notification-history?fromDate=2026-12-12&toDate=2026-12-18&channel=4'
    );
    expect(screen.getByTestId('delivery-chart')).toHaveTextContent('"data":[10,2]');
    expect(screen.getByTestId('delivery-chart')).toHaveTextContent('"data":[7,1]');
    expect(within(table).getByText('N/A')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View history' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'View reports' })).toBeVisible();
    expect(
      screen.getByRole('progressbar', { name: 'In-App share of delivery attempts' })
    ).toHaveAttribute('aria-valuetext', '83.3%, 10 attempts');
    expect(
      screen.getByRole('progressbar', { name: 'Email share of delivery attempts' })
    ).toHaveAttribute('aria-valuetext', '0.0%, 0 attempts');
  });

  it('displays a real empty period without inventing a success percentage or unauthorized actions', () => {
    const zero = { attempts: 0, confirmed: 0, exceptions: 0, unconfirmed: 0 };
    const empty: CommunicationDeliveryPerformance = {
      ...data,
      totals: zero,
      daily: data.daily.map((day) => ({ date: day.date, ...zero })),
      channels: data.channels.map((channel) => ({ channel: channel.channel, ...zero })),
    };
    render(
      <DeliveryPerformanceContent
        performance={empty}
        canViewHistory={false}
        canViewReports={false}
      />
    );
    expect(screen.getByText('No delivery activity in this period')).toBeInTheDocument();
    expect(screen.getByText('No delivery attempts in this period.')).toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'Channel performance' });
    expect(within(table).getAllByText('N/A')).toHaveLength(empty.channels.length);
    expect(within(table).queryByText('NaN%')).not.toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', { name: 'In-App share of delivery attempts' })
    ).toHaveAttribute('aria-valuetext', 'N/A, 0 attempts');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByTestId('delivery-chart')).not.toBeInTheDocument();
  });
});
