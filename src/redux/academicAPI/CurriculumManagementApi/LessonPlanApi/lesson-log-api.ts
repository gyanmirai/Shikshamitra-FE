import { lessonLogPeriodsTag } from 'src/redux/tagTypes';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';

import { academicApi } from '../../academicApi';

type LessonLogScope = { academicYearId: string; academicMediumId: string };

type LessonLogPeriodsInput = LessonLogScope & { date: string };
type LessonLogHeatmapInput = LessonLogPeriodsInput & { standardId?: string; divisionId?: string };

type LessonLogPeriodKey = {
  date: string;
  timetableId: string;
  slotId: string;
  subjectId: string;
  scheduledTeacherId: string | null;
};

type LessonLogPeriodAssignment = {
  key: LessonLogPeriodKey;
  standardName: string;
  divisionName: string;
  subjectName: string | null;
  periodNumber: number | null;
  start: string;
  end: string;
  isSubstitution: boolean;
};

export type LessonLogPeriod = LessonLogPeriodAssignment & {
  standardId: string;
  divisionId: string;
  isLogged: boolean;
  canLog: boolean;
};

type LessonLogPeriods = { date: string; periods: LessonLogPeriod[] };

export type LessonLogHeatmapPeriod = LessonLogPeriodAssignment & {
  status: 'logged' | 'missing' | 'excused' | 'upcoming' | 'unavailable';
  excuseReason:
    | 'approvedLeave'
    | 'approvedMorningLeave'
    | 'approvedAfternoonLeave'
    | 'confirmedSubstitution'
    | null;
  leaveCoverageReviewReason?: 'approvedLeavePartialOverlap' | 'approvedLeaveIntervalUnavailable' | null;
};

export type LessonLogHeatmapRow = {
  teacherId: string;
  teacherName: string | null;
  approvedHalfDayLeave: boolean;
  hasUnspecifiedHalfDayLeave?: boolean;
  periods: LessonLogHeatmapPeriod[];
};

type LessonLogHeatmap = { date: string; rows: LessonLogHeatmapRow[] };

export type LessonLogDetails = {
  classConducted: boolean;
  topicCovered: string | null;
  missedReason: string | null;
  notes: string | null;
};

type SaveLessonLogInput = LessonLogScope & LessonLogDetails & { periodKey: LessonLogPeriodKey };

type SavedLessonLog = LessonLogDetails & { id: string; periodKey: LessonLogPeriodKey; savedAt: string };

const lessonLogsUrl = '/academic/curriculum/lesson-logs';

export function getLessonLogRefreshReason(error: unknown) {
  if (typeof error !== 'object' || !error || !('status' in error)) return undefined;
  const { errorCode } = parseApiProblemDetail(error);
  if (error.status === 409 && errorCode === 'Academic:LessonLog:AlreadySaved') return 'alreadySaved';
  if (error.status === 409 && errorCode === 'Academic:LessonLog:PeriodChanged') return 'periodChanged';
  if (error.status === 400 && errorCode === 'Academic:LessonLog:PeriodNotEnded') return 'periodNotEnded';
  return undefined;
}

const lessonLogApi = academicApi.injectEndpoints({
  endpoints: (builder) => ({
    getMyLessonLogPeriods: builder.query<LessonLogPeriods, LessonLogPeriodsInput>({
      query: (params) => ({ url: `${lessonLogsUrl}/my-periods`, params }),
      providesTags: (_, __, input) => [lessonLogPeriodsTag(input)],
    }),
    getLessonLogHeatmap: builder.query<LessonLogHeatmap, LessonLogHeatmapInput>({
      query: (params) => ({ url: `${lessonLogsUrl}/heatmap`, params }),
      providesTags: (_, __, input) => [lessonLogPeriodsTag(input)],
    }),
    saveLessonLog: builder.mutation<SavedLessonLog, SaveLessonLogInput>({
      query: (body) => ({ url: lessonLogsUrl, method: 'POST', body }),
      invalidatesTags: (saved, error, input) =>
        saved || getLessonLogRefreshReason(error)
          ? [lessonLogPeriodsTag({ ...input, date: input.periodKey.date })]
          : [],
    }),
  }),
});

export const { useGetMyLessonLogPeriodsQuery, useGetLessonLogHeatmapQuery, useSaveLessonLogMutation } =
  lessonLogApi;
