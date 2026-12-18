import { communicationType, calendarModuleType, meetingTypeOptionsType } from 'src/redux/tagTypes';

import { communicationApi } from '../communicationApi';

export type CommunicationSetupScope = { tenantCacheKey: string; academicYearId: string };

export type CommunicationSetupCheck = { key: string; configured: boolean };

export type CommunicationSetupState = {
  academicYearId: string;
  concurrencyStamp: string;
  currentKey: string | null;
  deferredKeys: string[];
  reviewedAt: string | null;
  checks: CommunicationSetupCheck[];
};

type ProgressInput = {
  concurrencyStamp: string;
  currentKey: string;
  deferredKeys: string[];
  finishReview: boolean;
};

export const communicationSetupApi = communicationApi.injectEndpoints({
  endpoints: (builder) => ({
    communicationSetupState: builder.query<CommunicationSetupState, CommunicationSetupScope>({
      query: ({ academicYearId }) => `/communication/setup/${academicYearId}`,
      providesTags: [
        communicationType.announcementTypeOptions,
        communicationType.eventTypeOptions,
        meetingTypeOptionsType.meetingTypeOptions,
        communicationType.notificationChannels,
        calendarModuleType.groups,
      ],
    }),
    saveCommunicationSetupProgress: builder.mutation<
      CommunicationSetupState,
      { scope: CommunicationSetupScope; progress: ProgressInput }
    >({
      query: ({ scope, progress }) => ({
        url: `/communication/setup/${scope.academicYearId}/progress`,
        method: 'PUT',
        body: progress,
      }),
      async onQueryStarted({ scope }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data.academicYearId === scope.academicYearId) {
            dispatch(
              communicationSetupApi.util.upsertQueryData('communicationSetupState', scope, data)
            );
          }
        } catch {
          // Keep the current guide position when a save fails.
        }
      },
    }),
  }),
});

export const { useCommunicationSetupStateQuery, useSaveCommunicationSetupProgressMutation } =
  communicationSetupApi;
