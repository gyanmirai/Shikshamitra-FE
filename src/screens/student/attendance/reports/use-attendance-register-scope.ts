import dayjs from 'dayjs';
import { useState } from 'react';
import { isAttendanceDate, isAttendanceRange } from 'src/redux/student/attendance-management/types';
import type { AttendanceReportType } from 'src/redux/student/attendance-management/report-api';

import { useAttendanceContext } from '../setting/attendance-context';
import { useAttendanceReportYear } from './use-attendance-report-year';
import { useAttendanceReportRange } from './use-attendance-report-range';

import type { AttendanceReportPeriod } from './attendance-report-model';
import type { AttendanceCriteriaKey } from './attendance-report-criteria';
import { attendanceScopeFields, attendanceScopeOptions, attendanceCriteriaQuery, readAttendanceCriteria } from './attendance-report-criteria';

export function useAttendanceRegisterScope(period: AttendanceReportPeriod = 'register', reportType: AttendanceReportType = 'EligibleRegister') {
  const reportYear = useAttendanceReportYear();
  const context = useAttendanceContext(reportYear.override, {
    completeYearHierarchy: true,
  });
  const today = dayjs().format('YYYY-MM-DD');
  const yearStart = context.currentYear?.startDate?.slice(0, 10) ?? '';
  const yearEnd = context.currentYear?.endDate?.slice(0, 10) ?? '';
  const anchor =
    yearStart && today < yearStart ? yearStart : yearEnd && today > yearEnd ? yearEnd : today;
  const monthStart = `${anchor.slice(0, 7)}-01`;
  const month = context.params.get('month') || anchor.slice(0, 7);
  const initialDates: Record<AttendanceReportPeriod, { from: string; to?: string }> = {
    register: {
      from: context.params.get('from') || (monthStart < yearStart ? yearStart : monthStart),
      to: context.params.get('to') || anchor,
    },
    daily: { from: context.params.get('attendanceDate') || anchor },
    month: { from: `${month}-01` },
    'monthly-range': {
      from: context.params.get('monthlyFrom') || (monthStart < yearStart ? yearStart : monthStart),
      to: context.params.get('monthlyTo') || anchor,
    },
  };
  const initial = initialDates[period];
  const updateDates: Record<AttendanceReportPeriod, typeof context.update> = {
    register: context.update,
    daily: ({ from }) => context.update({ attendanceDate: from }),
    month: ({ from }) => context.update({ month: from?.slice(0, 7) }),
    'monthly-range': ({ from, to }) =>
      context.update(from ? { monthlyFrom: from } : { monthlyTo: to }),
  };
  const range = useAttendanceReportRange(
    initial.from,
    initial.to ?? initial.from,
    updateDates[period]
  );
  const { startDate, endDate } = range;
  const belowTargetOnly = false;
  const assignedClassesOnly = context.params.get('assignedOnly') === '1';
  const requestedBoard = context.params.get('board') || undefined;
  const requestedMedium = context.params.get('medium') || undefined;
  const requestedClass = context.params.get('class') || undefined;
  const requestedDivision = context.params.get('division') || undefined;
  const monthLastDate =
    period === 'month' && isAttendanceDate(startDate)
      ? dayjs(startDate).endOf('month').format('YYYY-MM-DD')
      : '';
  const outsideYear =
    period !== 'month'
      ? Boolean(
          (startDate && yearStart && startDate < yearStart) ||
          (endDate && yearEnd && endDate > yearEnd)
        )
      : Boolean(
          (monthLastDate && yearStart && monthLastDate < yearStart) ||
          (monthLastDate && yearEnd && `${startDate.slice(0, 7)}-01` > yearEnd)
        );
  const singleDate = period === 'daily' || period === 'month';
  const valid = isAttendanceRange(startDate, singleDate ? startDate : endDate) && !outsideYear;
  const hasLinkedYear = reportYear.isLinked;
  const invalidLinkedPlacement = Boolean(
    (hasLinkedYear || period !== 'register') &&
    context.currentMedium?.id &&
    ((context.params.get('class') && !context.standardId) ||
      (context.params.get('division') && !context.divisionId))
  );
  const linkedCriteria = readAttendanceCriteria(context.params, reportType);
  const criteriaSource = JSON.stringify([context.currentYear?.id, reportType, linkedCriteria]);
  const [draft, setDraft] = useState(() => ({ source: criteriaSource, criteria: linkedCriteria }));
  if (draft.source !== criteriaSource) setDraft({ source: criteriaSource, criteria: linkedCriteria });
  const criteria = draft.source === criteriaSource ? draft.criteria : linkedCriteria;
  const options = attendanceScopeOptions(context.boards ?? [], criteria);
  const validCriteria = attendanceScopeFields.every(([key]) => criteria[key].every((id) => options[key].some((option) => option.value === id)));
  const hasScope = Boolean(context.currentYear?.id && validCriteria && (assignedClassesOnly || (context.boards ?? []).length));
  const changeCriteria = (key: AttendanceCriteriaKey, selected: string[]) => {
    const next = { ...criteria, [key]: selected };
    const index = attendanceScopeFields.findIndex(([field]) => field === key);
    if (index !== -1) attendanceScopeFields.slice(index + 1).forEach(([field]) => {
      const choices = attendanceScopeOptions(context.boards ?? [], next)[field];
      next[field] = next[field].filter((id) => choices.some((option) => option.value === id));
    });
    setDraft({ source: criteriaSource, criteria: next });
  };
  const resetCriteria = () => {
    const cleared = readAttendanceCriteria(new URLSearchParams(), reportType);
    setDraft({ source: criteriaSource, criteria: cleared });
    const defaultFrom = period === 'daily' ? anchor : period === 'month' ? monthStart : monthStart < yearStart ? yearStart : monthStart;
    const defaultTo = singleDate ? defaultFrom : anchor;
    range.resetDraft(defaultFrom, defaultTo);
    context.update({ ...attendanceCriteriaQuery(cleared), from: undefined, to: undefined, attendanceDate: undefined, month: undefined, monthlyFrom: undefined, monthlyTo: undefined });
  };
  const loadingScope = reportYear.isLoading || context.isScopeLoading;
  const assignedClassLabel =
    assignedClassesOnly && requestedClass
      ? context.standards.find(({ id }) => id === context.standardId)?.name
      : undefined;
  const assignedDivisionLabel =
    assignedClassesOnly && requestedDivision
      ? context.divisions.find(({ id }) => id === context.divisionId)?.name
      : undefined;
  const request = {
    academicYearId: context.currentYear?.id ?? '',
    boardId: assignedClassesOnly ? requestedBoard : context.currentBoard?.id,
    educationMediumId: assignedClassesOnly ? requestedMedium : context.currentMedium?.id,
    standardId: context.standardId || undefined,
    divisionId: context.divisionId || undefined,
    startDate,
    endDate,
    belowTargetOnly,
    ...(assignedClassesOnly ? { assignedClassesOnly: true } : {}),
  };
  return {
    context,
    range,
    request,
    reportYear,
    belowTargetOnly,
    assignedClassesOnly,
    valid,
    outsideYear,
    hasLinkedYear,
    invalidLinkedPlacement,
    hasScope,
    loadingScope,
    assignedClassLabel,
    assignedDivisionLabel,
    criteria,
    options,
    changeCriteria,
    resetCriteria,
  };
}
