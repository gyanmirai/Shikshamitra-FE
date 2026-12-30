'use client';

import { Box, Button } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import { toDateOnly } from 'src/utils/date-only';
import { studentPaths } from 'src/constants/student-menu';
import { StudentFeedback } from 'src/components/student-feedback';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import useStudentDashboard from './hooks/use-student-dashboard';
import HodDashboardWorkspace from './hod-workspace/hod-dashboard-workspace';
import AdminPhase2Workspace from './admin-workspace/admin-phase2-workspace';
import StudentDashboardWorkspace from './components/student-dashboard-workspace';
import StaffDashboardWorkspace from './staff-workspace/staff-dashboard-workspace';
import { StudentDashboardSkeleton } from './components/student-dashboard-skeleton';
import TeacherDashboardWorkspace from './teacher-workspace/teacher-dashboard-workspace';

export default function StudentDashboardScreen() {
  const {
    context,
    initialized,
    canRead,
    year,
    identityKey,
    permissions,
    links,
    refresh,
    isFetching,
    isError,
    refetch,
  } = useStudentDashboard();

  if (context?.mode === 'admin' || context?.mode === 'principal') {
    return (
      <AdminPhase2Workspace
        key={`${identityKey}:${year.id ?? ''}:${context.mode}`}
        context={context}
        links={links}
        permissions={permissions}
        identityKey={identityKey}
        year={year}
        refresh={refresh}
        confirmingAccess={isFetching}
      />
    );
  }
  if (context?.mode === 'teacher') {
    return (
      <TeacherDashboardWorkspace
        key={`${identityKey}:${year.id ?? ''}`}
        identityKey={identityKey}
        academicYearId={year.id}
        yearStart={toDateOnly(year.startDate) || undefined}
        yearEnd={toDateOnly(year.endDate) || undefined}
        refresh={refresh}
        confirmingAccess={isFetching}
      />
    );
  }
  if (context?.mode === 'hod') {
    return (
      <HodDashboardWorkspace
        key={`${identityKey}:${year.id ?? ''}`}
        identityKey={identityKey}
        academicYearId={year.id}
        yearStart={toDateOnly(year.startDate) || undefined}
        yearEnd={toDateOnly(year.endDate) || undefined}
        refresh={refresh}
        confirmingAccess={isFetching}
      />
    );
  }
  if (context?.isCommonStaff && (context.mode === 'common' || context.mode === 'leadership')) {
    return (
      <StaffDashboardWorkspace
        key={`${identityKey}:${year.id ?? ''}`}
        context={context}
        links={links}
        permissions={permissions}
        identityKey={identityKey}
        year={year}
        refresh={refresh}
        confirmingAccess={isFetching}
      />
    );
  }
  return (
    <Box
      role="region"
      aria-label="Student dashboard"
      aria-busy={isFetching}
      sx={{ display: 'flex', flexDirection: 'column', gap: 1, pb: 2, minWidth: 0 }}
    >
      <CustomBreadcrumbs
        heading="Student Dashboard"
        description="Student records, your assigned work and permitted shortcuts for the selected academic year."
        links={[{ name: 'Student', href: studentPaths.dashboard }, { name: 'Dashboard' }]}
        action={
          context && (
            <Button
              variant="outlined"
              size="small"
              onClick={refresh}
              disabled={isFetching}
              startIcon={<Iconify icon="mdi:refresh" />}
            >
              Refresh dashboard
            </Button>
          )
        }
      />
      {initialized && !canRead && (
        <StudentFeedback notificationKey="STU-0726" presentation="inline" severity="info">
          You do not have permission to view the Student dashboard.
        </StudentFeedback>
      )}
      {isError ? (
        <StudentFeedback
          notificationKey="STU-0727"
          presentation="toast"
          severity="error"
          action={
            <Button color="inherit" onClick={() => refetch()}>
              Retry
            </Button>
          }
        >
          Unable to confirm your dashboard access. Retry to load your permitted workspace.
        </StudentFeedback>
      ) : context ? (
        <StudentDashboardWorkspace
          context={context}
          links={links}
          permissions={permissions}
          identityKey={identityKey}
          year={year}
        />
      ) : (
        (!initialized || canRead) && <StudentDashboardSkeleton showHeading={false} />
      )}
    </Box>
  );
}
