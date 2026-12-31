import type {
  TransportDashboardTasksData,
  TransportDashboardPhase2Data,
} from 'src/redux/transport/dashboard-phase2-api';

import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { render, screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import {
  transportPaths,
  transportPermissions,
  transportRequestPermissions,
  transportAttendancePermissions,
  transportSchoolLocationPermissions,
} from 'src/constants/transport-menu';
import {
  useGetTransportDashboardTodayQuery,
  useGetTransportDashboardTasksQuery,
  useGetTransportDashboardAnalyticsQuery,
  useGetTransportDashboardTaskRecordsQuery,
} from 'src/redux/transport/dashboard-phase2-api';

import TransportAdminDashboard from '.';
import { dashboardAccess, targetDestination } from './dashboard-phase2-model';

const { invalidateTags } = vi.hoisted(() => ({
  invalidateTags: vi.fn(() => ({ type: 'dashboard/refresh' })),
}));
vi.mock('src/redux/transport/dashboard-phase2-api', () => ({
  useGetTransportDashboardTodayQuery: vi.fn(),
  useGetTransportDashboardAnalyticsQuery: vi.fn(),
  useGetTransportDashboardTasksQuery: vi.fn(),
  useGetTransportDashboardTaskRecordsQuery: vi.fn(),
  transportDashboardPhase2Api: { util: { invalidateTags } },
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
  usePathname: () => '/transport/dashboard',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));
vi.mock('src/screens/student/records/use-birthday-school-day', () => ({
  useBirthdaySchoolDay: () => '2026-12-17',
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden /> }));
vi.mock('src/components/chart', () => ({
  Chart: () => <div />,
  useChart: vi.fn((options: unknown) => options),
}));

const refetch = vi.fn();
const theme = createTheme(defaultSettings);
const todayQuery = vi.mocked(useGetTransportDashboardTodayQuery);
const analyticsQuery = vi.mocked(useGetTransportDashboardAnalyticsQuery);
const tasksQuery = vi.mocked(useGetTransportDashboardTasksQuery);
const recordsQuery = vi.mocked(useGetTransportDashboardTaskRecordsQuery);
const overview: TransportDashboardPhase2Data = {
  asOf: '2026-12-17T08:15:00+05:30',
  serviceDate: '2026-12-17',
  attendanceAvailable: true,
  totals: {
    members: 30,
    studentMembers: 25,
    employeeMembers: 5,
    staff: 3,
    assignedDrivers: 2,
    vehicles: 5,
    activeVehicles: 4,
    maintenanceVehicles: 1,
    routes: 4,
    publishedRoutes: 3,
    draftRoutes: 1,
  },
  operations: [
    {
      id: 'trip-1',
      scheduledTripId: 'trip-1',
      routeId: 'route-1',
      routeName: 'North Route',
      direction: 'Pickup',
      startTime: '07:00',
      endTime: '08:00',
      vehicle: 'GJ01AB1234',
      driver: 'Driver One',
      status: 'InProgress',
      unmarkedStudentCount: 2,
      hasAssignmentGap: true,
    },
  ],
  attention: {
    unmarkedStudents: 2,
    assignmentGaps: 1,
    pendingRequests: 6,
    expiringDocuments: 0,
    farePending: 0,
  },
  routeCapacity: [],
  attendance: { daily: [], weekly: [], monthly: [] },
  mostUsedStops: [],
  zoneDemand: { pickup: [], drop: [], both: [] },
  reminders: [],
  routeOptions: [{ id: 'route-1', name: 'North Route' }],
  recentActivity: [],
  seatAllocation: { required: 30, assigned: 22, unassigned: 8 },
  vehicleAvailability: [],
  membershipGrowth: [],
  snapshotDate: '2026-12-17',
};
const tasks: TransportDashboardTasksData = {
  asOf: overview.asOf,
  serviceDate: overview.serviceDate,
  queues: [
    {
      id: 'unmarked-attendance',
      label: 'Unmarked student attendance',
      category: 'attendance',
      priority: 'dueToday',
      count: 2,
    },
    {
      id: 'pending-requests',
      label: 'Pending transport requests',
      category: 'requests',
      priority: 'pending',
      count: 1,
    },
  ],
};
const readyResult = <T,>(data: T) => ({
  data,
  currentData: data,
  isFetching: false,
  isLoading: false,
  isError: false,
  refetch,
});
const grants = (names: string[]) => names.map((name) => ({ name, isGranted: true }));

function renderDashboard(permissions: string[] = [], yearId = 'year-1', dashboard = true) {
  const store = configureStore({
    reducer: {
      globalState: () => ({
        currentYear: { id: yearId, startDate: '2026-06-01', endDate: '2027-03-31' },
      }),
      auth: () => ({
        user: { sub: 'admin-1', tenantid: 'tenant-1' },
        permissions: grants(
          dashboard ? [transportPermissions.dashboard, ...permissions] : permissions
        ),
      }),
      confirmPopup: () => ({ isChanges: false }),
    },
  });
  return render(
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <LocalizationProvider dateAdapter={AdapterDayjs}>
          <TransportAdminDashboard />
        </LocalizationProvider>
      </ThemeProvider>
    </Provider>
  );
}

describe('Transport Dashboard Phase 2 workspace', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState(null, '', '/transport/dashboard');
    todayQuery.mockReturnValue(readyResult(overview) as ReturnType<typeof todayQuery>);
    analyticsQuery.mockReturnValue(readyResult(overview) as ReturnType<typeof analyticsQuery>);
    tasksQuery.mockReturnValue(readyResult(tasks) as ReturnType<typeof tasksQuery>);
    recordsQuery.mockReturnValue(
      readyResult({
        queue: tasks.queues[1],
        totalCount: 1,
        items: [
          {
            id: 'request-1',
            name: 'Aarav Patel',
            detail: 'New transport',
            date: '2026-12-17',
            status: 'Pending',
            target: { kind: 'request', id: 'request-1' },
          },
        ],
      }) as ReturnType<typeof recordsQuery>
    );
  });

  it('uses the current school date and independently loads Today and task counts, not Analytics', () => {
    renderDashboard([transportSchoolLocationPermissions.view, transportAttendancePermissions.view]);
    expect(todayQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        academicYearId: 'year-1',
        date: '2026-12-17',
        direction: 'Both',
        identityKey: expect.stringContaining('admin-1:tenant-1'),
      }),
      expect.objectContaining({ skip: false, pollingInterval: 60000 })
    );
    expect(tasksQuery).toHaveBeenCalledWith(
      expect.objectContaining({ date: '2026-12-17' }),
      expect.objectContaining({ skip: false })
    );
    expect(analyticsQuery).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ skip: true })
    );
    expect(screen.getByText('Total Members')).toBeVisible();
    expect(screen.queryByText('Recorded Attendance')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Setup guide' })).toHaveAttribute(
      'href',
      transportPaths.setup
    );
    expect(
      screen.getByRole('link', { name: 'Open North Route Pickup attendance' })
    ).toHaveAttribute(
      'href',
      '/transport/attendance?tripId=trip-1&direction=Pickup&date=2026-12-17'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Unmarked student attendance, 2 tasks' }));
    expect(new URLSearchParams(window.location.search).get('queue')).toBe('unmarked-attendance');
    expect(new URLSearchParams(window.location.search).get('tab')).toBe('tasks');
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(invalidateTags).toHaveBeenCalledOnce();
  });

  it('loads only Analytics and preserves the URL date range, route and direction', () => {
    window.history.replaceState(
      null,
      '',
      '/transport/dashboard?tab=analytics&period=custom&from=2026-12-01&to=2026-12-10&route=route-1&direction=Drop'
    );
    renderDashboard();
    expect(todayQuery).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ skip: true })
    );
    expect(tasksQuery).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ skip: true })
    );
    expect(analyticsQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        from: '2026-12-01',
        to: '2026-12-10',
        routeId: 'route-1',
        direction: 'Drop',
      }),
      expect.objectContaining({ skip: false })
    );
    expect(screen.getByRole('tab', { name: 'Analytics' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Seat Allocation')).toBeVisible();
    expect(screen.queryByText('Total Members')).not.toBeInTheDocument();
  });

  it('opens a scoped read-only summary preview on the member metric', () => {
    const queue = {
      id: 'snapshot-members',
      label: 'Total Members',
      category: 'requests',
      priority: 'pending',
      count: 30,
    };
    recordsQuery.mockReturnValue(
      readyResult({
        queue,
        totalCount: 30,
        items: [
          {
            id: 'member-1',
            name: 'Aarav Patel',
            detail: 'Student',
            routeName: 'North Route',
            status: 'Active',
            target: { kind: 'member', id: 'member-1' },
          },
        ],
      }) as ReturnType<typeof recordsQuery>
    );
    renderDashboard([transportRequestPermissions.view]);
    fireEvent.click(screen.getByRole('button', { name: /^View transport members, 30/ }));
    expect(screen.getByRole('dialog', { name: 'Total Members' })).toBeVisible();
    expect(screen.getByText('30 matching records')).toBeVisible();
    expect(screen.getByText('Aarav Patel')).toBeVisible();
    expect(recordsQuery).toHaveBeenCalledWith(
      expect.objectContaining({ queue: 'snapshot-members', date: '2026-12-17', direction: 'Both' }),
      expect.anything()
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close Total Members' }));
    expect(screen.queryByRole('dialog', { name: 'Total Members' })).not.toBeInTheDocument();
  });

  it('loads the selected Tasks queue and links the exact application to its permitted review workflow', () => {
    window.history.replaceState(
      null,
      '',
      '/transport/dashboard?tab=tasks&queue=pending-requests&category=requests'
    );
    renderDashboard([
      transportPermissions.applicationManagement,
      transportRequestPermissions.write,
    ]);
    expect(todayQuery).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ skip: true })
    );
    expect(analyticsQuery).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ skip: true })
    );
    expect(recordsQuery).toHaveBeenCalledWith(
      expect.objectContaining({ queue: 'pending-requests', skipCount: 0, maxResultCount: 10 }),
      expect.anything()
    );
    expect(screen.getByText('Aarav Patel')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Review request for Aarav Patel' })).toHaveAttribute(
      'href',
      '/transport/application-management?requestId=request-1&action=review'
    );
    expect(screen.getByRole('heading', { name: 'Task queues' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Columns' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Export page' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Filters' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Unmarked student attendance, 2 due today' })
    ).not.toBeInTheDocument();
  });

  it('does not display stale metric data or query without scope or dashboard access', () => {
    todayQuery.mockReturnValue({
      ...readyResult(overview),
      currentData: undefined,
      isFetching: true,
    } as ReturnType<typeof todayQuery>);
    const view = renderDashboard([], 'year-2');
    expect(screen.queryByText('GJ01AB1234')).not.toBeInTheDocument();
    view.unmount();
    const setup = renderDashboard([transportSchoolLocationPermissions.view], 'year-1', false);
    expect(todayQuery).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ skip: true })
    );
    expect(screen.queryByText('Total Members')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Setup guide' })).toHaveAttribute(
      'href',
      transportPaths.setup
    );
    setup.unmount();
    renderDashboard([], '');
    expect(todayQuery).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ skip: true })
    );
    expect(
      screen.getByText('Select an academic year to view transport dashboard data.')
    ).toBeVisible();
  });

  it('suppresses data on access denial and does not expose unauthorized mutation actions', () => {
    todayQuery.mockReturnValue({
      ...readyResult(overview),
      isError: true,
      error: { status: 403 },
    } as ReturnType<typeof todayQuery>);
    renderDashboard();
    expect(
      screen.getByText('You do not have access to the selected transport dashboard.')
    ).toBeVisible();
    expect(screen.queryByText('GJ01AB1234')).not.toBeInTheDocument();
    const request = { kind: 'request' as const, id: 'request-1' };
    expect(targetDestination(request, dashboardAccess([]), 'pending-requests')).toBeUndefined();
    expect(
      targetDestination(
        request,
        dashboardAccess(grants([transportPermissions.applicationManagement])),
        'pending-requests'
      )?.label
    ).toBe('View request');
  });

  it('preserves record-specific seating and vehicle targets', () => {
    const access = dashboardAccess(
      grants([
        transportPermissions.vehicleManagement,
        transportPermissions.applicationManagement,
        transportRequestPermissions.write,
      ])
    );
    expect(
      targetDestination(
        {
          kind: 'seating',
          id: 'route',
          routeId: 'route',
          assignmentId: 'assignment',
          scheduledTripId: 'trip',
          direction: 'Drop',
          date: '2026-12-17',
        },
        access,
        'unassigned-seats'
      )?.href
    ).toBe(
      '/transport/seating-arrangement?routeId=route&tripId=trip&direction=Drop&date=2026-12-17&assignmentId=assignment'
    );
    expect(
      targetDestination(
        { kind: 'vehicle', id: 'vehicle', section: 'documents' },
        access,
        'missing-documents'
      )?.href
    ).toBe('/transport/vehicle-management?vehicleId=vehicle&section=documents&action=edit');
  });
});
