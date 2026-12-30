import type {
  StudentDashboardScope,
  StudentDashboardSectionKey,
  StudentModuleDashboardSection,
} from 'src/redux/student/dashboard/student-module-dashboard-types';

import { dashboardLiveQueryOptions } from 'src/redux/student/dashboard/student-dashboard-cache';
import { useGetStudentModuleDashboardSectionQuery } from 'src/redux/student/dashboard/student-module-dashboard-api';

export type StudentSectionQuery = {
  currentData?: StudentModuleDashboardSection;
  isFetching: boolean;
  isError: boolean;
  isUninitialized: boolean;
  refetch: () => unknown;
};
export type StudentSectionQueries = Record<StudentDashboardSectionKey, StudentSectionQuery>;

export function useStudentDashboardSections(
  sections: StudentDashboardSectionKey[],
  identityKey: string,
  academicYearId?: string,
  scope: StudentDashboardScope = {},
  enabled = true,
  attendanceDate?: string,
  live = false,
  summaryOnly = false
): StudentSectionQueries {
  const options = (section: StudentDashboardSectionKey) => ({
    skip: !enabled || !academicYearId || !sections.includes(section),
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
    refetchOnReconnect: true,
    ...(live ? dashboardLiveQueryOptions : {}),
  });
  const input = (section: StudentDashboardSectionKey) => ({
    identityKey,
    academicYearId: academicYearId ?? '',
    section,
    summaryOnly: (summaryOnly && section !== 'attendance') || undefined,
    ...scope,
  });
  const records = useGetStudentModuleDashboardSectionQuery(input('records'), options('records'));
  const admissions = useGetStudentModuleDashboardSectionQuery(
    input('admissions'),
    options('admissions')
  );
  const attendance = useGetStudentModuleDashboardSectionQuery(
    { ...input('attendance'), date: attendanceDate },
    options('attendance')
  );
  return { records, admissions, attendance };
}
