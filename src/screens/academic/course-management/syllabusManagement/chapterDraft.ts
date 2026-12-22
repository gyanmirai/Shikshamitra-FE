import dayjs from 'dayjs';

import type { IChapterFormValues } from './type';

export type ChapterDraftScope = {
  tenantId: string;
  userId: string;
  mediumId: string;
  yearId: string;
};
export type ChapterDraftContext = {
  classId: string;
  divisionId: string;
  subjectId: string;
  subjectSelectValue: string;
  chapterId: string | null;
};
type StoredChanges = Record<string, unknown>;
export type ChapterDraft = {
  context: ChapterDraftContext;
  changes: StoredChanges;
  missingFiles: string[];
  savedAt: number;
};

const lifetime = 24 * 60 * 60 * 1000;
const key = (scope: ChapterDraftScope) =>
  'syllabus-chapter-draft:' +
  JSON.stringify([scope.tenantId, scope.userId, scope.mediumId, scope.yearId]);

export function readChapterDraft(scope: ChapterDraftScope): ChapterDraft | null {
  try {
    const stored = sessionStorage.getItem(key(scope));
    if (!stored) return null;
    const draft = JSON.parse(stored) as ChapterDraft;
    if (
      !draft.context?.classId ||
      !draft.context?.subjectId ||
      !draft.context?.subjectSelectValue ||
      !draft.context?.divisionId ||
      !draft.changes ||
      !Array.isArray(draft.missingFiles) ||
      typeof draft.savedAt !== 'number' ||
      Date.now() - draft.savedAt > lifetime
    ) {
      clearChapterDraft(scope);
      return null;
    }
    return draft;
  } catch {
    return null;
  }
}

export function clearChapterDraft(scope: ChapterDraftScope) {
  try {
    sessionStorage.removeItem(key(scope));
  } catch {
    /* Storage may be unavailable. */
  }
}

const persistedValue = (value: unknown) => (dayjs.isDayjs(value) ? value.toJSON() : value);

export function persistChapterDraft(
  scope: ChapterDraftScope,
  context: ChapterDraftContext,
  baseline: IChapterFormValues,
  values: IChapterFormValues,
  priorMissingFiles: string[] = []
) {
  const changes: StoredChanges = {};
  for (const field of Object.keys(baseline) as (keyof IChapterFormValues)[]) {
    if (field === 'documents') continue;
    const before = persistedValue(baseline[field]);
    const after = persistedValue(values[field]);
    if (JSON.stringify(before) !== JSON.stringify(after)) changes[field] = after;
  }
  const saved = (values.documents || []).filter(
    (document): document is string => typeof document === 'string'
  );
  const existing = (baseline.documents || []).filter(
    (document): document is string => typeof document === 'string'
  );
  if (JSON.stringify(saved) !== JSON.stringify(existing)) changes.documents = saved;
  const missingFiles = [
    ...priorMissingFiles,
    ...(values.documents || [])
      .filter((document): document is File => document instanceof File)
      .map((document) => document.name),
  ];
  if (!Object.keys(changes).length && !missingFiles.length) {
    clearChapterDraft(scope);
    return;
  }
  try {
    sessionStorage.setItem(
      key(scope),
      JSON.stringify({
        context,
        changes,
        missingFiles: [...new Set(missingFiles)],
        savedAt: Date.now(),
      })
    );
  } catch {
    /* The active form still retains its values. */
  }
}

export function restoreChapterDraft(
  baseline: IChapterFormValues,
  draft: ChapterDraft
): IChapterFormValues {
  const values = { ...baseline };
  for (const field of Object.keys(baseline)) {
    if (!Object.prototype.hasOwnProperty.call(draft.changes, field)) continue;
    const value = draft.changes[field];
    if (field === 'startDate' || field === 'endDate')
      values[field] = typeof value === 'string' ? dayjs(value) : null;
    else Object.assign(values, { [field]: value });
  }
  return values;
}
