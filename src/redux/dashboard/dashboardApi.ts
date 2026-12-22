import type { DashboardPresentationRole } from 'src/screens/mainDashboard/dashboard-focus-types';
import type {
  DashboardWidget,
  DashboardTemplate,
  DashboardDateRange,
  DashboardActionItem,
  DashboardModuleSnapshot,
} from 'src/screens/mainDashboard/dashboard-types';

import { api } from 'src/redux/service';
import { dashboardType } from 'src/redux/tagTypes';

export type DashboardSummaryQuery = {
  dashboardTemplate: DashboardTemplate;
  academicYearId?: string;
  from?: string;
  to?: string;
  studentId?: string;
  presentationRole?: DashboardPresentationRole;
  accessKey?: string;
};

export type DashboardSummaryResponse = {
  presentationRole?: unknown;
  students?: unknown;
  selectedStudentId?: unknown;
  focus?: unknown;
  dashboardTemplate?: string;
  academicYearId?: string;
  dateRange?: Partial<DashboardDateRange>;
  scopeLabel?: string;
  dataState?: 'live' | 'partial';
  generatedAtUtc?: string;
  kpiCards?: DashboardWidget[];
  actionItems?: DashboardActionItem[];
  riskAlerts?: DashboardActionItem[];
  calendarItems?: DashboardActionItem[];
  moduleSnapshots?: DashboardModuleSnapshot[];
  announcements?: DashboardActionItem[];
  zoneErrors?: Record<string, string>;
};

export type DashboardWidgetMetadataResponse = {
  id?: string;
  zone?: string;
  drilldownUrl?: string;
  requiredPermissions?: string[];
  owner?: string;
};

export const buildDashboardSummaryQueryParams = ({
  dashboardTemplate,
  academicYearId,
  from,
  to,
  studentId,
  presentationRole,
}: DashboardSummaryQuery): Record<string, string> => {
  const params: Record<string, string> = {
    dashboardTemplate,
  };

  if (academicYearId?.trim()) {
    params.academicYearId = academicYearId.trim();
  }

  if (from?.trim()) {
    params.from = from.trim();
  }

  if (to?.trim()) {
    params.to = to.trim();
  }
  if (studentId?.trim()) params.studentId = studentId.trim();
  if (presentationRole) params.presentationRole = presentationRole;

  return params;
};

export const dashboardApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getDashboardSummary: builder.query<DashboardSummaryResponse, DashboardSummaryQuery>({
      query: (query) => ({
        url: '/dashboard/summary',
        params: buildDashboardSummaryQueryParams(query),
        timeout: 45_000,
      }),
      providesTags: [dashboardType.summary],
    }),
    getDashboardWidgetMetadata: builder.query<DashboardWidgetMetadataResponse[], void>({
      query: () => ({
        url: '/dashboard/widgets',
      }),
      providesTags: [dashboardType.summary],
    }),
  }),
});

export const { useGetDashboardSummaryQuery, useGetDashboardWidgetMetadataQuery } = dashboardApi;
