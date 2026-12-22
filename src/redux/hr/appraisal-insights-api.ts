import { api } from 'src/redux/service';

const root = '/hr/professional-management/appraisals';
type Deadline = {
  academicYearId: string;
  year: string;
  overdue: number;
  dueSoon: number;
  nextDate: string;
};
export type Breakdown = {
  name: string;
  total: number;
  completed: number;
  overdue: number;
  disputed: number;
  average?: number | null;
};
export type AppraisalYearReport = {
  year: string;
  summary: Breakdown;
  departments: Breakdown[];
  cycles: Breakdown[];
  competencies: { name: string; reviews: number; average: number }[];
  plans: number;
  completedPlans: number;
  verifiedCpdMinutes?: number | null;
};

export const appraisalInsightsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    appraisalInsights: builder.query<
      AppraisalYearReport[],
      { owner: string; academicYearId: string }
    >({
      query: ({ owner, academicYearId }) => ({
        url: `${root}/insights`,
        params: { academicYearId },
        expectedSessionOwner: owner,
      }),
      keepUnusedDataFor: 0,
      providesTags: (_, __, { owner }) => [{ type: 'StaffAppraisals', id: owner }],
    }),
    appraisalDeadlines: builder.query<Deadline[], string>({
      query: (expectedSessionOwner) => ({ url: `${root}/deadlines`, expectedSessionOwner, cache: 'no-store' }),
      keepUnusedDataFor: 30,
      providesTags: (_, __, owner) => [{ type: 'StaffAppraisals', id: owner }],
    }),
  }),
});

export const { useAppraisalInsightsQuery, useAppraisalDeadlinesQuery } = appraisalInsightsApi;
