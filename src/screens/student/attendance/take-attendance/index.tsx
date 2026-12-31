'use client';

import type { Dayjs } from 'dayjs';
import type { RootState } from 'src/redux/store';
import type { AcademicYear } from 'src/types/school';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  AttendanceScope,
  AttendanceStudent,
  AttendancePolicySummary,
} from 'src/redux/student/take-attendance/attendance-types';

import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { useRef, useState, useEffect } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { DatePicker } from '@mui/x-date-pickers';
import { Iconify } from 'src/components/iconify';
import { formatStr } from 'src/utils/format-time';
import { useSearchParams } from 'next/navigation';
import { studentPaths } from 'src/constants/student-menu';
import CustomTooltip from 'src/components/custom-tooltip';
import { hasGrantedPermission } from 'src/utils/permissions';
import { useGetYearByIdQuery } from 'src/redux/year/yearApi';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { toDateOnly, formatDateOnly } from 'src/utils/date-only';
import ShakingTextField from 'src/components/shaking-text-field';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomizableTable from 'src/components/customizabaleTable';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { Box, Card, Stack, Button, TextField, IconButton, Typography } from '@mui/material';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import StudentDirectoryFilterFields from 'src/screens/student/records/student-directory-filter-fields';

import { useDailyAttendance } from './use-daily-attendance';
import AttendanceLoadingSkeleton from './attendance-loading-skeleton';
import AttendanceCorrectionDialog from './attendance-correction-dialog';

const links = [
  { name: 'Student', href: studentPaths.dashboard },
  { name: 'Attendance', href: studentPaths.attendance.root },
  { name: 'Daily Attendance' },
];

function DailyAttendanceWorkspace({
  academicYearOverride,
}: {
  academicYearOverride?: AcademicYear;
}) {
  const v = useDailyAttendance(academicYearOverride);
  const { snapshot } = v;
  const latestRefresh = useRef(v.refresh);
  useEffect(() => {
    latestRefresh.current = v.refresh;
  }, [v.refresh]);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const [correction, setCorrection] = useState<{
    student: AttendanceStudent;
    policy: AttendancePolicySummary;
    scope: AttendanceScope;
    revision: string;
  } | null>(null);
  const canRequestCorrection = Boolean(
    v.classRegister &&
    v.year?.id &&
    snapshot?.revision &&
    snapshot.attendanceDayId &&
    !v.busy &&
    !v.stale &&
    !v.blockingError &&
    !v.rosterQuery.isFetching &&
    hasGrantedPermission(permissions, 'Students.Attendance.LeaveAndAbsent.Add')
  );
  const columns: IColumn[] = canRequestCorrection
    ? v.columns.map((column) => {
        if (column.id !== 'remarks') return column;
        return {
          ...column,
          render: (value, item) => {
            const row = item as AttendanceStudent;
            const details = column.render?.(value, item);
            if (!row.isExpected || (!row.requiresCorrectionApproval && !row.needsCreditCorrection))
              return details;
            return (
              <Stack direction="row" alignItems="flex-start" spacing={0.5}>
                <Box sx={{ flex: 1, minWidth: 0 }}>{details}</Box>
                <AdaptiveThreeDotsActions
                  actions={[
                    {
                      id: 'request-correction',
                      label: 'Request correction',
                      ariaLabel: 'Request correction',
                      icon: 'mdi:pencil-outline',
                      onClick: () =>
                        setCorrection({
                          student: row,
                          policy: snapshot!.policy,
                          revision: snapshot!.revision!,
                          scope: {
                            academicYearId: v.year!.id,
                            standardId: v.selection.standard,
                            divisionId: v.selection.division,
                            date: v.selection.date,
                          },
                        }),
                    },
                  ]}
                />
              </Stack>
            );
          },
        };
      })
    : v.columns;
  const showRegisterStatus =
    v.classRegister && snapshot && !v.busy && !v.blockingError && !v.contextQuery.isFetching;
  let registerNotice = '';
  if (showRegisterStatus) {
    if (v.stale) {
      registerNotice = 'The register changed. Review the latest version before saving.';
    } else if (snapshot.isLocked) {
      registerNotice = 'This attendance register is locked.';
    } else if (!snapshot.isExpected) {
      registerNotice = snapshot.notExpectedReason || 'Attendance is not expected on this date.';
    } else if (!v.editable) {
      registerNotice = 'Marking is unavailable for this register.';
    } else if (v.needsCreditCorrection) {
      registerNotice = 'Review the leave correction before submitting.';
    } else if (snapshot.needsReview) {
      registerNotice = 'Review the updated student list before submitting again.';
    } else if (!v.counts.expected) {
      registerNotice = 'No students are expected for attendance on this date.';
    } else if (!v.submissionAvailable && !snapshot.isSubmitted) {
      registerNotice = 'Submission is unavailable for this register.';
    }
  }
  const hasPendingMarks = v.counts.unmarked > 0;
  const showBulkHint = v.editable && !v.canBulkMark && v.counts.expected > 0 && !registerNotice;
  const noticeScope = JSON.stringify([
    v.year?.id,
    v.selection.date,
    v.selection.standard,
    v.selection.division,
  ]);
  const registerNoticeSeverity =
    v.stale || (v.editable && (v.needsCreditCorrection || snapshot?.needsReview))
      ? 'warning'
      : 'info';
  const registerActions = (
    <Stack
      direction="row"
      spacing={1}
      alignItems="center"
      justifyContent="flex-end"
      flexWrap="wrap"
      useFlexGap
    >
      <Button
        size="small"
        variant="outlined"
        startIcon={<Iconify icon={GlobalIcons.draftIcon} width={16} />}
        disabled={!v.canSave}
        loading={v.saving && !v.retryPayload?.submit}
        onClick={() => v.save(false)}
      >
        Draft
      </Button>
      {v.canManageLock && (
        <CustomTooltip
          title={
            v.editable && !registerNotice && !hasPendingMarks && !snapshot?.isSubmitted
              ? 'Submit attendance before locking.'
              : ''
          }
        >
          <span>
            <Button
              size="small"
              variant="outlined"
              startIcon={<Iconify icon={GlobalIcons.lockIcon} width={16} />}
              disabled={!v.canLock}
              loading={v.locking}
              onClick={() => v.setDecision('lock')}
            >
              Lock
            </Button>
          </span>
        </CustomTooltip>
      )}
      <Button
        size="small"
        variant="contained"
        startIcon={<Iconify icon={GlobalIcons.submit} width={16} />}
        disabled={!v.canSubmit}
        loading={v.saving && !!v.retryPayload?.submit}
        onClick={() => v.setDecision('submit')}
      >
        Submit
      </Button>
    </Stack>
  );
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: { xs: 'auto', md: 1 },
        minHeight: 0,
        minWidth: 0,
        gap: 1,
      }}
    >
      <CustomBreadcrumbs
        heading="Daily Attendance"
        description="Review students by academic scope and record their daily attendance."
        descriptionDisplay="tooltip"
        links={links}
      />
      {v.contextChanged && (
        <StudentFeedback
          notificationKey="STU-0645"
          presentation="inline"
          severity="warning"
          action={
            <Button color="inherit" disabled={v.busy} onClick={v.switchContext}>
              Switch context
            </Button>
          }
        >
          Save or discard your changes before switching the academic context.
        </StudentFeedback>
      )}
      {v.failure && (
        <StudentFeedback
          notificationKey="STU-0652"
          scopeKey={String(v.failure.attempt)}
          presentation="toast"
          severity="error"
          toastAction={
            <Button color="inherit" onClick={() => latestRefresh.current()} disabled={v.busy}>
              Review latest
            </Button>
          }
        >
          {v.failure.message}
        </StudentFeedback>
      )}
      {registerNotice && !(v.stale && v.failure) && (
        <StudentFeedback
          notificationKey="attendance-register-status"
          scopeKey={noticeScope}
          presentation="toast"
          severity={registerNoticeSeverity}
          toastAction={
            v.stale ? (
              <Button size="small" color="inherit" onClick={() => latestRefresh.current()}>
                Review latest
              </Button>
            ) : undefined
          }
        >
          {registerNotice}
        </StudentFeedback>
      )}
      {showBulkHint && (
        <StudentFeedback
          notificationKey="attendance-bulk-marking-unavailable"
          scopeKey={noticeScope}
          presentation="toast"
          severity="info"
        >
          No students are available for bulk marking.
        </StudentFeedback>
      )}
      <Card component="section" aria-label="Attendance controls" sx={{ p: 1, flexShrink: 0 }}>
        <Stack
          gap={1}
          direction={{ xs: 'column', md: 'row' }}
          flexWrap="wrap"
          alignItems={{ xs: 'stretch', md: 'center' }}
        >
          <ShakingTextField
            error={Boolean(v.dateError)}
            animateOnError={false}
            sx={{ width: { xs: 1, md: 170 }, flexShrink: 0 }}
          >
            <DatePicker
              label="Date"
              value={v.selection.date ? dayjs(v.selection.date) : null}
              format={formatStr.split.date}
              disabled={!v.context || v.busy}
              minDate={v.year?.startDate ? dayjs(v.year.startDate) : undefined}
              maxDate={
                v.schoolToday
                  ? dayjs(
                      v.year?.endDate && toDateOnly(v.year.endDate) < v.schoolToday
                        ? toDateOnly(v.year.endDate)
                        : v.schoolToday
                    )
                  : undefined
              }
              onChange={(value: Dayjs | null) => {
                if (value?.isValid()) v.changeSelection({ date: toDateOnly(value) });
              }}
              slotProps={{
                textField: {
                  size: 'small',
                  fullWidth: true,
                  ...(v.dateError && { error: true, helperText: v.dateError }),
                },
              }}
            />
          </ShakingTextField>
          <Box sx={{ flex: { md: '1 1 664px' }, minWidth: 0 }}>
            <StudentDirectoryFilterFields
              values={{
                board: v.selection.board,
                medium: v.selection.medium,
                class: v.selection.standard,
                division: v.selection.division,
              }}
              allowAllScope={false}
              options={v.options}
              isLoading={v.contextQuery.isLoading || (v.contextQuery.isFetching && !v.context)}
              disabled={!v.context || v.busy}
              onChange={(changes) =>
                v.changeSelection({
                  ...(changes.board !== undefined ? { board: changes.board } : {}),
                  ...(changes.medium !== undefined ? { medium: changes.medium } : {}),
                  ...(changes.class !== undefined ? { standard: changes.class } : {}),
                  ...(changes.division !== undefined ? { division: changes.division } : {}),
                })
              }
            />
          </Box>
          <Box role="group" aria-label="Attendance actions" sx={{ ml: 'auto' }}>
            {registerActions}
          </Box>
        </Stack>
        {v.reasonRequired && (
          <ShakingTextField
            error={!v.reasonValid}
            animateOnError={false}
            sx={{ mt: 1, width: { xs: 1, sm: '50%' } }}
          >
            <TextField
              size="small"
              fullWidth
              required
              error={!v.reasonValid}
              label="Correction reason"
              value={v.correctionReason}
              disabled={v.busy}
              onChange={(event) => v.changeReason(event.target.value)}
              slotProps={{ htmlInput: { maxLength: 2000 } }}
            />
          </ShakingTextField>
        )}
      </Card>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          // DESIGN.md permits a practical mobile minimum while the surrounding page scrolls.
          minHeight: { xs: 360, md: 0 },
          overflow: 'hidden',
        }}
      >
        <CustomizableTable
          tableId="student-daily-attendance-aligned"
          tableTitle="Daily attendance students"
          columns={columns}
          data={v.classRegister ? v.classTable.rows : v.tableRows}
          totalCount={
            v.classRegister
              ? v.classTable.total
              : v.validSelection && !v.blockingError
                ? v.workspaceQuery.currentData?.totalCount || 0
                : 0
          }
          isLoading={
            !!v.year &&
            !v.blockingError &&
            (v.initializing ||
              v.contextQuery.isLoading ||
              (v.contextQuery.isFetching && !v.context) ||
              (v.validSelection &&
                (v.activeQuery.isLoading ||
                  (v.activeQuery.isFetching && !v.activeQuery.currentData))))
          }
          isRefreshing={
            !!v.year &&
            (v.contextQuery.isFetching || (v.validSelection && v.activeQuery.isFetching))
          }
          errorContent={
            v.blockingError ? (
              <StudentFeedback
                notificationKey="STU-0654"
                presentation={v.denied ? 'inline' : 'toast'}
                severity={v.denied ? 'warning' : 'error'}
                toastAction={
                  !v.denied ? (
                    <Button
                      color="inherit"
                      onClick={() => {
                        if (v.contextQuery.isError) v.contextQuery.refetch();
                        else v.refresh();
                      }}
                    >
                      Retry
                    </Button>
                  ) : undefined
                }
              >
                {v.denied
                  ? 'You do not have access to this attendance scope.'
                  : `Attendance could not be loaded. ${v.loadError}`}
              </StudentFeedback>
            ) : v.dateError ? (
              <Box aria-hidden />
            ) : undefined
          }
          isSearch
          isPagination
          isFilter={false}
          showColumns
          showExport
          showFullScreen
          exportScope="all"
          onExport={v.exportAttendance}
          exportDisabled={
            !v.validSelection ||
            v.busy ||
            v.initializing ||
            v.stale ||
            v.activeQuery.isFetching ||
            (v.classRegister ? !v.classTable.total : !v.workspaceQuery.currentData?.totalCount)
          }
          serverSidePagination
          serverSideSearch
          serverSideSort
          serverSideSortMode="single"
          page={v.tableQuery.page}
          rowsPerPage={v.tableQuery.rowsPerPage}
          rowsPerPageOptions={[10, 25, 50, 100]}
          searchTerm={v.tableQuery.searchTerm}
          sorts={
            v.classRegister
              ? v.tableQuery.sorts
              : v.tableQuery.sorts.filter((sort) => sort.column !== 'rollNo')
          }
          onServerPagination={(page, size) =>
            v.updateUrl({ page: Math.max(0, page - 1), pageSize: size, size: undefined })
          }
          onServerSearch={(search) => {
            if (search !== v.tableQuery.searchTerm)
              v.updateUrl({ search: search || undefined, page: 0 });
          }}
          onServerSort={(_column, sorts) =>
            v.updateUrl({
              sort: sorts[0] ? `${sorts[0].column} ${sorts[0].direction}` : undefined,
              sorts: undefined,
              page: 0,
            })
          }
          searchFieldProps={{
            placeholder: 'Name, roll no. or GR no.',
            inputProps: { 'aria-label': 'Search daily attendance', maxLength: 150 },
            title: 'Search by student name, roll number or GR number',
          }}
          toolbarFilters={
            v.stale ? (
              <CustomTooltip title="Refresh attendance register">
                <span>
                  <IconButton
                    size="small"
                    aria-label="Refresh attendance register"
                    disabled={v.busy}
                    onClick={v.refresh}
                  >
                    <Iconify icon="mdi:refresh" width={18} />
                  </IconButton>
                </span>
              </CustomTooltip>
            ) : undefined
          }
          wrapperProps={{ sx: { height: 1, minHeight: 0 } }}
          tableContainerProps={{ sx: { height: 1 }, 'aria-label': 'Daily attendance students' }}
          noDataText={
            <Stack alignItems="center" spacing={1}>
              <Typography variant="body2">{v.emptyMessage}</Typography>
              {v.hasFilters && (
                <Button
                  variant="outlined"
                  color="inherit"
                  onClick={v.clearFilters}
                  disabled={v.busy}
                >
                  Clear filters
                </Button>
              )}
              {v.tableQuery.page > 0 && (
                <Button variant="outlined" color="inherit" onClick={() => v.updateUrl({ page: 0 })}>
                  First page
                </Button>
              )}
            </Stack>
          }
        />
      </Box>
      {correction && (
        <AttendanceCorrectionDialog {...correction} onClose={() => setCorrection(null)} />
      )}
      <ConfirmDialog
        open={v.decision !== null}
        icon="info"
        title={v.decision === 'lock' ? 'Lock Attendance?' : 'Submit Attendance?'}
        disableBackdropClick
        disableCancel={v.busy}
        disableEscapeKeyDown={v.busy}
        onClose={() => {
          if (!v.busy) v.setDecision(null);
        }}
        content={
          <Typography variant="body2">
            {v.decision === 'lock'
              ? `Lock the submitted register for ${formatDateOnly(v.selection.date, formatStr.split.date)}? Further changes follow the school's correction policy.`
              : `Submit attendance for ${formatDateOnly(v.selection.date, formatStr.split.date)}? All ${v.counts.expected} expected students in this class have been marked.`}
          </Typography>
        }
        action={
          <Button
            variant="contained"
            loading={v.busy}
            disabled={v.busy || !(v.decision === 'lock' ? v.canLock : v.canSubmit)}
            onClick={() => (v.decision === 'lock' ? v.lockSubmitted() : v.save(true))}
          >
            {v.decision === 'lock' ? 'Lock' : 'Submit'}
          </Button>
        }
      />
      {v.confirmation}
    </Box>
  );
}

export default function TakeAttendanceScreen() {
  const params = useSearchParams();
  const currentYear = useSelector((state: RootState) => state.globalState.currentYear);
  const requestedYear = params.get('year');
  const [linkedYear, setLinkedYear] = useState<AcademicYear | undefined>(() =>
    currentYear?.id === requestedYear ? currentYear : undefined
  );
  const cachedYear = linkedYear?.id === requestedYear ? linkedYear : undefined;
  const globalYear = currentYear?.id === requestedYear ? currentYear : undefined;
  const resolveYear = Boolean(requestedYear && !cachedYear && !globalYear);
  const year = useGetYearByIdQuery(requestedYear || '', { skip: !resolveYear });
  const effectiveYear =
    cachedYear ||
    globalYear ||
    (!year.isError && year.currentData?.id === requestedYear
      ? (year.currentData as AcademicYear)
      : undefined);
  useEffect(() => {
    if (effectiveYear && effectiveYear.id !== linkedYear?.id) setLinkedYear(effectiveYear);
  }, [effectiveYear, linkedYear?.id]);
  if (requestedYear && !effectiveYear) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <CustomBreadcrumbs
          heading="Daily Attendance"
          description="Review students and record daily attendance."
          links={links}
        />
        {year.isError ? (
          <StudentFeedback
            notificationKey="STU-0657"
            presentation="toast"
            severity="error"
            toastAction={<Button onClick={() => year.refetch()}>Retry</Button>}
          >
            The academic year for this register could not be loaded.
          </StudentFeedback>
        ) : (
          <AttendanceLoadingSkeleton label="Loading register academic year" />
        )}
      </Box>
    );
  }
  return (
    <DailyAttendanceWorkspace academicYearOverride={requestedYear ? effectiveYear : undefined} />
  );
}
