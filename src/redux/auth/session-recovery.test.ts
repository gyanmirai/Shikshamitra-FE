import { it, vi, expect, describe, beforeEach, afterEach } from 'vitest';

import { beginSessionRecovery, resetSessionRecovery, takeSessionRecoveryDestination, takeAcademicRecoveryContext } from './session-recovery';

const owner = { sub: 'user', tenantid: 'school' };

describe('session recovery destination', () => {
  beforeEach(() => {
    resetSessionRecovery();
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/academic/courseSubjects?division=all');
  });

  afterEach(() => {
    resetSessionRecovery();
    vi.restoreAllMocks();
  });

  it('preserves the authenticating account’s route once across duplicate failures', () => {
    expect(beginSessionRecovery(owner)).toBe(true);
    window.history.replaceState({}, '', '/login?reason=session-expired');
    expect(beginSessionRecovery(owner)).toBe(false);
    expect(takeSessionRecoveryDestination(owner)).toBe('/academic/courseSubjects?division=all');
    expect(takeSessionRecoveryDestination(owner)).toBeNull();
  });

  it.each([{ sub: 'other', tenantid: 'school' }, { sub: 'user', tenantid: 'other' }])(
    'does not restore the destination for a different account %j',
    (replacement) => {
      beginSessionRecovery(owner);
      expect(takeSessionRecoveryDestination(replacement)).toBeNull();
      expect(takeSessionRecoveryDestination(owner)).toBeNull();
    }
  );

  it('rejects an expired destination', () => {
    beginSessionRecovery(owner);
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 31 * 60_000);
    expect(takeSessionRecoveryDestination(owner)).toBeNull();
  });

  it('keeps the exact syllabus academic context available for validation after the recovery redirect', () => {
    beginSessionRecovery(owner, {
      currentYear: { id: 'year' }, currentBoard: { id: 'board' }, currentMedium: { id: 'medium' },
    });
    expect(takeSessionRecoveryDestination(owner)).toBe('/academic/courseSubjects?division=all');
    expect(takeAcademicRecoveryContext(owner)).toEqual({ yearId: 'year', boardId: 'board', mediumId: 'medium' });
    expect(takeAcademicRecoveryContext(owner)).toBeNull();
  });
});
