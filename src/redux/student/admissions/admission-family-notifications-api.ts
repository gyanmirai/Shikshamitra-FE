import { api } from 'src/redux/service';
import { communicationType, studentAdmissionsCrmType } from 'src/redux/tagTypes';

export type AdmissionFamilyNotificationKind = 'decision' | 'document-reminder';

export type AdmissionFamilyCampaign = {
  campaignId: string;
  status: string;
  subject?: string | null;
  body?: string | null;
  requiresApproval?: boolean;
  canRetry?: boolean;
};

type FamilyNotificationContext = {
  concurrencyStamp?: string | null;
  canPrepareDecision: boolean;
  canPrepareDocumentReminder: boolean;
  canApprove?: boolean;
  canPublish?: boolean;
  decisionRecipient?: string | null;
  documentReminderRecipient?: string | null;
  decisionCampaign?: AdmissionFamilyCampaign | null;
  documentReminderCampaign?: AdmissionFamilyCampaign | null;
};

const route = (applicationId: string) =>
  `/student/enrollment/admissions/applications/${encodeURIComponent(applicationId)}/family-notifications`;
const tag = (applicationId: string) => ({
  type: studentAdmissionsCrmType.admissionApplication,
  id: `FAMILY-NOTIFICATIONS-${applicationId}`,
});
const unwrap = <T>(response: { data: T }) => response.data;

export const admissionFamilyNotificationsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getAdmissionFamilyNotifications: builder.query<FamilyNotificationContext, string>({
      query: route,
      transformResponse: unwrap<FamilyNotificationContext>,
      providesTags: (_result, _error, applicationId) => [tag(applicationId)],
    }),
    prepareAdmissionFamilyNotification: builder.mutation<
      AdmissionFamilyCampaign,
      {
        applicationId: string;
        kind: AdmissionFamilyNotificationKind;
        input: { concurrencyStamp: string; idempotencyKey: string; retryCampaignId?: string };
      }
    >({
      query: ({ applicationId, kind, input }) => ({
        url: `${route(applicationId)}/${kind}`,
        method: 'POST',
        body: input,
      }),
      transformResponse: unwrap<AdmissionFamilyCampaign>,
      invalidatesTags: (_result, error, { applicationId }) =>
        error ? [] : [tag(applicationId), communicationType.communicationDashboard],
    }),
  }),
});

export const {
  useGetAdmissionFamilyNotificationsQuery,
  usePrepareAdmissionFamilyNotificationMutation,
} = admissionFamilyNotificationsApi;
