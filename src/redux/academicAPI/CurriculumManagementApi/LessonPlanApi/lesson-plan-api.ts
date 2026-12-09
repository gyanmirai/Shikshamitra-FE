import { academicType } from 'src/redux/tagTypes';

import { academicApi } from '../../academicApi';

export type LessonPlanTimelinePlan = {
  id: string;
  topic: string;
  status: number | string;
  actualCompletionPercentage: number;
  diaryStatus: number | string;
};

export type LessonPlanTimelineSlot = {
  timetableSlotId: string;
  periodName: string;
  startTime: string;
  endTime: string;
  standardId: string;
  standardName: string;
  divisionId: string;
  divisionName: string;
  subjectId: string;
  subjectName: string;
  lessonPlan?: LessonPlanTimelinePlan | null;
  isTimetableSlotOnly: boolean;
  insightType?: string | null;
  insightSeverity?: string | null;
  insightMessage?: string | null;
  isPlanCreationBlocked: boolean;
};

export type LessonPlanTimelineData = {
  date: string;
  teacherId: string;
  slots: LessonPlanTimelineSlot[];
  isNonWorkingDay?: boolean;
};

export type LessonPlanTimelineParams = {
  date?: string;
  teacherId?: string;
  academicMediumId?: string;
};

export type DiaryEvidenceFile = {
  id: string;
  name: string;
  type: string;
  contentType: string;
  size: number;
  caption: string | null;
};

type DiaryEvidenceState = {
  evidence: DiaryEvidenceFile[];
  sharedIds: string[];
  publishedAt: string | null;
};

export const lessonPlanApi = academicApi.injectEndpoints({
  endpoints: (builder) => ({
    // ─── Lesson Plans ───────────────────────────────────────────────────────
    getLessonPlans: builder.query({
      query: (params) => ({ url: '/academic/curriculum/lesson-plans', method: 'GET', params }),
      providesTags: [academicType.lessonPlan],
    }),

    getLessonPlanTimeline: builder.query<LessonPlanTimelineData, LessonPlanTimelineParams>({
      query: (params) => ({
        url: '/academic/curriculum/lesson-plans/timeline',
        method: 'GET',
        params,
      }),
      providesTags: [academicType.lessonPlan],
    }),

    bulkSubmitLessonPlans: builder.mutation({
      query: (body) => ({
        url: '/academic/curriculum/lesson-plans/bulk-submit',
        method: 'POST',
        body,
      }),
      invalidatesTags: [academicType.lessonPlan],
    }),

    requestPlanChanges: builder.mutation({
      query: ({ id, body }) => ({
        url: `/academic/curriculum/lesson-plans/${id}/request-changes`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [academicType.lessonPlan, academicType.lessonPlanReview],
    }),

    createHomeworkFromLessonPlan: builder.mutation({
      query: ({ id, body }) => ({
        url: `/academic/curriculum/lesson-plans/${id}/homework`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [academicType.homework, academicType.chapter],
    }),

    getLessonPlanById: builder.query({
      query: ({ id }) => ({ url: `/academic/curriculum/lesson-plans/${id}`, method: 'GET' }),
      providesTags: [academicType.lessonPlan],
    }),

    createLessonPlan: builder.mutation({
      query: (body) => ({ url: '/academic/curriculum/lesson-plans', method: 'POST', body }),
      invalidatesTags: [
        academicType.lessonPlan,
        academicType.coverageTracker,
        academicType.chapter,
      ],
    }),

    updateLessonPlan: builder.mutation({
      query: ({ id, body }) => ({
        url: `/academic/curriculum/lesson-plans/${id}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: [academicType.lessonPlan, academicType.chapter],
    }),

    deleteLessonPlan: builder.mutation({
      query: ({ id }) => ({ url: `/academic/curriculum/lesson-plans/${id}`, method: 'DELETE' }),
      invalidatesTags: [
        academicType.lessonPlan,
        academicType.coverageTracker,
        academicType.chapter,
      ],
    }),

    submitLessonPlan: builder.mutation({
      query: ({ id }) => ({
        url: `/academic/curriculum/lesson-plans/${id}/submit`,
        method: 'POST',
      }),
      invalidatesTags: [academicType.lessonPlan, academicType.lessonPlanReview],
    }),

    approveLessonPlan: builder.mutation({
      query: ({ id, body }) => ({
        url: `/academic/curriculum/lesson-plans/${id}/approve`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [academicType.lessonPlan, academicType.lessonPlanReview],
    }),

    rejectLessonPlan: builder.mutation({
      query: ({ id, body }) => ({
        url: `/academic/curriculum/lesson-plans/${id}/reject`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [academicType.lessonPlan, academicType.lessonPlanReview],
    }),

    markLessonMissed: builder.mutation({
      query: ({ id, body }) => ({
        url: `/academic/curriculum/lesson-plans/${id}/mark-missed`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [academicType.lessonPlan, academicType.missedLesson],
    }),

    // ─── Timetable-based plan generation ────────────────────────────────────
    generatePlansFromTimetable: builder.mutation({
      query: (body) => ({
        url: '/academic/curriculum/lesson-plans/generate-from-timetable',
        method: 'POST',
        body,
      }),
      invalidatesTags: [academicType.lessonPlan],
    }),

    getMissingPlansFromTimetable: builder.query({
      query: (params) => ({
        url: '/academic/curriculum/lesson-plans/missing-from-timetable',
        method: 'GET',
        params,
      }),
      providesTags: [academicType.lessonPlan],
    }),

    copyPreviousWeekPlans: builder.mutation({
      query: (body) => ({
        url: '/academic/curriculum/lesson-plans/copy-previous-week',
        method: 'POST',
        body,
      }),
      invalidatesTags: [academicType.lessonPlan],
    }),

    // ─── Teacher Diary ───────────────────────────────────────────────────────
    getTeacherDiaries: builder.query({
      query: (params) => ({ url: '/academic/curriculum/teacher-diaries', method: 'GET', params }),
      providesTags: [academicType.teacherDiary],
    }),

    getTeacherDiaryById: builder.query({
      query: ({ id }) => ({ url: `/academic/curriculum/teacher-diaries/${id}`, method: 'GET' }),
      providesTags: [academicType.teacherDiary],
    }),

    createTeacherDiary: builder.mutation({
      query: (body) => ({ url: '/academic/curriculum/teacher-diaries', method: 'POST', body }),
      invalidatesTags: [academicType.teacherDiary, academicType.lessonPlan, academicType.chapter],
    }),

    updateTeacherDiary: builder.mutation({
      query: ({ id, body }) => ({
        url: `/academic/curriculum/teacher-diaries/${id}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: [academicType.teacherDiary, academicType.lessonPlan, academicType.chapter],
    }),

    submitTeacherDiary: builder.mutation({
      query: ({ id }) => ({
        url: `/academic/curriculum/teacher-diaries/${id}/submit`,
        method: 'POST',
      }),
      invalidatesTags: [
        academicType.teacherDiary,
        academicType.lessonPlan,
        academicType.lessonPlanReview,
        academicType.chapter,
      ],
    }),

    updateDiaryProgress: builder.mutation({
      query: ({ id, body }) => ({
        url: `/academic/curriculum/teacher-diaries/${id}/update-progress`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [
        academicType.teacherDiary,
        academicType.coverageTracker,
        academicType.chapter,
      ],
    }),

    // ─── Evidence ────────────────────────────────────────────────────────────
    uploadDiaryEvidence: builder.mutation<DiaryEvidenceFile, { diaryId: string; file: File; type: string }>({
      query: ({ diaryId, file, type }) => {
        const body = new FormData();
        body.append('file', file);
        body.append('type', type);
        return { url: `/academic/curriculum/teacher-diaries/${diaryId}/evidence`, method: 'POST', body };
      },
      invalidatesTags: (result, _error, { diaryId }) =>
        result ? [{ type: academicType.diaryEvidence, id: diaryId }] : [],
    }),

    getDiaryEvidence: builder.query<DiaryEvidenceState, { diaryId: string }>({
      query: ({ diaryId }) => ({
        url: `/academic/curriculum/teacher-diaries/${diaryId}/evidence`,
        method: 'GET',
      }),
      providesTags: (_result, _error, { diaryId }) => [{ type: academicType.diaryEvidence, id: diaryId }],
    }),

    downloadDiaryEvidence: builder.mutation<null, { diaryId: string; file: DiaryEvidenceFile }>({
      async queryFn({ diaryId, file }, _api, _options, baseQuery) {
        const result = await baseQuery({
          url: `/academic/curriculum/teacher-diaries/${diaryId}/evidence/${file.id}/content`,
          responseHandler: (response) => response.ok ? response.blob() : response.json(),
        });
        if (result.error) return { error: result.error };

        const url = URL.createObjectURL(result.data as Blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = file.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return { data: null };
      },
    }),

    deleteDiaryEvidence: builder.mutation({
      query: ({ diaryId, evidenceId }) => ({
        url: `/academic/curriculum/teacher-diaries/${diaryId}/evidence/${evidenceId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, error, { diaryId }) =>
        error ? [] : [{ type: academicType.diaryEvidence, id: diaryId }],
    }),

    // ─── Missed Lessons ──────────────────────────────────────────────────────
    getMissedLessons: builder.query({
      query: (params) => ({ url: '/academic/curriculum/missed-lessons', method: 'GET', params }),
      providesTags: [academicType.missedLesson],
    }),

    suggestReschedule: builder.mutation({
      query: ({ id, body }) => ({
        url: `/academic/curriculum/missed-lessons/${id}/suggest-reschedule`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [academicType.missedLesson],
    }),

    approveReschedule: builder.mutation({
      query: ({ id, body }) => ({
        url: `/academic/curriculum/missed-lessons/${id}/approve-reschedule`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [academicType.missedLesson, academicType.lessonPlan],
    }),

    // ─── Progress & Coverage ─────────────────────────────────────────────────
    getPlannedVsActual: builder.query({
      query: (params) => ({
        url: '/academic/curriculum/lesson-plans/planned-vs-actual',
        method: 'GET',
        params,
      }),
      providesTags: [academicType.coverageTracker],
    }),

    getExecutionSummary: builder.query({
      query: (params) => ({
        url: '/academic/curriculum/lesson-plans/execution-summary',
        method: 'GET',
        params,
      }),
      providesTags: [academicType.teachingExecutionHealth],
    }),

    getExecutionHealth: builder.query({
      query: (params) => ({
        url: '/academic/curriculum/lesson-plans/execution-health',
        method: 'GET',
        params,
      }),
      providesTags: [academicType.teachingExecutionHealth],
    }),

    // ─── Settings ────────────────────────────────────────────────────────────
    getLessonPlanSettings: builder.query({
      query: (params) => ({
        url: '/academic/curriculum/lesson-plan-settings',
        method: 'GET',
        params,
      }),
      providesTags: [academicType.lessonPlanSettings],
    }),

    saveLessonPlanSettings: builder.mutation({
      query: (body) => ({
        url: '/academic/curriculum/lesson-plan-settings',
        method: 'POST',
        body,
      }),
      invalidatesTags: [academicType.lessonPlanSettings],
    }),

    // ─── Reports ─────────────────────────────────────────────────────────────
    getTeacherComplianceReport: builder.query({
      query: (params) => ({
        url: '/academic/curriculum/lesson-plans/reports/teacher-compliance',
        method: 'GET',
        params,
      }),
      providesTags: [academicType.lessonPlanReport],
    }),

    getMissedLessonReport: builder.query({
      query: (params) => ({
        url: '/academic/curriculum/lesson-plans/reports/missed-lessons',
        method: 'GET',
        params,
      }),
      providesTags: [academicType.lessonPlanReport],
    }),

    getSyllabusDelayReport: builder.query({
      query: (params) => ({
        url: '/academic/curriculum/lesson-plans/reports/syllabus-delay',
        method: 'GET',
        params,
      }),
      providesTags: [academicType.lessonPlanReport],
    }),

    getPlannedVsActualReport: builder.query({
      query: (params) => ({
        url: '/academic/curriculum/lesson-plans/reports/planned-vs-actual',
        method: 'GET',
        params,
      }),
      providesTags: [academicType.lessonPlanReport],
    }),

    exportLessonPlanReport: builder.mutation({
      query: (params) => ({
        url: '/academic/curriculum/lesson-plans/reports/export',
        method: 'GET',
        params,
        responseHandler: (response: Response) => response.blob(),
      }),
    }),

    // ─── Audit Log ───────────────────────────────────────────────────────────
    getLessonPlanAuditLog: builder.query({
      query: ({ entityType, entityId }) => ({
        url: `/academic/curriculum/lesson-plans/audit-log`,
        method: 'GET',
        params: { entityType, entityId },
      }),
      providesTags: [academicType.lessonPlanAuditLog],
    }),

    // ─── AI Endpoints ────────────────────────────────────────────────────────
    aiGenerateLessonPlan: builder.mutation({
      query: (body) => ({
        url: '/academic/curriculum/lesson-plans/ai/generate-plan',
        method: 'POST',
        body,
      }),
    }),

    aiGenerateDiarySummary: builder.mutation({
      query: (body) => ({
        url: '/academic/curriculum/lesson-plans/ai/diary-summary',
        method: 'POST',
        body,
      }),
    }),

    aiPlannedVsActualAnalysis: builder.mutation({
      query: (body) => ({
        url: '/academic/curriculum/lesson-plans/ai/planned-vs-actual-analysis',
        method: 'POST',
        body,
      }),
    }),

    aiRescheduleMissedLesson: builder.mutation({
      query: (body) => ({
        url: '/academic/curriculum/lesson-plans/ai/reschedule',
        method: 'POST',
        body,
      }),
    }),

    aiTeachingMethodRecommendation: builder.mutation({
      query: (body) => ({
        url: '/academic/curriculum/lesson-plans/ai/teaching-method',
        method: 'POST',
        body,
      }),
    }),

    aiResourceRecommendation: builder.mutation({
      query: (body) => ({
        url: '/academic/curriculum/lesson-plans/ai/resources',
        method: 'POST',
        body,
      }),
    }),

    aiQualityScore: builder.mutation({
      query: (body) => ({
        url: '/academic/curriculum/lesson-plans/ai/quality-score',
        method: 'POST',
        body,
      }),
    }),

    aiDiaryQualityReview: builder.mutation({
      query: (body) => ({
        url: '/academic/curriculum/lesson-plans/ai/diary-quality-review',
        method: 'POST',
        body,
      }),
    }),

    aiHodReviewAssistant: builder.mutation({
      query: (body) => ({
        url: '/academic/curriculum/lesson-plans/ai/review-assistant',
        method: 'POST',
        body,
      }),
    }),

    aiParentUpdateGenerator: builder.mutation({
      query: (body) => ({
        url: '/academic/curriculum/lesson-plans/ai/parent-update',
        method: 'POST',
        body,
      }),
    }),
  }),

  overrideExisting: false,
});

export const {
  useGetLessonPlansQuery,
  useGetLessonPlanTimelineQuery,
  useBulkSubmitLessonPlansMutation,
  useRequestPlanChangesMutation,
  useCreateHomeworkFromLessonPlanMutation,
  useGetLessonPlanByIdQuery,
  useCreateLessonPlanMutation,
  useUpdateLessonPlanMutation,
  useDeleteLessonPlanMutation,
  useSubmitLessonPlanMutation,
  useApproveLessonPlanMutation,
  useRejectLessonPlanMutation,
  useMarkLessonMissedMutation,
  useGeneratePlansFromTimetableMutation,
  useGetMissingPlansFromTimetableQuery,
  useCopyPreviousWeekPlansMutation,
  useGetTeacherDiariesQuery,
  useGetTeacherDiaryByIdQuery,
  useCreateTeacherDiaryMutation,
  useUpdateTeacherDiaryMutation,
  useSubmitTeacherDiaryMutation,
  useUpdateDiaryProgressMutation,
  useUploadDiaryEvidenceMutation,
  useGetDiaryEvidenceQuery,
  useDownloadDiaryEvidenceMutation,
  useDeleteDiaryEvidenceMutation,
  useGetMissedLessonsQuery,
  useSuggestRescheduleMutation,
  useApproveRescheduleMutation,
  useGetPlannedVsActualQuery,
  useGetExecutionSummaryQuery,
  useGetExecutionHealthQuery,
  useGetLessonPlanSettingsQuery,
  useSaveLessonPlanSettingsMutation,
  useGetTeacherComplianceReportQuery,
  useGetMissedLessonReportQuery,
  useGetSyllabusDelayReportQuery,
  useGetPlannedVsActualReportQuery,
  useExportLessonPlanReportMutation,
  useGetLessonPlanAuditLogQuery,
  useAiGenerateLessonPlanMutation,
  useAiGenerateDiarySummaryMutation,
  useAiPlannedVsActualAnalysisMutation,
  useAiRescheduleMissedLessonMutation,
  useAiTeachingMethodRecommendationMutation,
  useAiResourceRecommendationMutation,
  useAiQualityScoreMutation,
  useAiDiaryQualityReviewMutation,
  useAiHodReviewAssistantMutation,
  useAiParentUpdateGeneratorMutation,
} = lessonPlanApi;
