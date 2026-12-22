import type { WorkCalendarPolicy } from 'src/redux/hr/hr-policy-api';

import { WEEKDAY_OPTIONS } from './hr-policy-workspace.constants';

export function sortWeekDays(days: number[]): number[] {
  return [...new Set(days)]
    .filter((item) => Number.isInteger(item) && item >= 0 && item <= 6)
    .sort((left, right) => left - right);
}

export function formatWeekDays(days: number[]): string {
  const cleanDays = sortWeekDays(days);
  if (!cleanDays.length) return 'None';
  return cleanDays
    .map((day) => WEEKDAY_OPTIONS.find((item) => item.value === day)?.short)
    .filter(Boolean)
    .join(', ');
}

export function normalizeWeeklyRule(pattern: string, customWeeklyOffs: number[]): string {
  if (pattern === 'sunday_only') return 'sunday';
  return pattern || 'saturday_sunday';
}

export function getWeeklyOffsForRule(pattern: string, customWeeklyOffs: number[]): number[] {
  if (pattern === 'saturday_sunday') return [0, 6];
  if (pattern === 'sunday' || pattern === 'sunday_only') return [0];
  return sortWeekDays(customWeeklyOffs);
}

export function getWorkingDaysForRule(pattern: string, customWeeklyOffs: number[]): number[] {
  const weeklyOffs = new Set(getWeeklyOffsForRule(pattern, customWeeklyOffs));
  return WEEKDAY_OPTIONS.map((item) => item.value).filter((day) => !weeklyOffs.has(day));
}

export function isSaturdayWorkingForCalendar(calendar?: WorkCalendarPolicy | null): boolean {
  if (!calendar) return false;
  const pattern = normalizeWeeklyRule(calendar.weeklyOffPattern, calendar.customWeeklyOffs || []);
  return !getWeeklyOffsForRule(pattern, calendar.customWeeklyOffs || []).includes(6);
}

export function toApiWeeklyPattern(pattern: string): string {
  if (pattern === 'sunday_only') return 'sunday';
  return pattern;
}

export function getCalendarWeeklyRuleLabel(item: WorkCalendarPolicy): string {
  const pattern = normalizeWeeklyRule(item.weeklyOffPattern, item.customWeeklyOffs || []);
  if (pattern === 'saturday_sunday') return 'Saturday + Sunday Off';
  if (pattern === 'sunday') return 'Sunday Off';
  return `Custom: ${formatWeekDays(item.customWeeklyOffs || [])}`;
}
