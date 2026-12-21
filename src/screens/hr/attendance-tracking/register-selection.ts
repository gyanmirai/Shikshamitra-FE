import {
  getDayIdentifier,
  type AttendanceRegisterRow,
  type GroupedAttendanceRegisterRow,
} from './attendance-register-model';

export function getEditableDayIds(group: GroupedAttendanceRegisterRow, days = group.days ?? []) {
  return days.filter((day) => day.canEdit).map(getDayIdentifier);
}

export function selectionState(ids: string[], selected: ReadonlySet<string>) {
  const count = ids.filter((id) => selected.has(id)).length;
  return {
    checked: ids.length > 0 && count === ids.length,
    indeterminate: count > 0 && count < ids.length,
  };
}

export function updateSelection(previous: string[], targets: string[], checked: boolean) {
  const next = new Set(previous);
  targets.forEach((id) => {
    if (checked) next.add(id);
    else next.delete(id);
  });
  return Array.from(next);
}

export function bulkAdjustmentTargets(rows: AttendanceRegisterRow[]) {
  const editableSelectedIds: string[] = [];
  const editableSelectedEmployeeDates: { employeeId: string; attendanceDate: string }[] = [];
  let blockedSelectedCount = 0;
  rows.forEach(({ canEdit, attendanceId, employeeId, attendanceDate }) => {
    if (!canEdit) blockedSelectedCount += 1;
    else if (attendanceId) editableSelectedIds.push(attendanceId);
    else editableSelectedEmployeeDates.push({ employeeId, attendanceDate });
  });
  return { blockedSelectedCount, editableSelectedIds, editableSelectedEmployeeDates };
}
