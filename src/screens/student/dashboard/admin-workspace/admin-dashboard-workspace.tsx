'use client';

import type { GrantedPermission } from 'src/utils/permissions';
import type {
  StudentModuleDashboardLink,
  StudentModuleDashboardContext,
} from 'src/redux/student/dashboard/student-module-dashboard-types';

import Link from 'next/link';
import { useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { studentPaths } from 'src/constants/student-menu';
import { hasGrantedPermission } from 'src/utils/permissions';
import { Box, Grid, Paper, Stack, Button } from '@mui/material';
import { StudentFeedback } from 'src/components/student-feedback';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import { AdminDashboardClasses } from './admin-dashboard-classes';
import { AdminDashboardOverview } from './admin-dashboard-overview';
import { AdminDashboardAttendance } from './admin-dashboard-attendance';
import { AdminDashboardAdmissions } from './admin-dashboard-admissions';
import { useAdminDashboardScope } from '../hooks/use-admin-dashboard-scope';
import { StudentDashboardSkeleton } from '../components/student-dashboard-skeleton';
import { useStudentDashboardSections } from '../hooks/use-student-dashboard-sections';
import StudentDirectoryFilterFields from '../../records/student-directory-filter-fields';
import { emptyDashboardFilters, dashboardDisplayFilters } from '../admin-dashboard-scope';
import { AdminDashboardAttention, hasAdminDashboardAttention } from './admin-dashboard-attention';
import { AdminDashboardBirthdays, useAdminDashboardBirthdays } from './admin-dashboard-birthdays';

export default function AdminDashboardWorkspace({
  context,
  links,
  permissions,
  identityKey,
  year,
  refresh,
  confirmingAccess,
}: {
  context: StudentModuleDashboardContext;
  links: StudentModuleDashboardLink[];
  permissions: GrantedPermission[];
  identityKey: string;
  year: { id?: string; name?: string };
  refresh: () => void;
  confirmingAccess: boolean;
}) {
  const principal = context.mode === 'principal';
  const [attendanceDate, setAttendanceDate] = useState<string>();
  const {
    filters,
    scope,
    options,
    valid,
    query: filterQuery,
    update,
  } = useAdminDashboardScope(identityKey, year.id ?? '', context.sections.length > 0);
  const queries = useStudentDashboardSections(
    context.sections,
    identityKey,
    year.id,
    scope,
    valid,
    attendanceDate
  );
  const hasLink = (id: string) => links.some((link) => link.id === id);
  const hasSection = (section: keyof typeof queries) => context.sections.includes(section);
  const hasFilters = Object.values(filters).some(Boolean);
  const scopeKey = JSON.stringify(scope);
  const scopeParams = new URLSearchParams({ year: year.id ?? '' });
  Object.entries(filters).forEach(([key, value]) => {
    if (value) scopeParams.set(key, value);
  });
  const directoryHref =
    year.id && options && valid && hasLink('directory')
      ? `${studentPaths.records.directory}?population=Active&dashboard=directory&${scopeParams}`
      : undefined;
  const birthdaysHref =
    !principal && year.id && valid && hasSection('records') && hasLink('birthdays')
      ? `${studentPaths.records.birthdays}?dashboard=birthdays&${scopeParams}`
      : undefined;
  const birthdays = useAdminDashboardBirthdays({
    identityKey,
    academicYearId: year.id,
    scope,
    enabled: Boolean(birthdaysHref),
  });
  const activeQueries = context.sections.map((key) => queries[key]);
  const refreshing =
    confirmingAccess ||
    filterQuery.isFetching ||
    birthdays.isFetching ||
    activeQueries.some((query) => query.isFetching);
  const showAttendance = hasSection('attendance') && hasLink('attendance');
  const showAttention = hasAdminDashboardAttention(queries, links, permissions, principal);
  const showAdmissions = !principal && hasSection('admissions') && hasLink('applications');
  const showRecords =
    !principal && hasSection('records') && (Boolean(directoryHref) || Boolean(birthdaysHref));
  const classStrengthHref = directoryHref?.replace(
    'dashboard=directory',
    'dashboard=class-strength'
  );
  const activeClassStudents = !queries.records.isError
    ? queries.records.currentData?.metrics.find(
        (metric) =>
          metric.id === 'classStrengthActive' &&
          hasGrantedPermission(permissions, metric.permission)
      )?.value
    : undefined;
  const showScopeFilters = context.sections.length > 0 && (Boolean(options) || filterQuery.isError);
  const refreshDashboard = () => {
    refresh();
    if (!birthdays.isUninitialized) birthdays.refetch();
  };

  return (
    <Box
      role="region"
      aria-label="Student dashboard"
      aria-busy={confirmingAccess}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
        height: 1,
        minHeight: 0,
        minWidth: 0,
        overflow: 'hidden',
      }}
    >
      <Stack component="header" spacing={1.5} sx={{ flexShrink: 0 }}>
        <CustomBreadcrumbs
          heading="Student Dashboard"
          description="Understand student progress, resolve blockers and keep work moving."
          links={[{ name: 'Student', href: studentPaths.dashboard }, { name: 'Dashboard' }]}
          sx={{ backdropFilter: 'none' }}
          action={
            <Stack direction="row" gap={1} alignItems="center">
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                onClick={refreshDashboard}
                disabled={refreshing}
                startIcon={<Iconify icon="mdi:refresh" />}
              >
                Refresh
              </Button>
              {directoryHref && (
                <Button
                  component={Link}
                  href={directoryHref}
                  prefetch={false}
                  size="small"
                  variant="outlined"
                  color="inherit"
                  endIcon={<Iconify icon="mdi:chevron-right" />}
                >
                  Find student
                </Button>
              )}
            </Stack>
          }
        />
        {year.id && showScopeFilters && (
          <Stack
            component={Paper}
            variant="outlined"
            direction={{ xs: 'column', lg: 'row' }}
            spacing={1}
            alignItems={{ xs: 'stretch', lg: 'center' }}
            sx={{ p: 1, borderRadius: 2 }}
          >
            <StudentDirectoryFilterFields
              values={options ? dashboardDisplayFilters(filters, options) : emptyDashboardFilters}
              options={
                options
                  ? { ...options, academicYears: [{ id: year.id, name: year.name ?? year.id }] }
                  : undefined
              }
              isLoading={false}
              disabled={!options || filterQuery.isError}
              requireParentSelection
              requireClassForDivision
              divisionHelpInTooltip
              onChange={update}
            />
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              onClick={() => update(emptyDashboardFilters)}
              disabled={!hasFilters}
              sx={{ flexShrink: 0, alignSelf: { xs: 'flex-end', lg: 'center' } }}
            >
              Reset filters
            </Button>
          </Stack>
        )}
      </Stack>
      <Scrollbar ariaLabel="Student dashboard content" sx={{ flex: '1 1 0', minHeight: 0 }}>
        <Stack spacing={1.5} sx={{ pb: 2 }}>
          {!context.sections.length ? (
            <StudentFeedback notificationKey="STU-0717" presentation="inline" severity="info">
              {context.scopeLabel}. No summaries are available with your current academic scope and
              permissions.
            </StudentFeedback>
          ) : !year.id ? (
            <StudentFeedback notificationKey="STU-0718" presentation="inline" severity="info">
              Select an academic year in the Student header to see your dashboard.
            </StudentFeedback>
          ) : !options && !filterQuery.isError ? (
            <StudentDashboardSkeleton showHeading={false} />
          ) : filterQuery.isError ? (
            <StudentFeedback
              notificationKey="STU-0719"
              presentation="toast"
              severity="error"
              action={
                <Button size="small" color="inherit" onClick={() => filterQuery.refetch()}>
                  Retry filters
                </Button>
              }
            >
              Academic filter choices could not be loaded. Retry to load your permitted dashboard.
            </StudentFeedback>
          ) : options && !valid ? (
            <StudentFeedback
              notificationKey="STU-0720"
              presentation="persistent"
              severity="warning"
              action={
                <Button size="small" color="inherit" onClick={() => update(emptyDashboardFilters)}>
                  Clear filters
                </Button>
              }
            >
              These academic filters are no longer available in this year or your permitted scope.
            </StudentFeedback>
          ) : (
            <>
              <AdminDashboardOverview
                queries={queries}
                links={links}
                permissions={permissions}
                principal={principal}
              />
              {(showAttention || showAttendance) && (
                <Grid container spacing={1.5} alignItems="stretch">
                  {showAttention && (
                    <Grid
                      size={{ xs: 12, lg: showAttendance ? (principal ? 6 : 7) : 12 }}
                      sx={{ order: principal ? 1 : undefined }}
                    >
                      <AdminDashboardAttention
                        queries={queries}
                        links={links}
                        permissions={permissions}
                        principal={principal}
                      />
                    </Grid>
                  )}
                  {showAttendance && (
                    <Grid size={{ xs: 12, lg: showAttention ? (principal ? 6 : 5) : 12 }}>
                      <AdminDashboardAttendance
                        key={`${identityKey}:${year.id}:${scopeKey}`}
                        query={queries.attendance}
                        date={attendanceDate}
                        onDateChange={setAttendanceDate}
                        principal={principal}
                      />
                    </Grid>
                  )}
                </Grid>
              )}
              {(showAdmissions || showRecords) && (
                <Grid container spacing={1.5} alignItems="stretch">
                  {showAdmissions && (
                    <Grid size={{ xs: 12, md: showRecords ? 6 : 12 }}>
                      <AdminDashboardAdmissions
                        key={`${identityKey}:${year.id}:${scopeKey}`}
                        query={queries.admissions}
                        permissions={permissions}
                      />
                    </Grid>
                  )}
                  {showRecords && (
                    <Grid size={{ xs: 12, md: showAdmissions ? 6 : 12 }}>
                      <AdminDashboardBirthdays query={birthdays} birthdaysHref={birthdaysHref} />
                    </Grid>
                  )}
                </Grid>
              )}
              {classStrengthHref && hasSection('records') && (
                <AdminDashboardClasses
                  key={`${identityKey}:${year.id}:${scopeKey}`}
                  identityKey={identityKey}
                  academicYearId={year.id}
                  scope={scope}
                  directoryHref={classStrengthHref}
                  principal={principal}
                  activeStudents={activeClassStudents}
                />
              )}
            </>
          )}
        </Stack>
      </Scrollbar>
    </Box>
  );
}
