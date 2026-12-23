import { it, expect, describe } from 'vitest';

import { employeeFormInitialValues } from './employee-form-initial-values';
import { applyEmployeeCreateResponseToFormValues } from './employee-form-state';

describe('staff form state', () => {
  it('stores staff id and linked user id from the create response', () => {
    const values = applyEmployeeCreateResponseToFormValues(
      { firstName: 'Asha', employeeId: '', userId: null },
      { id: 'employee-1', userId: 'user-1' }
    );

    expect(values).toMatchObject({
      firstName: 'Asha',
      employeeId: 'employee-1',
      userId: 'user-1',
    });
  });

  it('preserves existing form values while applying the create identity', () => {
    const values = applyEmployeeCreateResponseToFormValues(
      { firstName: 'Asha', lastName: 'Patel', employeeId: '', userId: null },
      { id: 'employee-2', userId: 'user-2' }
    );

    expect(values.firstName).toBe('Asha');
    expect(values.lastName).toBe('Patel');
    expect(values.employeeId).toBe('employee-2');
    expect(values.userId).toBe('user-2');
  });

  it('does not invent a user id when the create response does not include one', () => {
    const values = applyEmployeeCreateResponseToFormValues(
      { employeeId: '', userId: null },
      { id: 'employee-3' }
    );

    expect(values.employeeId).toBe('employee-3');
    expect(values.userId).toBeNull();
  });
});

it('isolates employee tabs, uploads and hierarchy selections across drafts', () => {
  const draft = employeeFormInitialValues({ id: 'staff-1', userId: 'user-1' });
  draft.documents.append('file', 'local');
  draft.academicPermission.boards.push('board-1');
  draft.familyRevision = '"family"';
  draft.experienceRevision = '"work"';

  const next = employeeFormInitialValues();
  expect(draft).toMatchObject({ employeeId: 'staff-1', userId: 'user-1' });
  expect(next).toMatchObject({
    employeeId: '',
    userId: null,
    familyRevision: '"empty"',
    experienceRevision: '"empty"',
    academicPermission: { boards: [] },
  });
  expect(next.documents.has('file')).toBe(false);
});
