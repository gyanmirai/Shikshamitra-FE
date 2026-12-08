import dayjs from 'dayjs';
import { isAttendanceDate, isAttendanceRange } from 'src/redux/student/attendance-management/types';

import { useAttendanceContext } from '../setting/attendance-context';
import { useAttendanceReportYear } from './use-attendance-report-year';
import { useAttendanceReportRange } from './use-attendance-report-range';

import type { AttendanceReportPeriod } from './attendance-report-model';

export function useAttendanceRegisterScope(period: AttendanceReportPeriod = 'register') {
  const reportYear = useAttendanceReportYear();
  const context = useAttendanceContext(reportYear.override, {
    completeYearHierarchy: reportYear.isLinked,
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
      from: context.params.get('from') || dayjs().startOf('month').format('YYYY-MM-DD'),
      to: context.params.get('to') || today,
    },
    daily: { from: context.params.get('attendanceDate') || today },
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
  const belowTargetOnly = period === 'register' && context.params.get('belowTarget') === '1';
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
    period === 'monthly-range'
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
  const assignedFiltersResolved =
    (!requestedBoard || requestedBoard === context.currentBoard?.id) &&
    (!requestedMedium || requestedMedium === context.currentMedium?.id) &&
    (!requestedClass || requestedClass === context.standardId) &&
    (!requestedDivision || requestedDivision === context.divisionId);
  const hasScope = Boolean(
    context.currentYear?.id &&
    (assignedClassesOnly
      ? assignedFiltersResolved
      : context.currentBoard?.id && context.currentMedium?.id && !invalidLinkedPlacement)
  );
  const loadingScope = reportYear.isLoading || context.isScopeLoading;
  const assignedClassLabel =
    assignedClassesOnly && requestedClass
      ? context.standards.find(({ id }) => id === context.standardId)?.name
      : undefined;
  const assignedDivisionLabel =
    assignedClassesOnly && requestedDivision
      ? context.divisions.find(({ id }) => id === context.divisionId)?.name
      : undefined;
  const linkedAiScope =
    hasLinkedYear && hasScope && !assignedClassesOnly
      ? {
          currentYear: context.currentYear,
          currentBoard: context.currentBoard,
          currentMedium: context.currentMedium,
        }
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
    linkedAiScope,
  };
}
