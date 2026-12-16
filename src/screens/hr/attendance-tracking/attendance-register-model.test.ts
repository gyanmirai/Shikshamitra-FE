import { it, expect, describe } from 'vitest';

import {
  statusMeta,
  getDayLockLabel,
  toEditableStatus,
  editableStatusMeta,
} from './attendance-register-model';

describe('Attendance register day values', () => {
  it('applies holiday and unmarked precedence consistently before editability', () => {
    expect(getDayLockLabel({ status: 0, isHoliday: true, canEdit: true })).toBe('Holiday');
    expect(getDayLockLabel({ status: 0, canEdit: true })).toBe('Not marked');
    expect(getDayLockLabel({ status: 'Present', isMarked: false, canEdit: false })).toBe(
      'Not marked'
    );
    expect(getDayLockLabel({ status: 'Present', isMarked: true, canEdit: true })).toBe('Editable');
    expect(getDayLockLabel({ status: 'Present', isMarked: true, canEdit: false })).toBe('Locked');
  });
  it.each([
    [1, 'Present', 'PRESENT'],
    [2, 'Half day', 'HALF_DAY'],
    [3, 'Absent', 'ABSENT'],
  ] as const)(
    'maps register status %s into the correct adjustment value',
    (status, label, wire) => {
      const edit = toEditableStatus(status);
      expect(statusMeta(edit).label).toBe(label);
      expect(editableStatusMeta(edit).wire).toBe(wire);
    }
  );
});
