import type { RecordsReportType } from 'src/redux/student/records/student-record-reports-api';

import { skipToken } from '@reduxjs/toolkit/query';
import { useGetStudentBirthdayOptionsQuery } from 'src/redux/student/records/student-birthdays-api';
import { useGetStudentRecordsDirectoryOptionsQuery } from 'src/redux/student/records/student-records-api';

export function useStudentReportScopeOptions(
  reportType: RecordsReportType,
  academicYearId: string | undefined,
  enabled: boolean
) {
  const isBirthday = reportType === 'BirthdayWishList';
  const directory = useGetStudentRecordsDirectoryOptionsQuery(
    { academicYearId },
    { skip: !enabled || isBirthday }
  );
  const birthday = useGetStudentBirthdayOptionsQuery(
    academicYearId ? { academicYearId } : skipToken,
    { skip: !enabled || !isBirthday }
  );

  return isBirthday ? birthday : directory;
}
