import { academicType, dailyTimetableTags } from 'src/redux/tagTypes';

import { academicApi } from '../academicApi';

import type { DailyTimetablePage, DailyTimetableScope } from './dailyTimetableContracts';

export const timetableManagementApi = academicApi.injectEndpoints({
  endpoints: (builder) => ({
    getDailyTimetable: builder.infiniteQuery<DailyTimetablePage, DailyTimetableScope, number>({
      infiniteQueryOptions: {
        initialPageParam: 0,
        getNextPageParam: (page, _, offset) => {
          const nextOffset = offset + page.items.length;
          return page.items.length && nextOffset < page.totalCount ? nextOffset : undefined;
        },
      },
      query: ({
        queryArg: { date, academicYearId, academicMediumId, standardId, sessionOwner },
        pageParam,
      }) => ({
        url: 'academics/timetable/management/daily-grid',
        params: {
          date,
          academicYearId,
          academicMediumId,
          standardId,
          skipCount: pageParam,
          maxResultCount: 20,
        },
        cache: 'no-store',
        expectedSessionOwner: sessionOwner,
      }),
      providesTags: dailyTimetableTags,
    }),

    getTimetableManagementByStandard: builder.query({
      query: (standardId: string) => ({
        url: `academics/timetable/management/by-standard/${standardId}`,
        method: 'GET',
      }),
      providesTags: [academicType.timetableManagement],
    }),

    getTimetableByStandardDivision: builder.query({
      query: ({ standardId, divisionId, includeDraft }: { standardId: string; divisionId: string; includeDraft?: boolean }) => ({
        url: `academics/timetable/by-standard/${standardId}/division/${divisionId}`,
        method: 'GET',
        params: includeDraft ? { includeDraft: true } : undefined,
      }),
      providesTags: [academicType.timetableManagement],
    }),

    getTimetableByEmployee: builder.query({
      query: ({ employeeId, academicYearId }: { employeeId: string; academicYearId?: string }) => ({
        url: `academics/timetable/by-employee/${employeeId}`,
        method: 'GET',
        params: academicYearId ? { academicYearId } : undefined,
      }),
      providesTags: [academicType.timetableManagement],
    }),

    createTimetable: builder.mutation({
      query: ({ standardId, divisionId, body }) => ({
        url: `academics/timetable/by-standard/${standardId}/division/${divisionId}`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [academicType.timetableManagement, academicType.lessonPlan],
    }),

    validateTimetable: builder.mutation({
      query: ({ standardId, divisionId, body }) => ({
        url: `academics/timetable/by-standard/${standardId}/division/${divisionId}/validate`,
        method: 'POST',
        body,
      }),
    }),

    assignTeachers: builder.mutation({
      query: (body: {
        standardId: string;
        divisionId: string;
        day: string;
        startTime: string;
        endTime: string;
        subjectType: number;
        electiveGroupId?: string | null;
        subjects: { subjectId: string; teacherId: string | null }[];
      }) => ({
        url: 'academics/timetable/assign-teachers',
        method: 'POST',
        body,
      }),
      invalidatesTags: [academicType.timetableManagement, academicType.lessonPlan],
    }),

    assignRooms: builder.mutation({
      query: (body: {
        standardId: string;
        divisionId: string;
        day: string;
        startTime: string;
        endTime: string;
        subjectType: number;
        electiveGroupId?: string | null;
        subjects: { subjectId: string; roomId: string | null }[];
      }) => ({
        url: 'academics/timetable/assign-rooms',
        method: 'POST',
        body,
      }),
      invalidatesTags: [academicType.timetableManagement],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetDailyTimetableInfiniteQuery,
  useGetTimetableManagementByStandardQuery,
  useGetTimetableByStandardDivisionQuery,
  useGetTimetableByEmployeeQuery,
  useCreateTimetableMutation,
  useValidateTimetableMutation,
  useAssignTeachersMutation,
  useAssignRoomsMutation,
} = timetableManagementApi;
