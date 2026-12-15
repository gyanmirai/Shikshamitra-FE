import { Iconify } from 'src/components/iconify';
import { useRef, useState, useEffect } from 'react';
import { Scrollbar } from 'src/components/scrollbar';
import CustomSelect from 'src/components/custom-select';
import { studentPaths } from 'src/constants/student-menu';
import { Box, Grid, Paper, Stack, Button } from '@mui/material';
import { StudentFeedback } from 'src/components/student-feedback';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useGetHodStudentDashboardQuery } from 'src/redux/student/dashboard/student-module-dashboard-api';

import { HodDashboardSummary, HodDashboardAttention } from './hod-dashboard-summary';
import { HodRegistersDialog, HodDashboardAttendance } from './hod-dashboard-attendance';
import { HodClassDetails, HodClassesDialog, HodDashboardProgress } from './hod-dashboard-progress';
import {
  hodRowKey,
  hodClassKey,
  validHodScope,
  hodFilterOptions,
  hodDashboardCounts,
} from './hod-dashboard-data';

import type { HodScope, ProgressFilter } from './hod-dashboard-data';

const allOption = (label: string) => ({ value: 'all', label });
const selectedId = (value: string | number) => (value === 'all' ? undefined : String(value));

const filtersGridSx = {
  p: 1,
  borderRadius: 2,
  display: 'grid',
  gap: 1,
  gridTemplateColumns: {
    xs: 'minmax(0, 1fr)',
    sm: 'repeat(2, minmax(0, 1fr))',
    md: 'repeat(4, minmax(0, 1fr))',
  },
} as const;

export default function HodDashboardWorkspace({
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
  const [scope, setScope] = useState<HodScope>({});
  const [date, setDate] = useState<string>();
  const [progressFilter, setProgressFilter] = useState<ProgressFilter>('all');
  const [openList, setOpenList] = useState<'classes' | 'registers'>();
  const [openRowKey, setOpenRowKey] = useState<string>();
  const progressRef = useRef<HTMLDivElement>(null);
  const query = useGetHodStudentDashboardQuery(
    { identityKey, academicYearId: academicYearId ?? '', ...scope, date },
    {
      skip: !academicYearId || !identityKey,
      refetchOnMountOrArgChange: true,
      refetchOnFocus: true,
      refetchOnReconnect: true,
    }
  );
  // Filter options are year-wide and remain valid while a new selection is loading.
  const lastData = query.data;
  const options = hodFilterOptions(lastData?.options ?? [], scope);
  const validScope = lastData ? validHodScope(scope, options) : scope;
  const data = query.isError || validScope !== scope ? undefined : query.currentData;
  const loading = !data && !query.isError;
  const department = lastData?.departmentName?.trim();
  const counts = data && hodDashboardCounts(data);
  const openRow = data?.rows.find((row) => hodRowKey(row) === openRowKey);
  const openRegister =
    openRow && data?.registers.find((register) => hodClassKey(register) === hodClassKey(openRow));

  useEffect(() => {
    if (validScope === scope) return;
    setScope(validScope);
    setOpenList(undefined);
    setOpenRowKey(undefined);
  }, [scope, validScope]);

  const openProgress = (filter: ProgressFilter) => {
    setProgressFilter(filter);
    progressRef.current?.scrollIntoView?.({ block: 'nearest' });
    progressRef.current?.focus({ preventScroll: true });
  };
  const selectScope = (nextScope: HodScope) => {
    setScope(nextScope);
    setOpenList(undefined);
    setOpenRowKey(undefined);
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
          description="See attendance, syllabus progress and evaluations for classes taught by your reporting team."
          links={[{ name: 'Student', href: studentPaths.dashboard }, { name: 'Dashboard' }]}
          sx={{ backdropFilter: 'none' }}
          action={
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              disabled={confirmingAccess || query.isFetching || !academicYearId}
              onClick={refresh}
              startIcon={<Iconify icon="mdi:refresh" />}
            >
              Refresh
            </Button>
          }
        />
        {academicYearId && (
          <Paper variant="outlined" sx={filtersGridSx}>
            <CustomSelect
              label="My Department"
              size="small"
              value="team"
              options={[{ value: 'team', label: department || 'My reporting team' }]}
              onChange={() => {}}
              readOnly
              isLoading={!lastData && loading}
              fullWidth
            />
            <CustomSelect
              label="Subject"
              multiple={false}
              size="small"
              value={validScope.subjectId ?? 'all'}
              options={[allOption('All subjects'), ...options.subjects]}
              onChange={(value) => selectScope({ subjectId: selectedId(value) })}
              disabled={!options.subjects.length}
              fullWidth
            />
            <CustomSelect
              label="Class"
              multiple={false}
              size="small"
              value={validScope.standardId ?? 'all'}
              options={[allOption('All classes'), ...options.standards]}
              onChange={(value) =>
                selectScope({
                  subjectId: scope.subjectId,
                  standardId: selectedId(value),
                })
              }
              disabled={!options.standards.length}
              fullWidth
            />
            <CustomSelect
              label="Division"
              multiple={false}
              size="small"
              value={validScope.divisionId ?? 'all'}
              options={[allOption('All divisions'), ...options.divisions]}
              onChange={(value) => selectScope({ ...scope, divisionId: selectedId(value) })}
              disabled={!options.divisions.length}
              fullWidth
            />
          </Paper>
        )}
      </Stack>
      <Scrollbar ariaLabel="Student dashboard content" sx={{ flex: '1 1 0', minHeight: 0 }}>
        <Stack spacing={1.5} sx={{ pb: 2 }}>
          {!academicYearId ? (
            <StudentFeedback notificationKey="STU-0718" presentation="inline" severity="info">
              Select an academic year in the Student header to see your dashboard.
            </StudentFeedback>
          ) : query.isError ? (
            <StudentFeedback
              notificationKey="hod-dashboard-load"
              presentation="persistent"
              severity="error"
              action={
                <Stack direction="row" gap={0.5} flexWrap="wrap">
                  {Object.values(scope).some(Boolean) && (
                    <Button size="small" color="inherit" onClick={() => selectScope({})}>
                      Reset filters
                    </Button>
                  )}
                  <Button size="small" color="inherit" onClick={query.refetch}>
                    Retry
                  </Button>
                </Stack>
              }
            >
              Your department dashboard could not be loaded.
            </StudentFeedback>
          ) : (
            <>
              <HodDashboardSummary
                counts={counts}
                onOpenClasses={() => setOpenList('classes')}
                onOpenRegisters={() => setOpenList('registers')}
                onOpenEvaluations={() => openProgress('evaluations')}
              />
              <Grid container spacing={1.5}>
                <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
                  <HodDashboardAttention
                    counts={counts}
                    onOpenRegisters={() => setOpenList('registers')}
                    onOpenSyllabus={() => openProgress('syllabus')}
                    onOpenEvaluations={() => openProgress('evaluations')}
                  />
                </Grid>
                <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
                  <HodDashboardAttendance
                    data={data}
                    canViewAttendance={lastData?.canViewAttendance}
                    loading={loading}
                    requestedDate={date}
                    schoolToday={lastData?.schoolToday}
                    yearStart={yearStart}
                    yearEnd={yearEnd}
                    onDateChange={(value) => {
                      setDate(value === lastData?.schoolToday ? undefined : value);
                      setOpenList(undefined);
                    }}
                  />
                </Grid>
              </Grid>
              <Box ref={progressRef} tabIndex={-1}>
                <HodDashboardProgress
                  data={data}
                  loading={loading}
                  refreshing={Boolean(data && query.isFetching)}
                  filter={progressFilter}
                  onClear={() => setProgressFilter('all')}
                  onOpenClass={(row) => setOpenRowKey(hodRowKey(row))}
                />
              </Box>
              {data && openList === 'classes' && (
                <HodClassesDialog data={data} onClose={() => setOpenList(undefined)} />
              )}
              {data && openList === 'registers' && (
                <HodRegistersDialog open data={data} onClose={() => setOpenList(undefined)} />
              )}
              {openRow && (
                <HodClassDetails
                  row={openRow}
                  register={openRegister}
                  onClose={() => setOpenRowKey(undefined)}
                />
              )}
            </>
          )}
        </Stack>
      </Scrollbar>
    </Box>
  );
}
