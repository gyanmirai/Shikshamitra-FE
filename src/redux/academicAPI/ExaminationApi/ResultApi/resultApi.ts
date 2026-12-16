import { academicType } from 'src/redux/tagTypes';

import { academicApi } from '../../academicApi';

export type ResultSubjectProgress = {
  subjectId: string;
  subjectName: string;
  requiredEntries: number;
  marksEntered: number;
  recordedAbsences: number;
  otherAttendance: number;
  missingEntries: number;
  awaitingReview: number;
  workflowStatus: number;
};

type ResultReadiness = {
  examId: string;
  divisionId: string;
  isReady: boolean;
  percentage: number;
  requiredSubjects: number;
  completedSubjects: number;
  missingMarks: number;
  blockerCount: number;
  warningCount: number;
  pendingSubjects: string[];
  checks: { label: string; passed: boolean; hint?: string | null; severity: string; fixTarget?: string | null }[];
  subjectProgress?: ResultSubjectProgress[] | null;
};

type ResultReadinessScope = { examId: string; divisionId: string; includeSubjectProgress?: boolean };

export type StudentResultRow = {
  studentId: string;
  studentName: string;
  rollNo: number | null;
  obtainedMarks: number;
  totalMarks: number;
  percentage: number;
  grade: string;
  status: string;
};

export type StudentResultSubject = {
  subjectName: string;
  maxMarks: string;
  marksObtained: string;
  grade: string;
  remarks: string;
  isPassed: boolean | null;
};

export type StudentResultDetails = {
  studentName: string;
  examName: string;
  grNo: string;
  rollNo: string;
  className: string;
  divisionName: string;
  dateOfBirth: string;
  obtainedMarks: string;
  totalMarks: string;
  percentage: string;
  attendancePercentage: string;
  grade: string;
  status: string;
  rank: number | null;
  totalStudentsInClass: number;
  subjects: StudentResultSubject[];
};

export const examResultApi = academicApi.injectEndpoints({
  endpoints: (builder) => ({
    // ─── Readiness Check ────────────────────────────────────────────────────
    getResultReadiness: builder.query<ResultReadiness, ResultReadinessScope>({
      query: (params) => ({
        url: `/academics/results/readiness`,
        method: 'GET',
        params,
      }),
      providesTags: (result, error, arg) => [
        { type: academicType.examResult, id: `readiness-${arg.examId}-${arg.divisionId}` },
        ...(arg.includeSubjectProgress ? [academicType.recordMarks] : []),
      ],
    }),

    // ─── Get Header (check if result already generated) ─────────────────────
    getResultHeader: builder.query({
      query: ({ examId, divisionId }: { examId: string; divisionId: string }) => ({
        url: `/academics/results`,
        method: 'GET',
        params: { examId, divisionId },
      }),
      providesTags: (result, error, arg) => [
        { type: academicType.examResult, id: `header-${arg.examId}-${arg.divisionId}` },
      ],
    }),

    // ─── Analytics ──────────────────────────────────────────────────────────
    getResultAnalytics: builder.query({
      query: ({ resultHeaderId }: { resultHeaderId: string }) => ({
        url: `/academics/results/analytics`,
        method: 'GET',
        params: { resultHeaderId },
      }),
      providesTags: (result, error, arg) => [
        { type: academicType.examResult, id: `analytics-${arg.resultHeaderId}` },
      ],
    }),

    // ─── Generate ───────────────────────────────────────────────────────────
    generateResult: builder.mutation({
      query: (body: { examId: string; divisionId: string; forceRegenerate?: boolean }) => ({
        url: `/academics/results/generate`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [academicType.examResult],
    }),

    // ─── Publish ────────────────────────────────────────────────────────────
    publishResult: builder.mutation({
      query: (body: { resultHeaderId: string }) => ({
        url: `/academics/results/publish`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [academicType.examResult, academicType.academic360],
    }),

    // ─── Freeze ─────────────────────────────────────────────────────────────
    freezeResult: builder.mutation({
      query: (body: { resultHeaderId: string; remarks?: string }) => ({
        url: `/academics/results/freeze`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [academicType.examResult, academicType.academic360],
    }),

    getStudentResults: builder.query<StudentResultRow[], { examId: string; divisionId: string }>({
      query: ({ examId, divisionId }) => ({
        url: '/academics/results/students',
        method: 'GET',
        params: { examId, divisionId },
      }),
      providesTags: (result, error, arg) => [
        { type: academicType.examResult, id: `students-${arg.examId}-${arg.divisionId}` },
      ],
    }),

    getStudentResultDetails: builder.query<
      StudentResultDetails,
      { examId: string; studentId: string; divisionId?: string }
    >({
      query: ({ examId, studentId, divisionId }) => ({
        url: `/academics/results/student-details`,
        method: 'GET',
        params: { examId, studentId, divisionId },
      }),
      providesTags: (result, error, arg) => [
        { type: academicType.examResult, id: `details-${arg.examId}-${arg.studentId}` },
      ],
    }),
  }),
});

export const {
  useGetResultReadinessQuery,
  useGetResultHeaderQuery,
  useGetResultAnalyticsQuery,
  useGenerateResultMutation,
  usePublishResultMutation,
  useFreezeResultMutation,
  useGetStudentResultsQuery,
  useGetStudentResultDetailsQuery,
} = examResultApi;
