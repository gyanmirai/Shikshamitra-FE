import type { AnnouncementChannelFormat } from 'src/screens/communication/announcement/type';
import type { IParams } from 'src/components/customizabaleTable/types';
import { serializeCommunicationColumnFilters } from 'src/redux/communication/communicationColumnFilters';
import type { AnnouncementAutoAudience } from 'src/screens/communication/announcement/audienceSelection';
import type { CommunicationEmailReach, CommunicationAcademicScope } from './communicationTypes';

import { api } from '../service';
import { refreshScheduleUnread } from './notification-badge-api';
import { communicationType, meetingTypeOptionsType } from '../tagTypes';

export type ScheduleKind = 'Meeting' | 'Event';
export type ScheduleState = 'Draft' | 'Scheduled' | 'Ongoing' | 'Completed' | 'Cancelled';
export type ScheduleDeliveryStatus = 'Sending' | 'Sent' | 'Failed';
export type ScheduleScope = 'Occurrence' | 'Following' | 'Series';
export type Frequency = 'Daily' | 'Weekdays' | 'Weekly' | 'Monthly' | 'Yearly';

export interface RepeatRule {
  frequency: Frequency;
  interval: number;
  days: number[];
  monthPattern: 'Date' | 'LastDay' | 'Weekday';
  ordinal: number;
  weekday: number;
  endMode: 'OnDate' | 'After' | 'AcademicYear' | 'Never';
  until?: string;
  count?: number;
}

export interface SchedulePerson {
  id: string;
  kind: 'Student' | 'Parents' | 'Staff';
  optional: boolean;
}

export interface ScheduleAttachment {
  id: string;
  name: string;
  contentType: string;
  size: number;
  token?: string;
}

export interface ScheduleInput {
  id: string;
  academicYearId: string;
  version?: string;
  kind: ScheduleKind | '';
  title: string;
  category: string;
  audienceMode: 'AutoGroup' | 'CustomGroup' | null;
  autoGroup?: AnnouncementAutoAudience;
  groupIds: string[];
  people: SchedulePerson[];
  coOrganizerIds: string[];
  optionalGroup: boolean;
  startLocal?: string;
  endLocal?: string;
  timeZone: string;
  allDay: boolean;
  repeat: RepeatRule | null;
  locationMode: 'InPerson' | 'Online' | 'Hybrid';
  roomId?: string;
  venue: string;
  joinLink: string;
  description: string;
  agenda: string;
  programme: string;
  responseMode: 'CalendarOnly' | 'Rsvp' | 'Registration';
  registrationClosesMinutesBefore?: number;
  capacity?: number;
  collectGuests: boolean;
  maximumGuests?: number;
  showAs: 'Free' | 'Busy' | 'Tentative' | 'OutOfOffice';
  private: boolean;
  reminders: number[];
  channels: number[];
  inboxFormat?: AnnouncementChannelFormat | null;
  emailFormat?: AnnouncementChannelFormat | null;
  attachments: ScheduleAttachment[];
}

export interface ScheduleSlot {
  key: string;
  start: string;
  end: string;
}

export interface ScheduleListItem {
  id: string;
  kind: ScheduleKind;
  title: string;
  state: ScheduleState;
  date: ScheduleSlot | null;
  recurring: boolean;
  canManage: boolean;
  version: string;
  invitees: number | null;
  groupNames?: string[];
  location: string | null;
  timeZone: string;
  allDay: boolean;
  deliveryOccurrenceKey?: string | null;
  sendingCount?: number | null;
  sentCount?: number | null;
  failedCount?: number | null;
}

export interface ScheduleDeliveryRow {
  id: string;
  recipientName: string;
  studentName?: string | null;
  recipientType: string;
  grNumber?: string | null;
  className?: string | null;
  divisionName?: string | null;
  channel: number;
  notificationType: string;
  status: ScheduleDeliveryStatus;
  sentAt?: string | null;
  lastAttemptAt?: string | null;
  failureReason?: string | null;
  canRetry: boolean;
}

export interface ScheduleDeliverySelection {
  schedule: ScheduleListItem;
  status: ScheduleDeliveryStatus;
}

interface ScheduleDeliveryQuery {
  id: string;
  academicYearId: string;
  occurrenceKey?: string;
  status: ScheduleDeliveryStatus;
  search?: string;
  skipCount: number;
  maxResultCount: number;
}

export type ScheduleCalendarItem = ScheduleListItem & { date: ScheduleSlot };

export interface ScheduleCalendarQuery {
  academicYearId: string;
  from: string;
  to: string;
  status?: ScheduleState | 'All';
  scope?: CommunicationAcademicScope;
}

export interface ScheduleListQuery {
  academicYearId: string;
  skipCount: number;
  maxResultCount: number;
  status?: ScheduleState | 'All';
  scope?: CommunicationAcademicScope;
  columnFilters?: IParams['filters'];
  search?: string;
  sort?: string;
  descending?: boolean;
}

export interface SchedulePreview {
  recipients: number;
  required: number;
  optional: number;
  audienceVersion: string;
  dates: ScheduleSlot[];
  occurrenceCount: number | null;
  warnings: string[];
  conflicts: string[];
  email?: CommunicationEmailReach | null;
}

export interface ScheduleSuggestion {
  startLocal: string;
  endLocal: string;
  conflicts: number;
  unknown: number;
}

export interface ScheduleDetail {
  form: ScheduleInput;
  state: ScheduleState;
  canManage: boolean;
  dates: ScheduleSlot[];
  invitees: number;
  occurrence: ScheduleSlot | null;
  myResponse: string | null;
  accepted: number;
  tentative: number;
  declined: number;
  registered: number;
  canRespond: boolean;
  resources: string | null;
  seriesForm?: ScheduleInput;
  resourceFiles: ScheduleAttachment[];
  remainingFromOccurrence?: number | null;
  remainingUpcoming?: number | null;
}

export interface ScheduleChannelDeliveryCount {
  channel: number;
  sentCount: number;
  failedCount: number;
  queuedCount: number;
}

export interface ScheduleDeliverySummary {
  recipientCount: number;
  readCount: number;
  acknowledgedCount: number;
  channelDeliveryCounts: ScheduleChannelDeliveryCount[];
}

interface ScheduleSave {
  form: ScheduleInput;
  schedule: boolean;
  audienceVersion?: string;
  scope: ScheduleScope;
  occurrenceKey?: string;
}

const baseUrl = '/communication/schedules';
const scheduleApi = api
  .enhanceEndpoints({ addTagTypes: ['SchoolSchedule', 'PersonalNotificationInbox'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      getScheduleManageAccess: builder.query<{ canManage: boolean }, string>({
        query: (academicYearId) => ({
          url: `${baseUrl}/manage-access`,
          params: { academicYearId },
        }),
      }),
      getScheduleCategories: builder.query<
        { id: string; name: string; isDefault: boolean }[],
        { academicYearId: string; kind: ScheduleKind }
      >({
        query: (params) => ({ url: `${baseUrl}/categories`, params }),
        providesTags: (_result, _error, { kind }) => [
          kind === 'Meeting'
            ? meetingTypeOptionsType.meetingTypeOptions
            : communicationType.eventTypeOptions,
        ],
      }),
      getSchoolScheduleStaff: builder.query<
        { id: string; name: string }[],
        { academicYearId: string; search: string }
      >({
        query: (params) => ({ url: `${baseUrl}/staff`, params }),
      }),
      getSchoolSchedules: builder.query<
        {
          items: ScheduleListItem[];
          totalCount: number;
          counts: Partial<Record<ScheduleState | 'All', number>>;
          hasSendingDeliveries?: boolean;
        },
        ScheduleListQuery
      >({
        query: ({ scope, columnFilters, ...params }) => ({
          url: baseUrl,
          params: {
            ...params,
            ...scope,
            columnFilters: serializeCommunicationColumnFilters(columnFilters),
          },
        }),
        providesTags: ['SchoolSchedule'],
      }),
      getSchoolScheduleCalendar: builder.query<ScheduleCalendarItem[], ScheduleCalendarQuery>({
        query: ({ scope, ...params }) => ({
          url: `${baseUrl}/calendar`,
          params: { ...params, ...scope },
        }),
        providesTags: ['SchoolSchedule'],
      }),
      getSchoolScheduleRooms: builder.query<
        { id: string; name: string; status: string }[],
        { academicYearId: string; localDate: string }
      >({
        query: (params) => ({ url: `${baseUrl}/rooms`, params }),
      }),
      suggestSchoolSchedule: builder.mutation<ScheduleSuggestion[], ScheduleInput>({
        query: (body) => ({ url: `${baseUrl}/suggest`, method: 'POST', body }),
      }),
      getSchoolSchedule: builder.query<ScheduleDetail, { id: string; occurrenceKey?: string }>({
        query: ({ id, occurrenceKey }) => ({ url: `${baseUrl}/${id}`, params: { occurrenceKey } }),
        providesTags: ['SchoolSchedule'],
      }),
      getScheduleDeliverySummary: builder.query<ScheduleDeliverySummary, string>({
        query: (id) => ({ url: `${baseUrl}/${id}/delivery-summary` }),
        providesTags: ['SchoolSchedule'],
      }),
      getScheduleDeliveries: builder.query<
        { items: ScheduleDeliveryRow[]; totalCount: number; retryableCount: number },
        ScheduleDeliveryQuery
      >({
        query: ({ id, ...params }) => ({ url: `${baseUrl}/${id}/deliveries`, params }),
        providesTags: ['SchoolSchedule'],
      }),
      retryScheduleDeliveries: builder.mutation<
        number,
        { id: string; academicYearId: string; occurrenceKey?: string; attemptId?: string }
      >({
        query: ({ id, ...body }) => ({
          url: `${baseUrl}/${id}/deliveries/retry`,
          method: 'POST',
          body,
        }),
        onQueryStarted: refreshScheduleUnread,
        invalidatesTags: (_result, error) =>
          error ? [] : ['SchoolSchedule', 'PersonalNotificationInbox'],
      }),
      previewSchoolSchedule: builder.mutation<SchedulePreview, ScheduleInput>({
        query: (body) => ({ url: `${baseUrl}/preview`, method: 'POST', body }),
      }),
      saveSchoolSchedule: builder.mutation<ScheduleDetail, ScheduleSave>({
        onQueryStarted: refreshScheduleUnread,
        query: (body) => ({ url: `${baseUrl}/save`, method: 'POST', body }),
        invalidatesTags: (_result, error) =>
          error ? [] : ['SchoolSchedule', 'PersonalNotificationInbox'],
      }),
      cancelSchoolSchedule: builder.mutation<
        void,
        { id: string; version: string; scope: ScheduleScope; occurrenceKey?: string }
      >({
        query: ({ id, ...body }) => ({ url: `${baseUrl}/${id}/cancel`, method: 'POST', body }),
        onQueryStarted: refreshScheduleUnread,
        invalidatesTags: (_result, error) =>
          error ? [] : ['SchoolSchedule', 'PersonalNotificationInbox'],
      }),
      respondToSchoolSchedule: builder.mutation<
        void,
        {
          id: string;
          occurrenceKey: string;
          response: string;
          guests?: number;
          entireSeries?: boolean;
        }
      >({
        query: ({ id, ...body }) => ({ url: `${baseUrl}/${id}/respond`, method: 'POST', body }),
        invalidatesTags: (_result, error) => (error ? [] : ['SchoolSchedule']),
      }),
      saveScheduleResources: builder.mutation<
        void,
        {
          id: string;
          version: string;
          occurrenceKey: string;
          text: string;
          files: ScheduleAttachment[];
        }
      >({
        query: ({ id, ...body }) => ({ url: `${baseUrl}/${id}/resources`, method: 'PUT', body }),
        invalidatesTags: (_result, error) => (error ? [] : ['SchoolSchedule']),
      }),
      uploadScheduleAttachment: builder.mutation<
        ScheduleAttachment,
        { id: string; academicYearId: string; file: File }
      >({
        query: ({ id, academicYearId, file }) => {
          const body = new FormData();
          body.append('file', file);
          return {
            url: `${baseUrl}/${id}/files`,
            method: 'POST',
            params: { academicYearId },
            body,
          };
        },
      }),
      downloadScheduleAttachment: builder.mutation<
        Blob,
        { id: string; fileId: string; occurrenceKey?: string }
      >({
        query: ({ id, fileId, occurrenceKey }) => ({
          url: `${baseUrl}/${id}/files/${fileId}`,
          params: { occurrenceKey },
          responseHandler: (response) => (response.ok ? response.blob() : response.json()),
        }),
      }),
    }),
  });

export const {
  useGetScheduleManageAccessQuery,
  useGetScheduleCategoriesQuery,
  useGetSchoolScheduleStaffQuery,
  useGetSchoolSchedulesQuery,
  useLazyGetSchoolSchedulesQuery,
  useGetSchoolScheduleCalendarQuery,
  useGetSchoolScheduleRoomsQuery,
  useSuggestSchoolScheduleMutation,
  useGetSchoolScheduleQuery,
  useGetScheduleDeliverySummaryQuery,
  useGetScheduleDeliveriesQuery,
  useRetryScheduleDeliveriesMutation,
  useLazyGetSchoolScheduleQuery,
  usePreviewSchoolScheduleMutation,
  useSaveSchoolScheduleMutation,
  useCancelSchoolScheduleMutation,
  useRespondToSchoolScheduleMutation,
  useSaveScheduleResourcesMutation,
  useUploadScheduleAttachmentMutation,
  useDownloadScheduleAttachmentMutation,
} = scheduleApi;
