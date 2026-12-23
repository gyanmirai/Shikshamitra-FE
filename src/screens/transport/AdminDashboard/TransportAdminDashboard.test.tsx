import type { TransportDashboardOverview } from 'src/redux/transport/vehicle-management/dashboard-report-api';

import { Provider } from 'react-redux';
import { useChart } from 'src/components/chart';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';
import { STUDENT_EMPTY_STATE_SRC } from 'src/assets/illustrations/student-character-asset';
import { useGetTransportDashboardOverviewQuery } from 'src/redux/transport/vehicle-management/dashboard-report-api';
import {
  transportPaths,
  transportPermissions,
  transportAttendancePermissions,
  transportSchoolLocationPermissions,
} from 'src/constants/transport-menu';

import TransportAdminDashboard from '.';

vi.mock('src/redux/transport/vehicle-management/dashboard-report-api', () => ({
  useGetTransportDashboardOverviewQuery: vi.fn(),
}));

vi.mock('src/components/iconify', () => ({
  Iconify: () => <span aria-hidden />,
}));

vi.mock('src/components/chart', () => ({
  Chart: ({ series }: { series: { name?: string }[] }) => (
    <div>{series.map((item) => item?.name && <span key={item.name}>{item.name}</span>)}</div>
  ),
  useChart: vi.fn((options: unknown) => options),
}));

const mockedOverviewQuery = vi.mocked(useGetTransportDashboardOverviewQuery);
const theme = createTheme(defaultSettings);
const refetch = vi.fn();
const overview: TransportDashboardOverview = {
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
      flaggedRiderCount: 1,
      hasAssignmentGap: true,
    },
  ],
  attention: {
    flaggedRiders: 1,
    unmarkedStudents: 2,
    assignmentGaps: 1,
    pendingRequests: 6,
    expiringDocuments: 1,
    farePending: 0,
  },
  routeCapacity: [
    {
      routeId: 'route-1',
      routeName: 'North Route',
      occupiedSeats: 20,
      capacity: 40,
      usagePercent: 50,
      pickupUsagePercent: 50,
      dropUsagePercent: null,
      pickupOccupiedSeats: 20,
      dropOccupiedSeats: null,
    },
  ],
  attendance: {
    daily: [{ label: '17 Dec', completed: 2, started: 3 }],
    weekly: [{ label: '12 Dec – 18 Dec', completed: 0, started: 0 }],
    monthly: [],
  },
  mostUsedStops: [{ stopId: 'stop-1', stopName: 'Dindoli', studentCount: 12 }],
  zoneDemand: {
    pickup: [{ zoneName: 'South', studentCount: 12 }],
    drop: [],
    both: [{ zoneName: 'South', studentCount: 12 }],
  },
  reminders: [
    {
      id: 'reminder-1',
      type: 'ServiceDue',
      entityId: 'bus-1',
      entityName: 'Bus 1',
      dueDate: '2026-12-20',
      description: 'Service due',
    },
  ],
};

function renderDashboard(permissions: string[] = [], yearId = 'year-1', hasDashboardAccess = true) {
  const grants = hasDashboardAccess
    ? [transportPermissions.dashboard, ...permissions]
    : permissions;
  const store = configureStore({
    reducer: {
      globalState: () => ({ currentYear: { id: yearId } }),
      auth: () => ({ permissions: grants.map((name) => ({ name, isGranted: true })) }),
    },
  });
  return render(
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <TransportAdminDashboard />
      </ThemeProvider>
    </Provider>
  );
}

function mockOverview(result: Record<string, unknown>) {
  mockedOverviewQuery.mockReturnValue({ refetch, ...result } as ReturnType<
    typeof useGetTransportDashboardOverviewQuery
  >);
}

describe('TransportAdminDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockOverview({
      currentData: overview,
      data: overview,
      isLoading: false,
      isFetching: false,
      isError: false,
    });
  });

  it('shows the setup guide link only to permitted users', () => {
    renderDashboard([transportSchoolLocationPermissions.view]);
    expect(screen.getByRole('link', { name: 'Setup guide' })).toHaveAttribute(
      'href',
      transportPaths.setup
    );
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeVisible();
  });

  it('allows setup-only users to open the guide without fetching or displaying dashboard metrics', () => {
    renderDashboard([transportSchoolLocationPermissions.view], 'year-1', false);
    expect(mockedOverviewQuery).toHaveBeenCalledWith(
      { academicYearId: 'year-1' },
      expect.objectContaining({ skip: true })
    );
    expect(screen.getByRole('link', { name: 'Setup guide' })).toHaveAttribute(
      'href',
      transportPaths.setup
    );
    expect(screen.queryByText('Total Members')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Refresh' })).not.toBeInTheDocument();
  });

  it('renders the four metrics, operations, and attendance chart labels from the current scope', () => {
    renderDashboard();
    expect(screen.queryByRole('link', { name: 'Setup guide' })).not.toBeInTheDocument();
    expect(mockedOverviewQuery).toHaveBeenCalledWith(
      { academicYearId: 'year-1' },
      {
        skip: false,
        pollingInterval: 60000,
        skipPollingIfUnfocused: true,
        refetchOnFocus: true,
        refetchOnMountOrArgChange: true,
      }
    );
    [
      'Total Members',
      'Total Staff',
      'Total Vehicles',
      'Total Routes',
      'Recorded Attendance',
      'Most Used Stops',
      'Zone-wise Transport Demand',
    ].forEach((label) => {
      expect(screen.getByText(label)).toBeInTheDocument();
    });
    expect(screen.getAllByText('North Route').length).toBeGreaterThan(0);
    expect(screen.getByText('GJ01AB1234')).toBeInTheDocument();
    expect(screen.getByText('Driver One')).toBeInTheDocument();
    expect(screen.getAllByText('Completed').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Started').length).toBeGreaterThan(0);
    expect(screen.queryByText('Attendance Completed')).not.toBeInTheDocument();
    expect(screen.queryByText('Attendance Started')).not.toBeInTheDocument();
    expect(screen.queryByText('Pending Dues')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Review attendance/ })).not.toBeInTheDocument();
  });

  it('links authorized attention actions to the affected service and pending requests', () => {
    renderDashboard([
      transportAttendancePermissions.view,
      transportPermissions.applicationManagement,
    ]);
    const attendance = screen.getByRole('link', { name: /Review attendance: 2 students/ });
    const url = new URL(attendance.getAttribute('href')!, 'http://localhost');
    expect(url.pathname).toBe('/transport/attendance');
    expect(url.searchParams.get('tripId')).toBe('trip-1');
    expect(url.searchParams.get('direction')).toBe('Pickup');
    expect(url.searchParams.get('date')).toBe('2026-12-17');
    expect(url.searchParams.get('attention')).toBe('unmarked');
    expect(screen.getByRole('link', { name: /Review requests/ })).toHaveAttribute(
      'href',
      '/transport/application-management?status=Pending'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('shows compact operations with 12-hour timings and count-based utilization', () => {
    renderDashboard([transportAttendancePermissions.view]);
    const operations = screen.getByRole('region', { name: "Today's Operations" });
    expect(operations).toHaveTextContent('07:00 AM – 08:00 AM');
    expect(operations).toHaveTextContent('Driver One');
    expect(operations).not.toHaveTextContent('Service');
    const utilization = screen.getByRole('region', { name: 'Pickup / Drop Utilization' });
    expect(utilization).toHaveTextContent('pickup 20 members');
    expect(utilization).not.toHaveTextContent('50%');
  });

  it('groups five stop tiles into two rows and retains the actual student counts', () => {
    const mostUsedStops = [58, 47, 36, 33, 1].map((studentCount, index) => ({
      stopId: `${index + 1}`,
      stopName: `Stop ${index + 1}`,
      studentCount,
    }));
    const data = { ...overview, mostUsedStops };
    mockOverview({ currentData: data, data, isLoading: false, isFetching: false, isError: false });
    renderDashboard();
    const fixedAxis = expect.objectContaining({ min: 0, max: 100, visible: false });
    expect(vi.mocked(useChart)).toHaveBeenCalledWith(
      expect.objectContaining({
        highcharts: expect.objectContaining({
          xAxis: fixedAxis,
          yAxis: fixedAxis,
          series: [
            expect.objectContaining({
              type: 'treemap',
              data: expect.arrayContaining(
                mostUsedStops.map((stop, index) =>
                  expect.objectContaining({
                    name: stop.stopName,
                    value: stop.studentCount,
                    parent: index < 2 ? 'stop-row-0' : 'stop-row-1',
                  })
                )
              ),
            }),
          ],
          plotOptions: expect.objectContaining({
            treemap: expect.objectContaining({
              layoutStartingDirection: 'horizontal',
              levels: expect.arrayContaining([
                expect.objectContaining({ level: 2, layoutStartingDirection: 'vertical' }),
              ]),
              dataLabels: expect.objectContaining({
                enabled: true,
                format: '{point.name}<br/><b>{point.custom.countLabel}</b>',
              }),
            }),
          }),
        }),
      })
    );
    expect(screen.getByRole('region', { name: 'Most Used Stops' })).toHaveTextContent(
      'Stop 5, 1 student'
    );
  });

  it('links the member metric to approved requests only when permitted', () => {
    renderDashboard([transportPermissions.applicationManagement]);
    expect(screen.getByRole('link', { name: 'View approved transport requests' })).toHaveAttribute(
      'href',
      '/transport/application-management?status=Approve'
    );
    expect(screen.getByText('25 students · 5 staff riders')).toBeInTheDocument();
  });

  it('uses the server-provided combined zone count when Both is selected', () => {
    renderDashboard();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Zone demand direction' }));
    fireEvent.click(screen.getByRole('option', { name: 'Both' }));
    const demand = screen.getByRole('region', { name: 'Zone-wise Transport Demand' });
    expect(demand).toHaveTextContent('Student-zone count');
    expect(demand).toHaveTextContent('12 students');
    expect(refetch).not.toHaveBeenCalled();
  });

  it('does not display old-scope metrics while the selected academic year loads', () => {
    mockOverview({ data: overview, currentData: undefined, isFetching: true, isError: false });
    renderDashboard([], 'year-2');
    expect(screen.queryByText('GJ01AB1234')).not.toBeInTheDocument();
    expect(screen.getByText('Transport Dashboard')).toBeInTheDocument();
  });

  it('switches the recorded attendance period without another dashboard request', () => {
    renderDashboard();
    fireEvent.click(screen.getByRole('button', { name: 'Weekly' }));
    expect(screen.getByText('Last 4 weeks')).toBeInTheDocument();
    expect(screen.getByText('No attendance records for this period.')).toBeInTheDocument();
    const attendancePanel = screen.getByRole('region', { name: 'Recorded Attendance' });
    expect(attendancePanel.querySelector('svg image')).toHaveAttribute(
      'href',
      STUDENT_EMPTY_STATE_SRC
    );
    fireEvent.click(screen.getByRole('button', { name: 'Daily' }));
    expect(screen.getByText('Last 7 days')).toBeInTheDocument();
    expect(screen.getAllByText('Started').length).toBeGreaterThan(0);
    expect(refetch).not.toHaveBeenCalled();
    expect(attendancePanel.querySelector('svg image')).not.toBeInTheDocument();
  });

  it('does not query without the academic scope', () => {
    renderDashboard([], '');
    expect(mockedOverviewQuery).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ skip: true })
    );
    expect(
      screen.getByText('Select an academic year to view transport dashboard data.')
    ).toBeInTheDocument();
  });

  it('suppresses stale dashboard data on access denial', () => {
    mockOverview({
      currentData: overview,
      isError: true,
      isFetching: false,
      error: { status: 403 },
    });
    renderDashboard([transportPermissions.dashboard]);
    expect(
      screen.getByText('You do not have access to the selected transport dashboard.')
    ).toBeInTheDocument();
    expect(screen.queryByText('GJ01AB1234')).not.toBeInTheDocument();
  });
});
