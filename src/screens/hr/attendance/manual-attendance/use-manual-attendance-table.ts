import { useState } from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { useGetDayAttendanceQuery } from 'src/redux/hr/attendanceApi';
import { useHrTableQuery } from 'src/screens/hr/hooks/use-hr-table-query';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';

const attendanceCacheFreshnessSeconds = 30;

export function useManualAttendanceTable(attendanceDate: string, isDirty: boolean) {
  const [query, setQuery] = useState({
    skipCount: 0,
    maxResultCount: 25,
    search: '',
    department: '',
    isTeaching: undefined as boolean | undefined,
  });

  const { skipCount, maxResultCount, ...filters } = query;
  const criteria = { attendanceDate, ...filters };
  const exportTable = useHrTableExport('hr-manual-attendance', criteria);
  const table = useHrTableQuery(
    {
      table: 'hr-manual-attendance',
      query: criteria,
      page: Math.floor(skipCount / maxResultCount),
      size: maxResultCount,
      resetPage: () => setQuery((current) => ({ ...current, skipCount: 0 })),
      skip: !attendanceDate,
      locked: isDirty,
      freshnessSeconds: attendanceCacheFreshnessSeconds,
    },
    useQueryAndMutation({
      type: 'query',
      currentQueryAndMutation: useGetDayAttendanceQuery,
      params: { ...criteria, skipCount, maxResultCount },
      options: {
        skip: !attendanceDate,
        refetchOnMountOrArgChange: attendanceCacheFreshnessSeconds,
      },
      popupConfig: { error: false },
    })
  );
  return { query, setQuery, exportTable, table };
}
