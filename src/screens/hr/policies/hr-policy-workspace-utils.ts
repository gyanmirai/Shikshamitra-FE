import type {
  HrPolicyAssignment,
  WorkCalendarHoliday,
  HrPolicyAssignmentConflict,
} from 'src/redux/hr/hr-policy-api';

import dayjs from 'dayjs';
import { toDateOnly, parseDateOnly } from 'src/utils/date-only';
import {
  getHolidayToDate,
  getHolidayFromDate,
  mergeNonOverlappingHolidayRows,
} from 'src/screens/hr/policies/holiday-overlap-utils';

import type { LookupOption, AssignmentForm } from './types/hr-policy-workspace.types';

export * from './calendar-week';
export * from './payroll-basis';
export function toDateInput(value?: string | null): string {
  return parseDateOnly(value)?.format('YYYY-MM-DD') ?? '';
}

export function formatDate(value?: string | null): string {
  return parseDateOnly(value)?.format('DD MMM YYYY') ?? '-';
}

export function formatRange(from?: string | null, to?: string | null): string {
  return `${formatDate(from)} - ${to ? formatDate(to) : 'No end date'}`;
}

export function isDateWithinRange(date: string, from?: string | null, to?: string | null): boolean {
  const target = dayjs(date);
  if (!date || !target.isValid()) return true;
  const start = from ? dayjs(from) : null;
  const end = to ? dayjs(to) : null;
  return (
    (!start || target.isSame(start, 'day') || target.isAfter(start, 'day')) &&
    (!end || target.isSame(end, 'day') || target.isBefore(end, 'day'))
  );
}

export function overlapsDateRange(item: HrPolicyAssignment, from: string, to: string): boolean {
  const filterStart = from ? dayjs(from) : null;
  const filterEnd = to ? dayjs(to) : null;
  const assignmentStart = dayjs(item.effectiveFrom);
  const assignmentEnd = item.effectiveTo ? dayjs(item.effectiveTo) : null;

  if (filterStart && assignmentEnd && assignmentEnd.isBefore(filterStart, 'day')) return false;
  if (filterEnd && assignmentStart.isAfter(filterEnd, 'day')) return false;
  return true;
}

export function getAssignmentFormValidationError(form: AssignmentForm): string {
  if (!form.payrollPolicyId || !form.attendancePolicyId || !form.leavePolicyId) {
    return 'Payroll, attendance, and leave policies are required.';
  }

  const effectiveFrom = form.effectiveFrom ? dayjs(form.effectiveFrom) : null;
  if (!effectiveFrom?.isValid()) {
    return 'Effective from must be a valid date.';
  }

  const effectiveTo = form.effectiveTo ? dayjs(form.effectiveTo) : null;
  if (form.effectiveTo && !effectiveTo?.isValid()) {
    return 'Effective to must be a valid date.';
  }

  if (form.effectiveTo && effectiveTo?.isBefore(effectiveFrom, 'day')) {
    return 'Effective to must be on or after effective from.';
  }

  const priority = Number(form.priority || 0);
  if (!Number.isFinite(priority) || priority < -1000 || priority > 1000) {
    return 'Priority must be between -1000 and 1000.';
  }

  return '';
}

export function selectSingleActiveDefaultPolicy<T extends { status?: string; isDefault?: boolean }>(
  policies: T[]
): T | undefined {
  const activeDefaults = policies.filter(
    (item) => String(item.status || '').toLowerCase() === 'active' && item.isDefault
  );
  return activeDefaults.length === 1 ? activeDefaults[0] : undefined;
}

export type DefaultPolicySetupState = 'unknown' | 'ready' | 'missing' | 'multiple';

export function getDefaultPolicySetupState({
  data,
  loading,
  error,
  items,
}: {
  data?: { items?: unknown[]; data?: unknown[]; totalCount?: number; totalRecords?: number };
  loading: boolean;
  error?: unknown;
  items: Array<{ isDefault?: boolean }>;
}): DefaultPolicySetupState {
  if (!data || loading || error) return 'unknown';
  const rows = data.items || data.data;
  const total = data.totalCount ?? data.totalRecords;
  if (!rows || typeof total !== 'number' || total > rows.length) return 'unknown';
  const count = items.filter((item) => item.isDefault).length;
  if (count > 1) return 'multiple';
  return count === 1 ? 'ready' : 'missing';
}

export function getEffectiveAssignmentLeavePolicyId(
  assignment: { leavePolicyId?: string | null },
  defaultLeavePolicyId?: string | null
): string {
  return assignment.leavePolicyId || defaultLeavePolicyId || '';
}

export function assignmentMatchesLeavePolicyFilter(
  assignment: { leavePolicyId?: string | null },
  leavePolicyFilterId: string | null | undefined,
  defaultLeavePolicyId?: string | null
): boolean {
  if (!leavePolicyFilterId) return true;
  return (
    getEffectiveAssignmentLeavePolicyId(assignment, defaultLeavePolicyId) === leavePolicyFilterId
  );
}

export function isDateInsideRange(date: string, from?: string, to?: string): boolean {
  const value = parseDateOnly(date);
  if (!value?.isValid()) return false;
  const start = parseDateOnly(from);
  const end = parseDateOnly(to);
  if (start && value.isBefore(start, 'day')) return false;
  if (end && value.isAfter(end, 'day')) return false;
  return true;
}

export function isHolidayRangeInsideRange(
  fromDate: string,
  toDate: string,
  from?: string,
  to?: string
): boolean {
  const fromValue = parseDateOnly(fromDate);
  const toValue = parseDateOnly(toDate);
  if (!fromValue?.isValid() || !toValue?.isValid()) return false;

  return (
    isDateInsideRange(fromDate, from, to) &&
    isDateInsideRange(toDate, from, to) &&
    !toValue.isBefore(fromValue, 'day')
  );
}

export function getHolidayAcademicYearValidationError(
  holidays: WorkCalendarHoliday[],
  academicYearStart?: string | null,
  academicYearEnd?: string | null
): string {
  if (!academicYearStart || !academicYearEnd) return '';

  const invalidHoliday = holidays.find((holiday) => {
    const fromDate = getHolidayFromDate(holiday);
    const toDate = getHolidayToDate(holiday);
    return !isHolidayRangeInsideRange(fromDate, toDate, academicYearStart, academicYearEnd);
  });

  if (!invalidHoliday) return '';

  return `${invalidHoliday.holidayName || 'Holiday'} must stay inside the selected academic year (${formatRange(academicYearStart, academicYearEnd)}).`;
}

export function getHolidayDayCount(item: WorkCalendarHoliday): number {
  if (typeof item.dayCount === 'number' && item.dayCount > 0) return item.dayCount;
  const from = parseDateOnly(getHolidayFromDate(item));
  const to = parseDateOnly(getHolidayToDate(item));
  if (!from || !to) return 1;
  return Math.max(1, to.diff(from, 'day') + 1);
}

export function formatHolidayDateRange(item: WorkCalendarHoliday): string {
  const from = toDateOnly(getHolidayFromDate(item));
  const to = toDateOnly(getHolidayToDate(item));
  if (!to || from === to) return formatDate(from);
  return formatRange(from, to);
}

export function getHolidaySummary(holidays: WorkCalendarHoliday[] = []): {
  total: number;
  included: number;
  removed: number;
  manual: number;
  central: number;
} {
  return {
    total: holidays.length,
    included: holidays.filter((item) => item.isIncluded).length,
    removed: holidays.filter((item) => !item.isIncluded).length,
    manual: holidays.filter((item) => item.source === 'manual').length,
    central: holidays.filter((item) => item.source === 'central_calendar').length,
  };
}

export function holidayRowKey(item: WorkCalendarHoliday): string {
  const fromDate = toDateOnly(getHolidayFromDate(item));
  const toDate = toDateOnly(getHolidayToDate(item));
  return `${item.calendarHolidayId || item.source}-${fromDate}-${toDate}-${item.holidayName.trim().toLowerCase()}`;
}

export function mergeHolidayRows(
  currentRows: WorkCalendarHoliday[],
  importedRows: WorkCalendarHoliday[]
): WorkCalendarHoliday[] {
  return mergeNonOverlappingHolidayRows(currentRows, importedRows, holidayRowKey).rows;
}

export function formatHolidayOverlapMessage(conflict: {
  holiday: WorkCalendarHoliday;
  overlapFrom: string;
  overlapTo: string;
}): string {
  const dateText =
    conflict.overlapFrom === conflict.overlapTo
      ? conflict.overlapFrom
      : `${conflict.overlapFrom} to ${conflict.overlapTo}`;
  return `Holiday overlaps with ${conflict.holiday.holidayName} on ${dateText}. Remove or edit the existing holiday first.`;
}

export function getHolidayMonthOptions(holidays: WorkCalendarHoliday[]): string[] {
  return Array.from(
    new Set(holidays.map((holiday) => toDateOnly(getHolidayFromDate(holiday)).slice(0, 7)))
  )
    .filter((month) => /^\d{4}-\d{2}$/.test(month))
    .sort();
}

export function getItems<T extends LookupOption>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (
    data &&
    typeof data === 'object' &&
    'items' in data &&
    Array.isArray((data as { items?: unknown }).items)
  ) {
    return (data as { items: T[] }).items;
  }
  if (
    data &&
    typeof data === 'object' &&
    'result' in data &&
    Array.isArray((data as { result?: unknown }).result)
  ) {
    return (data as { result: T[] }).result;
  }
  return [];
}

type NamedOption = LookupOption & { title?: string; groupName?: string; label?: string };

export function optionLabel(item: NamedOption | string | null | undefined): string {
  if (!item) return '';
  if (typeof item === 'string') return item;
  const label =
    item.name ||
    item.displayName ||
    item.employeeName ||
    item.fullName ||
    item.shiftName ||
    item.userName ||
    item.title ||
    item.groupName ||
    item.label ||
    '';
  return String(label ?? '');
}

export function getLookupOrganizationNames(item: LookupOption | null | undefined): string[] {
  if (!item) return [];
  if (Array.isArray(item.organizationNames) && item.organizationNames.length > 0) {
    return item.organizationNames.filter(Boolean);
  }
  if (Array.isArray(item.organizations)) {
    return item.organizations.map((org) => org.name).filter(Boolean) as string[];
  }
  return [];
}

export function toLabel(value?: string | null): string {
  if (!value) return '-';
  return value
    .replace(/_/g, ' ')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (match) => match.toUpperCase());
}

export function formatNumber(value?: number | null): string {
  return value == null ? '-' : value.toLocaleString();
}

export function getErrorMessage(error: unknown, fallback: string): string {
  const value = error as
    | {
        data?: {
          detail?: string;
          error?: { code?: string; message?: string; data?: Record<string, unknown> };
          message?: string;
        };
        error?: string;
      }
    | undefined;
  const errorCode = value?.data?.error?.code || '';
  if (value?.data?.error?.data?.reason === 'sole-default') {
    return 'Choose another default before archiving';
  }
  if (
    errorCode.endsWith('PolicyNameAlreadyExists') ||
    errorCode.endsWith('LeavePolicyNameAlreadyExists')
  ) {
    const policyName = value?.data?.error?.data?.policyName;
    return `A non-archived policy${
      typeof policyName === 'string' && policyName.trim() ? ` named "${policyName.trim()}"` : ''
    } already exists for this academic year.`;
  }
  return (
    value?.data?.detail ||
    value?.data?.error?.message ||
    value?.data?.message ||
    value?.error ||
    fallback
  );
}

export function getAssignmentConflict(error: unknown): HrPolicyAssignmentConflict | null {
  const value = error as
    { data?: { error?: { data?: { conflict?: unknown } }; conflict?: unknown } } | undefined;
  const raw = value?.data?.error?.data?.conflict || value?.data?.conflict;
  if (!raw) return null;
  if (typeof raw === 'object') return raw as HrPolicyAssignmentConflict;
  if (typeof raw !== 'string') return null;
  try {
    return JSON.parse(raw) as HrPolicyAssignmentConflict;
  } catch {
    return null;
  }
}
