import type { Dayjs } from 'dayjs';
import type { RootState } from 'src/redux/store';

import dayjs from 'dayjs';
import { useSearchParams } from 'next/navigation';
import { useBoolean } from 'src/hooks/use-boolean';
import { useSelector, useDispatch } from 'react-redux';
import { hrPermissions } from 'src/constants/hr-menus';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { indiaToday } from 'src/screens/hr/hr-dashboard/operational-dashboard-state';
import {
  useLockDayAttendanceMutation,
  useUnlockDayAttendanceMutation,
} from 'src/redux/hr/attendanceApi';
import {
  canEditManualAttendanceRow,
  restoreManualAttendanceRows,
  reapplyManualAttendanceDraft,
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

import { type EditingCell } from './attendance-time-cell';
import { useAttendanceDaySave } from './use-attendance-day-save';
import { useHrSubstitution } from './substitution/use-hr-substitution';
import { useManualAttendanceTable } from './use-manual-attendance-table';

type ManualRows = ReturnType<typeof mapManualAttendanceDayResponseToRows>;
type AttendanceStatusType = (typeof STATUS)[keyof typeof STATUS];

const toAttendanceDateParam = (value: Dayjs | null) => (value ? value.format('YYYY-MM-DD') : '');

export function useManualAttendanceDay() {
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
  const [employeeData, setEmployeeData] = useState<ManualRows>([]);
  const [isLocked, setIsLocked] = useState(false);
  const [editingCell, setEditingCell] = useState<EditingCell>(null);

  const originalDataRef = useRef<ManualRows>([]);
  const draftRefreshRef = useRef(false);
  const appliedDraftRefreshRef = useRef<unknown>(null);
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

  const changedRows = useMemo(
    () => getDirtyManualAttendanceRows(employeeData, originalDataRef.current),
    [employeeData]
  );
  const isDirty = changedRows.length > 0;
  const [selfEditReason, setSelfEditReason] = useState('');
  const needsSelfEditReason = changedRows.some((row) => row.isOwnAttendance && row.canEditOwnAttendance);
  useEffect(() => {
    if (!needsSelfEditReason) setSelfEditReason('');
  }, [needsSelfEditReason]);

  const { query, setQuery, exportTable, table } = useManualAttendanceTable(
    toAttendanceDateParam(date),
    isDirty
  );
  const {
    currentData: dayAttendanceData,
    isLoading,
    isFetching,
    isError,
    error: tableError,
    refetch: refetchDayAttendance,
    tableProps: operationalTableProps,
    resetCriteria,
  } = table;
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
    appliedDraftRefreshRef.current = null;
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
    if (draftRefreshRef.current || dayAttendanceData === appliedDraftRefreshRef.current) return;
    if (isError || dayAttendanceData === undefined) {
      clearDaySpecificState();
      return;
    }

    syncRowsFromDayResponse(dayAttendanceData);
  }, [clearDaySpecificState, dayAttendanceData, isError, syncRowsFromDayResponse]);

  const dispatch = useDispatch();
  useEffect(() => {
    dispatch(setIsChanges(isDirty));
    return () => {
      dispatch(setIsChanges(false));
    };
  }, [isDirty, dispatch]);

  const applyDate = useCallback(
    (val: Dayjs | null) => {
      clearDaySpecificState();
      setDate(val);
      setQuery((current) => ({ ...current, skipCount: 0 }));
      if (isDateOutsideAcademicYear(val) && academicYearStart && academicYearEnd) {
        shikshaMitraToast.warning({
          message: `Selected date must be within current academic year (${academicYearStart.format('DD-MM-YYYY')} to ${academicYearEnd.format('DD-MM-YYYY')}).`,
        });
      }
    },
    [setQuery, academicYearEnd, academicYearStart, clearDaySpecificState, isDateOutsideAcademicYear]
  );
  const handleDateChange = useCallback(
    (val: Dayjs | null) => {
      if (val?.isAfter(dayjs(), 'day')) return;
      if (toAttendanceDateParam(val) === toAttendanceDateParam(date)) return;
      if (isDirty) {
        setPendingDate(val);
        discardConfirmDialog.onTrue();
      } else {
        applyDate(val);
      }
    },
    [applyDate, date, discardConfirmDialog, isDirty]
  );
  const updateRow = useCallback(
    (id: string, patch: Partial<Pick<ManualRows[number], 'remarks' | 'timeIn' | 'timeOut'>>) => {
      setEmployeeData((prev) =>
        prev.map((emp) =>
          emp.id === id && canEditManualAttendanceRow(emp) ? { ...emp, ...patch } : emp
        )
      );
    },
    []
  );

  const statusReadOnly =
    !canMutateCurrentDay || isLocked || isHoliday || isFutureDate || isOutsideAcademicYear;
  const setRowStatus = useCallback(
    (id: string, status: AttendanceStatusType) => {
      if (statusReadOnly) {
        return;
      }
      setEmployeeData((prev) =>
        prev.map((emp) => (emp.id === id ? applyManualAttendanceRowStatus(emp, status) : emp))
      );
    },
    [statusReadOnly]
  );

  const setAllStatus = useCallback(
    (status: AttendanceStatusType) => {
      if (statusReadOnly) {
        return;
      }
      setEmployeeData((prev) => applyManualAttendanceBulkStatus(prev, status));
    },
    [statusReadOnly]
  );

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
      if (Array.from(timeIssuesByStaff.values()).some((issue) => issue.missingAttendanceStatus)) {
        shikshaMitraToast.error({
          message:
            'Check the Errors column and choose an attendance status for the edited punches.',
        });
        return false;
      }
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
      selfEditReason,
      reload: () => refetchDayAttendance().unwrap(),
      apply: syncRowsFromDayResponse,
      refreshDraft: async () => {
        const originals = originalDataRef.current;
        draftRefreshRef.current = true;
        try {
          const refreshed = await refetchDayAttendance().unwrap();
          appliedDraftRefreshRef.current = refreshed;
          const updated = mapManualAttendanceDayResponseToRows(refreshed);
          setEmployeeData(reapplyManualAttendanceDraft(updated, changedRows, originals));
          originalDataRef.current = updated;
          setIsLocked(refreshed.isDayLocked);
        } finally {
          draftRefreshRef.current = false;
        }
      },
    });
  };

  const missingSelfEditReason = needsSelfEditReason && !selfEditReason.trim();
  const lockDisabled = !dayReady || isHoliday || (!isLocked && (isFutureDate || missingSelfEditReason));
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

  const substitution = useHrSubstitution(date, isDirty, handleSave);

  const resetDay = () => {
    if (!canMutateCurrentDay) return;
    setEmployeeData(restoreManualAttendanceRows(originalDataRef.current));
    setEditingCell(null);
    resetConfirmDialog.onFalse();
    shikshaMitraToast.success({
      message: 'Unsaved attendance changes discarded',
    });
  };
  const cancelDiscard = () => {
    setPendingDate(null);
    discardConfirmDialog.onFalse();
  };
  const discardChanges = () => {
    applyDate(pendingDate);
    cancelDiscard();
  };
  return {
    employeeData,
    date,
    isLocked,
    isHoliday,
    holidayReason,
    isFutureDate,
    isOutsideAcademicYear,
    canMutateCurrentDay,
    dayReady,
    isDirty,
    isUpdating,
    needsSelfEditReason,
    missingSelfEditReason,
    selfEditReason,
    setSelfEditReason,
    substitution,
    statusReadOnly,
    showTimeColumns,
    timeIssuesByStaff,
    editingCell,
    setEditingCell,
    updateRow,
    isBulkStatusDisabled,
    setAllStatus,
    setRowStatus,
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
    handleLockToggle,
    resetDay,
    discardChanges,
    cancelDiscard,
    resetCriteria,
  };
}
export type ManualAttendanceDay = ReturnType<typeof useManualAttendanceDay>;
