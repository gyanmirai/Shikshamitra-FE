import { vi, it, expect, describe, afterEach } from 'vitest';

import {
  takeSessionDraft,
  retainSessionDraft,
  discardSessionDraftForOtherOwner,
} from './session-draft-recovery';

describe('expired session draft recovery', () => {
  afterEach(() => {
    discardSessionDraftForOtherOwner('test-cleanup');
    vi.useRealTimers();
  });

  it('recovers unsaved details and attachment objects only for the original owner and form', () => {
    const values = {
      publishStatus: 'Published',
      documents: [new File(['notes'], 'notes.pdf')],
    };
    retainSessionDraft('school-a:user-a', 'syllabus:year-a:class-a:subject-a:chapter-a', values);

    expect(takeSessionDraft('school-a:user-a', 'other-chapter')).toBeUndefined();
    expect(takeSessionDraft('school-a:user-a', 'syllabus:year-a:class-a:subject-a:chapter-a')).toBe(values);
    expect(takeSessionDraft('school-a:user-a', 'syllabus:year-a:class-a:subject-a:chapter-a')).toBeUndefined();
  });

  it('discards retained content when another identity signs in', () => {
    retainSessionDraft('school-a:user-a', 'chapter-a', { chapterName: 'Unsaved name' });
    discardSessionDraftForOtherOwner('school-b:user-b');

    expect(takeSessionDraft('school-a:user-a', 'chapter-a')).toBeUndefined();
  });

  it('releases retained content after the recovery window', () => {
    vi.useFakeTimers();
    retainSessionDraft('school-a:user-a', 'chapter-a', { chapterName: 'Unsaved name' });
    vi.advanceTimersByTime(15 * 60_000);

    expect(takeSessionDraft('school-a:user-a', 'chapter-a')).toBeUndefined();
  });
});
