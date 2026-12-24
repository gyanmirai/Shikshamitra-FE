'use client';

import dayjs from 'dayjs';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { RestartAlt } from '@mui/icons-material';
import { Iconify } from 'src/components/iconify';
import { DatePicker } from '@mui/x-date-pickers';
import { hrPaths } from 'src/constants/hr-menus';
import CustomSelect from 'src/components/custom-select';
import CustomTooltip from 'src/components/custom-tooltip';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import CustomizableTable from 'src/components/customizabaleTable';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { Box, Stack, Button, TextField, Typography } from '@mui/material';

import { useManualAttendanceDay } from './use-manual-attendance-day';
import { HrSubstitutionDrawer } from './substitution/HrSubstitutionDrawer';
import { rowProps, useManualAttendanceColumns } from './use-manual-attendance-columns';

type AttendanceDay = ReturnType<typeof useManualAttendanceDay>;

function lockHint({ dayReady, isFutureDate, isLocked, isHoliday, holidayReason }: AttendanceDay) {
  if (!dayReady) return 'Wait for attendance to finish loading';
  if (isFutureDate && !isLocked) return 'Future dates cannot be locked';
  if (isHoliday) return holidayReason || 'Holiday dates cannot be locked';
  return isLocked ? 'Attendance is locked. Click to unlock' : 'Click to lock attendance';
}

function AttendanceLockDialog({ day }: { day: AttendanceDay }) {
  const {
    canLock,
    lockConfirmDialog,
    isLocked,
    isLocking,
    isUnlocking,
    lockDisabled,
    handleLockToggle,
  } = day;
  return (
    <ConfirmDialog
      open={canLock && lockConfirmDialog.value}
      onClose={() => lockConfirmDialog.onFalse()}
      title={isLocked ? 'Unlock Attendance' : 'Lock Attendance'}
      content={
        <>
          Are you sure you want to {isLocked ? 'unlock' : 'lock'} the attendance?
          <br />
          <strong>
            {isLocked
              ? 'Unlocking will allow further modifications.'
              : 'Locking will prevent any further modifications.'}
          </strong>
        </>
      }
      action={
        <Button
          variant="contained"
          color={isLocked ? 'error' : 'primary'}
          size="small"
          loading={isLocking || isUnlocking}
          disabled={lockDisabled}
          onClick={handleLockToggle}
        >
          Yes, {isLocked ? 'Unlock' : 'Lock'}
        </Button>
      }
    />
  );
}

const ManualAttendanceScreen = () => {
  const day = useManualAttendanceDay();
  const columns = useManualAttendanceColumns(day);
  const {
    employeeData,
    date,
    isLocked,
    isHoliday,
    holidayReason,
    isFutureDate,
    isOutsideAcademicYear,
    canMutateCurrentDay,
    isDirty,
    isUpdating,
    substitution,
    currentYear,
    handleDateChange,
    draftFilters,
    setDraftFilters,
    setQuery,
    query,
    canMark,
    canLock,
    isLocking,
    isUnlocking,
    isFetching,
    resetConfirmDialog,
    lockConfirmDialog,
    discardConfirmDialog,
    lockDisabled,
    handleSave,
    exportTable,
    isLoading,
    isError,
    dayAttendanceData,
    tableError,
    refetchDayAttendance,
    operationalTableProps,
    resetDay,
    discardChanges,
    cancelDiscard,
    resetCriteria,
  } = day;
  return (
    <Box
      sx={{
        height: 1,
        minHeight: 0,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <CustomBreadcrumbs
        heading="Mark Attendance"
        links={[
          { name: 'Attendance Management', href: hrPaths.attendance.dashboard },
          { name: 'Mark Attendance' },
        ]}
        description="Choose a date and mark each staff member. Bulk actions apply to this page and skip your own row."
      />

      <Box
        role="region"
        aria-label="Attendance filters and actions"
        sx={{
          p: 1,
          borderRadius: 1,
          bgcolor: 'background.paper',
          boxShadow: 'var(--shadows-3)',
          mb: 1,
          flexShrink: 0,
        }}
      >
        <Stack
          direction={{ xs: 'column', lg: 'row' }}
          spacing={1}
          alignItems={{ xs: 'stretch', lg: 'center' }}
          justifyContent="space-between"
        >
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1}
            useFlexGap
            flexWrap="wrap"
            alignItems={{ xs: 'stretch', sm: 'center' }}
            sx={{ flex: 1, minWidth: 0 }}
          >
            <DatePicker
              label="Date"
              disabled={isUpdating || isLocking || isUnlocking || substitution.opening}
              value={date}
              onChange={handleDateChange}
              format="DD-MM-YYYY"
              minDate={dayjs(currentYear?.startDate)}
              maxDate={
                dayjs(currentYear?.endDate).isBefore(dayjs(), 'day')
                  ? dayjs(currentYear?.endDate)
                  : dayjs()
              }
              slotProps={{
                textField: {
                  size: 'small',
                  fullWidth: true,
                  sx: { width: { xs: 1, sm: 200 } },
                  helperText: isOutsideAcademicYear
                    ? 'Date must be within current academic year'
                    : undefined,
                },
              }}
            />

            <CustomSelect
              label="Staff group"
              value={draftFilters.group}
              disabled={isDirty || isFetching}
              options={[
                { id: 'all', name: 'All groups' },
                { id: 'true', name: 'Teaching' },
                { id: 'false', name: 'Non Teaching' },
              ]}
              valueKey="id"
              labelKey="name"
              onChange={(value) =>
                setDraftFilters((current) => ({
                  ...current,
                  group: String(value),
                }))
              }
              formControlProps={{
                sx: { width: { xs: 1, sm: 180 }, flexShrink: 0 },
              }}
            />
            <TextField
              fullWidth
              size="small"
              label="Department contains"
              value={draftFilters.department}
              disabled={isDirty || isFetching}
              onChange={(event) =>
                setDraftFilters((current) => ({
                  ...current,
                  department: event.target.value,
                }))
              }
              sx={{ width: { xs: 1, sm: 220 } }}
            />
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
              <Button
                size="small"
                variant="outlined"
                disabled={isDirty || isFetching}
                onClick={() =>
                  setQuery((current) => ({
                    ...current,
                    skipCount: 0,
                    department: draftFilters.department.trim(),
                    isTeaching:
                      draftFilters.group === 'all' ? undefined : draftFilters.group === 'true',
                  }))
                }
              >
                Apply filters
              </Button>
              <Button
                size="small"
                disabled={isDirty || isFetching}
                onClick={() => {
                  setDraftFilters({ group: 'all', department: '' });
                  resetCriteria();
                  setQuery((current) => ({
                    ...current,
                    skipCount: 0,
                    department: '',
                    search: '',
                    isTeaching: undefined,
                  }));
                }}
              >
                Clear filters
              </Button>
            </Stack>
          </Stack>
          <Stack
            direction="row"
            spacing={1}
            justifyContent="flex-end"
            alignItems="center"
            useFlexGap
            flexWrap="wrap"
            sx={{ flexShrink: 0 }}
          >
            {isHoliday && <Label color="default">{holidayReason || 'Holiday'}</Label>}

            {canMark && !isLocked && !isHoliday && !isFutureDate && !isOutsideAcademicYear && (
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<RestartAlt sx={{ fontSize: '16px' }} />}
                disabled={!canMutateCurrentDay || employeeData.length === 0 || !isDirty}
                onClick={() => resetConfirmDialog.onTrue()}
              >
                Reset
              </Button>
            )}

            {canLock && (
              <CustomTooltip title={lockHint(day)} arrow placement="top">
                <span>
                  <Button
                    size="small"
                    variant={isLocked ? 'contained' : 'outlined'}
                    color={isLocked ? 'error' : 'inherit'}
                    startIcon={
                      <Iconify
                        icon={isLocked ? 'eva:lock-fill' : 'eva:unlock-fill'}
                        sx={{ fontSize: '16px' }}
                      />
                    }
                    onClick={() => lockConfirmDialog.onTrue()}
                    disabled={lockDisabled}
                  >
                    {isLocked ? 'Locked' : 'Lock'}
                  </Button>
                </span>
              </CustomTooltip>
            )}
            {canMark && !isLocked && (
              <Button
                size="small"
                variant="contained"
                loading={isUpdating}
                startIcon={<Iconify icon={GlobalIcons.submit} sx={{ fontSize: '16px' }} />}
                onClick={handleSave}
                disabled={
                  isHoliday ||
                  !canMutateCurrentDay ||
                  isFutureDate ||
                  isOutsideAcademicYear ||
                  employeeData.length === 0 ||
                  day.missingSelfEditReason ||
                  !isDirty
                }
              >
                Save
              </Button>
            )}
          </Stack>
        </Stack>
      </Box>

      {day.needsSelfEditReason && (
        <TextField
          required
          fullWidth
          size="small"
          label="Reason for changing your own attendance"
          value={day.selfEditReason}
          disabled={isUpdating}
          onChange={(event) => day.setSelfEditReason(event.target.value)}
          slotProps={{ htmlInput: { maxLength: 256 } }}
          helperText="This reason will be recorded in the attendance audit history."
          sx={{ mb: 1 }}
        />
      )}
      {query.department || query.isTeaching !== undefined ? (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          Applied filters:{' '}
          {query.isTeaching === undefined
            ? 'All groups'
            : query.isTeaching
              ? 'Teaching'
              : 'Non Teaching'}
          {query.department ? ` · Department contains ${query.department}` : ''}
        </Typography>
      ) : null}
      <CustomizableTable
        showColumns
        showExport
        showFullScreen
        exportScope="all"
        tableTitle="Daily attendance"
        tableId="hr-manual-attendance"
        onExport={exportTable}
        exportDisabled={isDirty}
        paginationDisabled={isDirty}
        isSearch={!isDirty}
        serverSideSearch
        searchTerm={query.search}
        onServerSearch={(search) => {
          if (!isDirty) setQuery((prev) => ({ ...prev, search, skipCount: 0 }));
        }}
        page={Math.floor(query.skipCount / query.maxResultCount)}
        rowsPerPage={query.maxResultCount}
        serverSidePagination
        isLoading={substitution.opening || ((isLoading || isFetching) && !dayAttendanceData)}
        isRefreshing={Boolean(dayAttendanceData) && isFetching}
        columns={columns}
        error={tableError}
        onRetry={refetchDayAttendance}
        noDataText={
          query.search ||
          query.department ||
          query.isTeaching !== undefined ||
          operationalTableProps.filters?.length
            ? 'No staff match the current filters'
            : 'No staff found for the selected date'
        }
        data={isError ? [] : employeeData}
        rowProps={rowProps}
        serverSide
        totalCount={isError ? 0 : dayAttendanceData?.totalCount || 0}
        onServerPagination={(page, rowsPerPage) => {
          if (isDirty) return;
          setQuery((prev) => ({
            ...prev,
            skipCount: (page - 1) * rowsPerPage,
            maxResultCount: rowsPerPage,
          }));
        }}
        {...operationalTableProps}
      />

      {substitution.selected && (
        <HrSubstitutionDrawer
          key={`${substitution.selected.employee.id}:${substitution.selected.date}`}
          employee={substitution.selected.employee}
          date={substitution.selected.date}
          onClose={substitution.close}
        />
      )}

      <AttendanceLockDialog day={day} />

      <ConfirmDialog
        open={resetConfirmDialog.value}
        onClose={() => resetConfirmDialog.onFalse()}
        title="Reset Attendance"
        content={
          <>
            Are you sure you want to reset all attendance?
            <br />
            <strong>
              All unsaved changes will be restored to the last loaded attendance state.
            </strong>
          </>
        }
        action={
          <Button
            variant="contained"
            size="small"
            disabled={!canMutateCurrentDay}
            onClick={resetDay}
          >
            Yes, Reset
          </Button>
        }
      />

      <ConfirmDialog
        open={discardConfirmDialog.value}
        onClose={cancelDiscard}
        title="Unsaved Changes"
        content={
          <>
            You have unsaved changes in the attendance table.
            <br />
            <strong>
              Changing the date will discard all your current changes. Do you want to continue?
            </strong>
          </>
        }
        action={
          <Button variant="contained" color="error" size="small" onClick={discardChanges}>
            Yes, Discard Changes
          </Button>
        }
      />
    </Box>
  );
};

export default ManualAttendanceScreen;
