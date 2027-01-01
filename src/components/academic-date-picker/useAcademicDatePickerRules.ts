import type { Dayjs } from 'dayjs';
import type { RootState } from 'src/redux/store';

import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { useMemo, useState, useEffect } from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import {
  useGetCalendarDaysQuery,
  useGetResolvedCalendarDaysQuery,
} from 'src/redux/academicAPI/AcademicCalendarApi/academic-calendar-api';

import {
  toDateKey,
  appliesToScope,
  isActiveCalendarDay,
  DEFAULT_BLOCKED_DAY_TYPES,
} from './academic-date-picker-utils';

import type { AcademicCalendarDay } from './types';

type Params = {
  academicMediumId?: string;
  calendarId?: string;
  standardId?: string | null;
  divisionId?: string | null;
  divisionIds?: string[];
  blockedDayTypes?: number[];
  anchorDate?: Dayjs | null;
};

export function useAcademicDatePickerRules({
  calendarId,
  standardId,
  divisionId,
  divisionIds,
  academicMediumId,
  anchorDate,
  blockedDayTypes = DEFAULT_BLOCKED_DAY_TYPES,
}: Params) {
  const { currentMedium: medium } = useSelector((state: RootState) => state.globalState);
  const [visibleMonth, setVisibleMonth] = useState<Dayjs>(() =>
    anchorDate?.isValid() ? anchorDate : dayjs()
  );
  const resolvedAcademicMediumId = academicMediumId || medium?.id;
  const anchorDateKey = anchorDate?.isValid() ? toDateKey(anchorDate) : undefined;

  useEffect(() => {
    if (anchorDateKey) {
      const date = dayjs(anchorDateKey);
      setVisibleMonth((previous) => date.isSame(previous, 'month') ? previous : date);
    }
  }, [anchorDateKey]);

  const explicitDays = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetCalendarDaysQuery,
    params: calendarId
      ? {
          calendarId,
          month: visibleMonth.month() + 1,
          year: visibleMonth.year(),
        }
      : null,
    options: { skip: !calendarId, refetchOnFocus: false, refetchOnMountOrArgChange: false },
    popupConfig: { error: false },
  });
  const resolvedDays = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetResolvedCalendarDaysQuery,
    params: { academicMediumId: resolvedAcademicMediumId, date: toDateKey(visibleMonth) },
    options: {
      skip: Boolean(calendarId) || !resolvedAcademicMediumId,
      refetchOnFocus: false,
      refetchOnMountOrArgChange: false,
    },
    popupConfig: { error: false },
  });
  const { currentData: calendarDaysData, isFetching } = calendarId ? explicitDays : resolvedDays;

  /**
   * Memoization Justification:
   * Filters month calendar markers by active status and class/division scope.
   * The result is reused by day rendering and disable checks for each visible date cell.
   */
  const scopedDays = useMemo<AcademicCalendarDay[]>(() => {
    const days = Array.isArray(calendarDaysData) ? calendarDaysData : calendarDaysData?.items || [];
    return days
      .filter(isActiveCalendarDay)
      .filter((day: AcademicCalendarDay) => appliesToScope(day, standardId, divisionId, divisionIds));
  }, [calendarDaysData, divisionId, divisionIds, standardId]);

  /**
   * Memoization Justification:
   * DatePicker calls day rendering and shouldDisableDate many times per month.
   * A date-key map keeps those lookups constant-time instead of scanning all markers repeatedly.
   */
  const daysByDate = useMemo(
    () =>
      scopedDays.reduce<Record<string, AcademicCalendarDay[]>>((acc, day) => {
        const key = toDateKey(day.date);
        acc[key] = [...(acc[key] || []), day];
        return acc;
      }, {}),
    [scopedDays]
  );

  const blockedDayTypeSet = new Set(blockedDayTypes);

  const getBlockingDay = (date: Dayjs) =>
    (daysByDate[toDateKey(date)] || []).find((day) => blockedDayTypeSet.has(day.dayType));

  return {
    daysByDate,
    isFetching,
    visibleMonth,
    setVisibleMonth,
    getBlockingDay,
  };
}
