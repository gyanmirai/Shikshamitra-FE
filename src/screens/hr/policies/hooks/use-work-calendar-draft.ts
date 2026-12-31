import type { WorkCalendarPolicy, WorkCalendarHoliday } from 'src/redux/hr/hr-policy-api';

import dayjs from 'dayjs';
import { toDateOnly } from 'src/utils/date-only';
import { shikshaMitraToast } from 'src/components/toast';
import { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import {
  useLazyGetWorkCalendarPolicyHolidaysQuery,
  useLazyGetWorkCalendarHolidayImportPreviewQuery,
} from 'src/redux/hr/hr-policy-api';
import {
  getHolidayToDate,
  getHolidayFromDate,
  findIncludedHolidayOverlap,
  mergeNonOverlappingHolidayRows,
} from 'src/screens/hr/policies/holiday-overlap-utils';

import { defaultCalendarForm } from '../hr-policy-workspace.constants';
import {
  toggleSchoolHoliday,
  followsSchoolCalendar,
  getCalendarHolidayRows,
  setFollowsSchoolCalendar,
} from './work-calendar-draft';
import {
  toDateInput,
  sortWeekDays,
  holidayRowKey,
  getErrorMessage,
  mergeHolidayRows,
  normalizeWeeklyRule,
  formatHolidayOverlapMessage,
  getHolidayAcademicYearValidationError,
} from '../hr-policy-workspace-utils';

import type { CalendarYear, CalendarHolidayRow } from './work-calendar-draft';
import type {
  DrawerState,
  WorkspaceTab,
  WorkCalendarForm,
  ManualHolidayForm,
  HolidayReviewFilter,
} from '../types/hr-policy-workspace.types';

type Options = {
  currentYear?: CalendarYear | null;
  tab: WorkspaceTab;
  setDrawer: (drawer: DrawerState) => void;
  setFormError: (error: string) => void;
};

export function useWorkCalendarDraft({ currentYear, tab, setDrawer, setFormError }: Options) {
  const academicYearId = currentYear?.id;
  const [calendarLoadError, setCalendarLoadError] = useState('');
  const latestRequest = useRef(0);
  useEffect(() => {
    setCalendarLoadError('');
    return () => {
      latestRequest.current += 1;
    };
  }, [academicYearId, tab]);

  const [calendarForm, setCalendarForm] = useState<WorkCalendarForm>(
    defaultCalendarForm(currentYear?.startDate)
  );
  const [holidayReviewFilters, setHolidayReviewFilters] = useState<{
    search: string;
    month: string;
    source: HolidayReviewFilter;
  }>({ search: '', month: '', source: 'all' });
  const [centralHolidayPreviewRows, setCentralHolidayPreviewRows] = useState<WorkCalendarHoliday[]>(
    []
  );
  const [centralHolidaysLoaded, setCentralHolidaysLoaded] = useState(false);
  const [holidayReviewError, setHolidayReviewError] = useState('');
  const [holidayReviewInfo, setHolidayReviewInfo] = useState('');
  const [manualHolidayForm, setManualHolidayForm] = useState<ManualHolidayForm>({
    holidayName: '',
    fromDate: '',
    toDate: '',
    notes: '',
  });
  const [manualHolidayDialogOpen, setManualHolidayDialogOpen] = useState(false);
  const [editingManualHolidayIndex, setEditingManualHolidayIndex] = useState<number | null>(null);
  const [loadCalendarHolidays, loadCalendarHolidaysState] =
    useLazyGetWorkCalendarPolicyHolidaysQuery();
  const [loadHolidayImportPreview, loadHolidayImportPreviewState] =
    useLazyGetWorkCalendarHolidayImportPreviewQuery();

  const openCalendarDrawer = useCallback(
    async (item?: WorkCalendarPolicy) => {
      // A late holiday response must never overwrite a newer draft.
      latestRequest.current += 1;
      const request = latestRequest.current;
      setCalendarLoadError('');
      let holidays: WorkCalendarHoliday[] = item?.holidays ?? [];
      if (item?.id && !holidays.length) {
        try {
          holidays = await loadCalendarHolidays({ id: item.id }).unwrap();
          if (!Array.isArray(holidays)) throw new Error('Invalid calendar holiday response');
        } catch {
          if (request === latestRequest.current) {
            setCalendarLoadError(
              `Could not load saved holidays for ${item.name}. Select Edit again to retry.`
            );
          }
          return;
        }
        if (request !== latestRequest.current) return;
      }
      setFormError('');
      const customWeeklyOffs = sortWeekDays(item?.customWeeklyOffs || []);
      setHolidayReviewFilters({ search: '', month: '', source: 'all' });
      setHolidayReviewError('');
      setHolidayReviewInfo('');
      setCentralHolidayPreviewRows([]);
      setCentralHolidaysLoaded(false);
      setManualHolidayForm({ holidayName: '', fromDate: '', toDate: '', notes: '' });
      setManualHolidayDialogOpen(false);
      setEditingManualHolidayIndex(null);
      setDrawer({
        kind: 'calendar',
        mode: item ? 'edit' : 'create',
        item: item ? { ...item, holidays } : undefined,
      });
      setCalendarForm(
        item
          ? {
              name: item.name,
              status: item.status === 'active' ? 'active' : 'draft',
              effectiveFrom: toDateInput(item.effectiveFrom),
              effectiveTo: toDateInput(item.effectiveTo),
              weeklyOffPattern: normalizeWeeklyRule(item.weeklyOffPattern, customWeeklyOffs),
              customWeeklyOffs,
              holidaySyncMode: item.holidaySyncMode,
              holidays,
            }
          : defaultCalendarForm(currentYear?.startDate)
      );

      if (academicYearId) {
        try {
          const previewRows = await loadHolidayImportPreview({ academicYearId }).unwrap();
          if (request !== latestRequest.current) return;
          setCentralHolidayPreviewRows(previewRows);
          setCentralHolidaysLoaded(true);
          if (!item && previewRows.length === 0) {
            setHolidayReviewInfo(
              'No central holidays found for this academic year. Add manual holidays or create holidays in Calendar first.'
            );
          }
        } catch (error) {
          if (request !== latestRequest.current) return;
          setHolidayReviewError(
            getErrorMessage(error, 'Could not load central Calendar holidays.')
          );
        }
      }
    },
    [
      academicYearId,
      currentYear,
      loadCalendarHolidays,
      loadHolidayImportPreview,
      setFormError,
      setDrawer,
    ]
  );

  const calendarHolidayRows = useMemo(
    () => getCalendarHolidayRows(calendarForm, centralHolidayPreviewRows),
    [calendarForm, centralHolidayPreviewRows]
  );

  const manualHolidayConflict = useMemo(() => {
    const toDate = manualHolidayForm.toDate || manualHolidayForm.fromDate;
    if (!manualHolidayForm.fromDate || !toDate) return null;
    if (dayjs(toDate).isBefore(dayjs(manualHolidayForm.fromDate), 'day')) return null;
    return findIncludedHolidayOverlap(
      calendarHolidayRows.map((row) => row.holiday),
      { fromDate: manualHolidayForm.fromDate, toDate },
      editingManualHolidayIndex
    );
  }, [
    calendarHolidayRows,
    editingManualHolidayIndex,
    manualHolidayForm.fromDate,
    manualHolidayForm.toDate,
  ]);

  const manualHolidayConflictMessage = manualHolidayConflict
    ? formatHolidayOverlapMessage(manualHolidayConflict)
    : '';

  const importCentralHolidays = useCallback(async () => {
    const request = latestRequest.current;
    if (!academicYearId) {
      setHolidayReviewError('Select an academic year before importing central holidays.');
      return;
    }
    setHolidayReviewError('');
    setHolidayReviewInfo('');
    try {
      const rows = centralHolidayPreviewRows.length
        ? centralHolidayPreviewRows
        : await loadHolidayImportPreview({ academicYearId }).unwrap();
      if (request !== latestRequest.current) return;
      setCentralHolidayPreviewRows(rows);
      setCentralHolidaysLoaded(true);
      if (!rows.length) {
        setHolidayReviewInfo(
          'No central holidays found for this academic year. Add manual holidays or create holidays in Calendar first.'
        );
        return;
      }
      const mergeResult = mergeNonOverlappingHolidayRows(
        calendarForm.holidays,
        rows,
        holidayRowKey
      );
      setCalendarForm((current) => ({ ...current, holidays: mergeResult.rows }));
      if (mergeResult.skippedOverlapCount > 0) {
        setHolidayReviewInfo(
          `${mergeResult.skippedOverlapCount} central holiday${mergeResult.skippedOverlapCount === 1 ? '' : 'ies'} skipped because an included holiday already exists on the same date.`
        );
      }
      shikshaMitraToast.success({
        message: mergeResult.addedCount
          ? `${mergeResult.addedCount} central holidays added`
          : 'Central holidays are already in this work calendar',
      });
    } catch (error) {
      if (request !== latestRequest.current) return;
      setHolidayReviewError(getErrorMessage(error, 'Could not import central holidays.'));
    }
  }, [academicYearId, calendarForm.holidays, centralHolidayPreviewRows, loadHolidayImportPreview]);

  const openManualHolidayDialog = useCallback(
    (index?: number) => {
      const existing = typeof index === 'number' ? calendarForm.holidays[index] : null;
      setEditingManualHolidayIndex(typeof index === 'number' ? index : null);
      setManualHolidayForm(
        existing
          ? {
              holidayName: existing.holidayName,
              fromDate: toDateInput(getHolidayFromDate(existing)),
              toDate: toDateInput(getHolidayToDate(existing)),
              notes: existing.notes || '',
            }
          : { holidayName: '', fromDate: '', toDate: '', notes: '' }
      );
      setFormError('');
      setManualHolidayDialogOpen(true);
    },
    [calendarForm.holidays, setFormError]
  );

  const closeManualHolidayDialog = useCallback(() => {
    setManualHolidayDialogOpen(false);
    setEditingManualHolidayIndex(null);
    setManualHolidayForm({ holidayName: '', fromDate: '', toDate: '', notes: '' });
  }, []);

  const saveManualHoliday = useCallback(() => {
    const toDate = manualHolidayForm.toDate || manualHolidayForm.fromDate;
    if (
      !academicYearId ||
      !manualHolidayForm.holidayName.trim() ||
      !manualHolidayForm.fromDate ||
      !toDate
    ) {
      setFormError('Manual holiday name, from date, and to date are required.');
      return;
    }
    if (dayjs(toDate).isBefore(dayjs(manualHolidayForm.fromDate), 'day')) {
      setFormError('Manual holiday to date must be on or after from date.');
      return;
    }
    const rangeFrom = calendarForm.effectiveFrom;
    const rangeTo = calendarForm.effectiveTo;
    const fromD = dayjs(manualHolidayForm.fromDate);
    const toD = dayjs(toDate);
    const insideRange =
      fromD.isValid() &&
      !toD.isBefore(fromD, 'day') &&
      (!rangeFrom || !fromD.isBefore(dayjs(rangeFrom), 'day')) &&
      (!rangeTo || !toD.isAfter(dayjs(rangeTo), 'day'));
    if (!insideRange) {
      setFormError('Manual holiday range must be inside the work calendar effective date range.');
      return;
    }
    const row: WorkCalendarHoliday = {
      academicYearId,
      date: manualHolidayForm.fromDate,
      fromDate: manualHolidayForm.fromDate,
      toDate,
      dayCount: dayjs(toDate).diff(dayjs(manualHolidayForm.fromDate), 'day') + 1,
      holidayName: manualHolidayForm.holidayName.trim(),
      source: 'manual',
      calendarHolidayId: null,
      isIncluded: true,
      notes: manualHolidayForm.notes.trim() || null,
    };
    const academicYearHolidayError = getHolidayAcademicYearValidationError(
      [row],
      currentYear?.startDate,
      currentYear?.endDate
    );
    if (academicYearHolidayError) {
      setFormError(academicYearHolidayError);
      return;
    }
    if (manualHolidayConflict) {
      setFormError(manualHolidayConflictMessage);
      return;
    }
    setCalendarForm((current) => ({
      ...current,
      holidays:
        editingManualHolidayIndex === null
          ? mergeHolidayRows(current.holidays, [row])
          : current.holidays
              .map((item, i) => (i === editingManualHolidayIndex ? { ...item, ...row } : item))
              .sort(
                (left, right) =>
                  dayjs(toDateOnly(getHolidayFromDate(left))).valueOf() -
                  dayjs(toDateOnly(getHolidayFromDate(right))).valueOf()
              ),
    }));
    setFormError('');
    closeManualHolidayDialog();
  }, [
    academicYearId,
    calendarForm.effectiveFrom,
    calendarForm.effectiveTo,
    closeManualHolidayDialog,
    currentYear?.endDate,
    currentYear?.startDate,
    editingManualHolidayIndex,
    manualHolidayConflict,
    manualHolidayConflictMessage,
    manualHolidayForm,
    setFormError,
  ]);

  const toggleCalendarHoliday = useCallback((row: CalendarHolidayRow) => {
    setCalendarForm((current) => toggleSchoolHoliday(current, row));
  }, []);

  const changeHolidaySource = useCallback(
    (follow: boolean) => {
      setHolidayReviewInfo('');
      setCalendarForm((current) =>
        setFollowsSchoolCalendar(current, follow, centralHolidayPreviewRows)
      );
    },
    [centralHolidayPreviewRows]
  );

  const removeManualHoliday = useCallback((index: number) => {
    setCalendarForm((current) => ({
      ...current,
      holidays: current.holidays.filter((_, i) => i !== index),
    }));
  }, []);

  return {
    calendarLoadError,
    openCalendarDrawer,
    calendarForm,
    setCalendarForm,
    holidayReviewFilters,
    setHolidayReviewFilters,
    centralHolidayPreviewRows,
    holidayReviewError,
    holidayReviewInfo,
    manualHolidayForm,
    setManualHolidayForm,
    manualHolidayDialogOpen,
    setManualHolidayDialogOpen,
    editingManualHolidayIndex,
    manualHolidayConflict,
    manualHolidayConflictMessage,
    loadCalendarHolidaysState,
    loadHolidayImportPreviewState,
    importCentralHolidays,
    openManualHolidayDialog,
    closeManualHolidayDialog,
    saveManualHoliday,
    calendarHolidayRows,
    centralHolidaysLoaded,
    followsSchoolCalendar: followsSchoolCalendar(calendarForm.holidaySyncMode),
    changeHolidaySource,
    toggleCalendarHoliday,
    removeManualHoliday,
  };
}
