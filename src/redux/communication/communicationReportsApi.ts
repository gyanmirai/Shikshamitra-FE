import { communicationApi } from './communicationApi';

export type CommunicationReportFormat = 'excel' | 'pdf';

export type CommunicationReportOption = {
  id: string;
  label: string;
  category: string;
  description: string;
};

export type CommunicationReportOptions = {
  academicYearId: string;
  academicYear: string;
  startDate: string;
  endDate: string;
  reports: CommunicationReportOption[];
};

export type CommunicationReportFilters = {
  academicYearId: string;
  fromDate?: string;
  toDate?: string;
  dateBasis?: string | null;
  status?: string | null;
  search?: string | null;
};

export type CommunicationReportRequest = {
  reportType: string;
  format: CommunicationReportFormat;
  page?: number;
  pageSize?: number;
  filters: CommunicationReportFilters;
};

export type CommunicationReportPreview = {
  reportType: string;
  academicYear: string;
  totalCount: number;
  page: number;
  pageSize: number;
  columns: { id: string; label: string; kind: string | null }[];
  rows: Record<string, string | null>[];
  normalizedFilters: CommunicationReportFilters;
  appliedFilters: string[];
};

export type CommunicationReportExport = {
  jobId: string;
  reportType: string;
  format: CommunicationReportFormat;
  status: string;
  createdAt: string;
  completedAt: string | null;
  expiresAt: string;
  fileName: string;
};

const baseUrl = '/app/communication-report';

export const communicationReportsApi = communicationApi.injectEndpoints({
  endpoints: (builder) => ({
    getCommunicationReportOptions: builder.query<CommunicationReportOptions, string>({
      query: (academicYearId) => ({ url: `${baseUrl}/options`, params: { academicYearId } }),
    }),
    getCommunicationReportExports: builder.query<CommunicationReportExport[], string>({
      query: (academicYearId) => ({ url: `${baseUrl}/exports`, params: { academicYearId } }),
    }),
    previewCommunicationReport: builder.mutation<CommunicationReportPreview, CommunicationReportRequest>({
      query: (body) => ({ url: `${baseUrl}/preview`, method: 'POST', body }),
    }),
    queueCommunicationReport: builder.mutation<{ jobId: string; status: string }, CommunicationReportRequest>({
      query: (body) => ({ url: `${baseUrl}/exports`, method: 'POST', body }),
    }),
    downloadCommunicationReport: builder.mutation<number[], { jobId: string; academicYearId: string }>({
      query: ({ jobId, academicYearId }) => ({
        url: `${baseUrl}/exports/${jobId}/download`,
        params: { academicYearId },
        responseHandler: async (response) => response.ok
          ? Array.from(new Uint8Array(await response.arrayBuffer()))
          : response.json(),
      }),
    }),
  }),
});

export const {
  useGetCommunicationReportOptionsQuery,
  useGetCommunicationReportExportsQuery,
  usePreviewCommunicationReportMutation,
  useQueueCommunicationReportMutation,
  useDownloadCommunicationReportMutation,
} = communicationReportsApi;
