import { transportType } from 'src/redux/tagTypes';

import { transportApi } from './transportApi';

import type { TransportDashboardOverview } from './vehicle-management/dashboard-report-api';

export type TransportDashboardDirection = 'Both' | 'Pickup' | 'Drop';
export type TransportDashboardTaskPriority = 'overdue' | 'dueToday' | 'pending';
export type TransportDashboardTaskCategory =
  'attendance' | 'requests' | 'seating' | 'routes' | 'vehicles' | 'staff' | 'pricing';

export type TransportDashboardTarget = {
  kind:
    | 'request'
    | 'attendance'
    | 'seating'
    | 'route'
    | 'vehicle'
    | 'staff'
    | 'pricing'
    | 'stop'
    | 'member'
    | 'staff-directory';
  id?: string | null;
  routeId?: string | null;
  scheduledTripId?: string | null;
  assignmentId?: string | null;
  stopId?: string | null;
  direction?: TransportDashboardDirection | null;
  date?: string | null;
  section?: string | null;
};

export type TransportDashboardActivity = {
  id: string;
  activity: string;
  details: string;
  occurredAt: string;
  target?: TransportDashboardTarget | null;
};

export type TransportDashboardPhase2Data = Omit<
  TransportDashboardOverview,
  'totals' | 'attention'
> & {
  totals: TransportDashboardOverview['totals'] & {
    drivers?: number | null;
    attendants?: number | null;
  };
  attention?: TransportDashboardOverview['attention'] | null;
  routeOptions?: { id: string; name: string }[] | null;
  recentActivity?: TransportDashboardActivity[] | null;
  seatAllocation?: { required: number; assigned: number; unassigned: number } | null;
  vehicleAvailability?: { vehicleType: string; active: number; maintenance: number }[] | null;
  membershipGrowth?: { label: string; members: number }[] | null;
  from?: string | null;
  to?: string | null;
  snapshotDate?: string | null;
};

export type TransportDashboardScope = {
  identityKey: string;
  academicYearId: string;
  routeId?: string;
  direction?: TransportDashboardDirection;
};

export type TransportDashboardTodayQuery = TransportDashboardScope & { date?: string };
export type TransportDashboardAnalyticsQuery = TransportDashboardScope & {
  from?: string;
  to?: string;
};

export type TransportDashboardTaskQueue = {
  id: string;
  label: string;
  category: TransportDashboardTaskCategory;
  priority: TransportDashboardTaskPriority;
  count: number;
};

export type TransportDashboardTasksData = {
  asOf: string;
  serviceDate: string;
  routeName?: string | null;
  queues: TransportDashboardTaskQueue[];
};

export type TransportDashboardTaskRecord = {
  id: string;
  name: string;
  className?: string | null;
  detail?: string | null;
  routeName?: string | null;
  direction?: TransportDashboardDirection | null;
  date?: string | null;
  dueDate?: string | null;
  status?: string | null;
  target?: TransportDashboardTarget | null;
};

export type TransportDashboardTaskPage = {
  queue: TransportDashboardTaskQueue;
  items: TransportDashboardTaskRecord[];
  totalCount: number;
};

export type TransportDashboardTaskQuery = TransportDashboardTodayQuery & {
  queue: string;
  search?: string;
  skipCount: number;
  maxResultCount: number;
};

type Result<T> = T | { data: T };
const unwrapResult = <T>(response: Result<T>): T =>
  response && typeof response === 'object' && 'data' in response
    ? (response as { data: T }).data
    : (response as T);

const dashboardTags = [
  transportType.transportDashboard,
  transportType.transportAttendance,
  transportType.member,
  transportType.seatAllocations,
  transportType.seatLayouts,
  transportType.routeManagement,
  transportType.routeManagementData,
  transportType.vehicleManagement,
  transportType.driverConductorData,
  transportType.stopManagement,
  transportType.vehicleDocuments,
  transportType.maintenanceHistory,
  transportType.maintenanceData,
  transportType.feeConfiguration,
];

export const transportDashboardPhase2Api = transportApi.injectEndpoints({
  endpoints: (builder) => ({
    getTransportDashboardToday: builder.query<
      TransportDashboardPhase2Data,
      TransportDashboardTodayQuery
    >({
      query: ({ identityKey: _identityKey, ...params }) => ({
        url: '/transport/dashboard/today',
        method: 'GET',
        params,
      }),
      transformResponse: unwrapResult<TransportDashboardPhase2Data>,
      providesTags: dashboardTags,
    }),
    getTransportDashboardAnalytics: builder.query<
      TransportDashboardPhase2Data,
      TransportDashboardAnalyticsQuery
    >({
      query: ({ identityKey: _identityKey, ...params }) => ({
        url: '/transport/dashboard/analytics',
        method: 'GET',
        params,
      }),
      transformResponse: unwrapResult<TransportDashboardPhase2Data>,
      providesTags: dashboardTags,
    }),
    getTransportDashboardTasks: builder.query<
      TransportDashboardTasksData,
      TransportDashboardTodayQuery
    >({
      query: ({ identityKey: _identityKey, ...params }) => ({
        url: '/transport/dashboard/tasks',
        method: 'GET',
        params,
      }),
      transformResponse: unwrapResult<TransportDashboardTasksData>,
      providesTags: dashboardTags,
    }),
    getTransportDashboardTaskRecords: builder.query<
      TransportDashboardTaskPage,
      TransportDashboardTaskQuery
    >({
      query: ({ identityKey: _identityKey, queue, ...params }) => ({
        url: `/transport/dashboard/tasks/${encodeURIComponent(queue)}`,
        method: 'GET',
        params,
      }),
      transformResponse: unwrapResult<TransportDashboardTaskPage>,
      providesTags: dashboardTags,
    }),
  }),
});

export const {
  useGetTransportDashboardTodayQuery,
  useGetTransportDashboardAnalyticsQuery,
  useGetTransportDashboardTasksQuery,
  useGetTransportDashboardTaskRecordsQuery,
} = transportDashboardPhase2Api;
