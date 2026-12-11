import type { PriorityBadgeColor } from '../setting/catalogSettingsApi';

import { communicationType } from 'src/redux/tagTypes';
import { priorityBadgeColors } from 'src/utils/communication-priority-colors';

import { communicationApi } from '../communicationApi';
import { CommunicationImportanceLevel } from '../communicationTypes';
import { channelLabel, importanceValue } from '../communicationMappers';

const mapCampaignStatusToAnnouncementStatus = (status: number) => {
  if (status >= 6) {
    return 2;
  }

  if (status >= 4) {
    return 1;
  }

  return 0;
};

const mapCampaignToAnnouncement = (campaign: any) => {
  const status = mapCampaignStatusToAnnouncementStatus(campaign.status);
  const priorityName =
    campaign.priorityName ||
    CommunicationImportanceLevel[importanceValue(campaign.importanceLevel)];
  const badgeColor = campaign.priorityBadgeColor as PriorityBadgeColor | null;

  return {
    id: campaign.id,
    title: campaign.title,
    description: campaign.body || campaign.description || '',
    audience: [
      ...(campaign.audienceDefinition?.studentIds ?? []).map((id: string) => ({
        kind: 'student',
        value: id,
        label: 'Student',
        name: 'Student',
      })),
      ...(campaign.audienceDefinition?.groupIds ?? []).map((id: string) => ({
        kind: 'group',
        value: id,
        label: 'Group',
        name: 'Group',
      })),
    ],
    startDate: campaign.scheduledAt || campaign.creationTime,
    endDate: campaign.scheduledAt || campaign.creationTime,
    createdBy: 'Communication',
    createdOn: campaign.creationTime,
    status,
    active: status,
    type: [
      {
        id: campaign.announcementTypeId,
        announcementType: campaign.announcementTypeName || campaign.campaignType || 'Announcement',
        color: '#1976d2',
      },
    ],
    durationUnit: '',
    duration: campaign.scheduledAt ? 'Scheduled' : 'Immediate',
    attachment: campaign.attachments || [],
    importance_level: {
      levelName: priorityName,
      description: priorityName,
      color: priorityBadgeColors[badgeColor ?? 'neutral'],
    },
    priorityId: campaign.priorityId,
    priorityBadgeColor: badgeColor,
    link: campaign.linkUrl || '',
    notification_preferences: (campaign.channels || []).map(channelLabel),
    isAllowAcknoledgement: campaign.requiresAcknowledgement,
    viewedBy: campaign.deliveredCount || 0,
  };
};

export const schoolWiseAnnouncementApi = communicationApi.injectEndpoints({
  endpoints: (builder) => ({
    getAnnouncements: builder.query({
      query: (params = {}) => ({
        url: '/announcements',
        method: 'GET',
        params,
      }),
      transformResponse: (response: any) => {
        const mapped = response?.items?.map(mapCampaignToAnnouncement) || [];
        return {
          ...response,
          items: mapped,
          data: mapped,
        };
      },
      providesTags: [communicationType.schoolWiseAnnouncement],
    }),
    addAnnouncement: builder.mutation({
      query: ({ academicYearId, academicMediumId, data }) => ({
        url: '/announcements',
        method: 'POST',
        body: data,
        params: {
          academicYearId,
          academicMediumId,
        },
      }),
      invalidatesTags: [communicationType.schoolWiseAnnouncement],
    }),
    updateAnnouncement: builder.mutation({
      query: ({ academicYearId, academicMediumId, data }) => ({
        url: '/announcements',
        method: 'PUT',
        body: data,
        params: {
          academicYearId,
          academicMediumId,
        },
      }),
      invalidatesTags: [communicationType.schoolWiseAnnouncement],
    }),
    deleteAnnouncement: builder.mutation({
      query: (arg) => {
        const id = typeof arg === 'string' ? arg : arg?.id;
        return {
          url: `/announcements/${id}`,
          method: 'DELETE',
          params: {
            academicYearId: typeof arg === 'string' ? undefined : arg?.academicYearId,
            academicMediumId: typeof arg === 'string' ? undefined : arg?.academicMediumId,
          },
        };
      },
      invalidatesTags: [communicationType.schoolWiseAnnouncement],
    }),
    getAnnouncementById: builder.query({
      query: ({ academicYearId, academicMediumId, id }) => ({
        url: `/announcements/${id}`,
        method: 'GET',
        params: {
          academicYearId,
          academicMediumId,
        },
      }),
      providesTags: [communicationType.schoolWiseAnnouncement],
    }),
    publishAnnouncement: builder.mutation({
      query: (arg) => {
        const id = typeof arg === 'string' ? arg : arg?.id;
        return {
          url: `/announcements/${id}/publish`,
          method: 'PUT',
          params: {
            academicYearId: typeof arg === 'string' ? undefined : arg?.academicYearId,
            academicMediumId: typeof arg === 'string' ? undefined : arg?.academicMediumId,
          },
        };
      },
      invalidatesTags: [communicationType.schoolWiseAnnouncement],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetAnnouncementsQuery,
  useAddAnnouncementMutation,
  useUpdateAnnouncementMutation,
  useDeleteAnnouncementMutation,
  useGetAnnouncementByIdQuery,
  usePublishAnnouncementMutation,
} = schoolWiseAnnouncementApi;
