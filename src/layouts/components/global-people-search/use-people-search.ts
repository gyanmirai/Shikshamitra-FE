import type { PeopleSearchScope } from 'src/redux/people-search-api';

import { useState, useEffect } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { useSearchPeopleQuery } from 'src/redux/people-search-api';

const debounceMs = 180;

export const peopleSearchMaxLength = 80;

export function usePeopleSearch(
  owner: string,
  open: boolean,
  rawQuery: string,
  scope: PeopleSearchScope,
  academicYearId?: string
) {
  const query = rawQuery.trim().replace(/\s+/g, ' ');
  const [settledQuery, setSettledQuery] = useState('');
  const canSearch = open && query.length >= 2;
  useEffect(() => {
    if (!canSearch) return undefined;
    const timeout = window.setTimeout(() => setSettledQuery(query), debounceMs);
    return () => window.clearTimeout(timeout);
  }, [canSearch, query]);

  const ready = canSearch && query === settledQuery;
  const request = useSearchPeopleQuery(
    ready
      ? { owner, query, scope, academicYearId: scope === 'staff' ? undefined : academicYearId }
      : skipToken,
    { refetchOnMountOrArgChange: true }
  );

  return {
    matches: ready && !request.isError && !request.isFetching ? request.currentData : undefined,
    waiting:
      canSearch && (!ready || request.isFetching || (!request.isError && !request.currentData)),
    failed: ready && request.isError,
    retry: request.refetch,
    hasQuery: canSearch,
  };
}
