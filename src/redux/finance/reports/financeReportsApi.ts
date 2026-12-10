import { financeModuleApi } from '../financeModuleApi';

export type FinanceReportFormat = 'pdf' | 'excel';

export type FinanceReportFilter = {
  academicYearIds?: string[];
  months?: number[];
  batchId?: string;
  receiptBookIds?: string[];
  feeHeadIds?: string[];
  boardId?: string;
  mediumId?: string;
  organizationIds?: string[];
  classIds?: string[];
  divisionIds?: string[];
  fromDate?: string;
  toDate?: string;
  payerSearch?: string;
  groupBy?: string | null;
  installment?: string;
  ageingBucket?: string;
  status?: string;
  paymentMethod?: string;
  collector?: string;
  bank?: string;
  receiptNumber?: string;
  receiptKind?: string;
  dateBasis?: string;
};

export type FinanceReportRequest = {
  reportType: string;
  format: FinanceReportFormat;
  page?: number;
  pageSize?: number;
  filters: FinanceReportFilter;
};

export type FinanceReportPreview = {
  reportType: string;
  totalCount: number;
  page: number;
  pageSize: number;
  columns: { id: string; label: string; kind?: string | null }[];
  rows: Record<string, string | null>[];
  normalizedFilters: FinanceReportFilter;
  outstanding?: {
    academicYear: string;
    balanceDate: string;
    grouping: string;
    appliedFilters: string[];
    groups: FinanceReportGroup[];
    totals: { net: number; applied: number; outstanding: number };
  } | null;
  grouping?: { label: string; groups: FinanceReportGroup[] } | null;
};

export type FinanceReportGroup = {
  label: string;
  startRow: number;
  children: FinanceReportGroup[];
};

export type FinanceReportOption = {
  id: string;
  label: string;
  academicYearId?: string;
  yearWideOnly?: boolean;
  groupingOptions?: { id: string; label: string }[] | null;
};

export type FinanceReportOptions = {
  reportTypes: FinanceReportOption[];
  academicYears: FinanceReportOption[];
  feeHeads: FinanceReportOption[];
  receiptBooks: FinanceReportOption[];
  paymentMethods: FinanceReportOption[];
  scope: {
    academicYearId: string;
    board: FinanceReportOption;
    medium: FinanceReportOption;
    stage: FinanceReportOption;
    class: FinanceReportOption;
    divisions: FinanceReportOption[];
  }[];
};

export type FinanceReportExport = {
  jobId: string;
  reportType: string;
  format: FinanceReportFormat;
  status: string;
  createdAt: string;
  completedAt?: string;
  expiresAt: string;
};

export type FinanceAiClarificationAnswer = { question: string; answer: string };
export type FinanceAiClarificationQuestion = {
  id: string;
  question: string;
  options: string[];
  recommendedOption: string;
};

export type FinanceAiPlanResponse = {
  status: 'NeedsClarification' | 'Ready';
  plan?: FinanceReportRequest;
  interpretedRequest: string;
  summary: string;
  clarificationQuestions: FinanceAiClarificationQuestion[];
  assumptions: string[];
  confidence: number;
  permissionSummary: string;
};

export const normalizeFinanceReportRequest = (
  request: FinanceReportRequest,
  pageSize: number
): FinanceReportRequest => ({
  ...request,
  page: 1,
  pageSize,
  filters: request.filters ?? {},
});

export const financeReportsApi = financeModuleApi.injectEndpoints({
  endpoints: (builder) => ({
    getFinanceReportOptions: builder.query<FinanceReportOptions, void>({
      query: () => '/app/finance-report/options',
    }),
    getFinanceReportExports: builder.query<FinanceReportExport[], void>({
      query: () => '/app/finance-report/exports',
    }),
    downloadFinanceReport: builder.mutation<number[], string>({
      query: (jobId) => ({
        url: `/app/finance-report/exports/${jobId}/download`,
        method: 'GET',
        responseHandler: async (response) => response.ok
          ? Array.from(new Uint8Array(await response.arrayBuffer()))
          : response.json(),
      }),
    }),
    getPayableAgeing: builder.query<any[], string>({
      query: (academicYearId) => ({ url: '/reports/payable-ageing', params: { academicYearId } }),
    }),
    createFinanceAiPlan: builder.mutation<
      FinanceAiPlanResponse,
      { prompt: string; clarificationAnswers: FinanceAiClarificationAnswer[] }
    >({
      query: (body) => ({ url: '/app/finance-report/ai/plan', method: 'POST', body }),
    }),
    previewFinanceReport: builder.mutation<FinanceReportPreview, FinanceReportRequest>({
      query: (body) => ({
        url: '/app/finance-report/preview',
        method: 'POST',
        body: { ...body, page: body.page ?? 1, pageSize: body.pageSize ?? 5 },
      }),
    }),
    createFinanceReportExport: builder.mutation<
      { jobId: string; status: string },
      FinanceReportRequest
    >({
      query: (body) => ({
        url: '/app/finance-report/exports',
        method: 'POST',
        body: normalizeFinanceReportRequest(body, 50),
      }),
    }),
  }),
  overrideExisting: true,
});

export const {
  useGetFinanceReportOptionsQuery,
  useGetFinanceReportExportsQuery,
  useDownloadFinanceReportMutation,
  useGetPayableAgeingQuery,
  useCreateFinanceAiPlanMutation,
  usePreviewFinanceReportMutation,
  useCreateFinanceReportExportMutation,
} = financeReportsApi;
