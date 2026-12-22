import dayjs from 'dayjs';
import { beforeEach, describe, expect, it } from 'vitest';

import {
  clearChapterDraft,
  persistChapterDraft,
  readChapterDraft,
  restoreChapterDraft,
} from './chapterDraft';
import { getChapterInitialValues } from './initialValues';

const scope = { userId: 'user-a', tenantId: 'school-a', mediumId: 'medium', yearId: 'year' };
const context = {
  classId: 'class-a',
  subjectId: 'subject-a',
  divisionId: 'all',
  subjectSelectValue: 'assignment',
  chapterId: 'chapter',
};

describe('syllabus chapter recovery', () => {
  beforeEach(() => sessionStorage.clear());

  it('restores changed fields, dates and saved document references only for the original account and academic scope', () => {
    const baseline = { ...getChapterInitialValues(), documents: ['saved'] };
    const edited = {
      ...baseline,
      chapterName: 'Changed',
      startDate: dayjs('2026-12-19'),
      documents: ['saved', new File(['contents'], 'local.pdf')],
    };
    persistChapterDraft(scope, context, baseline, edited);
    const draft = readChapterDraft(scope)!;
    expect(draft.context).toEqual(context);
    expect(draft.changes).not.toHaveProperty('documents');
    expect(draft.missingFiles).toEqual(['local.pdf']);
    expect(restoreChapterDraft({ ...baseline, topic: 'new server topic' }, draft)).toMatchObject({
      chapterName: 'Changed',
      topic: 'new server topic',
      documents: ['saved'],
    });
    expect(restoreChapterDraft(baseline, draft).startDate?.format('YYYY-MM-DD')).toBe('2026-12-19');
    expect(readChapterDraft({ ...scope, userId: 'user-b' })).toBeNull();
    expect(readChapterDraft({ ...scope, tenantId: 'school-b' })).toBeNull();
    expect(readChapterDraft({ ...scope, yearId: 'previous' })).toBeNull();
    clearChapterDraft(scope);
    expect(readChapterDraft(scope)).toBeNull();
  });

  it('removes a draft once the form is unchanged again', () => {
    const baseline = getChapterInitialValues();
    persistChapterDraft(scope, context, baseline, { ...baseline, publishStatus: 'Published' });
    expect(readChapterDraft(scope)?.changes).toEqual({ publishStatus: 'Published' });
    persistChapterDraft(scope, context, baseline, baseline);
    expect(readChapterDraft(scope)).toBeNull();
  });
});
