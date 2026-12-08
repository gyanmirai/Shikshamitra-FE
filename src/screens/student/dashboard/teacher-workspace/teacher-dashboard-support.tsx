import type { BirthdayPeriod } from 'src/redux/student/records/student-birthdays-api';
import type { TeacherStudentDashboard } from 'src/redux/student/dashboard/student-module-dashboard-types';

import Link from 'next/link';
import { useState } from 'react';
import { fNumber } from 'src/utils/format-number';
import { Scrollbar } from 'src/components/scrollbar';
import CustomSelect from 'src/components/custom-select';
import { studentPaths } from 'src/constants/student-menu';
import { EmptyContent } from 'src/components/empty-content';
import { StudentFeedback } from 'src/components/student-feedback';
import { useGetStudentBirthdaysQuery } from 'src/redux/student/records/student-birthdays-api';
import { Box, Menu, Stack, Button, Divider, MenuItem, Skeleton, Typography } from '@mui/material';

import { teacherClassLabels } from './teacher-dashboard-class-labels';
import { formatBirthdayDate } from '../../records/student-birthday-filters';
import { useBirthdaySchoolDay } from '../../records/use-birthday-school-day';
import {
  AdminDashboardPanel,
  DashboardMetricIcon,
  DashboardWorkspaceLink,
} from '../admin-workspace/admin-dashboard-panel';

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

const birthdayPeriods = [
  { value: 'today', label: 'Today' },
  { value: 'next7Days', label: 'Next 7 days' },
  { value: 'thisMonth', label: 'This month' },
];

function LeaveRequestsAction({ data, divisionId }: Pick<SupportProps, 'data' | 'divisionId'>) {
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

function TeacherAttention({
  data,
  divisionId,
  pendingCount,
  onOpenPending,
}: Pick<SupportProps, 'data' | 'divisionId' | 'pendingCount' | 'onOpenPending'>) {
  const [expanded, setExpanded] = useState(false);
  const absences = data.absences ?? [];
  const hasLeave = data.pendingLeaveCount != null;
  const showPending = pendingCount != null;
  if (!hasLeave && !showPending && data.absences == null) return null;

  return (
    <AdminDashboardPanel title="Needs Attention" icon="mdi:clipboard-alert-outline">
      <Stack spacing={1.25}>
        {showPending && (
          <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
            <DashboardMetricIcon icon="mdi:clipboard-clock-outline" />
            <Box sx={{ flex: '1 1 112px' }}>
              <Typography variant="body2">Registers to submit</Typography>
              <Typography variant="subtitle1">{fNumber(pendingCount)}</Typography>
            </Box>
            {pendingCount > 0 && (
              <Button size="small" color="inherit" variant="outlined" onClick={onOpenPending}>
                View registers
              </Button>
            )}
          </Stack>
        )}
        {hasLeave && (
          <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
            <DashboardMetricIcon icon="mdi:calendar-outline" />
            <Box sx={{ flex: '1 1 112px' }}>
              <Typography variant="body2">Pending leave requests</Typography>
              <Typography variant="subtitle1">{fNumber(data.pendingLeaveCount)}</Typography>
            </Box>
            {Boolean(data.pendingLeaveCount) && (
              <LeaveRequestsAction data={data} divisionId={divisionId} />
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

function TeacherBirthdays({ data, academicYearId, identityKey, divisionId }: BirthdayProps) {
  const schoolDayKey = useBirthdaySchoolDay();
  const [period, setPeriod] = useState<Exclude<BirthdayPeriod, 'custom'>>('next7Days');
  const scope = data.classes.find((item) => item.divisionId === divisionId);
  const query = useGetStudentBirthdaysQuery(
    {
      academicYearId,
      identityKey,
      schoolDayKey,
      assignedOnly: true,
      divisionId: scope?.divisionId,
      period,
      skipCount: 0,
      maxResultCount: 2,
    },
    {
      skip: Boolean(divisionId && !scope),
      refetchOnMountOrArgChange: true,
      refetchOnFocus: true,
      refetchOnReconnect: true,
    }
  );
  const page = query.isError ? undefined : query.currentData;
  const href = `${studentPaths.records.birthdays}?${new URLSearchParams({
    dashboard: 'birthdays',
    assignedOnly: '1',
    year: academicYearId,
    period,
    ...(scope && { division: scope.divisionId }),
  })}`;
  const denied =
    query.error && 'status' in query.error && [401, 403].includes(Number(query.error.status));

  if (denied || (divisionId && !scope)) return null;

  return (
    <AdminDashboardPanel
      title="Upcoming Birthdays"
      icon="mdi:cake-variant-outline"
      action={
        <CustomSelect
          label="Birthday period"
          value={period}
          options={birthdayPeriods}
          size="small"
          onChange={(value) => setPeriod(value as typeof period)}
          formControlProps={{ sx: { minWidth: 120 } }}
        />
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
                    {student.studentName}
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
              text="View birthdays"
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
