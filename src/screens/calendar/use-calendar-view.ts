import type { RootState } from 'src/redux/store';
import type { CalendarFilters } from 'src/redux/calendar/calendarApi';

import { useSelector } from 'react-redux';
import { skipToken } from '@reduxjs/toolkit/query';
import { useGetCalendarViewQuery } from 'src/redux/calendar/calendarApi';

export function useCalendarView(filters: CalendarFilters = {}) {
  const year = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const user = useSelector((state: RootState) => state.auth.user);
  const owner = user?.tenantid && user.sub ? `${user.tenantid}:${user.sub}` : undefined;
  return useGetCalendarViewQuery(
    owner && year ? { owner, academicYearId: year, ...filters } : skipToken
  );
}
