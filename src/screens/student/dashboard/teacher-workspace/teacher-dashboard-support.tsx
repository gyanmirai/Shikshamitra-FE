import type { DateRange } from 'src/components/custom-date-range-picker';
import type { BirthdayPeriod } from 'src/redux/student/records/student-birthdays-api';
import type { TeacherStudentDashboard } from 'src/redux/student/dashboard/student-module-dashboard-types';

import Link from 'next/link';
import { useState } from 'react';
import { fNumber } from 'src/utils/format-number';
import { Scrollbar } from 'src/components/scrollbar';
import { studentPaths } from 'src/constants/student-menu';
import { EmptyContent } from 'src/components/empty-content';
import { StudentFeedback } from 'src/components/student-feedback';
import { CustomDateRangePicker } from 'src/components/custom-date-range-picker';
import { useGetStudentBirthdaysQuery } from 'src/redux/student/records/student-birthdays-api';
import { dashboardLiveQueryOptions } from 'src/redux/student/dashboard/student-dashboard-cache';
import { Box, Menu, Stack, Button, Divider, MenuItem, Skeleton, Typography } from '@mui/material';

import { teacherClassLabels } from './teacher-dashboard-class-labels';
import { useBirthdaySchoolDay } from '../../records/use-birthday-school-day';
import {
  AdminDashboardPanel,
  DashboardActionButton,
  DashboardWorkspaceLink,
  StudentDashboardMetricIcon,
} from '../admin-workspace/admin-dashboard-panel';
import {
  parseBirthdayDate,
  formatBirthdayDate,
  birthdayPresetDates,
  getBirthdayDateRange,
  birthdayDateShortcuts,
} from '../../records/student-birthday-filters';

type BirthdayProps = {
  data: TeacherStudentDashboard;
  academicYearId: string;
  identityKey: string;
  divisionId?: string;
};

type SupportProps = BirthdayProps & {
  loading?: boolean;
  pendingCount?: number;
  onOpenPending: () => void;
};

export function LeaveRequestsAction({
  data,
  divisionId,
}: Pick<SupportProps, 'data' | 'divisionId'>) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const options = data.classes.flatMap((item) =>
    item.pendingLeaveHref && (!divisionId || item.divisionId === divisionId)
      ? [{ ...item, pendingLeaveHref: item.pendingLeaveHref }]
      : []
  );
  const href = data.pendingLeaveHref ?? (options.length === 1 ? options[0].pendingLeaveHref : null);

  if (href) {
    return (
      <DashboardWorkspaceLink
        href={href}
        label="View leave requests"
        text="View requests"
        icon="mdi:calendar-arrow-right"
      />
    );
  }
  if (!options.length) return null;
  const labels = teacherClassLabels(data.classes);

  return (
    <>
      <Button
        size="small"
        variant="outlined"
        color="inherit"
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        View requests
      </Button>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        slotProps={{ list: { 'aria-label': 'Choose a class for leave requests' } }}
      >
        {options.map((item) => (
          <MenuItem
            key={item.divisionId}
            component={Link}
            href={item.pendingLeaveHref}
            prefetch={false}
            onClick={() => setAnchor(null)}
          >
            {labels.get(item.divisionId)}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

export function TeacherAttention({
  data,
  divisionId,
  pendingCount,
  onOpenPending,
  repeatedAbsenceCount,
  followUpLoading,
  followUpError,
  retryFollowUp,
  openTasks,
}: Pick<SupportProps, 'data' | 'divisionId' | 'pendingCount' | 'onOpenPending'> & {
  repeatedAbsenceCount?: number;
  followUpLoading?: boolean;
  followUpError?: boolean;
  retryFollowUp?: () => unknown;
  openTasks?: (queue?: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const absences = data.absences ?? [];
  const hasLeave = data.pendingLeaveCount != null;
  const showPending = pendingCount != null;
  if (
    !hasLeave &&
    !showPending &&
    data.absences == null &&
    repeatedAbsenceCount == null &&
    !followUpLoading &&
    !followUpError
  )
    return null;

  return (
    <AdminDashboardPanel
      title="Needs Attention & student follow-up"
      icon="mdi:clipboard-alert-outline"
      action={
        openTasks && (
          <Button size="small" color="inherit" onClick={() => openTasks()}>
            View tasks
          </Button>
        )
      }
    >
      <Stack spacing={1.25}>
        {showPending && (
          <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
            <StudentDashboardMetricIcon icon="mdi:clipboard-clock-outline" />
            <Box sx={{ flex: '1 1 112px' }}>
              <Typography variant="body2">Registers to submit</Typography>
              <Typography variant="subtitle1">{fNumber(pendingCount)}</Typography>
            </Box>
            {pendingCount > 0 && (
              <DashboardActionButton
                label="View registers to submit in tasks"
                onClick={() => (openTasks ? openTasks('registers') : onOpenPending())}
              />
            )}
          </Stack>
        )}
        {hasLeave && (
          <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
            <StudentDashboardMetricIcon icon="mdi:calendar-outline" />
            <Box sx={{ flex: '1 1 112px' }}>
              <Typography variant="body2">Pending leave requests</Typography>
              <Typography variant="subtitle1">{fNumber(data.pendingLeaveCount)}</Typography>
            </Box>
            {Boolean(data.pendingLeaveCount) &&
              (openTasks ? (
                <DashboardActionButton
                  label="View pending leave requests"
                  onClick={() => openTasks('leave')}
                />
              ) : (
                <LeaveRequestsAction data={data} divisionId={divisionId} />
              ))}
          </Stack>
        )}
        {(repeatedAbsenceCount != null || followUpLoading || followUpError) && (
          <Stack direction="row" alignItems="center" gap={1}>
            <StudentDashboardMetricIcon icon="mdi:account-alert-outline" />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2">Repeated absences</Typography>
              {followUpError ? (
                <Typography variant="caption" color="text.secondary">
                  Could not load
                </Typography>
              ) : followUpLoading && repeatedAbsenceCount == null ? (
                <Skeleton width={32} />
              ) : (
                <Typography variant="subtitle1">{fNumber(repeatedAbsenceCount ?? 0)}</Typography>
              )}
            </Box>
            {followUpError && (
              <Button size="small" onClick={retryFollowUp}>
                Retry
              </Button>
            )}
            {!followUpError && Boolean(repeatedAbsenceCount) && openTasks && (
              <DashboardActionButton
                label="View repeated absences"
                onClick={() => openTasks('repeated-absences')}
              />
            )}
          </Stack>
        )}
        {data.absences != null && (
          <>
            {(hasLeave || showPending) && <Divider />}
            <Box data-teacher-absences tabIndex={-1}>
              <Typography component="h3" variant="subtitle2">
                {data.schoolDate === data.schoolToday
                  ? 'Absent today'
                  : 'Absent on the selected date'}
              </Typography>
              {absences.length ? (
                <>
                  <Scrollbar ariaLabel="Absent students" sx={{ maxHeight: expanded ? 224 : 102 }}>
                    <Stack
                      component="ul"
                      divider={<Divider flexItem />}
                      sx={{ listStyle: 'none', m: 0, p: 0 }}
                    >
                      {(expanded ? absences : absences.slice(0, 2)).map((student) => (
                        <Stack key={student.studentId} component="li" sx={{ py: 0.5, minWidth: 0 }}>
                          <Typography variant="subtitle2" noWrap title={student.name}>
                            {student.href ? (
                              <Link
                                href={student.href}
                                prefetch={false}
                                style={{ color: 'inherit' }}
                              >
                                {student.name}
                              </Link>
                            ) : (
                              student.name
                            )}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            {student.className} · {student.divisionName}
                          </Typography>
                        </Stack>
                      ))}
                    </Stack>
                  </Scrollbar>
                  {absences.length > 2 && (
                    <Button size="small" color="inherit" onClick={() => setExpanded(!expanded)}>
                      {expanded ? 'Show fewer' : 'View absences'}
                    </Button>
                  )}
                  {data.absentCount != null && absences.length < data.absentCount && (
                    <Typography variant="caption" color="text.secondary">
                      Showing {fNumber(absences.length)} of {fNumber(data.absentCount)}. Open a
                      class register for details.
                    </Typography>
                  )}
                </>
              ) : (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  {data.registers?.some(
                    (item) => item.status === 'submitted' || item.status === 'review'
                  )
                    ? 'No absent students in submitted registers.'
                    : 'Absences appear after attendance is submitted.'}
                </Typography>
              )}
            </Box>
          </>
        )}
      </Stack>
    </AdminDashboardPanel>
  );
}

export function TeacherBirthdays({ data, academicYearId, identityKey, divisionId }: BirthdayProps) {
  const schoolDayKey = useBirthdaySchoolDay();
  const [range, setRange] = useState<{ startDate: string; endDate: string }>();
  const period: BirthdayPeriod = range ? 'custom' : 'next7Days';
  const customRange = range && getBirthdayDateRange(range.startDate, range.endDate);
  const scope = data.classes.find((item) => item.divisionId === divisionId);
  const query = useGetStudentBirthdaysQuery(
    {
      academicYearId,
      identityKey,
      schoolDayKey,
      assignedOnly: true,
      divisionId: scope?.divisionId,
      period,
      ...range,
      skipCount: 0,
      maxResultCount: 8,
    },
    {
      skip: Boolean((divisionId && !scope) || customRange?.error),
      ...dashboardLiveQueryOptions,
    }
  );
  const page = query.isError ? undefined : query.currentData;
  const href = `${studentPaths.records.birthdays}?${new URLSearchParams({
    dashboard: 'birthdays',
    assignedOnly: '1',
    year: academicYearId,
    period,
    ...range,
    ...(scope && { division: scope.divisionId }),
  })}`;
  const denied =
    query.error && 'status' in query.error && [401, 403].includes(Number(query.error.status));

  if (denied || (divisionId && !scope)) return null;
  const reference = parseBirthdayDate(page?.schoolDate ?? schoolDayKey);
  const pickedRange: DateRange =
    customRange?.dates ?? (reference ? birthdayPresetDates('next7Days', reference) : [null, null]);
  const selectRange = ([from, to]: DateRange) => {
    if (!from || !to) {
      setRange(undefined);
      return;
    }
    setRange({ startDate: from.format('YYYY-MM-DD'), endDate: to.format('YYYY-MM-DD') });
  };

  return (
    <AdminDashboardPanel
      title="Birthdays"
      icon="mdi:cake-variant-outline"
      actionFullWidthOnMobile
      action={
        <Box sx={{ width: { xs: '100%', sm: 248 }, maxWidth: 1 }}>
          <CustomDateRangePicker
            label="Birthday dates"
            dateFormat="DD/MM/YYYY"
            value={pickedRange}
            referenceDate={reference ?? undefined}
            showShortcuts
            shortcuts={reference ? birthdayDateShortcuts(reference) : undefined}
            onChange={selectRange}
            error={Boolean(customRange?.error)}
            helperText={customRange?.error}
          />
        </Box>
      }
    >
      <Stack spacing={1} aria-busy={query.isFetching}>
        {query.isError ? (
          <StudentFeedback
            notificationKey="teacher-dashboard-birthdays"
            presentation="persistent"
            severity="error"
            action={
              <Button size="small" color="inherit" onClick={() => query.refetch()}>
                Retry
              </Button>
            }
          >
            Birthdays could not be loaded.
          </StudentFeedback>
        ) : customRange?.error ? (
          <Typography variant="body2" color="text.secondary">
            Choose a valid birthday range.
          </Typography>
        ) : !page ? (
          <Stack spacing={0.5} role="status" aria-label="Loading birthdays">
            <Skeleton variant="rounded" height={32} />
            <Skeleton variant="rounded" height={32} />
          </Stack>
        ) : page.items.length ? (
          <Stack
            component="ul"
            divider={<Divider flexItem />}
            sx={{ m: 0, p: 0, listStyle: 'none' }}
          >
            {page.items.map((student) => (
              <Stack
                key={`${student.studentId}:${student.occurrenceDate}`}
                component="li"
                direction="row"
                alignItems="center"
                gap={1}
                sx={{ py: 0.5 }}
              >
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="subtitle2" noWrap title={student.studentName}>
                    {student.canOpenProfile ? (
                      <Link
                        prefetch={false}
                        href={`${studentPaths.records.studentList}?student=${encodeURIComponent(student.studentId)}&view=overview&year=${encodeURIComponent(academicYearId)}`}
                        style={{ color: 'inherit' }}
                      >
                        {student.studentName}
                      </Link>
                    ) : (
                      student.studentName
                    )}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {[student.standardName, student.divisionName].filter(Boolean).join(' · ')}
                  </Typography>
                </Box>
                <Typography variant="body2" sx={{ flexShrink: 0 }}>
                  {student.occurrenceDate === page.schoolDate
                    ? 'Today'
                    : formatBirthdayDate(student.occurrenceDate, 'D MMM')}
                </Typography>
              </Stack>
            ))}
          </Stack>
        ) : (
          <EmptyContent title="No birthdays" slotProps={{ img: { width: 72 } }} sx={{ py: 1 }} />
        )}
        {page && page.totalCount > 0 && (
          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
            <DashboardWorkspaceLink
              href={href}
              label="View birthdays"
              text="Show more"
              icon="mdi:cake-variant-outline"
            />
          </Box>
        )}
      </Stack>
    </AdminDashboardPanel>
  );
}

export default function TeacherDashboardSupport({
  data,
  academicYearId,
  identityKey,
  divisionId,
  loading,
  pendingCount,
  onOpenPending,
}: SupportProps) {
  return (
    <Stack spacing={1.5}>
      {loading ? (
        <AdminDashboardPanel title="Needs Attention" icon="mdi:clipboard-alert-outline">
          <Skeleton
            variant="rounded"
            height={132}
            role="status"
            aria-label="Loading needs attention"
          />
        </AdminDashboardPanel>
      ) : (
        <TeacherAttention
          key={`${divisionId ?? ''}:${data.schoolDate}`}
          data={data}
          divisionId={divisionId}
          pendingCount={pendingCount}
          onOpenPending={onOpenPending}
        />
      )}
      {data.canViewBirthdays && data.classes.length > 0 && (
        <TeacherBirthdays
          data={data}
          academicYearId={academicYearId}
          identityKey={identityKey}
          divisionId={divisionId}
        />
      )}
    </Stack>
  );
}
