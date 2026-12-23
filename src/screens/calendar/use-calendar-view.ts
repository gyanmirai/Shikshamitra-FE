import type { RootState } from 'src/redux/store';
import type { CalendarFilters } from 'src/redux/calendar/calendarApi';

import { useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { skipToken } from '@reduxjs/toolkit/query';
import {
  useGetCalendarViewQuery,
  useGetCalendarOptionsQuery,
} from 'src/redux/calendar/calendarApi';

export function useCalendarOwner() {
  const user = useSelector((state: RootState) => state.auth.user);
  return user?.tenantid && user.sub ? `${user.tenantid}:${user.sub}` : undefined;
}

export function useCalendarFormOptions(kind: 'event' | 'holiday', academicYearId?: string) {
  const owner = useCalendarOwner();
  const [original] = useState({ owner, academicYearId });
  const changed = original.owner !== owner || original.academicYearId !== academicYearId;
  const refresh = { refetchOnMountOrArgChange: true, refetchOnReconnect: true };
  const types = useGetCalendarOptionsQuery(
    owner && !changed ? { owner, kind, activeOnly: true } : skipToken,
    refresh
  );
  const groups = useGetCalendarOptionsQuery(
    owner && academicYearId && !changed ? { owner, kind: 'group', academicYearId } : skipToken,
    refresh
  );
  const groupById = useMemo(
    () => new Map(groups.currentData?.map((group) => [group.id, group])),
    [groups.currentData]
  );
  return { types, groups, changed, groupById };
}

export function useCalendarTypes(kind: 'event' | 'holiday') {
  const owner = useCalendarOwner();
  const [opened, setOpened] = useState(false);
  const { currentData, isError, isFetching, refetch } = useGetCalendarOptionsQuery(
    owner && opened ? { owner, kind } : skipToken
  );
  return {
    items: isError ? undefined : currentData,
    onOpen: () => {
      if (isError) refetch();
      else setOpened(true);
    },
    loading: isFetching,
    noOptionsText: isError ? 'Could not load types. Reopen to retry.' : 'No matching types',
  };
}

export function useCalendarView(filters: CalendarFilters | null = {}) {
  const year = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const owner = useCalendarOwner();
  return useGetCalendarViewQuery(
    owner && year && filters ? { owner, academicYearId: year, ...filters } : skipToken
  );
}
