import { it, expect, describe } from 'vitest';

import { selectionState, updateSelection, bulkAdjustmentTargets } from './register-selection';

import type { AttendanceRegisterRow } from './attendance-register-model';

describe('Attendance register selection', () => {
  it('keeps other groups selected while toggling individual days or the group', () => {
    const ids = ['a', 'b'];
    const partial = new Set(['a', 'other']);
    expect(selectionState(ids, partial)).toEqual({ checked: false, indeterminate: true });
    const all = updateSelection([...partial], ids, true);
    expect(all).toEqual(['a', 'other', 'b']);
    expect(selectionState(ids, new Set(all))).toEqual({ checked: true, indeterminate: false });
    expect(updateSelection(all, ids, false)).toEqual(['other']);
    expect(selectionState([], partial)).toEqual({ checked: false, indeterminate: false });
  });

  it('separates stored attendance from unmarked dates and excludes locked targets', () => {
    const day: AttendanceRegisterRow = {
      employeeId: 'emp',
      employeeCode: 'E1',
      employeeName: 'Staff',
      attendanceDate: '2026-12-01',
      payrollMonth: '2026-12',
      status: 'NotMarked',
      isMarked: false,
      isDayLocked: false,
      isPayrollLocked: false,
      canEdit: true,
    };
    expect(
      bulkAdjustmentTargets([
        day,
        { ...day, attendanceDate: '2026-12-02', attendanceId: 'saved', isMarked: true },
        {
          ...day,
          attendanceDate: '2026-12-03',
          attendanceId: 'locked',
          canEdit: false,
          isDayLocked: true,
        },
      ])
    ).toEqual({
      blockedSelectedCount: 1,
      editableSelectedIds: ['saved'],
      editableSelectedEmployeeDates: [{ employeeId: 'emp', attendanceDate: '2026-12-01' }],
    });
  });
});
