import type { QuestionOptionValue } from './components/questionFormModel';

type Named = { name?: string };
export interface QuestionRow {
  isLocked: boolean;
  versionNumber: number;
  id: string;
  academicYearId: string;
  standardId: string;
  subjectId: string;
  chapterId?: string | null;
  standardName?: string | null;
  subjectName?: string | null;
  chapterName?: string | null;
  chapterNumber?: number | null;
  topicName?: string | null;
  standard?: Named;
  subject?: Named;
  chapter?: Named & { chapterName?: string };
  topic?: Named;
  createdByTeacher?: Named;
  createdByName?: string;
  createdByTeacherId: string;
  createdByUserId?: string;
  createdAt?: string;
  status: number;
  questionType: number;
  questionText: string;
  marks: number;
  difficultyLevel: number;
  bloomLevel?: number | null;
  negativeMarks?: number | null;
  answerKey?: string | null;
  learningOutcome?: string | null;
  markingScheme?: string | null;
  explanation?: string | null;
  visibility: number;
  tags: string[];
  options: QuestionOptionValue[];
  usedCount: number;
}

export function eligibleIds(rows: Pick<QuestionRow, 'id' | 'status'>[]) {
  return rows.filter((row) => row.status === 1 || row.status === 4).map((row) => row.id);
}

type Assignment = {
  id: string;
  electiveGroupName?: string;
  subjects?: { subjectId: string; subjectName?: string; subject?: Named }[];
};

export const STATUS_COLOR: Record<number, 'default' | 'info' | 'success' | 'error' | 'warning'> = {
  1: 'default',
  2: 'info',
  3: 'success',
  4: 'error',
  5: 'warning',
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const ALL_SCOPE_VALUE = '__all__';
export function displayNameOrPlaceholder(value?: string | null) {
  if (!value || UUID_PATTERN.test(value)) return '—';
  return value;
}

export const DIFFICULTY_COLOR: Record<number, 'success' | 'warning' | 'error'> = {
  1: 'success',
  2: 'warning',
  3: 'error',
};
export function buildSubjectOptions(data?: { data?: { items?: Assignment[] } }) {
  const options: { value: string; label: string }[] = [];
  data?.data?.items?.forEach((item) => {
    if (item.subjects && item.subjects.length > 1 && item.electiveGroupName) {
      item.subjects.forEach((sub, i: number) => {
        options.push({
          value: sub.subjectId,
          label: sub.subjectName || `${item.electiveGroupName} ${i + 1}`,
        });
      });
    } else {
      options.push({
        value: item.subjects?.[0]?.subjectId || item.id,
        label: item.subjects?.[0]?.subject?.name || item.subjects?.[0]?.subjectName || '',
      });
    }
  });
  return options;
}
type QuestionOption = { value: string; label: string };

export function questionRowFormatter(
  classes: QuestionOption[],
  subjects: QuestionOption[],
  chapters: QuestionOption[]
) {
  const names = (options: QuestionOption[]) =>
    new Map(options.map(({ value, label }) => [value, label]));
  const classNames = names(classes);
  const subjectNames = names(subjects);
  const chapterNames = names(chapters);
  return (row: QuestionRow) => ({
    ...row,
    standardName: displayNameOrPlaceholder(
      row.standardName || row.standard?.name || classNames.get(row.standardId)
    ),
    subjectName: displayNameOrPlaceholder(
      row.subjectName || row.subject?.name || subjectNames.get(row.subjectId)
    ),
    chapterName: displayNameOrPlaceholder(
      row.chapterName ||
        row.chapter?.chapterName ||
        row.chapter?.name ||
        (row.chapterNumber
          ? `${row.chapterNumber}. ${row.chapterName || ''}`
          : chapterNames.get(row.chapterId ?? ''))
    ),
  });
}
