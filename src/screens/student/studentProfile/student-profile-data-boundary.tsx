import type { ReactNode } from 'react';
import type { RootState } from 'src/redux/store';
import type { StudentRecordProfile } from 'src/redux/student/student-profile-types';

import { useSelector } from 'react-redux';
import { RouterLink } from 'src/routes/components';
import { studentPaths } from 'src/constants/student-menu';
import { useGetStudentByIdQuery } from 'src/redux/student';
import { hasGrantedPermission } from 'src/utils/permissions';
import { formatStudentName } from 'src/utils/format-student-name';
import { StudentFeedback } from 'src/components/student-feedback';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { Grid, Stack, Button, Skeleton, Typography } from '@mui/material';

export type ProfileAcademicYearContext = { id?: string; name?: string };
type Props = {
  studentId: string;
  children: (student: StudentRecordProfile, refetch: () => unknown) => ReactNode;
  header?: ReactNode;
  academicYearContext?: ProfileAcademicYearContext;
};

export function StudentProfileDataBoundary({
  studentId,
  children,
  header,
  academicYearContext,
}: Props) {
  const currentYear = useSelector((state: RootState) => state.globalState.currentYear);
  const academicYearReady = useSelector((state: RootState) => state.globalState.academicYearReady);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canOnboarding = hasGrantedPermission(permissions, 'Students.Onboarding.View');
  const waitingForAcademicYear =
    !!studentId && !academicYearContext && !currentYear?.id && !academicYearReady;
  const query = useGetStudentByIdQuery(
    { studentId, academicYearId: academicYearContext ? academicYearContext.id : currentYear?.id },
    {
      skip: !studentId || waitingForAcademicYear,
      refetchOnMountOrArgChange: true,
      refetchOnFocus: true,
      refetchOnReconnect: true,
    }
  );
  const student = query.currentData;
  const errorStatus =
    query.error && typeof query.error === 'object' && 'status' in query.error
      ? query.error.status
      : undefined;
  const accessDenied = errorStatus === 401 || errorStatus === 403;
  const identityMatches =
    typeof student?.id === 'string' && student.id.toLowerCase() === studentId.toLowerCase();
  if (waitingForAcademicYear || query.isLoading || (query.isFetching && !student)) {
    return (
      <>
        {header}
        <Stack spacing={2} sx={{ p: 2 }} role="status" aria-label="Loading student profile">
          <Skeleton variant="rounded" height={84} />
          <Skeleton variant="rounded" height={44} />
          <Grid container spacing={1.5}>
            <Grid size={{ xs: 12, md: 6 }}>
              <Skeleton variant="rounded" height={200} />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <Skeleton variant="rounded" height={200} />
            </Grid>
          </Grid>
        </Stack>
      </>
    );
  }
  if ((query.isError && (accessDenied || !identityMatches)) || !student || !identityMatches) {
    return (
      <>
        {header}
        <StudentFeedback
          notificationKey="STU-0757"
          presentation="toast"
          severity="error"
          toastAction={
            <Button
              color="inherit"
              onClick={() => query.refetch()}
              disabled={query.isFetching || !studentId}
            >
              Retry
            </Button>
          }
        >
          Unable to load this student profile. Please try again. If the problem continues, check
          your student record access.
        </StudentFeedback>
      </>
    );
  }
  if (student.recordsAccess === 'Summary') {
    return (
      <Stack spacing={2}>
        <CustomBreadcrumbs
          heading="Student summary"
          description="This student is activated and still completing onboarding."
          links={[
            { name: 'Students', href: studentPaths.dashboard },
            { name: 'Student Records', href: studentPaths.records.root },
            { name: 'Student summary' },
          ]}
        />
        <StudentFeedback notificationKey="STU-0758" presentation="inline" severity="info">
          School rules allow a read-only summary during provisioning. Complete onboarding to open
          the full permanent profile.
        </StudentFeedback>
        <Typography variant="h6">
          {formatStudentName(student.firstName, student.middleName, student.lastName) ||
            'Restricted student identity'}
        </Typography>
        <Typography variant="body2">
          {student.standardName ?? 'Class not available'} ·{' '}
          {student.divisionName ?? 'Division not available'} · GR:{' '}
          {student.grNumber ?? student.grNo ?? '—'}
        </Typography>
        {canOnboarding && (
          <Button
            component={RouterLink}
            href={studentPaths.onboarding.setup}
            sx={{ alignSelf: 'flex-start' }}
          >
            Open Student Onboarding
          </Button>
        )}
      </Stack>
    );
  }
  return (
    <>
      {header}
      {query.isError && (
        <StudentFeedback
          notificationKey="STU-0759"
          presentation="toast"
          severity="error"
          toastAction={
            <Button onClick={() => query.refetch()} disabled={query.isFetching}>
              Retry profile
            </Button>
          }
        >
          The profile could not be refreshed. Your current view and draft have been kept.
        </StudentFeedback>
      )}
      {children(student, query.refetch)}
      {student.maskedFields?.length ? (
        <StudentFeedback
          notificationKey="STU-0760"
          presentation="inline"
          severity="info"
          sx={{ my: 1.5 }}
        >
          Some sensitive fields are restricted by school policy.
        </StudentFeedback>
      ) : null}
    </>
  );
}
