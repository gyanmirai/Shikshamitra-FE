import { academicApi } from '../../academicApi';

export interface ReportCardScope {
  examId: string;
  divisionId: string;
  studentId: string;
}

type ReportCardPreviewRequest = ReportCardScope & { remarks?: string };

export interface ReportCardRow {
  subject: string;
  obtained: number | null;
  maximum: number;
  grade: string | null;
  status: string;
  components: string[];
  subjectId?: string | null;
  componentRows?: ReportCardRow[] | null;
}

export interface ReportCardPilotResponse {
  card: {
    templateVersion: string;
    templateRevisionId?: string;
    schoolName: string;
    studentName: string;
    className: string;
    divisionName: string;
    termName: string;
    totalMarks: number;
    obtainedMarks: number;
    percentage: number;
    grade: string;
    result: string;
    rows: ReportCardRow[];
    remarks: string | null;
  };
  publishedAt: string | null;
  previewToken: string | null;
  canPublish: boolean;
  blockers: string[];
}

const pilotPath = '/academics/results/report-card-pilot';

const reportCardPilotApi = academicApi.injectEndpoints({
  endpoints: (builder) => ({
    getReportCardDemo: builder.query<ReportCardPilotResponse, void>({
      query: () => ({ url: `${pilotPath}/demo`, method: 'GET' }),
    }),
    previewReportCard: builder.mutation<ReportCardPilotResponse, ReportCardPreviewRequest>({
      query: (body) => ({ url: `${pilotPath}/preview`, method: 'POST', body }),
    }),
    publishReportCard: builder.mutation<
      ReportCardPilotResponse,
      ReportCardPreviewRequest & { previewToken: string }
    >({
      query: (body) => ({ url: `${pilotPath}/publish`, method: 'POST', body }),
    }),
  }),
});

export const {
  useGetReportCardDemoQuery,
  usePreviewReportCardMutation,
  usePublishReportCardMutation,
} = reportCardPilotApi;
