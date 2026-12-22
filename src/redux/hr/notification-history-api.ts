import { api } from 'src/redux/service';
import { employeeType } from 'src/redux/tagTypes';
import { EmployeeApplicationStatus } from 'src/screens/hr/employee-onboarding/status';

import type { EmployeeApplication } from './employeeOnboardingApi';

type AttendanceDelivery = {
  id: string;
  receiverName: string;
  receiverRole: string;
  notificationTime: string;
  notificationType: number | string;
  isDelivered: boolean;
};

type PendingInvitation = Pick<
  EmployeeApplication,
  'id' | 'applicationNumber' | 'fullName' | 'linkLastIssuedAt' | 'tokenExpiresAt'
>;
type Page<T> = { totalCount: number; items: T[] };
type HistoryRequest = { owner: string; page: number };
type Introduction = { introduction: string };
const introductionUrl = '/hr/notifications/invitation-introduction';
export const notificationPageSize = 10;
const paging = (page: number) => ({
  skipCount: (page - 1) * notificationPageSize,
  maxResultCount: notificationPageSize,
});

export const notificationHistoryApi = api.injectEndpoints({
  endpoints: (builder) => ({
    attendanceDeliveries: builder.query<Page<AttendanceDelivery>, HistoryRequest>({
      query: ({ owner, page }) => ({
        url: '/attendance/notifications',
        params: { ...paging(page), sorting: 'NotificationTime desc, Id desc' },
        expectedSessionOwner: owner,
        cache: 'no-store',
      }),
      keepUnusedDataFor: 0,
    }),
    pendingStaffInvitations: builder.query<Page<PendingInvitation>, HistoryRequest>({
      query: ({ owner, page }) => ({
        url: '/employee-applications',
        params: { ...paging(page), status: EmployeeApplicationStatus.InvitationSent },
        expectedSessionOwner: owner,
        cache: 'no-store',
      }),
      transformResponse: ({ items, totalCount }: Page<PendingInvitation>) => ({
        totalCount,
        items: items.map(
          ({ id, fullName, applicationNumber, linkLastIssuedAt, tokenExpiresAt }) => ({
            id,
            fullName,
            applicationNumber,
            linkLastIssuedAt,
            tokenExpiresAt,
          })
        ),
      }),
      providesTags: [employeeType.employeeApplication],
      keepUnusedDataFor: 0,
    }),
    invitationIntroduction: builder.query<Introduction, string>({
      query: (expectedSessionOwner) => ({
        url: introductionUrl,
        expectedSessionOwner,
        cache: 'no-store',
      }),
      keepUnusedDataFor: 0,
    }),
    saveInvitationIntroduction: builder.mutation<Introduction, Introduction & { owner: string }>({
      query: ({ owner, introduction }) => ({
        url: introductionUrl,
        method: 'PUT',
        body: { introduction },
        expectedSessionOwner: owner,
      }),
    }),
  }),
});

export const {
  useAttendanceDeliveriesQuery,
  usePendingStaffInvitationsQuery,
  useInvitationIntroductionQuery,
  useSaveInvitationIntroductionMutation,
} = notificationHistoryApi;
