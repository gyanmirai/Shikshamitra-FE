import type { PagedResultDto } from './communicationTypes';

import { communicationApi } from './communicationApi';

export interface CommunicationStudentAudienceOption {
  id: string;
  name: string;
  grNumber: string | null;
  rollNumber: number | null;
  division: string | null;
}

export const academicAudienceApi = communicationApi.injectEndpoints({
  endpoints: (builder) => ({
    getCommunicationGroupAudience: builder.query<
      PagedResultDto<{ id: string; name: string }>,
      { academicYearId: string; search?: string; skipCount?: number; maxResultCount?: number }
    >({
      query: (params) => ({
        url: '/communication/campaigns/audience/groups',
        method: 'GET',
        params,
      }),
    }),
    getCommunicationStudentAudience: builder.query<
      PagedResultDto<CommunicationStudentAudienceOption>,
      { academicYearId: string; search?: string; skipCount?: number; maxResultCount?: number }
    >({
      query: (params) => ({
        url: '/communication/campaigns/audience/students',
        method: 'GET',
        params,
      }),
    }),
  }),
});

export const { useGetCommunicationGroupAudienceQuery, useGetCommunicationStudentAudienceQuery } = academicAudienceApi;
