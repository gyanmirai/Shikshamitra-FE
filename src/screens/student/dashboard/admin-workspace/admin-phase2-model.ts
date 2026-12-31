import type { GrantedPermission } from 'src/utils/permissions';
import type {
  StudentDashboardSectionKey,
  StudentModuleDashboardLink,
} from 'src/redux/student/dashboard/student-module-dashboard-types';
import type {
  AdminTaskQueue,
  AdminTaskPriority,
  AdminDashboardModule,
} from 'src/redux/student/dashboard/student-admin-dashboard-api';

import { parseDateOnly } from 'src/utils/date-only';
import { hasGrantedPermission } from 'src/utils/permissions';
import { studentPermissions, studentVisibilityPermissions } from 'src/constants/student-menu';
import { dashboardLiveQueryOptions } from 'src/redux/student/dashboard/student-dashboard-cache';

export const adminTabs = ['today', 'analytics', 'tasks'] as const;
export type AdminDashboardTab = (typeof adminTabs)[number];

export const adminModules: { id: AdminDashboardModule; name: string }[] = [
  { id: 'all', name: 'All modules' },
  { id: 'admissions', name: 'Admissions' },
  { id: 'onboarding', name: 'Onboarding' },
  { id: 'records', name: 'Student records' },
  { id: 'attendance', name: 'Attendance' },
  { id: 'notification', name: 'Notifications' },
];

export const adminTaskPriorities: {
  id: AdminTaskPriority;
  label: string;
  color: 'error' | 'warning' | 'default';
}[] = [
  { id: 'overdue', label: 'Overdue', color: 'error' },
  { id: 'dueToday', label: 'Due today', color: 'warning' },
  { id: 'pending', label: 'Other pending', color: 'default' },
];

export const activityLabels: Record<string, string> = {
  newInquiries: 'New inquiries',
  applicationsSubmitted: 'Applications submitted',
  admissionsFinalized: 'Admissions finalized',
  setupCompleted: 'Student setup completed',
};

export function includesModule(
  selected: AdminDashboardModule,
  module: Exclude<AdminDashboardModule, 'all'>
) {
  return selected === 'all' || selected === module;
}

export function canDisplayAdminTask(
  queue: AdminTaskQueue,
  links: StudentModuleDashboardLink[],
  permissions: GrantedPermission[]
) {
  const hasLink = (id: string) => links.some((link) => link.id === id);
  const has = (permission: string) => hasGrantedPermission(permissions, permission);
  if (queue.id.startsWith('inquiry-')) return hasLink('inquiries');
  if (queue.id === 'admission-decisions')
    return hasLink('applications') && has('Students.Admissions.Applications.Add');
  if (queue.module === 'onboarding') return hasLink('onboarding');
  if (queue.id.startsWith('registers-')) return hasLink('attendance');
  if (queue.id === 'leave-requests') return hasLink('leave');
  if (queue.id === 'details-pending')
    return (
      hasLink('directory') &&
      has(studentPermissions.records.changes) &&
      has('Students.Records.Changes.Add')
    );
  if (queue.id === 'house-unassigned')
    return (
      has(studentVisibilityPermissions.records) && has(studentPermissions.records.houseManagement)
    );
  return false;
}

export function sectionsForTab(
  sections: StudentDashboardSectionKey[],
  tab: AdminDashboardTab,
  module: AdminDashboardModule
) {
  if (tab === 'tasks') return [];
  // Analytics reads the class distribution and attendance trends from their own endpoints.
  if (tab === 'analytics')
    return sections.filter(
      (section) =>
        section === 'admissions' &&
        (module === 'all' || module === 'admissions' || module === 'onboarding')
    );
  return sections.filter(
    (section) =>
      module === 'all' ||
      section === module ||
      (section === 'admissions' && module === 'onboarding')
  );
}

export function validDate(value: string | null | undefined): value is string {
  return Boolean(
    value &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    parseDateOnly(value)?.format('YYYY-MM-DD') === value
  );
}

export function dashboardPeriod({
  day,
  yearStart,
  yearEnd,
  preset,
  from,
  to,
}: {
  day: string;
  yearStart?: string;
  yearEnd?: string;
  preset?: string | null;
  from?: string | null;
  to?: string | null;
}) {
  const end = validDate(yearEnd) && yearEnd < day ? yearEnd : day;
  const start = validDate(yearStart)
    ? yearStart
    : parseDateOnly(end)!.subtract(29, 'day').format('YYYY-MM-DD');
  if (
    preset === 'custom' &&
    validDate(from) &&
    validDate(to) &&
    from <= to &&
    from >= start &&
    to <= end
  ) {
    const days = parseDateOnly(to)!.diff(parseDateOnly(from), 'day');
    return {
      from,
      to,
      groupBy: days < 7 ? ('day' as const) : days > 90 ? ('month' as const) : ('week' as const),
    };
  }
  const lower =
    preset === 'year'
      ? start
      : parseDateOnly(end)!
          .subtract(preset === '7' ? 6 : 29, 'day')
          .format('YYYY-MM-DD');
  return {
    from: lower < start ? start : lower,
    to: end,
    groupBy:
      preset === '7'
        ? ('day' as const)
        : preset === 'year'
          ? ('month' as const)
          : ('week' as const),
  };
}

export function updateDashboardQuery(changes: Record<string, string | undefined>) {
  const params = new URLSearchParams(window.location.search);
  const old = params.toString();
  Object.entries(changes).forEach(([key, value]) => {
    if (value) params.set(key, value);
    else params.delete(key);
  });
  if (params.toString() !== old)
    window.history.replaceState(null, '', `?${params}${window.location.hash}`);
}

export const liveDashboardOptions = dashboardLiveQueryOptions;
