import { academicType } from 'src/redux/tagTypes';

import { academicApi } from './academicApi';
import { readAdminDashboardSection } from './admin-dashboard-response';
import {
  mockAdminData,
  mockTeacherData,
  mockPrincipalData,
  mockAdminTimetableData,
  mockAdminAnalyticsData,
  mockAdminCurriculumData,
  mockAdminAssessmentData,
} from './academic-dashboard-samples';
import {
  type AcademicDashboardContext,
  type AdminAcademicDashboardData,
  type TeacherAcademicDashboardData,
  type PrincipalAcademicDashboardData,
  type AdminAcademicDashboardTimetableData,
  type AdminAcademicDashboardAnalyticsData,
  type AdminAcademicDashboardCurriculumData,
  type AdminAcademicDashboardAssessmentData,
  type TeacherAcademicDashboardOverviewData,
  type TeacherAcademicDashboardAnalyticsData,
  type TeacherAcademicDashboardAttentionData,
  type PrincipalAcademicDashboardOverviewData,
  type TeacherAcademicDashboardAssessmentData,
  type PrincipalAcademicDashboardAnalyticsData,
  type TeacherAcademicDashboardAssignmentsData,
  type PrincipalAcademicDashboardCurriculumData,
  type PrincipalAcademicDashboardOperationsData,
  type PrincipalAcademicDashboardPerformanceData,
} from './academic-dashboard-types';

export {
  type AcademicDashboardMode,
  type AcademicDashboardContext,
  type AdminAcademicDashboardData,
  type TeacherAcademicDashboardData,
  type PrincipalAcademicDashboardData,
  type AcademicDashboardClassAssignment,
  type AdminAcademicDashboardTimetableData,
  type AdminAcademicDashboardAnalyticsData,
  type AdminAcademicDashboardCurriculumData,
  type AdminAcademicDashboardAssessmentData,
  type TeacherAcademicDashboardOverviewData,
  type TeacherAcademicDashboardAnalyticsData,
  type TeacherAcademicDashboardAttentionData,
  type PrincipalAcademicDashboardOverviewData,
  type TeacherAcademicDashboardAssessmentData,
  type PrincipalAcademicDashboardAnalyticsData,
  type TeacherAcademicDashboardAssignmentsData,
  type PrincipalAcademicDashboardCurriculumData,
  type PrincipalAcademicDashboardOperationsData,
  type PrincipalAcademicDashboardPerformanceData,
} from './academic-dashboard-types';

const useAcademicDashboardMockFallback =
  process.env.NEXT_PUBLIC_USE_ACADEMIC_DASHBOARD_MOCKS === 'true';

export const academicDashboardApi = academicApi.injectEndpoints({
  endpoints: (builder) => ({
    getAcademicDashboardContext: builder.query<AcademicDashboardContext, void>({
      query: () => ({ url: '/academic/dashboard/context', method: 'GET' }),
      providesTags: [academicType.academicReport],
    }),

    getAdminAcademicDashboard: builder.query<AdminAcademicDashboardData, void>({
      async queryFn(_arg, _queryApi, _extraOptions, baseQuery) {
        const result = await baseQuery({
          url: '/academic/dashboard/admin',
          method: 'GET',
        });
        if (result.error) {
          return useAcademicDashboardMockFallback
            ? { data: mockAdminData }
            : { error: result.error };
        }
        return { data: result.data as AdminAcademicDashboardData };
      },
      providesTags: [academicType.timetableManagement, academicType.academicReport],
    }),

    getAdminAcademicDashboardCurriculum: builder.query<AdminAcademicDashboardCurriculumData, void>({
      async queryFn(_arg, _queryApi, _extraOptions, baseQuery) {
        const result = await baseQuery({
          url: '/academic/dashboard/admin/curriculum',
          method: 'GET',
        });
        if (result.error) {
          return useAcademicDashboardMockFallback
            ? { data: mockAdminCurriculumData }
            : { error: result.error };
        }
        return readAdminDashboardSection('curriculum', result.data);
      },
      providesTags: [academicType.academicReport],
    }),

    getAdminAcademicDashboardTimetable: builder.query<AdminAcademicDashboardTimetableData, void>({
      async queryFn(_arg, _queryApi, _extraOptions, baseQuery) {
        const result = await baseQuery({
          url: '/academic/dashboard/admin/timetable',
          method: 'GET',
        });
        if (result.error) {
          return useAcademicDashboardMockFallback
            ? { data: mockAdminTimetableData }
            : { error: result.error };
        }
        return readAdminDashboardSection('timetable', result.data);
      },
      providesTags: [academicType.timetableManagement],
    }),

    getAdminAcademicDashboardAssessment: builder.query<AdminAcademicDashboardAssessmentData, void>({
      async queryFn(_arg, _queryApi, _extraOptions, baseQuery) {
        const result = await baseQuery({
          url: '/academic/dashboard/admin/assessment',
          method: 'GET',
        });
        if (result.error) {
          return useAcademicDashboardMockFallback
            ? { data: mockAdminAssessmentData }
            : { error: result.error };
        }
        return readAdminDashboardSection('assessment', result.data);
      },
      providesTags: [academicType.academicReport],
    }),

    getAdminAcademicDashboardAnalytics: builder.query<AdminAcademicDashboardAnalyticsData, void>({
      async queryFn(_arg, _queryApi, _extraOptions, baseQuery) {
        const result = await baseQuery({
          url: '/academic/dashboard/admin/analytics',
          method: 'GET',
        });
        if (result.error) {
          return useAcademicDashboardMockFallback
            ? { data: mockAdminAnalyticsData }
            : { error: result.error };
        }
        return { data: result.data as AdminAcademicDashboardAnalyticsData };
      },
      providesTags: [academicType.academicReport],
    }),

    getPrincipalAcademicDashboard: builder.query<PrincipalAcademicDashboardData, void>({
      async queryFn(_arg, _queryApi, _extraOptions, baseQuery) {
        const result = await baseQuery({
          url: '/academic/dashboard/principal',
          method: 'GET',
        });
        if (result.error) {
          return useAcademicDashboardMockFallback
            ? { data: mockPrincipalData }
            : { error: result.error };
        }
        return { data: result.data as PrincipalAcademicDashboardData };
      },
      providesTags: [academicType.timetableManagement, academicType.academicReport],
    }),

    getPrincipalAcademicDashboardOverview: builder.query<
      PrincipalAcademicDashboardOverviewData,
      void
    >({
      async queryFn(_arg, _queryApi, _extraOptions, baseQuery) {
        let result = await baseQuery({
          url: '/academic/dashboard/principal/overview',
          method: 'GET',
        });
        if (result.error?.status === 404) {
          result = await baseQuery({ url: '/academic/dashboard/principal', method: 'GET' });
        }
        if (result.error) {
          return useAcademicDashboardMockFallback
            ? { data: mockPrincipalData }
            : { error: result.error };
        }
        return { data: result.data as PrincipalAcademicDashboardOverviewData };
      },
      providesTags: [academicType.timetableManagement, academicType.academicReport],
    }),

    getPrincipalAcademicDashboardPerformance: builder.query<
      PrincipalAcademicDashboardPerformanceData,
      void
    >({
      query: () => ({ url: '/academic/dashboard/principal/performance', method: 'GET' }),
      providesTags: [academicType.academicReport],
    }),

    getPrincipalAcademicDashboardCurriculum: builder.query<
      PrincipalAcademicDashboardCurriculumData,
      void
    >({
      query: () => ({ url: '/academic/dashboard/principal/curriculum', method: 'GET' }),
      providesTags: [academicType.academicReport],
    }),

    getPrincipalAcademicDashboardOperations: builder.query<
      PrincipalAcademicDashboardOperationsData,
      void
    >({
      query: () => ({ url: '/academic/dashboard/principal/operations', method: 'GET' }),
      providesTags: [academicType.timetableManagement, academicType.academicReport],
    }),

    getPrincipalAcademicDashboardAnalytics: builder.query<
      PrincipalAcademicDashboardAnalyticsData,
      void
    >({
      async queryFn(_arg, _queryApi, _extraOptions, baseQuery) {
        let result = await baseQuery({
          url: '/academic/dashboard/principal/analytics',
          method: 'GET',
        });
        if (result.error?.status === 404) {
          result = await baseQuery({ url: '/academic/dashboard/principal', method: 'GET' });
        }
        if (result.error) {
          return useAcademicDashboardMockFallback
            ? { data: mockPrincipalData }
            : { error: result.error };
        }
        return { data: result.data as PrincipalAcademicDashboardAnalyticsData };
      },
      providesTags: [academicType.academicReport],
    }),

    getTeacherAcademicDashboard: builder.query<TeacherAcademicDashboardData, void>({
      async queryFn(_arg, _queryApi, _extraOptions, baseQuery) {
        const result = await baseQuery({
          url: '/academic/dashboard/teacher',
          method: 'GET',
        });
        if (result.error) {
          return useAcademicDashboardMockFallback
            ? { data: mockTeacherData }
            : { error: result.error };
        }
        return { data: result.data as TeacherAcademicDashboardData };
      },
      providesTags: [academicType.timetableManagement, academicType.academicReport],
    }),

    getTeacherAcademicDashboardOverview: builder.query<TeacherAcademicDashboardOverviewData, void>({
      async queryFn(_arg, _queryApi, _extraOptions, baseQuery) {
        let result = await baseQuery({
          url: '/academic/dashboard/teacher/overview',
          method: 'GET',
        });
        if (result.error?.status === 404) {
          result = await baseQuery({ url: '/academic/dashboard/teacher', method: 'GET' });
        }
        if (result.error) {
          return useAcademicDashboardMockFallback
            ? { data: mockTeacherData }
            : { error: result.error };
        }
        return { data: result.data as TeacherAcademicDashboardOverviewData };
      },
      providesTags: [academicType.timetableManagement, academicType.academicReport],
    }),

    getTeacherAcademicDashboardAssignments: builder.query<
      TeacherAcademicDashboardAssignmentsData,
      void
    >({
      query: () => ({ url: '/academic/dashboard/teacher/assignments', method: 'GET' }),
      providesTags: [academicType.academicReport],
    }),

    getTeacherAcademicDashboardAssessment: builder.query<
      TeacherAcademicDashboardAssessmentData,
      void
    >({
      query: () => ({ url: '/academic/dashboard/teacher/assessment', method: 'GET' }),
      providesTags: [academicType.timetableManagement, academicType.academicReport],
    }),

    getTeacherAcademicDashboardAttention: builder.query<
      TeacherAcademicDashboardAttentionData,
      void
    >({
      query: () => ({ url: '/academic/dashboard/teacher/attention', method: 'GET' }),
      providesTags: [academicType.academicReport],
    }),

    getTeacherAcademicDashboardAnalytics: builder.query<
      TeacherAcademicDashboardAnalyticsData,
      void
    >({
      async queryFn(_arg, _queryApi, _extraOptions, baseQuery) {
        let result = await baseQuery({
          url: '/academic/dashboard/teacher/analytics',
          method: 'GET',
        });
        if (result.error?.status === 404) {
          result = await baseQuery({ url: '/academic/dashboard/teacher', method: 'GET' });
        }
        if (result.error) {
          return useAcademicDashboardMockFallback
            ? { data: mockTeacherData }
            : { error: result.error };
        }
        return { data: result.data as TeacherAcademicDashboardAnalyticsData };
      },
      providesTags: [academicType.academicReport],
    }),

    refreshAcademicDashboard: builder.mutation<void, void>({
      async queryFn(_arg, _queryApi, _extraOptions, baseQuery) {
        const result = await baseQuery({
          url: '/academic/dashboard/refresh',
          method: 'POST',
        });
        if (result.error) {
          return { error: result.error };
        }
        return { data: result.data as void };
      },
      invalidatesTags: [academicType.timetableManagement, academicType.academicReport],
    }),

    getSubjectPassFailChartFiltered: builder.query<
      { passed: number; failed: number },
      { standardId: string; divisionId: string; examName: string }
    >({
      async queryFn(args, _queryApi, _extraOptions, baseQuery) {
        const result = await baseQuery({
          url: `/academic/dashboard/exam-pass-fail?standardId=${args.standardId}&divisionId=${args.divisionId}&examName=${encodeURIComponent(args.examName)}`,
          method: 'GET',
        });
        if (result.error) {
          return { error: result.error };
        }
        return { data: result.data as { passed: number; failed: number } };
      },
    }),

    getChapterCompletionChartFiltered: builder.query<
      {
        subjects: Array<{
          subjectName: string;
          completedChapters: number;
          pendingChapters: number;
        }>;
      },
      { standardId: string; divisionId: string }
    >({
      async queryFn(args, _queryApi, _extraOptions, baseQuery) {
        const result = await baseQuery({
          url: `/academic/dashboard/chapter-completion?standardId=${args.standardId}&divisionId=${args.divisionId}`,
          method: 'GET',
        });
        if (result.error) {
          return { error: result.error };
        }
        return {
          data: result.data as {
            subjects: Array<{
              subjectName: string;
              completedChapters: number;
              pendingChapters: number;
            }>;
          },
        };
      },
    }),
  }),
  overrideExisting: true,
});

export const {
  useGetAcademicDashboardContextQuery,
  useGetAdminAcademicDashboardQuery,
  useGetAdminAcademicDashboardCurriculumQuery,
  useGetAdminAcademicDashboardTimetableQuery,
  useGetAdminAcademicDashboardAssessmentQuery,
  useGetAdminAcademicDashboardAnalyticsQuery,
  useGetPrincipalAcademicDashboardQuery,
  useGetPrincipalAcademicDashboardOverviewQuery,
  useGetPrincipalAcademicDashboardPerformanceQuery,
  useGetPrincipalAcademicDashboardCurriculumQuery,
  useGetPrincipalAcademicDashboardOperationsQuery,
  useGetPrincipalAcademicDashboardAnalyticsQuery,
  useGetTeacherAcademicDashboardQuery,
  useGetTeacherAcademicDashboardOverviewQuery,
  useGetTeacherAcademicDashboardAssignmentsQuery,
  useGetTeacherAcademicDashboardAssessmentQuery,
  useGetTeacherAcademicDashboardAttentionQuery,
  useGetTeacherAcademicDashboardAnalyticsQuery,
  useRefreshAcademicDashboardMutation,
  useGetSubjectPassFailChartFilteredQuery,
  useGetChapterCompletionChartFilteredQuery,
} = academicDashboardApi;
