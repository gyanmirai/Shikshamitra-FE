import { parseDateOnly } from 'src/utils/date-only';
import { academicPaths } from 'src/constants/academic-menu';

type LessonPlanClassScope = {
  academicYearId: string;
  boardId: string;
  academicMediumId: string;
  standardId: string;
  divisionId?: string;
};

function getClassWorkspaceHref({ divisionId, ...scope }: LessonPlanClassScope, filters: Record<string, string>) {
  const query = new URLSearchParams({ ...filters, ...scope });
  if (divisionId) query.set('divisionId', divisionId);
  return `${academicPaths.curriculum.lessonPlan}?${query}`;
}

export function getOverdueLessonPlansHref(scope: LessonPlanClassScope) {
  return getClassWorkspaceHref(scope, { view: 'lessonList', overdue: '1' });
}

export function getWeeklyLessonPlansHref(scope: LessonPlanClassScope, weekOf: string) {
  return getClassWorkspaceHref(scope, { view: 'lessonList', weekOf });
}

export function getClassLessonLogsHref(scope: LessonPlanClassScope, logDate: string) {
  return getClassWorkspaceHref(scope, { view: 'lessonLogHeatmap', logDate });
}

export function readLessonPlanClassScope(params: Pick<URLSearchParams, 'get'>): LessonPlanClassScope | undefined {
  const academicYearId = params.get('academicYearId');
  const boardId = params.get('boardId');
  const academicMediumId = params.get('academicMediumId');
  const standardId = params.get('standardId');
  if (!academicYearId || !boardId || !academicMediumId || !standardId) return undefined;
  return { academicYearId, boardId, academicMediumId, standardId, divisionId: params.get('divisionId') || undefined };
}

export function readOverdueLessonPlanScope(params: Pick<URLSearchParams, 'get'>) {
  return params.get('overdue') === '1' ? readLessonPlanClassScope(params) : undefined;
}

export function readWeeklyLessonPlanScope(params: Pick<URLSearchParams, 'get'>) {
  const weekOf = params.get('weekOf');
  const scope = readLessonPlanClassScope(params);
  if (!weekOf || parseDateOnly(weekOf)?.format('YYYY-MM-DD') !== weekOf || !scope) return undefined;
  return { ...scope, weekOf };
}
