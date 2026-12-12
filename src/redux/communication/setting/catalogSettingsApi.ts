import { communicationType, calendarModuleType } from 'src/redux/tagTypes';

import { communicationApi } from '../communicationApi';

export type CommunicationSettingKind =
  'announcement-types' | 'event-types' | 'holiday-types' | 'priorities';

export type CommunicationSettingStatus = 'active' | 'archived' | 'all';
export type PriorityBadgeColor = 'neutral' | 'blue' | 'green' | 'amber' | 'red';

export interface CommunicationPriorityReference {
  id: string;
  name: string;
  badgeColor?: PriorityBadgeColor | null;
}

export interface CommunicationPriorityOption extends CommunicationPriorityReference {
  isDefault: boolean;
  legacyLevel?: number | null;
}

export interface CommunicationSetting {
  id: string;
  name: string;
  description?: string | null;
  isActive: boolean;
  isDefault: boolean;
  badgeColor?: PriorityBadgeColor | null;
  canDelete: boolean;
  deleteBlockedReason?: string | null;
}

interface ListArgs {
  kind: CommunicationSettingKind;
  status: CommunicationSettingStatus;
  search?: string;
  skipCount: number;
  maxResultCount: number;
}

export interface CommunicationSettingInput {
  name: string;
  description: string | null;
  badgeColor?: PriorityBadgeColor | null;
}

interface RecordArgs {
  kind: CommunicationSettingKind;
  id: string;
}

const listUrl = (kind: CommunicationSettingKind) => `/communication/settings/${kind}`;
const recordUrl = ({ kind, id }: RecordArgs) => `${listUrl(kind)}/${encodeURIComponent(id)}`;

const optionTags = {
  'announcement-types': communicationType.announcementTypeOptions,
  'event-types': communicationType.eventTypeOptions,
  'holiday-types': communicationType.holidayTypeOptions,
  priorities: communicationType.importanceLevelOptions,
} as const;

function tagsForSetting(kind: CommunicationSettingKind) {
  if (kind === 'holiday-types') return [optionTags[kind], calendarModuleType.holidayType];
  if (kind === 'event-types') return [optionTags[kind], calendarModuleType.eventTypeOptions];
  return [optionTags[kind]];
}

export const communicationCatalogSettingsApi = communicationApi.injectEndpoints({
  endpoints: (builder) => ({
    getCommunicationPriorityOptions: builder.query<CommunicationPriorityOption[], void>({
      query: () => ({ url: '/communication/priority-options', method: 'GET' }),
      providesTags: [communicationType.importanceLevelOptions],
    }),
    getCommunicationSettingList: builder.query<
      { items: CommunicationSetting[]; totalCount: number },
      ListArgs
    >({
      query: ({ kind, ...params }) => ({ url: listUrl(kind), method: 'GET', params }),
      providesTags: (_result, _error, { kind }) => [optionTags[kind]],
    }),
    createCommunicationSetting: builder.mutation<
      CommunicationSetting,
      { kind: CommunicationSettingKind; data: CommunicationSettingInput & { isActive: boolean } }
    >({
      query: ({ kind, data }) => ({ url: listUrl(kind), method: 'POST', data }),
      invalidatesTags: (_result, error, { kind }) => (error ? [] : tagsForSetting(kind)),
    }),
    updateCommunicationSetting: builder.mutation<
      CommunicationSetting,
      RecordArgs & { data: CommunicationSettingInput }
    >({
      query: ({ data, ...record }) => ({ url: recordUrl(record), method: 'PUT', data }),
      invalidatesTags: (_result, error, { kind }) => (error ? [] : tagsForSetting(kind)),
    }),
    changeCommunicationSetting: builder.mutation<
      void,
      RecordArgs &
        (
          | { action: 'archive'; reason?: string }
          | { action: 'restore' }
          | { action: 'delete'; replacementId?: string }
        )
    >({
      query: (record) =>
        record.action === 'delete'
          ? {
              url: recordUrl(record),
              method: 'DELETE',
              params: record.replacementId ? { replacementId: record.replacementId } : undefined,
            }
          : {
              url: `${recordUrl(record)}/${record.action}`,
              method: 'POST',
              data: record.action === 'archive' ? { reason: record.reason } : {},
            },
      invalidatesTags: (_result, error, { kind }) => (error ? [] : tagsForSetting(kind)),
    }),
  }),
});

export const {
  useGetCommunicationPriorityOptionsQuery,
  useGetCommunicationSettingListQuery,
  useCreateCommunicationSettingMutation,
  useUpdateCommunicationSettingMutation,
  useChangeCommunicationSettingMutation,
} = communicationCatalogSettingsApi;
