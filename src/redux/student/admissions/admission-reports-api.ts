import { api } from 'src/redux/service';
import { studentAdmissionsCrmType } from 'src/redux/tagTypes';
import { admissionReportApiBase as base } from 'src/constants/admission-report-paths';

export type AdmissionReportType =
  'Inquiry' | 'Applications' | 'Decisions' | 'Documents' | 'Overview';
export type AdmissionReportFormat = 'pdf' | 'excel';
export type AdmissionDocumentSection = 'admissions' | 'setup';
export type AdmissionReportStatus =
  'Queued' | 'Generating' | 'Completed' | 'Failed' | 'Expired' | 'Cancelled';

type AdmissionReportScopeFilters = {
  cycleIds?: string[];
  boardIds?: string[];
  mediumIds?: string[];
  standardIds?: string[];
  tracks?: number[];
  offeringIds?: string[];
};

export type AdmissionInquiryReportFilters = AdmissionReportScopeFilters & {
  sources?: number[];
  inquiryStatuses?: number[];
  followUps?: string[];
  handlerIds?: string[];
  followUpActorIds?: string[];
};

export type AdmissionApplicationReportFilters = AdmissionReportScopeFilters & {
  stageNames?: string[];
  statuses?: number[];
  pendingWith?: string[];
  dateFields?: string[];
};

export type AdmissionDecisionQueue = 'decision' | 'finalization' | 'activation';

export type AdmissionDecisionReportFilters = AdmissionReportScopeFilters & {
  outcomes?: string[];
  finalizationStatuses?: string[];
  activationStatuses?: string[];
  dateFields?: string[];
  queue?: AdmissionDecisionQueue | null;
};

export type AdmissionDocumentReportFilters = AdmissionReportScopeFilters & {
  documentTypes?: string[];
  statuses?: string[];
  requirements?: string[];
};

export type AdmissionReportRequest = {
  reportType: AdmissionReportType;
  academicYearId: string;
  format?: AdmissionReportFormat;
  cycleId?: string | null;
  offeringId?: string | null;
  boardId?: string | null;
  mediumId?: string | null;
  standardId?: string | null;
  track?: number | null;
  from?: string | null;
  to?: string | null;
  dateBy?: string | null;
  search?: string | null;
  sorting?: string | null;
  skipCount?: number;
  maxResultCount?: number;
  source?: number | null;
  inquiryStatus?: number | null;
  counsellorId?: string | null;
  followUp?: string | null;
  inquiryFilters?: AdmissionInquiryReportFilters | null;
  applicationFilters?: AdmissionApplicationReportFilters | null;
  decisionFilters?: AdmissionDecisionReportFilters | null;
  documentFilters?: AdmissionDocumentReportFilters | null;
  overviewFilters?: AdmissionReportScopeFilters | null;
  isTransferred?: boolean | null;
  stage?: string | null;
  applicationStatus?: number | null;
  pendingWith?: string | null;
  decisionStatus?: string | null;
  finalizationStatus?: string | null;
  activationStatus?: string | null;
  documentSection?: AdmissionDocumentSection | null;
  documentType?: string | null;
  documentStatus?: string | null;
  required?: boolean | null;
  groupBy?: string | null;
  clientKey?: string | null;
};

type NamedOption = { id: string; name: string };
export type AdmissionReportOffering = NamedOption & {
  cycleId: string;
  boardId: string;
  boardName?: string | null;
  mediumId: string;
  mediumName?: string | null;
  standardId: string;
  standardName?: string | null;
  track: number;
};

export type AdmissionReportOptions = {
  reportTypes: AdmissionReportType[];
  canGenerate: boolean;
  academicYearName?: string | null;
  cycles: NamedOption[];
  offerings: AdmissionReportOffering[];
  counsellors: NamedOption[];
  inquiryHandlers?: NamedOption[];
  followUpActors?: NamedOption[];
  applicationStages?: { offeringId: string; name: string }[];
  documentSections: AdmissionDocumentSection[];
};

export type AdmissionReportPreview = {
  columns: string[];
  rows: Record<string, string | null>[];
  totalCount: number;
  summary?: Record<string, number> | null;
  decisionQueues?: Record<AdmissionDecisionQueue, number> | null;
};

export type AdmissionReportJob = {
  id: string;
  reportType: AdmissionReportType;
  status: AdmissionReportStatus;
  format?: AdmissionReportFormat;
  creationTime: string;
  completedAt?: string | null;
  expiresAt?: string | null;
  rowCount?: number | null;
  canDownload: boolean;
  request: AdmissionReportRequest;
  fileName?: string | null;
  errorCode?: string | null;
};

type Result<T> = { data: T };
type Owner = { owner: string };
type HistoryQuery = {
  skipCount: number;
  maxResultCount: number;
  search?: string;
  sorting?: string;
  reportType?: AdmissionReportType;
};
type History = { items: AdmissionReportJob[]; totalCount: number };
type ReportQuery = Owner & { request: AdmissionReportRequest };
const historyTag = { type: studentAdmissionsCrmType.admissionReport, id: 'HISTORY' } as const;

const admissionReportsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getAdmissionReportOptions: builder.query<
      AdmissionReportOptions,
      Owner & { academicYearId: string }
    >({
      query: ({ owner, academicYearId }) => ({
        url: `${base}/options`,
        params: { academicYearId },
        expectedSessionOwner: owner,
      }),
      transformResponse: (result: Result<AdmissionReportOptions>) => result.data,
      keepUnusedDataFor: 0,
    }),
    getAdmissionReportDocumentTypes: builder.query<
      string[],
      Owner & { academicYearId: string; documentSection: AdmissionDocumentSection }
    >({
      query: ({ owner, ...params }) => ({
        url: `${base}/document-types`,
        params,
        expectedSessionOwner: owner,
      }),
      transformResponse: (result: Result<string[]>) => result.data,
      keepUnusedDataFor: 0,
    }),
    previewAdmissionReport: builder.query<AdmissionReportPreview, ReportQuery>({
      query: ({ owner, request }) => ({
        url: `${base}/preview`,
        method: 'POST',
        body: request,
        expectedSessionOwner: owner,
      }),
      transformResponse: (result: Result<AdmissionReportPreview>) => result.data,
      keepUnusedDataFor: 0,
    }),
    getAdmissionReportHistory: builder.query<History, Owner & HistoryQuery>({
      query: ({ owner, ...params }) => ({
        url: `${base}/exports`,
        params,
        expectedSessionOwner: owner,
      }),
      transformResponse: (result: Result<History>) => result.data,
      providesTags: [historyTag],
      keepUnusedDataFor: 0,
    }),
    createAdmissionReportExport: builder.mutation<AdmissionReportJob, ReportQuery>({
      query: ({ owner, request }) => ({
        url: `${base}/exports`,
        method: 'POST',
        body: request,
        expectedSessionOwner: owner,
      }),
      transformResponse: (result: Result<AdmissionReportJob>) => result.data,
      invalidatesTags: (_result, error) => (error ? [] : [historyTag]),
    }),
    downloadAdmissionReport: builder.mutation<Blob, Owner & { id: string }>({
      query: ({ owner, id }) => ({
        url: `${base}/exports/${encodeURIComponent(id)}/download`,
        expectedSessionOwner: owner,
        responseHandler: (response) => (response.ok ? response.blob() : response.json()),
      }),
    }),
  }),
});

export const {
  useGetAdmissionReportOptionsQuery,
  useGetAdmissionReportDocumentTypesQuery,
  usePreviewAdmissionReportQuery,
  useLazyPreviewAdmissionReportQuery,
  useGetAdmissionReportHistoryQuery,
  useCreateAdmissionReportExportMutation,
  useDownloadAdmissionReportMutation,
} = admissionReportsApi;
