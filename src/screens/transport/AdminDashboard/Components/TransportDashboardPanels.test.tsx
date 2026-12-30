import type {
  TransportDashboardTasksData,
  TransportDashboardPhase2Data,
} from 'src/redux/transport/dashboard-phase2-api';

import { it, vi, expect, describe } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, fireEvent } from '@testing-library/react';

import {
  TransportDashboardTodayPanels,
  TransportDashboardAnalyticsPanels,
} from './TransportDashboardPanels';

vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden /> }));
vi.mock('src/components/chart', () => ({
  Chart: ({ type, series }: { type: string; series: { name?: string; data?: unknown[] }[] }) => (
    <div data-chart-type={type}>
      {series.map((item, index) =>
        typeof item === 'object' && item.name ? (
          <span key={item.name}>
            {item.name}: {JSON.stringify(item.data)}
          </span>
        ) : (
          <span key={index}>{String(item)}</span>
        )
      )}
    </div>
  ),
  useChart: vi.fn((options: unknown) => options),
}));

const theme = createTheme(defaultSettings);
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
    drivers: 2,
    attendants: 1,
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
      hasAssignmentGap: false,
    },
    {
      id: 'trip-2',
      scheduledTripId: 'trip-2',
      routeId: 'route-1',
      routeName: 'North Route',
      direction: 'Drop',
      startTime: '14:00',
      endTime: '15:00',
      vehicle: 'GJ01AB1234',
      driver: 'Driver One',
      status: 'Scheduled',
      unmarkedStudentCount: null,
      hasAssignmentGap: false,
    },
  ],
  attention: {
    unmarkedStudents: 2,
    assignmentGaps: 0,
    pendingRequests: 0,
    expiringDocuments: 0,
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
    weekly: [{ label: '12 Dec – 18 Dec', completed: 5, started: 8 }],
    monthly: [{ label: 'Dec', completed: 15, started: 21 }],
  },
  mostUsedStops: [{ stopId: 'stop-1', stopName: 'Dindoli', studentCount: 12 }],
  zoneDemand: {
    pickup: [{ zoneName: 'South', studentCount: 12 }],
    drop: [],
    both: [{ zoneName: 'South', studentCount: 12 }],
  },
  reminders: [
    {
      id: 'r-1',
      type: 'ServiceDue',
      entityId: 'bus-1',
      entityName: 'Bus 1',
      dueDate: '2026-12-20',
      description: 'Service due',
    },
  ],
  recentActivity: [
    {
      id: 'activity-1',
      activity: 'Route created',
      details: 'North Route',
      occurredAt: '2026-12-17T08:00:00+05:30',
      target: { kind: 'route', id: 'route-1' },
    },
  ],
  seatAllocation: { required: 30, assigned: 22, unassigned: 8 },
  vehicleAvailability: [{ vehicleType: 'Bus', active: 4, maintenance: 1 }],
  membershipGrowth: [
    { label: '10 Dec', members: 24 },
    { label: '17 Dec', members: 30 },
  ],
  snapshotDate: '2026-12-17',
};
const tasks: TransportDashboardTasksData = {
  asOf: overview.asOf,
  serviceDate: overview.serviceDate,
  queues: [
    {
      id: 'unmarked-attendance',
      label: 'Unmarked student attendance',
      count: 2,
      priority: 'dueToday',
      category: 'attendance',
    },
  ],
};

function renderToday(
  props: Partial<React.ComponentProps<typeof TransportDashboardTodayPanels>> = {}
) {
  return render(
    <ThemeProvider theme={theme}>
      <TransportDashboardTodayPanels
        overview={overview}
        isLoading={false}
        tasks={tasks}
        direction="Both"
        onOpenTask={vi.fn()}
        {...props}
      />
    </ThemeProvider>
  );
}

function renderAnalytics(
  props: Partial<React.ComponentProps<typeof TransportDashboardAnalyticsPanels>> = {}
) {
  return render(
    <ThemeProvider theme={theme}>
      <TransportDashboardAnalyticsPanels
        overview={overview}
        isLoading={false}
        direction="Both"
        {...props}
      />
    </ThemeProvider>
  );
}

describe('Transport Dashboard Phase 2 panels', () => {
  it('renders Today metrics and opens the actual task queue and permitted destinations', () => {
    const openTask = vi.fn();
    renderToday({
      direction: 'Pickup',
      onOpenTask: openTask,
      links: {
        members: '/transport/member-management',
        operation: (trip) => `/transport/attendance?tripId=${trip.id}`,
      },
      activityHref: (target) => `/transport/routes?routeId=${target.id}`,
      quickActions: [
        {
          label: 'Assign seats',
          icon: 'mdi:seat-passenger',
          href: '/transport/seating-arrangement',
        },
      ],
    });
    expect(
      screen.getByRole('link', { name: /^View approved transport requests, 30/ })
    ).toBeVisible();
    expect(screen.getByText('2 drivers · 1 attendant')).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Open North Route Pickup attendance' })
    ).toHaveAttribute('href', '/transport/attendance?tripId=trip-1');
    expect(
      screen.queryByRole('link', { name: 'Open North Route Drop attendance' })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Assign seats' })).toHaveAttribute(
      'href',
      '/transport/seating-arrangement'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Unmarked student attendance, 2 tasks' }));
    expect(openTask).toHaveBeenCalledWith('unmarked-attendance');
    expect(screen.getByRole('link', { name: 'Open Route created record' })).toHaveAttribute(
      'href',
      '/transport/routes?routeId=route-1'
    );
    expect(screen.queryByText('Seat Allocation')).not.toBeInTheDocument();
  });

  it('keeps Today overview and allows retry when task information is unavailable', () => {
    const retry = vi.fn();
    renderToday({ tasks: undefined, onRetryTasks: retry });
    expect(screen.getByText('Total Members')).toBeVisible();
    expect(screen.getByText('Task information unavailable.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it('shows all analytics and uses only selected direction and truthful count series', () => {
    renderAnalytics({ direction: 'Pickup', links: { seating: '/transport/seating-arrangement' } });
    const chart = within(screen.getByRole('region', { name: 'Pickup / Drop Utilization' }));
    expect(chart.getByText('Pickup: [20]')).toBeVisible();
    expect(chart.queryByText(/Drop: \[/)).not.toBeInTheDocument();
    [
      'Route Capacity',
      'Recorded Attendance',
      'Most Used Stops',
      'Zone-wise Transport Demand',
      'Seat Allocation',
      'Vehicle Availability',
      'Transport Membership Growth',
    ].forEach((title) => expect(screen.getByRole('region', { name: title })).toBeVisible());
    expect(screen.queryByText('Total Members')).not.toBeInTheDocument();
    const attendance = within(screen.getByRole('region', { name: 'Recorded Attendance' }));
    expect(attendance.getByText('Started: [8]')).toBeVisible();
    fireEvent.click(attendance.getByRole('button', { name: 'Monthly' }));
    expect(attendance.getByText('Started: [21]')).toBeVisible();
    expect(screen.getByRole('link', { name: 'View seat allocation details' })).toHaveAttribute(
      'href',
      '/transport/seating-arrangement'
    );
  });

  it('distinguishes an unavailable seat metric from a genuine empty selection', () => {
    const { rerender } = renderAnalytics({ overview: { ...overview, seatAllocation: null } });
    expect(screen.getByText('Seat allocation information unavailable.')).toBeVisible();
    rerender(
      <ThemeProvider theme={theme}>
        <TransportDashboardAnalyticsPanels
          overview={{ ...overview, seatAllocation: { required: 0, assigned: 0, unassigned: 0 } }}
          isLoading={false}
          direction="Both"
        />
      </ThemeProvider>
    );
    expect(screen.getByText('No seats required for this selection.')).toBeVisible();
  });

  it('does not represent an unavailable utilization scope as a zero-member chart', () => {
    renderAnalytics({ direction: 'Drop' });
    expect(screen.getByText('Pickup or drop utilization information unavailable.')).toBeVisible();
  });
});
