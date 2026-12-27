import type { Dayjs } from 'dayjs';
import type { RootState } from 'src/redux/store';

import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { useEffect, useCallback } from 'react';
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter';
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';

dayjs.extend(isSameOrAfter);
dayjs.extend(isSameOrBefore);

export function usePayrollPeriod() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { currentYear, academicYearReady } = useSelector((state: RootState) => state.globalState);
  const month = dayjs(searchParams.get('month') || undefined);
  const setMonth = useCallback(
    (value: Dayjs | null) => {
      if (!value?.isValid()) return;
      const next = new URLSearchParams(searchParams.toString());
      next.set('month', value.format('YYYY-MM'));
      next.delete('previewRunId');
      next.delete('page');
      router.replace(`${pathname}?${next}`, { scroll: false });
    },
    [pathname, router, searchParams]
  );
  const selectedMonthKey = month?.format('YYYY-MM') ?? '';
  const academicYearId = currentYear?.id || '';
  const academicYearStart = currentYear?.startDate ? dayjs(currentYear.startDate) : null;
  const academicYearEnd = currentYear?.endDate ? dayjs(currentYear.endDate) : null;
  const isMonthInAcademicYear = useCallback(
    (value: Dayjs | null) => {
      if (!value || !academicYearStart?.isValid() || !academicYearEnd?.isValid()) return true;
      const monthStart = value.startOf('month');
      const monthEnd = value.endOf('month');
      return (
        monthStart.isSameOrBefore(academicYearEnd.endOf('day')) &&
        monthEnd.isSameOrAfter(academicYearStart.startOf('day'))
      );
    },
    [academicYearEnd, academicYearStart]
  );
  const canInspectPayroll = Boolean(
    academicYearId && month.isValid() && isMonthInAcademicYear(month)
  );

  useEffect(() => {
    if (!academicYearId || !academicYearStart?.isValid() || !academicYearEnd?.isValid()) return;
    if (isMonthInAcademicYear(month)) return;

    const today = dayjs();
    setMonth(isMonthInAcademicYear(today) ? today : academicYearStart.startOf('month'));
  }, [academicYearEnd, academicYearId, academicYearStart, isMonthInAcademicYear, month, setMonth]);
  return {
    month,
    setMonth,
    academicYearId,
    waitingForYear: !academicYearId && !academicYearReady,
    currentYear,
    academicYearStart,
    academicYearEnd,
    selectedMonthKey,
    isMonthInAcademicYear,
    canInspectPayroll,
  };
}
