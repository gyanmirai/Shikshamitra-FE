import { academicPaths } from 'src/constants/academic-menu';

export type GradeEntryProgressScope = {
  academicYearId: string;
  academicMediumId: string;
  classId: string;
  divisionId: string;
  month: string;
  examId: string;
  subjectId: string;
};

export function getGradeEntryProgressHref(scope: GradeEntryProgressScope) {
  return `${academicPaths.examination.recordMarks}?${new URLSearchParams(scope).toString()}`;
}

export function readGradeEntryProgressScope(search: Record<string, string | string[] | undefined>) {
  const { academicYearId, academicMediumId, classId, divisionId, month, examId, subjectId } = search;
  if (
    typeof academicYearId !== 'string' || !academicYearId ||
    typeof academicMediumId !== 'string' || !academicMediumId ||
    typeof classId !== 'string' || !classId ||
    typeof divisionId !== 'string' || !divisionId ||
    typeof month !== 'string' || !month ||
    typeof examId !== 'string' || !examId ||
    typeof subjectId !== 'string' || !subjectId
  ) return undefined;
  return { academicYearId, academicMediumId, classId, divisionId, month, examId, subjectId };
}
