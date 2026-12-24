import type {
  StaffDashboardDivision,
  StudentModuleDashboardLink,
  StudentModuleDashboardContext,
} from 'src/redux/student/dashboard/student-module-dashboard-types';

import { Iconify } from 'src/components/iconify';
import { toDateOnly } from 'src/utils/date-only';
import { fNumber } from 'src/utils/format-number';
import { useSearchParams } from 'next/navigation';
import { Scrollbar } from 'src/components/scrollbar';
import { studentPaths } from 'src/constants/student-menu';
import { useRef, useState, useEffect, useCallback } from 'react';
import { StudentFeedback } from 'src/components/student-feedback';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useGetStaffStudentDashboardQuery } from 'src/redux/student/dashboard/student-module-dashboard-api';
import {
  Box,
  Card,
  Grid,
  Paper,
  Stack,
  Button,
  Tooltip,
  Skeleton,
  IconButton,
  Typography,
} from '@mui/material';

import { StaffDashboardActivity } from './staff-dashboard-activity';
import StudentDashboardShortcuts from '../components/student-dashboard-shortcuts';
import { StudentDashboardSkeleton } from '../components/student-dashboard-skeleton';
import { DashboardAnimatedCount } from '../admin-workspace/admin-dashboard-overview';
import StudentDirectoryFilterFields from '../../records/student-directory-filter-fields';
import { StaffClassAttendance, StaffPendingRegistersDialog } from './staff-dashboard-registers';
import { DashboardActionLink, DashboardMetricIcon } from '../admin-workspace/admin-dashboard-panel';
import {
  dashboardApiScope,
  validDashboardFilters,
  emptyDashboardFilters,
  dashboardFiltersFromUrl,
  dashboardDisplayFilters,
} from '../admin-dashboard-scope';

import type { DirectoryFilters } from '../../records/student-directory-filter-fields';

type StaffMetric = {
  label: string;
  action: string;
  value?: number;
  icon: string;
  href?: string;
  onOpen?: () => void;
};

const isPendingRegister = ({ registerStatus }: StaffDashboardDivision) =>
  registerStatus === 'missing' || registerStatus === 'draft';

function StaffMetrics({ metrics }: { metrics: StaffMetric[] }) {
  if (!metrics.length) return null;
  return (
    <Grid container spacing={1.5} aria-label="Student dashboard totals">
      {metrics.map(({ label, action, value, icon, href, onOpen }) => {
        const name = `${action} (${fNumber(value)})`;
        return (
          <Grid key={label} size={{ xs: 12, sm: 6, lg: 12 / metrics.length }}>
            <Card
              role="group"
              aria-label={label}
              variant="outlined"
              sx={{
                p: 1.5,
                minHeight: 84,
                height: 1,
                borderRadius: 2,
                display: 'flex',
                alignItems: 'center',
                gap: 1,
              }}
            >
              <DashboardMetricIcon icon={icon} />
              <Stack sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="body2" fontWeight={600}>
                  {label}
                </Typography>
                {value == null ? (
                  <Skeleton width={48} height={31} aria-label={`Loading ${label}`} />
                ) : (
                  <DashboardAnimatedCount key={value} value={value} />
                )}
              </Stack>
              {value == null ? null : onOpen ? (
                <Tooltip title={action}>
                  <IconButton
                    size="small"
                    aria-label={name}
                    onClick={onOpen}
                    sx={{
                      width: { xs: 44, sm: 36 },
                      height: { xs: 44, sm: 36 },
                      color: 'text.secondary',
                      flexShrink: 0,
                    }}
                  >
                    <Iconify icon="mdi:chevron-right" width={20} aria-hidden />
                  </IconButton>
                </Tooltip>
              ) : (
                <DashboardActionLink
                  href={href}
                  label={action}
                  ariaLabel={name}
                  icon="mdi:chevron-right"
                />
              )}
            </Card>
          </Grid>
        );
      })}
    </Grid>
  );
}

export default function StaffDashboardWorkspace({
  context,
  links,
  identityKey,
  year,
  refresh,
  confirmingAccess,
}: {
  context: StudentModuleDashboardContext;
  links: StudentModuleDashboardLink[];
  identityKey: string;
  year: { id?: string; name?: string; startDate?: string; endDate?: string };
  refresh: () => void;
  confirmingAccess: boolean;
}) {
  const params = useSearchParams();
  const academicYearId = year.id ?? '';
  const filters = dashboardFiltersFromUrl(params, academicYearId);
  const hasFilters = Object.values(filters).some(Boolean);
  const [date, setDate] = useState<string>();
  const [registersOpen, setRegistersOpen] = useState(false);
  const classTable = useRef<HTMLDivElement>(null);
  const canViewAttendance = links.some(({ id }) => id === 'attendance');
  const canViewDirectory = links.some(({ id }) => id === 'directory');
  const canViewLeave = links.some(({ id }) => id === 'leave');
  const canViewClasses = canViewAttendance || canViewDirectory;
  const canViewActivity = canViewClasses || canViewLeave;
  const shortcuts = links.filter(({ id }) => !['attendance', 'directory', 'leave'].includes(id));

  const query = useGetStaffStudentDashboardQuery(
    { identityKey, academicYearId, date, ...dashboardApiScope(filters) },
    {
      skip: !canViewActivity || !academicYearId,
      refetchOnMountOrArgChange: true,
      refetchOnFocus: true,
      refetchOnReconnect: true,
    }
  );
  const updateFilters = useCallback(
    (changes: Partial<DirectoryFilters>) => {
      setRegistersOpen(false);
      const { search, hash } = window.location;
      const next = new URLSearchParams(search);
      const current = next.toString();
      const values = { ...dashboardFiltersFromUrl(next, academicYearId), ...changes };
      Object.entries(values).forEach(([key, value]) => {
        if (value) next.set(key, value);
        else next.delete(key);
      });
      next.set('year', academicYearId);
      if (current !== next.toString()) window.history.replaceState(null, '', `?${next}${hash}`);
    },
    [academicYearId]
  );
  useEffect(() => {
    if (academicYearId && params.get('year') && params.get('year') !== academicYearId) {
      updateFilters(emptyDashboardFilters);
    }
  }, [academicYearId, params, updateFilters]);

  // Filter choices can remain visible during a scope change. Counts and actions use only current data.
  const options = !query.isError ? query.data?.options : undefined;
  const data = !query.isError ? query.currentData : undefined;
  const loading = query.isFetching && !data;
  const invalidFilters = Boolean(options && !validDashboardFilters(filters, options));
  const attendance = canViewAttendance ? (data?.attendance ?? undefined) : undefined;
  const schoolToday = canViewAttendance ? query.data?.attendance?.schoolToday : undefined;
  const attendanceContext =
    attendance ??
    (loading && schoolToday ? { schoolToday, schoolDate: date ?? schoolToday } : undefined);
  const rows = data?.rows ?? [];
  const pendingRows = rows.filter(isPendingRegister);
  const pendingRegisters =
    attendance && attendance.availability !== 'outsideYear' ? pendingRows.length : undefined;
  const pendingLeave = canViewLeave ? (data?.pendingLeave ?? undefined) : undefined;
  const leaveHref = canViewLeave ? data?.leaveHref || undefined : undefined;
  const activeStudents = canViewDirectory ? (data?.activeStudents ?? undefined) : undefined;
  const directoryHref = canViewDirectory ? data?.directoryHref || undefined : undefined;
  const showAttentionLoading =
    loading &&
    ((canViewLeave && (query.data?.pendingLeave ?? 0) > 0) ||
      (canViewAttendance && query.data?.rows.some(isPendingRegister) === true));

  const metrics: StaffMetric[] = [];
  if (canViewClasses) {
    metrics.push({
      label: 'Assigned divisions',
      action: 'View assigned divisions',
      value: data ? rows.length : undefined,
      icon: 'mdi:account-group-outline',
      onOpen: () => {
        classTable.current?.scrollIntoView?.({ block: 'nearest' });
        classTable.current?.focus({ preventScroll: true });
      },
    });
  }
  if (pendingRegisters != null || (loading && attendanceContext)) {
    metrics.push({
      label: 'Registers pending',
      action: 'View pending registers',
      value: pendingRegisters,
      icon: 'mdi:clipboard-text-outline',
      onOpen: () => setRegistersOpen(true),
    });
  }
  if (pendingLeave != null || (loading && canViewLeave)) {
    metrics.push({
      label: 'Leave requests pending',
      action: 'View pending leave requests',
      value: pendingLeave,
      icon: 'mdi:calendar-edit-outline',
      href: leaveHref,
    });
  }
  if (activeStudents != null || (loading && canViewDirectory)) {
    metrics.push({
      label: 'Active students',
      action: 'View active students',
      value: activeStudents,
      icon: 'mdi:school-outline',
      href: directoryHref,
    });
  }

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
          description="View student information and follow up on work in your assigned classes."
          links={[{ name: 'Student', href: studentPaths.dashboard }, { name: 'Dashboard' }]}
          sx={{ backdropFilter: 'none' }}
          action={
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              onClick={refresh}
              disabled={confirmingAccess || query.isFetching}
              startIcon={<Iconify icon="mdi:refresh" />}
            >
              Refresh
            </Button>
          }
        />
        {canViewActivity && academicYearId && (options || (query.isError && hasFilters)) && (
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
                options && {
                  ...options,
                  academicYears: [{ id: academicYearId, name: year.name ?? academicYearId }],
                }
              }
              isLoading={false}
              disabled={!options}
              requireParentSelection
              requireClassForDivision
              divisionHelpInTooltip
              allClassesLabel="All assigned classes"
              onChange={updateFilters}
            />
            <Button
              size="small"
              color="inherit"
              variant="outlined"
              disabled={!hasFilters}
              onClick={() => updateFilters(emptyDashboardFilters)}
              sx={{ flexShrink: 0, alignSelf: { xs: 'flex-end', lg: 'center' } }}
            >
              Reset filters
            </Button>
          </Stack>
        )}
      </Stack>
      <Scrollbar ariaLabel="Student dashboard content" sx={{ flex: '1 1 0', minHeight: 0 }}>
        <Stack spacing={1.5} sx={{ pb: 2 }}>
          {!links.length ? (
            <StudentFeedback notificationKey="STU-0725" presentation="inline" severity="info">
              No student workspaces are available with your current permissions.
            </StudentFeedback>
          ) : canViewActivity && !academicYearId ? (
            <StudentFeedback notificationKey="STU-0718" presentation="inline" severity="info">
              Select an academic year in the header to see your assigned classes.
            </StudentFeedback>
          ) : query.isError ? (
            <StudentFeedback notificationKey="STU-0727" presentation="toast" severity="error">
              The Student Dashboard could not be loaded. Select Refresh to try again.
            </StudentFeedback>
          ) : canViewActivity && invalidFilters ? (
            <StudentFeedback notificationKey="STU-0719" presentation="inline" severity="info">
              These filters are no longer available in your assigned scope. Select Reset filters to
              continue.
            </StudentFeedback>
          ) : canViewActivity && !options ? (
            <StudentDashboardSkeleton showHeading={false} />
          ) : (
            canViewActivity && (
              <>
                {data?.options.divisions.length === 0 && (
                  <StudentFeedback notificationKey="STU-0717" presentation="inline" severity="info">
                    {context.scopeLabel}. No divisions are available for this academic year.
                  </StudentFeedback>
                )}
                <StaffMetrics metrics={metrics} />
                <StaffDashboardActivity
                  attendance={attendance}
                  attendanceContext={attendanceContext}
                  loading={loading}
                  showAttentionLoading={showAttentionLoading}
                  pendingRegisters={pendingRegisters}
                  pendingLeave={pendingLeave}
                  leaveHref={leaveHref}
                  date={date}
                  yearStart={toDateOnly(year.startDate) || undefined}
                  yearEnd={toDateOnly(year.endDate) || undefined}
                  onDateChange={(value) => {
                    setRegistersOpen(false);
                    setDate(value === schoolToday ? undefined : value);
                  }}
                  onOpenRegisters={() => setRegistersOpen(true)}
                />
                {canViewClasses && (
                  <Box ref={classTable} tabIndex={-1}>
                    <StaffClassAttendance
                      rows={rows}
                      directoryHref={directoryHref}
                      showAttendance={Boolean(attendanceContext)}
                      showStudents={canViewDirectory && (loading || activeStudents != null)}
                      loading={loading}
                      refreshing={Boolean(data && query.isFetching)}
                    />
                  </Box>
                )}
                {registersOpen && attendance && (
                  <StaffPendingRegistersDialog
                    rows={pendingRows}
                    onClose={() => setRegistersOpen(false)}
                  />
                )}
              </>
            )
          )}
          {shortcuts.length > 0 && <StudentDashboardShortcuts links={shortcuts} />}
        </Stack>
      </Scrollbar>
    </Box>
  );
}
