'use client';

import type { Dayjs } from 'dayjs';
import type { RootState } from 'src/redux/store';
import type { IColumn } from 'src/components/customizabaleTable/types';

import dayjs from 'dayjs';
import { varAlpha } from 'src/theme/styles';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { RestartAlt } from '@mui/icons-material';
import { Iconify } from 'src/components/iconify';
import { useSearchParams } from 'next/navigation';
import { useBoolean } from 'src/hooks/use-boolean';
import { useSelector, useDispatch } from 'react-redux';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import { useHrTableQuery } from 'src/screens/hr/hooks/use-hr-table-query';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';
import React, { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { DatePicker, TimePicker, renderTimeViewClock } from '@mui/x-date-pickers';
import { indiaToday } from 'src/screens/hr/hr-dashboard/operational-dashboard-state';
import { Box, Stack, Button, TextField, Typography, IconButton } from '@mui/material';
import {
  useGetDayAttendanceQuery,
  useLockDayAttendanceMutation,
  useUnlockDayAttendanceMutation,
} from 'src/redux/hr/attendanceApi';
import {
  toAttendanceTableTimeValue,
  restoreManualAttendanceRows,
  getDirtyManualAttendanceRows,
  canMutateManualAttendanceDay,
  applyManualAttendanceRowStatus,
  applyManualAttendanceBulkStatus,
  getTimeBasedAttendanceTimeIssues,
  normalizeManualAttendanceRowsForSave,
  isManualAttendanceBulkStatusDisabled,
  mapManualAttendanceDayResponseToRows,
  MANUAL_ATTENDANCE_UI_STATUS as STATUS,
} from 'src/screens/hr/attendance/manual-attendance/status-mapper';

import { useAttendanceDaySave } from './use-attendance-day-save';
import { useHrSubstitution } from './substitution/use-hr-substitution';
import { HrSubstitutionAction } from './substitution/HrSubstitutionAction';
import { HrSubstitutionDrawer } from './substitution/HrSubstitutionDrawer';
import {
  AttendanceStatusHeader,
  AttendanceStatusButtons,
  type AttendanceStatusRow,
} from './attendance-status-controls';

// ---------------------------------------------------------------------------
// Status constants (mirroring AttendanceStatus enum from student module)
// ---------------------------------------------------------------------------
type AttendanceStatusType = (typeof STATUS)[keyof typeof STATUS];

// ---------------------------------------------------------------------------
// Editing cell type for inline time editing
// ---------------------------------------------------------------------------
type EditingCell = {
  rowId: string;
  field: 'timeIn' | 'timeOut';
  value: Dayjs | null;
} | null;

const attendanceCacheFreshnessSeconds = 30;

const toAttendanceDateParam = (value: Dayjs | null) => (value ? value.format('YYYY-MM-DD') : '');

const ManualAttendanceScreen = () => {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const permission = hrPermissions.attendance.markAttendance;
  const canMark = hasGrantedPermission(permissions, `${permission}.Add`);
  const canLock = hasGrantedPermission(permissions, `${permission}.Delete`);
  const today = indiaToday();
  const dashboardParams = useSearchParams();
  const [date, setDate] = useState<Dayjs | null>(() => {
    const requestedDate = dashboardParams.get('date');
    return requestedDate &&
      dayjs(requestedDate).isValid() &&
      dayjs(requestedDate).format('YYYY-MM-DD') === requestedDate
      ? dayjs(requestedDate)
      : dayjs(today);
  });
  const [employeeData, setEmployeeData] = useState<any[]>([]);
  const [isLocked, setIsLocked] = useState(false);
  const [editingCell, setEditingCell] = useState<EditingCell>(null);

  // Track original data to detect unsaved changes
  const originalDataRef = useRef<any[]>([]);
  const hasMountedRef = useRef(false);
  const previousAcademicYearRangeRef = useRef<string | null>(null);
  const [pendingDate, setPendingDate] = useState<Dayjs | null>(null);

  const resetConfirmDialog = useBoolean();
  const lockConfirmDialog = useBoolean();
  const discardConfirmDialog = useBoolean();

  const { currentYear } = useSelector((state: RootState) => state.globalState);

  const { saveDay, isUpdating } = useAttendanceDaySave();

  const [lockDayAttendance, { isLoading: isLocking }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useLockDayAttendanceMutation,
  });
  const [unlockDayAttendance, { isLoading: isUnlocking }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUnlockDayAttendanceMutation,
  });

  const [draftFilters, setDraftFilters] = useState({
    group: 'all',
    department: '',
  });
  const [query, setQuery] = useState({
    skipCount: 0,
    maxResultCount: 25,
    search: '',
    department: '',
    isTeaching: undefined as boolean | undefined,
  });

  const changedRows = useMemo(
    () => getDirtyManualAttendanceRows(employeeData, originalDataRef.current),
    [employeeData]
  );
  const isDirty = changedRows.length > 0;

  const exportTable = useHrTableExport('hr-manual-attendance', {
    attendanceDate: toAttendanceDateParam(date),
    search: query.search,
    department: query.department,
    isTeaching: query.isTeaching,
  });

  const {
    currentData: dayAttendanceData,
    isLoading,
    isFetching,
    isError,
    error: tableError,
    refetch: refetchDayAttendance,
    tableProps: operationalTableProps,
    resetCriteria,
  } = useHrTableQuery(
    {
      table: 'hr-manual-attendance',
      query: {
        attendanceDate: toAttendanceDateParam(date),
        search: query.search,
        department: query.department,
        isTeaching: query.isTeaching,
      },
      page: Math.floor(query.skipCount / query.maxResultCount),
      size: query.maxResultCount,
      resetPage: () => setQuery((current) => ({ ...current, skipCount: 0 })),
      skip: !date,
      locked: isDirty,
      freshnessSeconds: attendanceCacheFreshnessSeconds,
    },
    useQueryAndMutation({
      type: 'query',
      currentQueryAndMutation: useGetDayAttendanceQuery,
      params: {
        attendanceDate: toAttendanceDateParam(date),
        search: query.search,
        department: query.department,
        isTeaching: query.isTeaching,
        skipCount: query.skipCount,
        maxResultCount: query.maxResultCount,
      },
      options: {
        skip: !date,
        refetchOnMountOrArgChange: attendanceCacheFreshnessSeconds,
      },
      popupConfig: { error: false },
    })
  );

  const dayReady = canMutateManualAttendanceDay({
    hasDate: Boolean(date),
    hasCurrentData: dayAttendanceData !== undefined,
    isLoading: isLoading || isUpdating || isLocking || isUnlocking,
    isFetching,
    isError,
  });
  const canMutateCurrentDay = canMark && dayReady;
  const isHoliday = Boolean(dayAttendanceData?.isHoliday);
  const holidayReason =
    dayAttendanceData?.holidayReason ||
    (dayAttendanceData?.holidayName ? `Holiday: ${dayAttendanceData.holidayName}` : null);
  const isFutureDate = toAttendanceDateParam(date) > today;
  const academicYearStart = currentYear?.startDate ? dayjs(currentYear.startDate) : null;
  const academicYearEnd = currentYear?.endDate ? dayjs(currentYear.endDate) : null;
  const isDateOutsideAcademicYear = useCallback(
    (selectedDate: Dayjs | null) =>
      Boolean(
        selectedDate &&
        academicYearStart &&
        academicYearEnd &&
        (dayjs(selectedDate).isBefore(academicYearStart, 'day') ||
          dayjs(selectedDate).isAfter(academicYearEnd, 'day'))
      ),
    [academicYearStart, academicYearEnd]
  );
  const isOutsideAcademicYear = Boolean(date && isDateOutsideAcademicYear(date));

  useEffect(() => {
    const currentAcademicYearRange =
      academicYearStart && academicYearEnd
        ? `${academicYearStart.format('YYYY-MM-DD')}_${academicYearEnd.format('YYYY-MM-DD')}`
        : null;

    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      previousAcademicYearRangeRef.current = currentAcademicYearRange;
      return;
    }

    const hasAcademicYearChanged =
      previousAcademicYearRangeRef.current !== currentAcademicYearRange;
    previousAcademicYearRangeRef.current = currentAcademicYearRange;

    if (hasAcademicYearChanged && isOutsideAcademicYear && academicYearStart && academicYearEnd) {
      shikshaMitraToast.warning({
        message: `Selected date must be within current academic year (${academicYearStart.format('DD-MM-YYYY')} to ${academicYearEnd.format('DD-MM-YYYY')}).`,
      });
    }
  }, [academicYearStart, academicYearEnd, isOutsideAcademicYear]);

  const clearDaySpecificState = useCallback(() => {
    setEmployeeData([]);
    originalDataRef.current = [];
    setEditingCell(null);
    setIsLocked(false);
  }, []);

  const syncRowsFromDayResponse = useCallback(
    (dayResponse: typeof dayAttendanceData | null | undefined) => {
      const mapped = mapManualAttendanceDayResponseToRows(dayResponse);
      setEmployeeData(mapped);
      originalDataRef.current = mapped;
      setIsLocked(Boolean(dayResponse?.isDayLocked));
    },
    []
  );

  useEffect(() => {
    if (isError || dayAttendanceData === undefined) {
      clearDaySpecificState();
      return;
    }

    syncRowsFromDayResponse(dayAttendanceData);
  }, [clearDaySpecificState, dayAttendanceData, isError, syncRowsFromDayResponse]);

  // Sync isDirty with global Redux confirmPopup state for route-change guard
  const dispatch = useDispatch();
  useEffect(() => {
    dispatch(setIsChanges(isDirty));
    return () => {
      dispatch(setIsChanges(false));
    };
  }, [isDirty, dispatch]);

  // Handle date change — intercept if dirty
  const handleDateChange = useCallback(
    (val: Dayjs | null) => {
      if (toAttendanceDateParam(val) === toAttendanceDateParam(date)) return;
      if (isDirty) {
        setPendingDate(val);
        discardConfirmDialog.onTrue();
      } else {
        clearDaySpecificState();
        setDate(val);
        setQuery((current) => ({ ...current, skipCount: 0 }));
        if (isDateOutsideAcademicYear(val) && academicYearStart && academicYearEnd) {
          shikshaMitraToast.warning({
            message: `Selected date must be within current academic year (${academicYearStart.format('DD-MM-YYYY')} to ${academicYearEnd.format('DD-MM-YYYY')}).`,
          });
        }
      }
    },
    [
      academicYearEnd,
      academicYearStart,
      clearDaySpecificState,
      date,
      discardConfirmDialog,
      isDateOutsideAcademicYear,
      isDirty,
    ]
  );

  // -------------------------------------------------------------------------
  // Helpers to update a single row's status
  // -------------------------------------------------------------------------
  const updateRow = React.useCallback((id: string, patch: any) => {
    setEmployeeData((prev) =>
      prev.map((emp) =>
        emp.id === id && !emp.isApprovedLeave && emp.status !== STATUS.OnLeave
          ? { ...emp, ...patch }
          : emp
      )
    );
  }, []);

  const setRowStatus = (id: string, status: AttendanceStatusType) => {
    if (!canMutateCurrentDay || isLocked || isHoliday || isFutureDate || isOutsideAcademicYear) {
      return;
    }
    setEmployeeData((prev) =>
      prev.map((emp) => (emp.id === id ? applyManualAttendanceRowStatus(emp, status) : emp))
    );
  };

  const setAllStatus = (status: AttendanceStatusType) => {
    if (!canMutateCurrentDay || isLocked || isHoliday || isFutureDate || isOutsideAcademicYear) {
      return;
    }
    setEmployeeData((prev) => applyManualAttendanceBulkStatus(prev, status));
  };

  const isBulkStatusDisabled = useCallback(
    (status: AttendanceStatusType) =>
      isManualAttendanceBulkStatusDisabled(employeeData, status, {
        isLocked: isLocked || !canMutateCurrentDay,
        isHoliday,
        isFutureDate,
        isOutsideAcademicYear,
      }),
    [canMutateCurrentDay, employeeData, isFutureDate, isHoliday, isLocked, isOutsideAcademicYear]
  );

  const showTimeColumns = useMemo(
    () => employeeData.some((emp) => emp.captureMode !== 'manual_status'),
    [employeeData]
  );

  const dirtyRows = useMemo(() => normalizeManualAttendanceRowsForSave(changedRows), [changedRows]);
  const timeIssuesByStaff = useMemo(
    () =>
      new Map(getTimeBasedAttendanceTimeIssues(dirtyRows).map((issue) => [issue.row.id, issue])),
    [dirtyRows]
  );

  // -------------------------------------------------------------------------
  // Save handler
  // -------------------------------------------------------------------------
  const handleSave = async (): Promise<boolean> => {
    if (!canMutateCurrentDay || !date) {
      shikshaMitraToast.warning({
        message: 'Wait for attendance to finish loading for the selected date.',
      });
      return false;
    }

    if (isOutsideAcademicYear && academicYearStart && academicYearEnd) {
      shikshaMitraToast.error({
        message: `Attendance can only be marked between ${academicYearStart.format('DD-MM-YYYY')} and ${academicYearEnd.format('DD-MM-YYYY')}.`,
      });
      return false;
    }

    if (isFutureDate) {
      shikshaMitraToast.error({
        message: 'Future date attendance cannot be saved.',
      });
      return false;
    }

    if (isHoliday) {
      shikshaMitraToast.error({
        message: holidayReason || 'Attendance cannot be marked on a holiday.',
      });
      return false;
    }

    if (timeIssuesByStaff.size > 0) {
      const hasShiftIssue = Array.from(timeIssuesByStaff.values()).some(
        (issue) => issue.missingShiftTime || issue.invalidShiftTime
      );
      shikshaMitraToast.error({
        message: hasShiftIssue
          ? 'Check the Errors column for staff with a missing or invalid shift on this date.'
          : 'In-Time and Out-Time are required for Present or Half Day time-based attendance. Please enter both times.',
      });
      return false;
    }

    return saveDay({
      date,
      rows: dirtyRows,
      reload: () => refetchDayAttendance().unwrap(),
      apply: syncRowsFromDayResponse,
    });
  };

  const lockDisabled = !dayReady || isHoliday || (!isLocked && isFutureDate);
  const handleLockToggle = async () => {
    if (!canLock || (!isLocked && isFutureDate)) return;
    if (!dayReady) {
      shikshaMitraToast.warning({
        message: 'Wait for attendance to finish loading for the selected date.',
      });
      return;
    }

    if (isHoliday) {
      shikshaMitraToast.error({
        message: holidayReason || 'Holiday dates cannot be locked for attendance.',
      });
      return;
    }

    try {
      const payload = { attendanceDate: toAttendanceDateParam(date) };
      if (isLocked) {
        await unlockDayAttendance(payload).unwrap();
      } else {
        if (isDirty) {
          const saved = await handleSave();
          if (!saved) {
            lockConfirmDialog.onFalse();
            return;
          }
        }
        await lockDayAttendance(payload).unwrap();
      }
      shikshaMitraToast.success({
        message: isLocked ? 'Attendance unlocked successfully' : 'Attendance locked successfully',
      });
      lockConfirmDialog.onFalse();
    } catch (error) {
      console.error('Error toggling attendance lock:', error);
      shikshaMitraToast.error({
        message: isLocked ? 'Failed to unlock attendance.' : 'Failed to lock attendance.',
      });
    }
  };

  // -------------------------------------------------------------------------
  // Columns
  // -------------------------------------------------------------------------
  const substitution = useHrSubstitution(date, isDirty, handleSave);

  // Memoization Justification: keep column definitions stable for the attendance table
  // while unrelated dialogs change; renderers depend on the current row/editing state.
  const columns: IColumn[] = useMemo(
    () => [
      {
        id: 'fullName',
        label: 'Name',
        minWidth: '12vw',
        align: 'left',
        sticky: true,
        render(value: any, row: any) {
          return (
            <Box display="flex" alignItems="center" gap={1}>
              {value} ({row.employeeCode})
            </Box>
          );
        },
      },
      {
        id: 'attendanceDate',
        label: 'Date',
        align: 'left',
        filterType: 'date',
        minWidth: '8vw',
        render: () => date?.format('DD/MM/YYYY'),
      },
      ...(showTimeColumns
        ? (['timeIn', 'timeOut'] as const).map((field) => ({
            id: field,
            label: field === 'timeIn' ? 'In-Time' : 'Out-Time',
            align: 'left' as const,
            minWidth: '140px',
            isSort: false,
            isFilter: false,
            render: (value: string, row: any) => {
              if (row.captureMode === 'manual_status') {
                return <Typography variant="body2">-</Typography>;
              }

              const displayTime = toAttendanceTableTimeValue(value);
              const isEditing = editingCell?.rowId === row.id && editingCell?.field === field;
              if (isEditing) {
                return (
                  <Stack direction="row" spacing={0.5} alignItems="center">
                    <TimePicker
                      value={editingCell.value}
                      disabled={!canMutateCurrentDay}
                      onChange={(newVal) =>
                        setEditingCell((prev) => prev && { ...prev, value: newVal })
                      }
                      format="HH:mm"
                      ampm={false}
                      slotProps={{
                        textField: {
                          size: 'small',
                          autoFocus: true,
                          inputProps: {
                            'data-testid': `manual-attendance-${row.id}-${field}-input`,
                          },
                          sx: {
                            width: '120px',
                            '& input': { fontSize: '0.8rem', p: '4px 6px' },
                          },
                        },
                      }}
                      viewRenderers={{
                        hours: renderTimeViewClock,
                        minutes: renderTimeViewClock,
                        seconds: renderTimeViewClock,
                      }}
                    />
                    <CustomTooltip title="Save" arrow placement="top">
                      <IconButton
                        size="small"
                        color="primary"
                        aria-label={`Save ${field === 'timeIn' ? 'In-Time' : 'Out-Time'} for ${
                          row.employeeCode || row.fullName || row.id
                        }`}
                        data-testid={`manual-attendance-${row.id}-${field}-save`}
                        disabled={!canMutateCurrentDay}
                        onClick={() => {
                          if (!canMutateCurrentDay) return;
                          const formatted = editingCell.value?.isValid()
                            ? editingCell.value.format('HH:mm')
                            : null;
                          updateRow(row.id, { [field]: formatted });
                          setEditingCell(null);
                        }}
                        sx={{ p: 0.4 }}
                      >
                        <Iconify icon="eva:checkmark-fill" width={16} />
                      </IconButton>
                    </CustomTooltip>
                    <CustomTooltip title="Cancel" arrow placement="top">
                      <IconButton
                        size="small"
                        aria-label={`Cancel ${
                          field === 'timeIn' ? 'In-Time' : 'Out-Time'
                        } edit for ${row.employeeCode || row.fullName || row.id}`}
                        data-testid={`manual-attendance-${row.id}-${field}-cancel`}
                        onClick={() => setEditingCell(null)}
                        sx={{ p: 0.4 }}
                      >
                        <Iconify icon="eva:close-fill" width={16} />
                      </IconButton>
                    </CustomTooltip>
                  </Stack>
                );
              }
              return (
                <Stack
                  direction="row"
                  spacing={0.5}
                  alignItems="center"
                  sx={{
                    '& .edit-btn': { opacity: 0, transition: 'opacity 0.15s' },
                    '&:hover .edit-btn': { opacity: 1 },
                  }}
                >
                  <Typography variant="body2">{displayTime || '\u2014'}</Typography>
                  {canMutateCurrentDay &&
                    !isLocked &&
                    !isHoliday &&
                    !isFutureDate &&
                    !isOutsideAcademicYear &&
                    !row.isApprovedLeave &&
                    row.status !== STATUS.OnLeave && (
                      <CustomTooltip
                        title={`Edit ${field === 'timeIn' ? 'In-Time' : 'Out-Time'}`}
                        arrow
                        placement="top"
                      >
                        <IconButton
                          className="edit-btn"
                          size="small"
                          aria-label={`Edit ${field === 'timeIn' ? 'In-Time' : 'Out-Time'} for ${
                            row.employeeCode || row.fullName || row.id
                          }`}
                          data-testid={`manual-attendance-${row.id}-${field}-edit`}
                          onClick={() =>
                            setEditingCell({
                              rowId: row.id,
                              field,
                              value: displayTime ? dayjs(`1970-01-01T${displayTime}`) : null,
                            })
                          }
                          sx={{ p: 0.3 }}
                        >
                          <Iconify icon="eva:edit-2-outline" width={14} />
                        </IconButton>
                      </CustomTooltip>
                    )}
                </Stack>
              );
            },
          }))
        : []),
      // -------------------------------------------------------------------
      // Status column — 3-button segmented control (Present / Pending / Absent)
      // -------------------------------------------------------------------

      // -------------------------------------------------------------------
      // Remarks — only for Absent employees
      // -------------------------------------------------------------------
      {
        id: 'remarks',
        label: 'Remarks',
        align: 'left',
        minWidth: '15vw',
        cellSx: {
          '& > *': {
            justifyContent: 'flex-start',
            textAlign: 'left',
          },
        },
        render: (val: any, row: any) =>
          row.status === STATUS.Absent ? (
            <TextField
              size="small"
              fullWidth
              disabled={
                !canMutateCurrentDay ||
                isLocked ||
                isHoliday ||
                isFutureDate ||
                isOutsideAcademicYear ||
                row.isApprovedLeave
              }
              value={val || ''}
              onChange={(e) => updateRow(row.id, { remarks: e.target.value })}
              label="Add remarks"
              multiline
              rows={2}
              sx={{ width: '100%' }}
            />
          ) : (
            <Box
              sx={{
                width: '100%',
                height: '56px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-start',
                color: 'text.disabled',
                fontStyle: 'italic',
                fontSize: '0.875rem',
              }}
            >
              {row.status === STATUS.Present
                ? 'No remarks needed'
                : row.status === STATUS.OnLeave
                  ? row.approvedLeaveLabel || 'On Leave'
                  : 'Mark attendance first'}
            </Box>
          ),
      },
      // -------------------------------------------------------------------
      // Errors
      // -------------------------------------------------------------------
      {
        id: 'errors',
        label: 'Errors',
        align: 'left',
        minWidth: '3vw',
        render(value: string[] | undefined, row: { id: string }) {
          const timeIssue = timeIssuesByStaff.get(row.id);
          const savedErrors = value?.length ? (
            <CustomTooltip title={value.join(', ')}>
              <Iconify icon="material-symbols:error-outline" color="error.main" />
            </CustomTooltip>
          ) : null;
          if (!timeIssue) return savedErrors ?? '-';

          let message = 'Enter both attendance times.';
          if (timeIssue.missingShiftTime) message = 'No work shift for this date.';
          else if (timeIssue.invalidShiftTime) message = 'Check the assigned shift hours.';

          return (
            <Stack spacing={0.5}>
              <Typography variant="caption" color="error.main">
                {message}
              </Typography>
              {savedErrors}
            </Stack>
          );
        },
      },
      // -------------------------------------------------------------------
      // Warnings
      // -------------------------------------------------------------------
      {
        id: 'warnings',
        label: 'Warnings',
        align: 'left',
        minWidth: '3vw',
        render(value: any) {
          return value?.length > 0 ? (
            <CustomTooltip title={value.join(', ')}>
              <Iconify icon="material-symbols:warning-outline" color="warning.main" />
            </CustomTooltip>
          ) : (
            '-'
          );
        },
      },
      ...(!canMutateCurrentDay || isLocked || isHoliday || isFutureDate || isOutsideAcademicYear
        ? [
            {
              id: 'status' as const,
              label: 'Status',
              sticky: true,
              minWidth: '110px',
              align: 'left' as const,
              isSort: false,
              isFilter: false,
              render: (value: string, row: any) => {
                if (row.isHoliday) {
                  return (
                    <CustomTooltip title={row.holidayReason || holidayReason || 'Holiday'} arrow>
                      <span>
                        <Label color="default">Holiday</Label>
                      </span>
                    </CustomTooltip>
                  );
                }
                const colorMap: Record<
                  string,
                  'primary' | 'error' | 'warning' | 'info' | 'default'
                > = {
                  Present: 'primary',
                  Absent: 'error',
                  Pending: 'warning',
                  HalfDay: 'info',
                };
                return <Label color={colorMap[value] ?? 'default'}>{value || '—'}</Label>;
              },
            } as any,
          ]
        : [
            {
              id: 'status',
              sticky: true,
              stickyPosition: 'right' as const,
              label: (
                <AttendanceStatusHeader
                  rows={employeeData}
                  onMark={setAllStatus}
                  isDisabled={isBulkStatusDisabled}
                />
              ),
              align: 'left',
              minWidth: '230px',
              headerAlign: 'left',
              isSort: false,
              isFilter: false,
              render: (value: string, row: AttendanceStatusRow) => (
                <AttendanceStatusButtons row={row} value={value} onMark={setRowStatus} />
              ),
            },
          ]),
      ...(substitution.allowed
        ? [
            {
              id: 'substitution',
              label: 'Substitution',
              sticky: true,
              minWidth: 190,
              isSort: false,
              isFilter: false,
              excludeFromExport: true,
              render: (_: unknown, row: Parameters<typeof substitution.open>[0]) => (
                <HrSubstitutionAction
                  employee={row}
                  dirty={isDirty}
                  disabled={
                    !dayReady ||
                    isUpdating ||
                    substitution.opening ||
                    isHoliday ||
                    isFutureDate ||
                    isOutsideAcademicYear ||
                    (isLocked && isDirty)
                  }
                  onArrange={substitution.open}
                />
              ),
            },
          ]
        : []),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      employeeData,
      query.skipCount,
      query.maxResultCount,
      date,
      isLocked,
      isHoliday,
      holidayReason,

      isFutureDate,
      isOutsideAcademicYear,
      showTimeColumns,
      timeIssuesByStaff,
      editingCell,
      updateRow,
      isBulkStatusDisabled,
      canMutateCurrentDay,
      dayReady,
      isDirty,
      isUpdating,
      substitution.allowed,
      substitution.opening,
      substitution.open,
    ]
  );

  // -------------------------------------------------------------------------
  // Row colour tinting (same pattern as student screen)
  // -------------------------------------------------------------------------
  const rowProps = (row: any) => ({
    sx: {
      background: (theme: any) =>
        row.isHoliday
          ? theme.vars.palette.action.hover
          : row.status === STATUS.Present
            ? varAlpha(theme.vars.palette.success.mainChannel, 0.1)
            : row.status === STATUS.HalfDay
              ? varAlpha(theme.vars.palette.info.mainChannel, 0.1)
              : row.status === STATUS.OnLeave
                ? varAlpha(theme.vars.palette.info.mainChannel, 0.14)
                : row.status === STATUS.Absent
                  ? varAlpha(theme.vars.palette.error.mainChannel, 0.1)
                  : varAlpha(theme.vars.palette.warning.mainChannel, 0.06),
      transition: 'background-color 0.2s',
      height: '40px',
      '& td': { py: 0.5 },
    },
  });

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------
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
        description="Choose a date and mark each staff member. Bulk actions apply to the current page."
      />

      {/* ── Top toolbar ── */}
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
              maxDate={dayjs(currentYear?.endDate)}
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
            {/* Reset */}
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

            {/* Lock / Unlock */}
            {canLock && (
              <CustomTooltip
                title={
                  !dayReady
                    ? 'Wait for attendance to finish loading'
                    : isFutureDate && !isLocked
                      ? 'Future dates cannot be locked'
                      : isHoliday
                        ? holidayReason || 'Holiday dates cannot be locked'
                        : isLocked
                          ? 'Attendance is locked — click to unlock'
                          : 'Click to lock attendance'
                }
                arrow
                placement="top"
              >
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
            {/* Save */}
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
                  !isDirty
                }
              >
                Save
              </Button>
            )}
          </Stack>
        </Stack>
      </Box>

      {/* ── Table ── */}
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

      {/* ── Lock / Unlock confirmation ── */}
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

      {/* ── Reset confirmation ── */}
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
            onClick={() => {
              if (!canMutateCurrentDay) return;
              setEmployeeData(restoreManualAttendanceRows(originalDataRef.current));
              setEditingCell(null);
              resetConfirmDialog.onFalse();
              shikshaMitraToast.success({
                message: 'Unsaved attendance changes discarded',
              });
            }}
          >
            Yes, Reset
          </Button>
        }
      />

      {/* ── Discard unsaved changes confirmation ── */}
      <ConfirmDialog
        open={discardConfirmDialog.value}
        onClose={() => {
          setPendingDate(null);
          discardConfirmDialog.onFalse();
        }}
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
          <Button
            variant="contained"
            color="error"
            size="small"
            onClick={() => {
              clearDaySpecificState();
              setDate(pendingDate);
              setQuery((current) => ({ ...current, skipCount: 0 }));
              if (isDateOutsideAcademicYear(pendingDate) && academicYearStart && academicYearEnd) {
                shikshaMitraToast.warning({
                  message: `Selected date must be within current academic year (${academicYearStart.format('DD-MM-YYYY')} to ${academicYearEnd.format('DD-MM-YYYY')}).`,
                });
              }
              setPendingDate(null);
              discardConfirmDialog.onFalse();
            }}
          >
            Yes, Discard Changes
          </Button>
        }
      />
    </Box>
  );
};

export default ManualAttendanceScreen;
