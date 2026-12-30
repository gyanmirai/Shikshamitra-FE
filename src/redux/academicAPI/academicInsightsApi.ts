import {
  studentType, academicType, employeeType, dailyTimetableTags, classManagementType,
  lessonLogPeriodsTag, academicCalendarType, studentTakeAttendanceType,
} from 'src/redux/tagTypes';

import { academicApi } from './academicApi';
import { parseAcademicInsightsResponse } from './academicInsightsResponse';
import { parseAcademicClassOverviewResponse } from './academicClassOverviewResponse';

import type {
  AcademicInsightsInput, AcademicInsightsResponse, AcademicClassOverviewResponse,
} from './academicInsightsTypes';

export type AcademicInsightsQuery = AcademicInsightsInput & { accessKey: string; sessionOwner?: string };

export type AcademicClassOverviewQuery = Pick<
  AcademicInsightsQuery, 'academicYearId' | 'boardId' | 'educationMediumId' | 'accessKey' | 'sessionOwner'
>;

const insightsTags = [...Object.values(academicType), ...Object.values(academicCalendarType),
  classManagementType.classTeacherAssignment, classManagementType.studentElectiveAssignment,
  classManagementType.teacherAssignment, classManagementType.subjectProgress,
  classManagementType.class, classManagementType.division,
  { type: studentType.student, id: 'RECORDS-DIRECTORY' },
  ...Object.values(studentTakeAttendanceType)];

export const academicInsightsApi = academicApi.injectEndpoints({
  endpoints: (builder) => ({
    getAcademicInsights: builder.query<AcademicInsightsResponse, AcademicInsightsQuery>({
      keepUnusedDataFor: 300,
      async queryFn(input, _queryApi, _options, baseQuery) {
        const { academicYearId, boardId, educationMediumId, standardId, divisionId, studentId, sessionOwner } = input;
        const request = {
          url: '/academic/dashboard/insights', method: 'GET',
          params: { academicYearId, boardId, educationMediumId, standardId, divisionId, studentId },
          cache: 'no-store' as const,
          expectedSessionOwner: sessionOwner,
        };
        const result = await baseQuery(request);
        if (result.error) return { error: result.error };
        const data = parseAcademicInsightsResponse(result.data);
        return data ? { data } : {
          error: { status: 'CUSTOM_ERROR', error: 'Academic Insights returned an invalid response.' },
        };
      },
      providesTags: insightsTags,
    }),
    getAcademicDashboardClassOverview: builder.query<AcademicClassOverviewResponse, AcademicClassOverviewQuery>({
      async queryFn({ academicYearId, boardId, educationMediumId, sessionOwner }, _api, _options, baseQuery) {
        const request = {
          url: '/academic/dashboard/insights/class-overview', method: 'GET',
          params: { academicYearId, boardId, educationMediumId },
          cache: 'no-store' as const,
          expectedSessionOwner: sessionOwner,
        };
        const result = await baseQuery(request);
        if (result.error) return { error: result.error };
        const data = parseAcademicClassOverviewResponse(result.data);
        return data ? { data } : {
          error: { status: 'CUSTOM_ERROR', error: 'Academic class overview returned an invalid response.' },
        };
      },
      providesTags: (data, _, { academicYearId, educationMediumId }) => [
        ...insightsTags,
        ...dailyTimetableTags,
        employeeType.employee,
        ...(data ? [lessonLogPeriodsTag({
          academicYearId, academicMediumId: educationMediumId, date: data.asOfDate,
        })] : []),
      ],
    }),
  }),
});

export const { useGetAcademicInsightsQuery, useGetAcademicDashboardClassOverviewQuery } = academicInsightsApi;
