import { api } from 'src/redux/service';
import { studentType, studentTakeAttendanceType } from 'src/redux/tagTypes';

import { dashboardTabCacheSeconds } from './student-dashboard-cache';

import type {
  HodStudentDashboard,
  StaffStudentDashboard,
  TeacherStudentDashboard,
  HodStudentDashboardInput,
  StaffStudentDashboardInput,
  StudentDashboardSectionInput,
  TeacherStudentDashboardInput,
  TeacherStudentDashboardTrend,
  StudentDashboardQueryIdentity,
  StudentModuleDashboardContext,
  StudentModuleDashboardSection,
  StudentDashboardFilterOptions,
  TeacherStudentDashboardFollowUps,
  StudentDashboardClassStrengthPage,
  TeacherStudentDashboardTrendInput,
  StudentDashboardClassStrengthInput,
  TeacherStudentDashboardFollowUpsInput,
} from './student-module-dashboard-types';

const unwrap = <T>(response: T | { data: T }): T =>
  response && typeof response === 'object' && 'data' in response ? response.data : (response as T);
const classStrengthPageSize = 100;
const teacherAttendanceTags = [
  { type: studentType.student, id: 'MODULE-DASHBOARD' },
  { type: studentType.student, id: 'MODULE-DASHBOARD-attendance' },
  { type: studentTakeAttendanceType.studentTakeAttendance, id: 'WORKSPACE' },
] as const;

export const studentModuleDashboardApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getStaffStudentDashboard: builder.query<StaffStudentDashboard, StaffStudentDashboardInput>({
      query: ({ identityKey: _identityKey, ...params }) => ({
        url: '/students/dashboard/staff',
        params,
      }),
      transformResponse: (response: StaffStudentDashboard | { data: StaffStudentDashboard }) =>
        unwrap(response),
      keepUnusedDataFor: dashboardTabCacheSeconds,
      providesTags: [
        ...teacherAttendanceTags,
        { type: studentType.student, id: 'MODULE-DASHBOARD-records' },
        { type: studentType.student, id: 'MODULE-DASHBOARD-admissions' },
      ],
    }),
    getHodStudentDashboard: builder.query<HodStudentDashboard, HodStudentDashboardInput>({
      query: ({ identityKey: _identityKey, ...params }) => ({
        url: '/students/dashboard/hod',
        params,
      }),
      transformResponse: (response: HodStudentDashboard | { data: HodStudentDashboard }) =>
        unwrap(response),
      keepUnusedDataFor: dashboardTabCacheSeconds,
      providesTags: teacherAttendanceTags,
    }),
    getTeacherStudentDashboard: builder.query<
      TeacherStudentDashboard,
      TeacherStudentDashboardInput
    >({
      query: ({ identityKey: _identityKey, ...params }) => ({
        url: '/students/dashboard/teacher',
        params,
      }),
      transformResponse: (response: TeacherStudentDashboard | { data: TeacherStudentDashboard }) =>
        unwrap(response),
      keepUnusedDataFor: dashboardTabCacheSeconds,
      providesTags: [
        ...teacherAttendanceTags,
        { type: studentType.student, id: 'MODULE-DASHBOARD-records' },
      ],
    }),
    getTeacherStudentDashboardTrend: builder.query<
      TeacherStudentDashboardTrend,
      TeacherStudentDashboardTrendInput
    >({
      query: ({ identityKey: _identityKey, ...params }) => ({
        url: '/students/dashboard/teacher/trend',
        params,
      }),
      transformResponse: (
        response: TeacherStudentDashboardTrend | { data: TeacherStudentDashboardTrend }
      ) => unwrap(response),
      keepUnusedDataFor: dashboardTabCacheSeconds,
      providesTags: teacherAttendanceTags,
    }),
    getTeacherStudentDashboardFollowUps: builder.query<
      TeacherStudentDashboardFollowUps,
      TeacherStudentDashboardFollowUpsInput
    >({
      query: ({ identityKey: _identityKey, ...params }) => ({
        url: '/students/dashboard/teacher/follow-ups',
        params,
      }),
      transformResponse: (
        response: TeacherStudentDashboardFollowUps | { data: TeacherStudentDashboardFollowUps }
      ) => unwrap(response),
      keepUnusedDataFor: dashboardTabCacheSeconds,
      providesTags: teacherAttendanceTags,
    }),
    getStudentModuleDashboardContext: builder.query<
      StudentModuleDashboardContext,
      StudentDashboardQueryIdentity
    >({
      query: () => '/students/dashboard/context',
      transformResponse: (
        response: StudentModuleDashboardContext | { data: StudentModuleDashboardContext }
      ) => unwrap(response),
      keepUnusedDataFor: 0,
      providesTags: [{ type: studentType.student, id: 'MODULE-DASHBOARD' }],
    }),
    getStudentModuleDashboardSection: builder.query<
      StudentModuleDashboardSection,
      StudentDashboardSectionInput
    >({
      query: ({ section, academicYearId, boardId, mediumId, standardId, divisionId, date }) => ({
        url: `/students/dashboard/sections/${section}`,
        params: { academicYearId, boardId, mediumId, standardId, divisionId, date },
      }),
      transformResponse: (
        response: StudentModuleDashboardSection | { data: StudentModuleDashboardSection }
      ) => unwrap(response),
      providesTags: (_result, _error, { section }) => [
        { type: studentType.student, id: 'MODULE-DASHBOARD' },
        { type: studentType.student, id: `MODULE-DASHBOARD-${section}` },
      ],
      keepUnusedDataFor: dashboardTabCacheSeconds,
    }),
    getStudentModuleDashboardFilters: builder.query<
      StudentDashboardFilterOptions,
      StudentDashboardQueryIdentity & { academicYearId: string; workspace?: 'staff' }
    >({
      query: ({ academicYearId, workspace }) => ({
        url:
          workspace === 'staff'
            ? '/students/dashboard/staff/filters'
            : '/students/dashboard/filters',
        params: { academicYearId },
      }),
      transformResponse: (
        response: StudentDashboardFilterOptions | { data: StudentDashboardFilterOptions }
      ) => unwrap(response),
      keepUnusedDataFor: dashboardTabCacheSeconds,
      providesTags: [{ type: studentType.student, id: 'MODULE-DASHBOARD' }],
    }),
    getStudentModuleDashboardClassStrength: builder.query<
      StudentDashboardClassStrengthPage,
      StudentDashboardClassStrengthInput
    >({
      queryFn: async (
        { academicYearId, boardId, mediumId, standardId, divisionId },
        _api,
        _options,
        fetchPage
      ) => {
        const items: StudentDashboardClassStrengthPage['items'] = [];
        const incompleteResult = {
          error: { status: 'CUSTOM_ERROR' as const, error: 'The class strength list has changed.' },
        };
        let totalCount: number | undefined;
        do {
          // eslint-disable-next-line no-await-in-loop -- The next offset depends on the rows returned.
          const result = await fetchPage({
            url: '/students/dashboard/class-strength',
            params: {
              academicYearId,
              boardId,
              mediumId,
              standardId,
              divisionId,
              skipCount: items.length,
              maxResultCount: classStrengthPageSize,
            },
          });
          if (result.error) return { error: result.error };
          const { items: pageItems, totalCount: pageTotal } = unwrap(
            result.data as
              StudentDashboardClassStrengthPage | { data: StudentDashboardClassStrengthPage }
          );
          if (totalCount !== undefined && totalCount !== pageTotal) return incompleteResult;
          totalCount = pageTotal;
          if (!pageItems.length) break;
          items.push(...pageItems);
        } while (items.length < totalCount);

        // A class added or removed during paging can shift subsequent rows. Retry the scope as a whole.
        if (
          items.length !== totalCount ||
          new Set(items.map((item) => item.standardId)).size !== totalCount
        ) {
          return incompleteResult;
        }
        return { data: { items, totalCount } };
      },
      keepUnusedDataFor: dashboardTabCacheSeconds,
      providesTags: [
        { type: studentType.student, id: 'MODULE-DASHBOARD' },
        { type: studentType.student, id: 'MODULE-DASHBOARD-records' },
      ],
    }),
  }),
});
export const {
  useGetStaffStudentDashboardQuery,
  useGetHodStudentDashboardQuery,
  useGetTeacherStudentDashboardQuery,
  useGetTeacherStudentDashboardTrendQuery,
  useGetTeacherStudentDashboardFollowUpsQuery,
  useGetStudentModuleDashboardContextQuery,
  useGetStudentModuleDashboardSectionQuery,
  useGetStudentModuleDashboardFiltersQuery,
  useGetStudentModuleDashboardClassStrengthQuery,
} = studentModuleDashboardApi;
