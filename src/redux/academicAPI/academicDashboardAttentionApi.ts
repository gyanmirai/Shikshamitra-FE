import { academicType, employeeType, dailyTimetableTags, lessonLogPeriodsTag } from 'src/redux/tagTypes';

import { academicApi } from './academicApi';

import type { AcademicInsightsInput } from './academicInsightsTypes';

export type AcademicAttentionKey = 'uncoveredPeriods' | 'missingLessonLogs';

type MarksReviewItem = {
  examId: string;
  standardId: string;
  divisionId: string;
  subjectId: string;
  examName: string;
  subjectName: string;
  divisionLabel: string;
  examDate: string;
  status: 'submitted' | 'underVerification';
};

export type AcademicAttentionMarksReview = { count: number; items: MarksReviewItem[] };

type OverdueLessonPlanClass = { standardId: string; className: string; count: number };
export type AcademicAttentionOverdueLessonPlans = { count: number; classes: OverdueLessonPlanClass[] };

export type AcademicAttentionResponse = {
  date: string;
  status: 'ready' | 'unavailable';
  items: { key: AcademicAttentionKey; count: number }[];
  marksReview?: AcademicAttentionMarksReview;
  overdueLessonPlans?: AcademicAttentionOverdueLessonPlans;
};

export type AcademicAttentionScope = Omit<AcademicInsightsInput, 'studentId'> & {
  accessKey: string;
  sessionOwner?: string;
};

function isAttentionDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

const marksReviewTextFields = [
  'examId', 'standardId', 'divisionId', 'subjectId', 'examName', 'subjectName', 'divisionLabel',
] as const;

function isMarksReviewItem(value: unknown): value is MarksReviewItem {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return marksReviewTextFields.every((key) => typeof record[key] === 'string' && Boolean(record[key].trim())) &&
    isAttentionDate(record.examDate) && (record.status === 'submitted' || record.status === 'underVerification');
}

function parseMarksReview(value: unknown): AcademicAttentionMarksReview | undefined {
  if (!value || typeof value !== 'object' || !('count' in value) || !('items' in value) ||
    typeof value.count !== 'number' || !Number.isSafeInteger(value.count) || !Array.isArray(value.items) ||
    value.count < value.items.length || !value.items.every(isMarksReviewItem)) return undefined;

  const items = value.items.slice(0, 5).map(({
    examId, standardId, divisionId, subjectId, examName, subjectName, divisionLabel, examDate, status,
  }) => ({ examId, standardId, divisionId, subjectId, examName, subjectName, divisionLabel, examDate, status }));
  return { count: value.count, items };
}

function isAttentionItem(value: unknown): value is AcademicAttentionResponse['items'][number] {
  return Boolean(value && typeof value === 'object' && 'key' in value && 'count' in value &&
    (value.key === 'uncoveredPeriods' || value.key === 'missingLessonLogs') &&
    typeof value.count === 'number' && Number.isSafeInteger(value.count) && value.count >= 0);
}

function isOverdueClass(value: unknown): value is OverdueLessonPlanClass {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return typeof row.standardId === 'string' && Boolean(row.standardId.trim()) &&
    typeof row.className === 'string' && Boolean(row.className.trim()) &&
    typeof row.count === 'number' && Number.isSafeInteger(row.count) && row.count > 0;
}

function parseOverdueLessonPlans(value: unknown): AcademicAttentionOverdueLessonPlans | undefined {
  if (!value || typeof value !== 'object' || !('count' in value) || !('classes' in value) ||
    !Array.isArray(value.classes) || !value.classes.every(isOverdueClass)) return undefined;
  const classes = value.classes.map(({ standardId, className, count }) => ({ standardId, className, count }));
  const count = classes.reduce((total, row) => total + row.count, 0);
  if (!Number.isSafeInteger(count) || value.count !== count || new Set(classes.map((row) => row.standardId)).size !== classes.length) {
    return undefined;
  }
  return { count, classes };
}

function parseAttentionResponse(value: unknown): AcademicAttentionResponse | undefined {
  if (!value || typeof value !== 'object' || !('date' in value) ||
    !('status' in value) || !('items' in value)) return undefined;
  const { date, status } = value;
  if (!isAttentionDate(date) ||
    (status !== 'ready' && status !== 'unavailable') || !Array.isArray(value.items)) return undefined;

  if (!value.items.every(isAttentionItem)) return undefined;
  const items = value.items.map(({ key, count }) => ({ key, count }));
  if (new Set(items.map(({ key }) => key)).size !== items.length) return undefined;
  const marksReview = 'marksReview' in value ? parseMarksReview(value.marksReview) : undefined;
  const overdueLessonPlans = 'overdueLessonPlans' in value ? parseOverdueLessonPlans(value.overdueLessonPlans) : undefined;
  return { date, status, items, ...(marksReview ? { marksReview } : {}), ...(overdueLessonPlans ? { overdueLessonPlans } : {}) };
}

export const academicDashboardAttentionApi = academicApi.injectEndpoints({
  endpoints: (builder) => ({
    getAcademicDashboardAttention: builder.query<AcademicAttentionResponse, AcademicAttentionScope>({
      async queryFn(input, _api, _options, baseQuery) {
        const { academicYearId, boardId, educationMediumId, standardId, divisionId, sessionOwner } = input;
        const request = {
          url: '/academic/dashboard/insights/attention',
          method: 'GET',
          params: { academicYearId, boardId, educationMediumId, standardId, divisionId },
          cache: 'no-store' as const,
          expectedSessionOwner: sessionOwner,
        };
        const result = await baseQuery(request);
        if (result.error) return { error: result.error };
        const data = parseAttentionResponse(result.data);
        return data ? { data } : {
          error: { status: 'CUSTOM_ERROR', error: 'Academic attention returned an invalid response.' },
        };
      },
      providesTags: (data, _, { academicYearId, educationMediumId }) => [
        ...dailyTimetableTags,
        employeeType.employee,
        academicType.recordMarks,
        academicType.exam,
        academicType.examinationType,
        academicType.gradeScaling,
        academicType.lessonPlan,
        ...(data ? [lessonLogPeriodsTag({
          academicYearId, academicMediumId: educationMediumId, date: data.date,
        })] : []),
      ],
    }),
  }),
});

export const { useGetAcademicDashboardAttentionQuery } = academicDashboardAttentionApi;
