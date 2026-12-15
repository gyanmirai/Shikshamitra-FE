import { useRef, useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import CustomSelect from 'src/components/custom-select';
import { studentPaths } from 'src/constants/student-menu';
import { EmptyContent } from 'src/components/empty-content';
import { StudentFeedback } from 'src/components/student-feedback';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { Box, Grid, Card, Paper, Stack, Button, Skeleton } from '@mui/material';
import { useGetTeacherStudentDashboardQuery } from 'src/redux/student/dashboard/student-module-dashboard-api';

import TeacherDashboardSupport from './teacher-dashboard-support';
import { TeacherDashboardTrend } from './teacher-dashboard-trend';
import { TeacherDashboardSummary } from './teacher-dashboard-summary';
import { teacherClassLabels } from './teacher-dashboard-class-labels';
import {
  registerNeedsSubmission,
  TeacherDashboardAttendance,
} from './teacher-dashboard-attendance';

function reveal(element: HTMLElement | null) {
  element?.scrollIntoView?.({ block: 'nearest' });
  element?.focus({ preventScroll: true });
}

function CardSkeleton({ height }: { height: number }) {
  return (
    <Card variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
      <Skeleton variant="text" width={160} height={28} />
      <Skeleton variant="rounded" height={height} sx={{ mt: 1 }} />
    </Card>
  );
}

export default function TeacherDashboardWorkspace({
  identityKey,
  academicYearId,
  yearStart,
  yearEnd,
  refresh,
  confirmingAccess,
}: {
  identityKey: string;
  academicYearId?: string;
  yearStart?: string;
  yearEnd?: string;
  refresh: () => void;
  confirmingAccess: boolean;
}) {
  const [divisionId, setDivisionId] = useState<string>();
  const [date, setDate] = useState<string>();
  const [pendingOnly, setPendingOnly] = useState(false);
  const classesRef = useRef<HTMLDivElement>(null);
  const attendanceRef = useRef<HTMLDivElement>(null);
  const supportRef = useRef<HTMLDivElement>(null);
  const query = useGetTeacherStudentDashboardQuery(
    { identityKey, academicYearId: academicYearId ?? '', divisionId, date },
    { skip: !academicYearId || !identityKey, refetchOnFocus: true, refetchOnReconnect: true }
  );
  const data = query.isError ? undefined : query.currentData;
  const classes = query.data?.classes;
  const schoolToday = query.data?.schoolToday;
  const classLabels = teacherClassLabels(classes ?? []);
  const isToday = !date || date === schoolToday;
  const canViewTrend = query.data?.canViewTrend;
  const pendingCount =
    data?.availability === 'available'
      ? data.registers?.filter(registerNeedsSubmission).length
      : undefined;
  const options = [
    { value: '', label: 'All my classes' },
    ...Array.from(classLabels, ([id, label]) => ({
      value: id,
      label,
    })),
  ];
  const showPending = () => {
    setPendingOnly(true);
    reveal(attendanceRef.current);
  };
  const showAbsences = () => {
    reveal(
      supportRef.current?.querySelector<HTMLElement>('[data-teacher-absences]') ??
        supportRef.current
    );
  };
  const selectDate = (value: string | undefined) => {
    setDate(value === schoolToday ? undefined : value);
    setPendingOnly(false);
  };

  return (
    <Box
      role="region"
      aria-label="Student dashboard"
      aria-busy={confirmingAccess || query.isFetching}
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
          links={[{ name: 'Student', href: studentPaths.dashboard }, { name: 'Dashboard' }]}
          sx={{ backdropFilter: 'none' }}
          action={
            <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                disabled={confirmingAccess || query.isFetching}
                onClick={refresh}
                startIcon={<Iconify icon="mdi:refresh" />}
              >
                Refresh
              </Button>
            </Stack>
          }
        />
        {classes?.length ? (
          <Paper ref={classesRef} variant="outlined" sx={{ p: 1, borderRadius: 2 }}>
            <CustomSelect
              label="My Classes"
              size="small"
              value={
                divisionId && classes.some((option) => option.divisionId === divisionId)
                  ? divisionId
                  : ''
              }
              options={options}
              onChange={(value) => {
                setDivisionId(value ? String(value) : undefined);
                setPendingOnly(false);
              }}
              formControlProps={{ sx: { width: { xs: '100%', sm: 280 } } }}
            />
          </Paper>
        ) : null}
      </Stack>
      <Scrollbar ariaLabel="Student dashboard content" sx={{ flex: '1 1 0', minHeight: 0 }}>
        <Stack spacing={1.5} sx={{ pb: 2 }}>
          {!academicYearId ? (
            <StudentFeedback notificationKey="STU-0718" presentation="inline" severity="info">
              Select an academic year in the Student header to see your dashboard.
            </StudentFeedback>
          ) : query.isError ? (
            <StudentFeedback
              notificationKey="STU-0780"
              presentation="persistent"
              severity="error"
              action={
                <Stack direction="row" gap={0.5} flexWrap="wrap">
                  {divisionId && (
                    <Button size="small" color="inherit" onClick={() => setDivisionId(undefined)}>
                      Clear class filter
                    </Button>
                  )}
                  <Button size="small" color="inherit" onClick={() => query.refetch()}>
                    Retry
                  </Button>
                </Stack>
              }
            >
              Your class dashboard could not be loaded.
            </StudentFeedback>
          ) : !classes ? (
            <Stack role="status" aria-label="Loading student dashboard" aria-busy spacing={1.5}>
              <Paper variant="outlined" sx={{ p: 1, borderRadius: 2 }}>
                <Skeleton variant="rounded" height={36} sx={{ width: { xs: '100%', sm: 280 } }} />
              </Paper>
              <TeacherDashboardSummary isToday={isToday} />
              <Grid container spacing={1.5}>
                <Grid size={{ xs: 12, lg: 8 }}>
                  <CardSkeleton height={220} />
                </Grid>
                <Grid size={{ xs: 12, lg: 4 }}>
                  <CardSkeleton height={220} />
                </Grid>
              </Grid>
            </Stack>
          ) : !classes.length ? (
            <Card variant="outlined" sx={{ borderRadius: 2 }}>
              <EmptyContent
                title="No classes assigned"
                description="Classes for this academic year appear here once they are assigned to you."
                sx={{ minHeight: 250 }}
              />
            </Card>
          ) : (
            <>
              <TeacherDashboardSummary
                data={data}
                pendingCount={pendingCount}
                divisionId={divisionId}
                isToday={isToday}
                onOpenClasses={() =>
                  reveal(
                    classesRef.current?.querySelector<HTMLElement>('[role="combobox"]') ?? null
                  )
                }
                onOpenPending={showPending}
                onOpenAbsences={showAbsences}
              />
              <Grid container spacing={1.5}>
                <Grid size={{ xs: 12, lg: 8 }} sx={{ minWidth: 0 }}>
                  <Stack spacing={1.5}>
                    <Box ref={attendanceRef} tabIndex={-1}>
                      <TeacherDashboardAttendance
                        data={data}
                        classLabels={classLabels}
                        date={date}
                        schoolToday={schoolToday}
                        yearStart={yearStart}
                        yearEnd={yearEnd}
                        pendingOnly={pendingOnly}
                        fetching={query.isFetching}
                        onDateChange={selectDate}
                        onClearPending={() => setPendingOnly(false)}
                      />
                    </Box>
                    {canViewTrend && (
                      <TeacherDashboardTrend
                        identityKey={identityKey}
                        academicYearId={academicYearId}
                        divisionId={divisionId}
                        schoolToday={schoolToday}
                        yearStart={yearStart}
                        yearEnd={yearEnd}
                      />
                    )}
                  </Stack>
                </Grid>
                <Grid size={{ xs: 12, lg: 4 }} sx={{ minWidth: 0 }}>
                  <Box ref={supportRef} tabIndex={-1}>
                    {query.data ? (
                      <TeacherDashboardSupport
                        data={query.data}
                        academicYearId={academicYearId}
                        identityKey={identityKey}
                        divisionId={divisionId}
                        pendingCount={pendingCount}
                        loading={!data}
                        onOpenPending={showPending}
                      />
                    ) : (
                      <CardSkeleton height={160} />
                    )}
                  </Box>
                </Grid>
              </Grid>
            </>
          )}
        </Stack>
      </Scrollbar>
    </Box>
  );
}
