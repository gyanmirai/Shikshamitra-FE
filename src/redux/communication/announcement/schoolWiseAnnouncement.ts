import type { IParams } from 'src/components/customizabaleTable/types';
import type {
  ISchoolWiseAnnouncement,
  AnnouncementChannelFormat,
} from 'src/screens/communication/announcement/type';
import type {
  AnnouncementAutoAudience,
  AnnouncementAudienceMode,
} from 'src/screens/communication/announcement/audienceSelection';

import { communicationType } from 'src/redux/tagTypes';
import { priorityBadgeColors } from 'src/utils/communication-priority-colors';
import { AnnouncementStatus } from 'src/enums/communication_announcement_status_type';
import { serializeCommunicationColumnFilters } from 'src/redux/communication/communicationColumnFilters';
import { announcementPriorityOptions } from 'src/screens/communication/announcement/announcementPriority';

import { communicationApi } from '../communicationApi';
import { CommunicationCampaignStatus } from '../communicationTypes';
import { channelLabel, toChannelValue, importanceValue } from '../communicationMappers';

import type {
  CommunicationEmailReach,
  CommunicationCampaignDto,
  CommunicationAcademicScope,
} from '../communicationTypes';

export type AnnouncementWorklistQuery = {
  academicYearId: string;
  scope: CommunicationAcademicScope;
  columnFilters?: IParams['filters'];
  status: string;
  skipCount: number;
  maxResultCount: number;
  search?: string;
};

export type AnnouncementDeliveryStatus = 'Sending' | 'Sent' | 'Failed';

export interface AnnouncementDeliveryRow {
  id: string;
  recipientName: string;
  studentName?: string | null;
  recipientType: string;
  grNumber?: string | null;
  className?: string | null;
  divisionName?: string | null;
  channel: number | string;
  status: number | string;
  sentAt?: string | null;
  failureReason?: string | null;
  canRetry: boolean;
  attemptNumber: number;
}

export type AnnouncementDeliverySelection = {
  announcement: ISchoolWiseAnnouncement;
  status: AnnouncementDeliveryStatus;
};

export type AnnouncementWorklist = {
  items: ISchoolWiseAnnouncement[];
  totalCount: number;
  counts: Partial<Record<string, number>>;
  hasCompletedSending?: boolean;
};

const announcementStatusByName = {
  Draft: AnnouncementStatus.Draft,
  Scheduled: AnnouncementStatus.Scheduled,
  Sending: AnnouncementStatus.Delivered,
  Failed: AnnouncementStatus.Delivered,
  Delivered: AnnouncementStatus.Delivered,
  Completed: AnnouncementStatus.Completed,
  Deleted: AnnouncementStatus.Deleted,
};

function mapCampaignStatusToAnnouncementStatus(
  announcementStatus: keyof typeof announcementStatusByName | null | undefined,
  campaignStatus: CommunicationCampaignStatus,
  deliveredCount: number
) {
  if (announcementStatus && Object.hasOwn(announcementStatusByName, announcementStatus)) {
    return announcementStatusByName[announcementStatus];
  }

  if (campaignStatus === CommunicationCampaignStatus.Cancelled) return AnnouncementStatus.Deleted;
  if (deliveredCount > 0 || campaignStatus === CommunicationCampaignStatus.Sent)
    return AnnouncementStatus.Delivered;

  switch (campaignStatus) {
    case CommunicationCampaignStatus.Scheduled:
      return AnnouncementStatus.Scheduled;
    case CommunicationCampaignStatus.Queued:
    case CommunicationCampaignStatus.Sending:
    case CommunicationCampaignStatus.PartiallyFailed:
    case CommunicationCampaignStatus.Failed:
      return AnnouncementStatus.Delivered;
    default:
      return AnnouncementStatus.Draft;
  }
}

const mapCampaignToAnnouncement = (campaign: any) => {
  const status = mapCampaignStatusToAnnouncementStatus(
    campaign.announcementStatus,
    campaign.status,
    campaign.deliveredCount
  );
  const importance = importanceValue(campaign.importanceLevel);
  const priority =
    announcementPriorityOptions.find(({ value }) => value === importance) ??
    announcementPriorityOptions[0];

  return {
    id: campaign.id,
    title: campaign.title,
    description: campaign.body || campaign.description || '',
    audienceMode:
      campaign.audienceDefinition?.announcementAudienceMode ??
      (campaign.audienceDefinition?.groupIds?.length &&
      !campaign.audienceDefinition?.studentIds?.length
        ? 'CustomGroup'
        : null),
    autoGroup: campaign.audienceDefinition?.autoGroup ?? null,
    templateId: campaign.templateId ?? null,
    channelFormats: (campaign.channelFormats ?? []).flatMap(
      ({ channel, ...format }: AnnouncementChannelFormat) => {
        const value = toChannelValue(channelLabel(channel));
        return value === undefined ? [] : [{ ...format, channel: value }];
      }
    ),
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
        label: campaign.groupNames?.[id] ?? 'Unavailable group',
        name: campaign.groupNames?.[id] ?? 'Unavailable group',
      })),
    ],
    academicYearId: campaign.academicYearId,
    startDate: campaign.scheduledAt ?? null,
    endDate: campaign.dueAt ?? null,
    createdBy: campaign.creatorName || '—',
    createdOn: campaign.creationTime,
    status,
    canEdit: campaign.canEditAnnouncement ?? status === AnnouncementStatus.Draft,
    canManage: campaign.canManageAnnouncement,
    active: status,
    type: campaign.announcementTypeId
      ? [
          {
            id: campaign.announcementTypeId,
            announcementType:
              campaign.announcementTypeName || campaign.campaignType || 'Announcement',
            description: '',
            color: '#1976d2',
          },
        ]
      : [],
    durationUnit: '',
    duration: campaign.scheduledAt ? 'Scheduled' : 'Immediate',
    attachments: campaign.attachments ?? [],
    attachment: (campaign.attachments ?? []).map((file: { url: string }) => file.url),
    priority: priority.value,
    importance_level: {
      levelName: priority.label,
      description: priority.label,
      color: priorityBadgeColors[priority.badgeColor],
    },
    priorityId: campaign.priorityId,
    priorityBadgeColor: priority.badgeColor,
    link: campaign.linkUrl || '',
    notification_preferences: (campaign.channels || []).map(channelLabel),
    isAllowAcknoledgement: campaign.requiresAcknowledgement,
    viewedBy: campaign.deliveredCount || 0,
    sendingCount: campaign.sendingCount ?? 0,
    sentCount: campaign.sentCount ?? 0,
    failedCount: campaign.announcementFailedCount ?? 0,
  };
};

export interface AnnouncementPreview {
  totalRecipients: number;
  unreachableRecipients: number;
  channels: { label: string; reachable: number }[];
  issues: string[];
  canSchedule: boolean;
  email?: CommunicationEmailReach | null;
}

interface AnnouncementPreviewRequest {
  academicYearId: string;
  audienceMode: AnnouncementAudienceMode;
  autoGroup?: AnnouncementAutoAudience;
  groupIds: string[];
  channels: number[];
}

export interface AnnouncementFormatPreview {
  channel: number | string;
  subject?: string | null;
  body: string;
  errors: string[];
  smsUnits?: number;
  smsSegments?: number;
}

interface AnnouncementFormatPreviewRequest {
  academicYearId: string;
  channels: number[];
  channelFormats: AnnouncementChannelFormat[];
  title: string;
  message: string;
  linkUrl?: string;
  startDate: string | null;
  endDate: string | null;
  hasDocuments?: boolean;
}

export const schoolWiseAnnouncementApi = communicationApi.injectEndpoints({
  endpoints: (builder) => ({
    previewAnnouncement: builder.mutation<AnnouncementPreview, AnnouncementPreviewRequest>({
      query: ({ academicYearId, ...body }) => ({
        url: '/announcements/audience/preview',
        method: 'POST',
        params: { academicYearId },
        body,
      }),
    }),
    uploadAnnouncementAttachment: builder.mutation<string, File>({
      query: (file) => {
        const body = new FormData();
        body.append('file', file);
        return { url: '/files', method: 'POST', body };
      },
      transformResponse: (response: string | { data?: string }) => {
        const name = typeof response === 'string' ? response : response.data;
        if (!name) throw new Error('The upload did not return a file reference.');
        return `/api/files/${encodeURIComponent(name)}`;
      },
    }),
    previewAnnouncementFormats: builder.mutation<
      AnnouncementFormatPreview[],
      AnnouncementFormatPreviewRequest
    >({
      query: ({ academicYearId, ...body }) => ({
        url: '/announcements/formats/preview',
        method: 'POST',
        params: { academicYearId },
        body,
      }),
    }),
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
    getAnnouncementWorklist: builder.query<AnnouncementWorklist, AnnouncementWorklistQuery>({
      keepUnusedDataFor: 0,
      query: ({ scope, columnFilters, ...params }) => ({
        url: '/announcements/worklist',
        method: 'GET',
        params: {
          ...params,
          ...scope,
          columnFilters: serializeCommunicationColumnFilters(
            columnFilters?.map((filter) =>
              filter.column === 'status'
                ? { ...filter, value: AnnouncementStatus[filter.value as AnnouncementStatus] }
                : filter
            )
          ),
        },
      }),
      transformResponse: (
        worklist: Omit<AnnouncementWorklist, 'items'> & { items: unknown[] }
      ) => ({
        ...worklist,
        items: worklist.items.map(mapCampaignToAnnouncement),
      }),
      providesTags: [communicationType.schoolWiseAnnouncement],
    }),
    getAnnouncementDeliveries: builder.query<
      { items: AnnouncementDeliveryRow[]; totalCount: number; retryableCount: number },
      {
        id: string;
        academicYearId: string;
        status: AnnouncementDeliveryStatus;
        search?: string;
        skipCount: number;
        maxResultCount: number;
      }
    >({
      keepUnusedDataFor: 0,
      query: ({ id, ...params }) => ({ url: `/announcements/${id}/deliveries`, params }),
      providesTags: [communicationType.schoolWiseAnnouncement],
    }),
    retryAnnouncementDeliveries: builder.mutation<
      number,
      { id: string; academicYearId: string; attemptId?: string }
    >({
      query: ({ id, academicYearId, attemptId }) => ({
        url: `/announcements/${id}/deliveries/retry`,
        method: 'POST',
        params: { academicYearId },
        body: { attemptId },
      }),
      invalidatesTags: (_result, error) =>
        error ? [] : [communicationType.schoolWiseAnnouncement],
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
    removeAnnouncement: builder.mutation<
      void,
      { id: string; academicYearId: string; reason: string }
    >({
      query: ({ id, academicYearId, reason }) => ({
        url: `/announcements/${id}/remove`,
        method: 'PUT',
        params: { academicYearId },
        body: { reason },
      }),
      invalidatesTags: (_result, error) =>
        error ? [] : [communicationType.schoolWiseAnnouncement],
    }),
    getAnnouncementById: builder.query<
      CommunicationCampaignDto,
      { id: string; academicYearId: string; academicMediumId?: string }
    >({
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
    scheduleAnnouncement: builder.mutation<
      { announcementStatus: string },
      { id: string; academicYearId: string }
    >({
      query: ({ id, academicYearId }) => ({
        url: `/announcements/${id}/schedule`,
        method: 'PUT',
        params: { academicYearId },
      }),
      invalidatesTags: [communicationType.schoolWiseAnnouncement],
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
            publishNow: typeof arg === 'string' ? undefined : arg?.publishNow,
          },
        };
      },
      invalidatesTags: [communicationType.schoolWiseAnnouncement],
    }),
  }),
  overrideExisting: false,
});

export const {
  usePreviewAnnouncementMutation,
  usePreviewAnnouncementFormatsMutation,
  useUploadAnnouncementAttachmentMutation,
  useGetAnnouncementsQuery,
  useGetAnnouncementWorklistQuery,
  useGetAnnouncementDeliveriesQuery,
  useRetryAnnouncementDeliveriesMutation,
  useAddAnnouncementMutation,
  useUpdateAnnouncementMutation,
  useDeleteAnnouncementMutation,
  useRemoveAnnouncementMutation,
  useGetAnnouncementByIdQuery,
  usePublishAnnouncementMutation,
  useScheduleAnnouncementMutation,
} = schoolWiseAnnouncementApi;
