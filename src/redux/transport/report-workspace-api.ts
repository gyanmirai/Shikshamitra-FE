import { transportType } from 'src/redux/tagTypes';
import { transportReportApiBase as base } from 'src/constants/transport-report-paths';

import { transportApi } from './transportApi';

export type TransportReportFormat = 'pdf' | 'excel';
export type TransportReportStatus =
  'Queued' | 'Generating' | 'Completed' | 'Failed' | 'Expired' | 'Cancelled';

export type TransportReportScope = {
  academicYearId: string;
};
export type TransportReportRequest = TransportReportScope & {
  reportType: string;
  format: TransportReportFormat;
  routeId?: string;
  stopId?: string;
  vehicleId?: string;
  staffId?: string;
  standardId?: string;
  divisionId?: string;
  zoneId?: string;
  direction?: string;
  status?: string;
  documentType?: string;
  from?: string;
  to?: string;
  asOf?: string;
  expiryDays?: number;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
  clientKey?: string;
};

export type TransportReportNamedOption = { id: string; name: string; standardId?: string };
export type TransportReportDefinition = {
  id: string;
  name: string;
  category: string;
  description: string;
  icon: string;
  filters: string[];
  statuses?: string[];
  directions?: string[];
  documentTypes?: TransportReportNamedOption[];
};
export type TransportReportOptions = {
  reportTypes: TransportReportDefinition[];
  canGenerate: boolean;
  academicYearName?: string;
  options: Record<string, TransportReportNamedOption[]>;
};
export type TransportReportPreview = {
  columns: { key: string; label: string; numeric?: boolean }[];
  rows: Record<string, string | null>[];
  totalCount: number;
  summary?: Record<string, number> | null;
};
export type TransportReportJob = {
  id: string;
  reportType: string;
  status: TransportReportStatus;
  format?: TransportReportFormat;
  creationTime: string;
  completedAt?: string | null;
  expiresAt?: string | null;
  rowCount?: number | null;
  canDownload: boolean;
  request: TransportReportRequest;
  fileName?: string | null;
  errorCode?: string | null;
};

type Result<T> = { data: T };
type Owner = { owner: string };
type HistoryQuery = TransportReportScope & {
  skipCount: number;
  maxResultCount: number;
  search?: string;
  sorting?: string;
  reportType?: string;
};
type History = { items: TransportReportJob[]; totalCount: number };
type ReportQuery = Owner & { request: TransportReportRequest };
const historyTag = { type: transportType.transportReports, id: 'WORKSPACE-HISTORY' } as const;

const reportWorkspaceApi = transportApi.injectEndpoints({
  endpoints: (builder) => ({
    getTransportReportWorkspaceOptions: builder.query<
      TransportReportOptions,
      Owner & TransportReportScope
    >({
      query: ({ owner, ...scope }) => ({
        url: `${base}/options`,
        params: scope,
        expectedSessionOwner: owner,
      }),
      transformResponse: (result: Result<TransportReportOptions>) => result.data,
      keepUnusedDataFor: 0,
    }),
    previewTransportReportWorkspace: builder.query<TransportReportPreview, ReportQuery>({
      query: ({ owner, request }) => ({
        url: `${base}/preview`,
        method: 'POST',
        body: request,
        expectedSessionOwner: owner,
      }),
      transformResponse: (result: Result<TransportReportPreview>) => result.data,
      keepUnusedDataFor: 0,
    }),
    getTransportReportWorkspaceHistory: builder.query<History, Owner & HistoryQuery>({
      query: ({ owner, ...params }) => ({
        url: `${base}/exports`,
        params,
        expectedSessionOwner: owner,
      }),
      transformResponse: (result: Result<History>) => result.data,
      providesTags: [historyTag],
      keepUnusedDataFor: 0,
    }),
    createTransportReportWorkspaceExport: builder.mutation<TransportReportJob, ReportQuery>({
      query: ({ owner, request }) => ({
        url: `${base}/exports`,
        method: 'POST',
        body: request,
        expectedSessionOwner: owner,
      }),
      transformResponse: (result: Result<TransportReportJob>) => result.data,
      invalidatesTags: (_result, error) => (error ? [] : [historyTag]),
    }),
    downloadTransportReportWorkspace: builder.mutation<Blob, Owner & { id: string }>({
      query: ({ owner, id }) => ({
        url: `${base}/exports/${encodeURIComponent(id)}/download`,
        expectedSessionOwner: owner,
        responseHandler: (response) => (response.ok ? response.blob() : response.json()),
      }),
    }),
  }),
});

export const {
  useGetTransportReportWorkspaceOptionsQuery,
  usePreviewTransportReportWorkspaceQuery,
  useLazyPreviewTransportReportWorkspaceQuery,
  useGetTransportReportWorkspaceHistoryQuery,
  useCreateTransportReportWorkspaceExportMutation,
  useDownloadTransportReportWorkspaceMutation,
} = reportWorkspaceApi;
