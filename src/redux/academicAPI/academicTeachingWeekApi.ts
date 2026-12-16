import { academicType, lessonLogPeriodsTag } from 'src/redux/tagTypes';

import { academicApi } from './academicApi';

import type { AcademicAttentionScope } from './academicDashboardAttentionApi';

export type AcademicTeachingDay = { date: string; planned: number; taught: number };

export type AcademicTeachingWeek = {
  weekStart: string;
  weekEnd: string;
  logDate: string;
  previousWeek?: string | null;
  nextWeek?: string | null;
  classes: { standardId: string; className: string; days: AcademicTeachingDay[] }[];
};

const academicTeachingWeekApi = academicApi.injectEndpoints({
  endpoints: (builder) => ({
    getAcademicTeachingWeek: builder.query<AcademicTeachingWeek, AcademicAttentionScope & { weekOf?: string }>({
      query: ({ academicYearId, boardId, educationMediumId, standardId, divisionId, weekOf, sessionOwner }) => ({
        url: '/academic/dashboard/insights/teaching-week',
        params: { academicYearId, boardId, educationMediumId, standardId, divisionId, weekOf },
        cache: 'no-store',
        expectedSessionOwner: sessionOwner,
      }),
      providesTags: (data, _, { academicYearId, educationMediumId }) => [
        academicType.lessonPlan,
        ...(data?.classes[0]?.days.map(({ date }) => lessonLogPeriodsTag({ academicYearId, academicMediumId: educationMediumId, date })) ?? []),
      ],
    }),
  }),
});

export const { useGetAcademicTeachingWeekQuery } = academicTeachingWeekApi;
