import { communicationType } from '../tagTypes';
import { communicationApi } from './communicationApi';

import type { PagedResultDto, CommunicationAcademicScope } from './communicationTypes';

export interface FeedbackRow {
  id: string;
  title: string;
  description: string;
  scope: 'School' | 'Class';
  visibility: 'Public' | 'Private';
  senderName?: string | null;
  standardId?: string | null;
  divisionId?: string | null;
  createdAt: string;
  feedback?: string | null;
}

export interface FeedbackCriteria extends CommunicationAcademicScope {
  scope?: FeedbackRow['scope'];
  search?: string;
  createdFrom?: string;
  createdTo?: string;
  hasFeedback?: boolean;
  includeItems?: boolean;
  skipCount: number;
  maxResultCount: number;
}

const feedbackApi = communicationApi.injectEndpoints({
  endpoints: (builder) => ({
    getFeedbackQueue: builder.query<PagedResultDto<FeedbackRow>, FeedbackCriteria>({
      query: (params) => ({ url: '/communication/suggestions/queue', params }),
      providesTags: [communicationType.communicationFeedback],
    }),
    sendSuggestionFeedback: builder.mutation<FeedbackRow, { id: string; feedback: string }>({
      query: ({ id, feedback }) => ({
        url: `/communication/suggestions/queue/${id}/feedback`,
        method: 'POST',
        body: { feedback },
      }),
      invalidatesTags: (_result, error) => (error ? [] : [communicationType.communicationFeedback]),
    }),
  }),
});

export const { useGetFeedbackQueueQuery, useSendSuggestionFeedbackMutation } = feedbackApi;
