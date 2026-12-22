import { it, expect, describe } from 'vitest';

import { selfLeaveAccessMessage, LEAVE_EMPLOYEE_NOT_FOUND } from './leave-request.utils';

describe('My Leave access failures', () => {
  it('explains missing or ambiguous linkage without offering a different employee', () => {
    expect(selfLeaveAccessMessage({ status: 403, data: { error: { code: LEAVE_EMPLOYEE_NOT_FOUND } } }))
      .toContain('staff profile');
  });

  it('handles a generic denial without reporting an unverified cause or showing server details', () => {
    expect(selfLeaveAccessMessage(undefined, { status: 403, data: { detail: 'sensitive' } }))
      .toBe('You do not have access to My Leave. Contact HR for help.');
  });

  it('does not mislabel other failures or empty states', () => {
    expect(selfLeaveAccessMessage(null, undefined, { status: 500 }, { status: 'FETCH_ERROR' })).toBeNull();
  });
});
