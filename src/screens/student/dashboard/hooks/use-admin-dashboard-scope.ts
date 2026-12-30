import { useEffect, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { useGetStudentModuleDashboardFiltersQuery } from 'src/redux/student/dashboard/student-module-dashboard-api';

import {
  dashboardApiScope,
  validDashboardFilters,
  dashboardFiltersFromUrl,
} from '../admin-dashboard-scope';

import type { DirectoryFilters } from '../../records/student-directory-filter-fields';

export function useAdminDashboardScope(
  identityKey: string,
  academicYearId: string,
  enabled: boolean
) {
  const params = useSearchParams();
  const filters = dashboardFiltersFromUrl(params, academicYearId);
  const query = useGetStudentModuleDashboardFiltersQuery(
    { identityKey, academicYearId },
    {
      skip: !enabled || !academicYearId,
      refetchOnMountOrArgChange: true,
      refetchOnFocus: true,
      refetchOnReconnect: true,
    }
  );
  const options = !query.isError ? query.currentData : undefined;
  // Each summary authorizes its own scope. Only an explicit selection needs the hierarchy.
  const valid =
    !Object.values(filters).some(Boolean) ||
    Boolean(options && validDashboardFilters(filters, options));
  const update = useCallback(
    (changes: Partial<DirectoryFilters>) => {
      const { search, hash } = window.location;
      const next = new URLSearchParams(search);
      const currentQuery = next.toString();
      const values = { ...dashboardFiltersFromUrl(next, academicYearId), ...changes };
      Object.entries(values).forEach(([key, value]) => {
        if (value) next.set(key, value);
        else next.delete(key);
      });
      next.set('year', academicYearId);
      const nextQuery = next.toString();
      if (nextQuery !== currentQuery) {
        // Next syncs useSearchParams for history updates without waiting for a route load.
        window.history.replaceState(null, '', `?${nextQuery}${hash}`);
      }
    },
    [academicYearId]
  );
  // A year change must not carry class IDs from the previous year's hierarchy.
  useEffect(() => {
    if (academicYearId && params.get('year') && params.get('year') !== academicYearId) {
      update({ board: '', medium: '', class: '', division: '' });
    }
  }, [academicYearId, params, update]);
  return { filters, scope: dashboardApiScope(filters), options, valid, query, update };
}
