import { isTerminalEmployeeStatus } from './change-status-utils';
import { indiaToday } from '../hr-dashboard/operational-dashboard-state';

import type { EmployeeDirectoryRecord } from './types';

export function rehireUnavailableReason(previous: EmployeeDirectoryRecord) {
  if (!isTerminalEmployeeStatus(previous.status)) return 'Only staff who left or retired can return.';
  if (previous.hasSubsequentEmployment) return 'A later employment period already exists.';
  const exitDate = previous.statusEffectiveDate?.slice(0, 10);
  if (previous.hasSubsequentEmployment !== false || !exitDate || !/^\d{4}-\d{2}-\d{2}$/.test(exitDate)) {
    return 'Refresh the directory to verify the previous exit.';
  }
  if (exitDate >= indiaToday()) return 'Rehire is available after the last working day.';
  return '';
}
