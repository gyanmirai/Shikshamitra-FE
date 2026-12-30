import { api } from 'src/redux/service';
import { studentType, studentTakeAttendanceType } from 'src/redux/tagTypes';

import { dashboardTabCacheSeconds } from './student-dashboard-cache';

import type {
  StudentDashboardScope,
  StudentDashboardQueryIdentity,
} from './student-module-dashboard-types';

export type AdminDashboardInput = StudentDashboardQueryIdentity &
  StudentDashboardScope & {
    academicYearId: string;
    date?: string;
    workspace?: 'staff';
  };

export type AdminDashboardPeriod = AdminDashboardInput & {
  from: string;
  to: string;
  groupBy: 'day' | 'week' | 'month';
  module?: 'all' | 'admissions' | 'onboarding';
  includeWorkflows?: boolean;
};

export type AdminActivityMetric = {
  id: string;
  label: string;
  value: number;
  href?: string | null;
};
export type AdminActivityRow = {
  id: string;
  metric: string;
  name: string;
  reference?: string | null;
  className?: string | null;
  divisionName?: string | null;
  occurredAt: string;
  href?: string | null;
};
export type AdminActivity = {
  generatedAt: string;
  from: string;
  to: string;
  groupBy: string;
  milestones: AdminActivityMetric[];
  buckets: { from: string; to: string; values: AdminActivityMetric[] }[];
  conversion: {
    inquiries: number;
    submitted: number;
    finalized: number;
    rate: number | null;
    asOf: string;
  } | null;
  recent: AdminActivityRow[];
  workflows?: {
    id: string;
    name: string;
    version: number;
    stages: {
      id: string;
      label: string;
      value: number;
      averageDays?: number | null;
      href?: string | null;
    }[];
  }[];
};

export type AdminAttendancePoint = {
  from: string;
  to: string;
  expectedRegisters: number;
  submittedRegisters: number;
  registerCompletion: number | null;
  attendanceRate: number | null;
  coverageComplete: boolean;
};
export type AdminAttendanceAnalytics = {
  from: string | null;
  to: string | null;
  generatedAt: string;
  timeZone: string;
  points: AdminAttendancePoint[];
  classes: {
    standardId: string;
    className: string;
    divisionId?: string | null;
    divisionName?: string | null;
    expectedRegisters: number;
    submittedRegisters: number;
    coverage: number | null;
    attendanceRate: number | null;
    href: string;
  }[];
  reportHref: string;
};

export type PrincipalAttendanceInsights = {
  schoolDate: string;
  timeZone: string;
  generatedAt: string;
  from: string | null;
  to: string | null;
  lowAttendanceClasses: AdminAttendanceAnalytics['classes'];
  repeatedAbsences: {
    studentId: string;
    enrollmentId: string;
    studentName: string;
    standardId: string;
    divisionId?: string | null;
    className: string;
    divisionName?: string | null;
    consecutiveDays: number;
    from: string;
    to: string;
    href: string;
  }[];
  lowAttendanceClassCount: number;
  repeatedAbsenceStudentCount: number;
  repeatedAbsenceDetailsVisible: boolean;
  reportHref: string;
};

export type PrincipalEnrollmentGrowth = {
  from: string;
  to: string;
  groupBy: string;
  generatedAt: string;
  points: { from: string; to: string; newEnrollments: number; activeStudents: number | null }[];
  verifiedEnrollmentCount: number;
  unknownEnrollmentDates: number;
  currentActiveStudents: number;
  netGrowth: number | null;
  headcountHistoryComplete: boolean;
  href: string;
};

export type AdminDashboardModule =
  'all' | 'admissions' | 'onboarding' | 'records' | 'attendance' | 'notification';
export type AdminTaskPriority = 'overdue' | 'dueToday' | 'pending';
export type AdminTaskQueue = {
  id: string;
  module: Exclude<AdminDashboardModule, 'all'>;
  priority: AdminTaskPriority;
  label: string;
  count: number;
  href?: string | null;
};
export type AdminTaskRow = {
  id: string;
  name: string;
  reference?: string | null;
  className?: string | null;
  divisionName?: string | null;
  work: string;
  status: string;
  owner?: string | null;
  dueAt?: string | null;
  href?: string | null;
};
export type AdminTaskSummary = {
  generatedAt: string;
  schoolDate: string;
  queues: AdminTaskQueue[];
};
export type AdminDashboardPage<T> = { totalCount: number; items: T[] };
export type AdminTaskPage = AdminDashboardPage<AdminTaskRow> & { queue: AdminTaskQueue };
type Pagination = { skipCount: number; maxResultCount: number; search?: string };

const tags = [{ type: studentType.student, id: 'MODULE-DASHBOARD' }] as const;
const admissionsTags = [
  ...tags,
  { type: studentType.student, id: 'MODULE-DASHBOARD-admissions' },
] as const;
const attendanceTags = [
  ...tags,
  { type: studentType.student, id: 'MODULE-DASHBOARD-attendance' },
  { type: studentTakeAttendanceType.studentTakeAttendance, id: 'WORKSPACE' },
] as const;
const taskTags = [
  ...attendanceTags,
  { type: studentType.student, id: 'MODULE-DASHBOARD-admissions' },
  { type: studentType.student, id: 'MODULE-DASHBOARD-records' },
] as const;
const unwrap = <T>(result: T | { data: T }): T =>
  result && typeof result === 'object' && 'data' in result ? result.data : (result as T);

export const studentAdminDashboardApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getPrincipalAttendanceInsights: builder.query<
      PrincipalAttendanceInsights,
      AdminDashboardInput & { schoolDate: string; from?: string }
    >({
      query: ({ identityKey: _identityKey, ...params }) => ({
        url: '/students/dashboard/principal/attendance-insights',
        params,
      }),
      transformResponse: (
        response: PrincipalAttendanceInsights | { data: PrincipalAttendanceInsights }
      ) => unwrap(response),
      providesTags: attendanceTags,
      keepUnusedDataFor: dashboardTabCacheSeconds,
    }),
    getPrincipalEnrollmentGrowth: builder.query<PrincipalEnrollmentGrowth, AdminDashboardPeriod>({
      query: ({ identityKey: _identityKey, ...params }) => ({
        url: '/students/dashboard/principal/enrollment-growth',
        params,
      }),
      transformResponse: (
        response: PrincipalEnrollmentGrowth | { data: PrincipalEnrollmentGrowth }
      ) => unwrap(response),
      providesTags: taskTags,
      keepUnusedDataFor: dashboardTabCacheSeconds,
    }),
    getAdminDashboardActivity: builder.query<
      AdminActivity,
      AdminDashboardPeriod & { includeConversion?: boolean }
    >({
      query: ({ identityKey: _identityKey, workspace, ...params }) => ({
        url: `/students/dashboard/${workspace ?? 'admin'}/activity`,
        params,
      }),
      transformResponse: (response: AdminActivity | { data: AdminActivity }) => unwrap(response),
      providesTags: admissionsTags,
      keepUnusedDataFor: dashboardTabCacheSeconds,
    }),
    getAdminDashboardActivityRecords: builder.query<
      AdminDashboardPage<AdminActivityRow>,
      AdminDashboardPeriod & Pagination & { metric: string }
    >({
      query: ({ identityKey: _identityKey, workspace, metric, ...params }) => ({
        url: `/students/dashboard/${workspace ?? 'admin'}/activity/${encodeURIComponent(metric)}`,
        params,
      }),
      transformResponse: (
        response:
          AdminDashboardPage<AdminActivityRow> | { data: AdminDashboardPage<AdminActivityRow> }
      ) => unwrap(response),
      providesTags: admissionsTags,
      keepUnusedDataFor: 0,
    }),
    getAdminDashboardAttendanceAnalytics: builder.query<
      AdminAttendanceAnalytics,
      AdminDashboardPeriod
    >({
      query: ({ identityKey: _identityKey, workspace, ...params }) => ({
        url: `/students/dashboard/${workspace ?? 'admin'}/analytics/attendance`,
        params,
      }),
      transformResponse: (
        response: AdminAttendanceAnalytics | { data: AdminAttendanceAnalytics }
      ) => unwrap(response),
      providesTags: attendanceTags,
      keepUnusedDataFor: dashboardTabCacheSeconds,
    }),
    getAdminDashboardTasks: builder.query<AdminTaskSummary, AdminDashboardInput>({
      query: ({ identityKey: _identityKey, workspace, ...params }) => ({
        url: `/students/dashboard/${workspace ?? 'admin'}/tasks`,
        params,
      }),
      transformResponse: (response: AdminTaskSummary | { data: AdminTaskSummary }) =>
        unwrap(response),
      providesTags: taskTags,
      keepUnusedDataFor: dashboardTabCacheSeconds,
    }),
    getAdminDashboardTaskRecords: builder.query<
      AdminTaskPage,
      AdminDashboardInput & Pagination & { queue: string }
    >({
      query: ({ identityKey: _identityKey, workspace, queue, ...params }) => ({
        url: `/students/dashboard/${workspace ?? 'admin'}/tasks/${encodeURIComponent(queue)}`,
        params,
      }),
      transformResponse: (response: AdminTaskPage | { data: AdminTaskPage }) => unwrap(response),
      providesTags: taskTags,
      keepUnusedDataFor: dashboardTabCacheSeconds,
    }),
  }),
});

export const {
  useGetPrincipalAttendanceInsightsQuery,
  useGetPrincipalEnrollmentGrowthQuery,
  useGetAdminDashboardActivityQuery,
  useGetAdminDashboardActivityRecordsQuery,
  useGetAdminDashboardAttendanceAnalyticsQuery,
  useGetAdminDashboardTasksQuery,
  useGetAdminDashboardTaskRecordsQuery,
} = studentAdminDashboardApi;
