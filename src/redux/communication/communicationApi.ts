import { api } from '../service';
import { communicationType } from '../tagTypes';

import type {
  PagedResultDto,
  UsageLedgerEntryDto,
  CommunicationReplyDto,
  CommunicationDashboardDto,
  CommunicationDeliveryPerformance,
} from './communicationTypes';

export const communicationApi = api.injectEndpoints({
  endpoints: (builder) => ({
    requestCommunicationCampaignApproval: builder.mutation<unknown, string>({
      query: (id) => ({
        url: `/communication/campaigns/${encodeURIComponent(id)}/submit-for-approval`,
        method: 'PUT',
      }),
      invalidatesTags: (_result, error) =>
        error ? [] : [communicationType.communicationDashboard],
    }),
    approveCommunicationCampaign: builder.mutation<unknown, string>({
      query: (id) => ({
        url: `/communication/campaigns/${encodeURIComponent(id)}/approve`,
        method: 'PUT',
        body: {},
      }),
      invalidatesTags: (_result, error) =>
        error ? [] : [communicationType.communicationDashboard],
    }),
    publishCommunicationCampaign: builder.mutation<unknown, string>({
      query: (id) => ({
        url: `/communication/campaigns/${encodeURIComponent(id)}/publish`,
        method: 'PUT',
      }),
      invalidatesTags: (_result, error) =>
        error
          ? []
          : [
              communicationType.communicationDashboard,
              communicationType.communicationDeliveryAttempts,
            ],
    }),
    getCommunicationDashboard: builder.query<
      CommunicationDashboardDto,
      { academicYearId: string } | void
    >({
      query: (params) => ({
        url: '/communication/dashboard',
        method: 'GET',
        params: params || undefined,
      }),
      providesTags: [communicationType.communicationDashboard],
    }),
    getCommunicationDeliveryPerformance: builder.query<
      CommunicationDeliveryPerformance,
      { academicYearId: string; fromDate?: string; toDate?: string }
    >({
      query: (params) => ({
        url: '/communication/dashboard/delivery-performance',
        method: 'GET',
        params,
      }),
      providesTags: [
        communicationType.communicationDashboard,
        communicationType.communicationDeliveryAttempts,
      ],
    }),
    getCommunicationReplies: builder.query<PagedResultDto<CommunicationReplyDto>, any | void>({
      query: (params) => ({
        url: '/communication/replies',
        method: 'GET',
        params,
      }),
      providesTags: [communicationType.communicationReplies],
    }),
    assignCommunicationReply: builder.mutation<
      CommunicationReplyDto,
      {
        id: string;
        academicYearId?: string;
        data: {
          assignedToUserId?: string | null;
          assignedDepartment?: string | null;
          status: number;
          internalNotes?: string | null;
        };
      }
    >({
      query: ({ id, academicYearId, data }) => ({
        url: `/communication/replies/${id}/assign`,
        method: 'PUT',
        params: { academicYearId },
        body: data,
      }),
      invalidatesTags: [communicationType.communicationReplies],
    }),
    getCommunicationUsageLedger: builder.query<PagedResultDto<UsageLedgerEntryDto>, any | void>({
      query: (params) => ({
        url: '/communication/usage-ledger',
        method: 'GET',
        params,
      }),
      providesTags: [communicationType.communicationUsageLedger],
    }),
    getCommunicationApprovalRules: builder.query<PagedResultDto<any>, any | void>({
      query: (params) => ({
        url: '/communication/approval-rules',
        method: 'GET',
        params,
      }),
      providesTags: [communicationType.communicationApprovalRules],
    }),
  }),
});

export const {
  useRequestCommunicationCampaignApprovalMutation,
  useApproveCommunicationCampaignMutation,
  usePublishCommunicationCampaignMutation,
  useGetCommunicationDashboardQuery,
  useGetCommunicationDeliveryPerformanceQuery,
  useGetCommunicationRepliesQuery,
  useAssignCommunicationReplyMutation,
  useGetCommunicationUsageLedgerQuery,
  useGetCommunicationApprovalRulesQuery,
} = communicationApi;
