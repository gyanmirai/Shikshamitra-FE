import { communicationType } from 'src/redux/tagTypes';

import { communicationApi } from '../communicationApi';

export type AnnouncementDashboardSummary = {
  fromDate: string;
  toDate: string;
  timeZone: string;
  generatedAt: string;
  publishedToday: number;
  scheduledToday: number;
  draftCount: number;
  publishedDaily: { date: string; count: number }[];
  receipts: { inAppSentCount: number; readCount: number; acknowledgedCount: number } | null;
  recent: { id: string; title: string; publishedAt: string | null; status: string }[];
};

const dashboardApi = communicationApi.injectEndpoints({
  endpoints: (builder) => ({
    getAnnouncementDashboard: builder.query<
      AnnouncementDashboardSummary,
      { academicYearId: string; identityKey: string; fromDate?: string; toDate?: string }
    >({
      query: ({ academicYearId, fromDate, toDate }) => ({
        url: '/announcements/dashboard',
        params: { academicYearId, fromDate, toDate },
      }),
      providesTags: [
        communicationType.communicationDashboard,
        communicationType.schoolWiseAnnouncement,
      ],
      keepUnusedDataFor: 0,
    }),
  }),
});

export const { useGetAnnouncementDashboardQuery } = dashboardApi;
