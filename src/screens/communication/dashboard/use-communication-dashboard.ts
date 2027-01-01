import type { RootState } from 'src/redux/store';
import type { IGroup } from 'src/screens/calendar/GroupManagement/Components/type';
import type { ScheduleCalendarItem } from 'src/redux/communication/schoolScheduleApi';
import type { CommunicationSetupState } from 'src/redux/communication/setup/communicationSetupApi';

import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { skipToken } from '@reduxjs/toolkit/query';
import { hasGrantedPermission } from 'src/utils/permissions';
import { useGetFeedbackQueueQuery } from 'src/redux/communication/feedbackApi';
import { useGetAppointmentWorklistQuery } from 'src/redux/communication/appointmentApi';
import { useGetGroupsQuery } from 'src/redux/calendar/GroupManagement/groupManagementApi';
import { useCommunicationSetupStateQuery } from 'src/redux/communication/setup/communicationSetupApi';
import { useGetCommunicationDeliveryPerformanceQuery } from 'src/redux/communication/communicationApi';
import { useGetAnnouncementDashboardQuery } from 'src/redux/communication/dashboard/communicationDashboardApi';
import {
  useGetSchoolSchedulesQuery,
  useGetSchoolScheduleCalendarQuery,
} from 'src/redux/communication/schoolScheduleApi';
import {
  communicationPermissions,
  communicationSettingsVisibility,
  communicationSetupViewPermissions,
} from 'src/constants/comminication-menu';

import { formatDeliveryPeriod } from './delivery-performance-utils';
import { isCalendarResponse } from '../meetings/scheduleCalendarModel';
import { ANNOUNCEMENT_TIME_ZONE } from '../announcement/announcementDateTime';
import { communicationSetupSettings } from '../setup/communication-setup-catalog';

import type { DashboardSection } from './components/CommunicationAnalysis';
import type { CommunicationActivityRange } from './delivery-performance-utils';

export type CommunicationDashboardTab = 'overview' | 'analysis' | 'checklist';

type ReadQuery<T> = {
  currentData?: T;
  isFetching: boolean;
  isError: boolean;
  error?: unknown;
  refetch: () => unknown;
  isUninitialized?: boolean;
};

const queryOptions = {
  refetchOnMountOrArgChange: true,
  refetchOnFocus: true,
  refetchOnReconnect: true,
};

const isForbidden = (error: unknown) =>
  typeof error === 'object' && error !== null && 'status' in error && error.status === 403;

function section<T>(query: ReadQuery<T>): DashboardSection<T> {
  const forbidden = isForbidden(query.error);
  return {
    data: forbidden ? undefined : query.currentData,
    isFetching: query.isFetching,
    isError: query.isError,
    forbidden,
    retry: () => {
      query.refetch();
    },
  };
}

function mapSection<T, U>(source: DashboardSection<T>, map: (data: T) => U): DashboardSection<U> {
  return { ...source, data: source.data === undefined ? undefined : map(source.data) };
}

function combineSections<T, U, R>(
  left: DashboardSection<T>,
  right: DashboardSection<U>,
  map: (leftData: T, rightData: U) => R
): DashboardSection<R> {
  return {
    data:
      left.data === undefined || right.data === undefined ? undefined : map(left.data, right.data),
    isFetching: left.isFetching || right.isFetching,
    isError: left.isError || right.isError,
    forbidden: left.forbidden || right.forbidden,
    retry: () => {
      if (!left.forbidden) left.retry();
      if (!right.forbidden) right.retry();
    },
  };
}

function schoolInstant(date: string, zone: string) {
  return dayjs.tz(date, zone).toISOString();
}

function addSchoolDays(date: string, amount: number) {
  return dayjs.utc(date).add(amount, 'day').format('YYYY-MM-DD');
}

const scheduleStates = ['Draft', 'Scheduled', 'Ongoing', 'Completed', 'Cancelled'] as const;
const appointmentStatuses = ['Pending', 'Approved', 'Declined', 'Cancelled'] as const;

function scheduleAnalysis(items: ScheduleCalendarItem[], from: string, to: string) {
  // Calendar includes overlapping occurrences. Analysis counts starts within the displayed period.
  const starts = items.filter((item) => {
    const start = dayjs(item.date.start).valueOf();
    return start >= dayjs(from).valueOf() && start < dayjs(to).valueOf();
  });
  return {
    meetings: starts.filter(
      (item) => item.kind === 'Meeting' && item.state !== 'Draft' && item.state !== 'Cancelled'
    ).length,
    events: starts.filter(
      (item) => item.kind === 'Event' && item.state !== 'Draft' && item.state !== 'Cancelled'
    ).length,
    states: scheduleStates.map((label) => ({
      label,
      value: starts.filter((item) => item.state === label).length,
    })),
  };
}

export function useCommunicationDashboard(
  tab: CommunicationDashboardTab,
  selectedRange?: CommunicationActivityRange
) {
  const year = useSelector((state: RootState) => state.globalState.currentYear);
  const { permissions, sessionContext, user } = useSelector((state: RootState) => state.auth);
  const has = (name: string | string[]) => hasGrantedPermission(permissions, name);
  const canViewDashboard = has('Communication.Dashboard.View');
  const canViewHistory = has(communicationPermissions.history);
  const canViewReports = has(communicationPermissions.root);
  const canViewAnnouncements = has(communicationPermissions.announcementView);
  const canViewSchedules = has(communicationPermissions.root);
  const canViewAppointments = has(communicationPermissions.appointmentsView);
  const canViewFeedback = has(communicationPermissions.feedbackView);
  const canViewGroups = has(communicationPermissions.groupManagement);
  const identityKey =
    sessionContext?.accountMode === 'tenant' && sessionContext.tenantId && user?.sub
      ? `${sessionContext.tenantId}:${user.sub}`
      : '';
  const canViewSetup =
    Boolean(identityKey) &&
    communicationSettingsVisibility.every(has) &&
    has(communicationSetupViewPermissions);
  const yearId = year?.id;
  const ready = Boolean(yearId && canViewDashboard);
  const analysis = tab === 'analysis';
  const checklist = tab === 'checklist';

  const deliveryQuery = useGetCommunicationDeliveryPerformanceQuery(
    ready && yearId ? { academicYearId: yearId, ...selectedRange } : skipToken,
    queryOptions
  );
  const announcementQuery = useGetAnnouncementDashboardQuery(
    ready && yearId && canViewAnnouncements && identityKey
      ? { academicYearId: yearId, identityKey, ...selectedRange }
      : skipToken,
    queryOptions
  );
  const delivery = ready ? section(deliveryQuery) : undefined;
  const announcements =
    ready && canViewAnnouncements && identityKey ? section(announcementQuery) : undefined;
  const zone = announcements?.data?.timeZone ?? delivery?.data?.timeZone ?? ANNOUNCEMENT_TIME_ZONE;
  const snapshot = announcements?.data ?? delivery?.data;
  const today = dayjs(snapshot?.generatedAt).tz(zone).format('YYYY-MM-DD');
  const activityRange = selectedRange ?? {
    fromDate: snapshot?.fromDate ?? addSchoolDays(today, -6),
    toDate: snapshot?.toDate ?? today,
  };
  const tomorrow = addSchoolDays(today, 1);
  const todayStart = schoolInstant(today, zone);
  const tomorrowStart = schoolInstant(tomorrow, zone);
  const from = schoolInstant(activityRange.fromDate, zone);
  const periodEnd = schoolInstant(addSchoolDays(activityRange.toDate, 1), zone);
  const periodLabel = formatDeliveryPeriod(activityRange);

  const calendarQuery = useGetSchoolScheduleCalendarQuery(
    ready && yearId && canViewSchedules && !checklist
      ? {
          academicYearId: yearId,
          status: 'All',
          from: analysis ? from : todayStart,
          to: analysis ? periodEnd : tomorrowStart,
        }
      : skipToken,
    queryOptions
  );
  const recentSchedulesQuery = useGetSchoolSchedulesQuery(
    ready && yearId && canViewSchedules && checklist
      ? { academicYearId: yearId, status: 'All', skipCount: 0, maxResultCount: 5 }
      : skipToken,
    queryOptions
  );
  const appointmentQuery = useGetAppointmentWorklistQuery(
    ready && canViewAppointments && !checklist
      ? {
          status: 'Pending',
          skipCount: 0,
          maxResultCount: 1,
          includeItems: false,
          ...(analysis ? { createdFrom: from, createdTo: periodEnd } : {}),
        }
      : skipToken,
    queryOptions
  );
  const pastAppointmentsQuery = useGetAppointmentWorklistQuery(
    ready && canViewAppointments && checklist
      ? {
          status: 'Pending',
          skipCount: 0,
          maxResultCount: 1,
          includeItems: false,
          startTo: todayStart,
        }
      : skipToken,
    queryOptions
  );
  const todayAppointmentsQuery = useGetAppointmentWorklistQuery(
    ready && canViewAppointments && checklist
      ? {
          status: 'Pending',
          skipCount: 0,
          maxResultCount: 1,
          includeItems: false,
          startFrom: todayStart,
          startTo: tomorrowStart,
        }
      : skipToken,
    queryOptions
  );
  const futureAppointmentsQuery = useGetAppointmentWorklistQuery(
    ready && canViewAppointments && checklist
      ? {
          status: 'Pending',
          skipCount: 0,
          maxResultCount: 1,
          includeItems: false,
          startFrom: tomorrowStart,
        }
      : skipToken,
    queryOptions
  );
  const awaitingFeedbackQuery = useGetFeedbackQueueQuery(
    ready && canViewFeedback
      ? {
          skipCount: 0,
          maxResultCount: 1,
          includeItems: false,
          hasFeedback: false,
          ...(analysis ? { createdFrom: from, createdTo: periodEnd } : {}),
        }
      : skipToken,
    queryOptions
  );
  const sentFeedbackQuery = useGetFeedbackQueueQuery(
    ready && canViewFeedback && analysis
      ? {
          skipCount: 0,
          maxResultCount: 1,
          includeItems: false,
          hasFeedback: true,
          createdFrom: from,
          createdTo: periodEnd,
        }
      : skipToken,
    queryOptions
  );
  const groupsQuery = useGetGroupsQuery(
    ready && yearId && canViewGroups && !checklist
      ? { academicYearId: yearId, includeDetails: false, maxResultCount: 5 }
      : skipToken,
    queryOptions
  );
  const setupQuery = useCommunicationSetupStateQuery(
    ready && yearId && canViewSetup && !analysis
      ? { academicYearId: yearId, tenantCacheKey: identityKey }
      : skipToken,
    queryOptions
  );

  const calendar = ready && canViewSchedules && !checklist ? section(calendarQuery) : undefined;
  if (calendar?.data !== undefined && !isCalendarResponse(calendar.data)) {
    calendar.data = undefined;
    calendar.isError = true;
  }
  const appointments =
    ready && canViewAppointments && !checklist ? section(appointmentQuery) : undefined;
  const awaitingFeedback = ready && canViewFeedback ? section(awaitingFeedbackQuery) : undefined;
  const groups =
    ready && canViewGroups && !checklist
      ? section(groupsQuery as ReadQuery<{ items: IGroup[]; totalCount: number }>)
      : undefined;
  const setup =
    ready && canViewSetup && !analysis
      ? mapSection(section(setupQuery), (data: CommunicationSetupState) => ({
          ...data,
          checks: data.checks.filter((check) =>
            communicationSetupSettings.some(
              (setting) => setting.key === check.key && has(setting.permission)
            )
          ),
        }))
      : undefined;

  const queries = [
    deliveryQuery,
    announcementQuery,
    calendarQuery,
    recentSchedulesQuery,
    appointmentQuery,
    pastAppointmentsQuery,
    todayAppointmentsQuery,
    futureAppointmentsQuery,
    awaitingFeedbackQuery,
    sentFeedbackQuery,
    groupsQuery,
    setupQuery,
  ];
  const refreshable = queries.filter(
    (query) => !query.isUninitialized && !isForbidden(query.error)
  );

  return {
    year,
    canViewDashboard,
    canViewHistory,
    canViewReports,
    canViewAnnouncements,
    canViewSchedules,
    canViewAppointments,
    canViewFeedback,
    canViewGroups,
    canViewSetup,
    today,
    zone,
    activityRange,
    periodLabel,
    refreshing: refreshable.some((query) => query.isFetching),
    canRefresh: refreshable.length > 0,
    refresh: () => {
      refreshable.forEach((query) => query.refetch());
    },
    delivery,
    announcements,
    calendar,
    appointments,
    awaitingFeedback,
    groups,
    setup,
    recentSchedules:
      ready && canViewSchedules && checklist ? section(recentSchedulesQuery) : undefined,
    pastAppointments:
      ready && canViewAppointments && checklist ? section(pastAppointmentsQuery) : undefined,
    todayAppointments:
      ready && canViewAppointments && checklist ? section(todayAppointmentsQuery) : undefined,
    futureAppointments:
      ready && canViewAppointments && checklist ? section(futureAppointmentsQuery) : undefined,
    analysisProps: {
      canViewHistory,
      delivery,
      announcements,
      schedules:
        calendar && mapSection(calendar, (data) => scheduleAnalysis(data, from, periodEnd)),
      appointments:
        appointments &&
        mapSection(appointments, (data) => ({
          counts: appointmentStatuses.map((status) => ({
            label: status === 'Declined' ? 'Rejected' : status,
            value: data.counts[status] ?? 0,
          })),
        })),
      feedback:
        awaitingFeedback &&
        combineSections(awaitingFeedback, section(sentFeedbackQuery), (awaiting, sent) => ({
          withFeedback: sent.totalCount,
          awaitingFeedback: awaiting.totalCount,
        })),
      groups:
        groups &&
        mapSection(groups, (data) => ({
          totalCount: data.totalCount,
          items: data.items.flatMap((item) =>
            typeof item.studentCount === 'number' && typeof item.employeeCount === 'number'
              ? [
                  {
                    name: item.name,
                    studentCount: item.studentCount,
                    employeeCount: item.employeeCount,
                  },
                ]
              : []
          ),
        })),
      periodLabel,
    },
  };
}

export type CommunicationDashboardData = ReturnType<typeof useCommunicationDashboard>;
