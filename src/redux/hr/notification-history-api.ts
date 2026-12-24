import { api } from 'src/redux/service';
import { employeeType } from 'src/redux/tagTypes';
import { EmployeeApplicationStatus } from 'src/screens/hr/employee-onboarding/status';

import { historyPaging, type HistoryPage, type HistoryRequest } from './history-page';

import type { EmployeeApplication } from './employeeOnboardingApi';

export type AttendanceStatus = 0 | 1 | 2;
export const deliveryStatuses = [
  'PENDING',
  'PROCESSING',
  'FAILED',
  'UNCERTAIN',
  'CANCELLED',
  'ACCEPTED',
] as const;
export type DeliveryStatus = (typeof deliveryStatuses)[number];
type DeliveryRequest = HistoryRequest & { deliveryStatus?: DeliveryStatus };
type AttendanceEmailRule = {
  id: string;
  employeeAttendanceStatusType: AttendanceStatus;
  notificationMethods: number[];
};
type EmailChange = { owner: string } & ({ enable: AttendanceStatus } | { remove: string });

type AttendanceDelivery = {
  id: string;
  receiverName: string;
  receiverRole: string;
  notificationTime: string;
  notificationType: number | string;
  attendanceDate: string | null;
  deliveryStatus: string;
};

type PendingInvitation = Pick<
  EmployeeApplication,
  'id' | 'applicationNumber' | 'fullName' | 'linkLastIssuedAt' | 'tokenExpiresAt'
>;
type Introduction = { introduction: string };
const introductionUrl = '/hr/notifications/invitation-introduction';
const ruleUrl = '/attendance/automated-notifications';

export const notificationHistoryApi = api.injectEndpoints({
  endpoints: (builder) => ({
    attendanceEmailRules: builder.query<HistoryPage<AttendanceEmailRule>, string>({
      providesTags: [employeeType.attendanceEmailRules],
      query: (expectedSessionOwner) => ({
        url: ruleUrl,
        params: { maxResultCount: 100 },
        expectedSessionOwner,
        cache: 'no-store',
      }),
      keepUnusedDataFor: 0,
    }),
    changeAttendanceEmail: builder.mutation<AttendanceEmailRule | void, EmailChange>({
      invalidatesTags: [employeeType.attendanceEmailRules],
      query: (change) =>
        'remove' in change
          ? {
              url: `${ruleUrl}/${encodeURIComponent(change.remove)}`,
              method: 'DELETE',
              expectedSessionOwner: change.owner,
            }
          : {
              url: ruleUrl,
              method: 'POST',
              body: { employeeAttendanceStatusType: change.enable, notificationMethods: [0] },
              expectedSessionOwner: change.owner,
            },
    }),
    attendanceDeliveries: builder.query<HistoryPage<AttendanceDelivery>, DeliveryRequest>({
      query: ({ owner, page, deliveryStatus }) => ({
        url: '/attendance/notifications',
        params: {
          ...historyPaging(page),
          deliveryStatus,
          sorting:
            deliveryStatus === 'PENDING'
              ? 'NotificationTime asc'
              : 'NotificationTime desc, Id desc',
        },
        expectedSessionOwner: owner,
        cache: 'no-store',
      }),
      keepUnusedDataFor: 0,
    }),
    pendingStaffInvitations: builder.query<HistoryPage<PendingInvitation>, HistoryRequest>({
      query: ({ owner, page }) => ({
        url: '/employee-applications',
        params: { ...historyPaging(page), status: EmployeeApplicationStatus.InvitationSent },
        expectedSessionOwner: owner,
        cache: 'no-store',
      }),
      transformResponse: ({ items, totalCount }: HistoryPage<PendingInvitation>) => ({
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
  useAttendanceEmailRulesQuery,
  useChangeAttendanceEmailMutation,
  useAttendanceDeliveriesQuery,
  usePendingStaffInvitationsQuery,
  useInvitationIntroductionQuery,
  useSaveInvitationIntroductionMutation,
} = notificationHistoryApi;
