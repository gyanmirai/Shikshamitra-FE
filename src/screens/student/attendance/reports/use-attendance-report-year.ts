import type { RootState } from 'src/redux/store';
import type { AcademicYear } from 'src/types/school';

import { useSelector } from 'react-redux';
import { useSearchParams } from 'next/navigation';
import { useGetYearByIdQuery } from 'src/redux/year/yearApi';

const yearIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export function useAttendanceReportYear() {
  const headerYearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const requestedYearId = useSearchParams().get('year')?.toLowerCase() || '';
  const resolveLinkedYear = Boolean(requestedYearId && requestedYearId !== headerYearId);
  const query = useGetYearByIdQuery(requestedYearId, {
    skip: !resolveLinkedYear || !yearIdPattern.test(requestedYearId),
  });
  const linkedYear = !query.isError && query.currentData?.id === requestedYearId
    ? (query.currentData as AcademicYear)
    : null;

  return {
    isLinked: Boolean(requestedYearId),
    override: resolveLinkedYear ? linkedYear : undefined,
    isLoading: resolveLinkedYear && query.isFetching && !linkedYear,
  };
}
