import { examScheduledStatus } from 'src/enums/exam-scheduled-status';

import {
  type ExamMonthOption,
  buildExamMonthOptions,
  type AcademicYearForMonthFilter,
} from '../exam-month-filter';

export { ALL_EXAM_MONTHS } from '../exam-month-filter';

export const buildResultExamMonthOptions = (academicYear?: AcademicYearForMonthFilter | null) =>
  buildExamMonthOptions(academicYear, true);

export const buildResultExamQuery = (
  academicMediumId: string | undefined,
  standardId: string,
  divisionId: string,
  monthRange: ExamMonthOption | undefined
) => ({
  AcademicMediumId: academicMediumId,
  StandardId: standardId,
  DivisionId: divisionId,
  Status: examScheduledStatus.Completed,
  StartDate: monthRange?.startDate,
  EndDate: monthRange?.endDate,
  MaxResultCount: 1000,
});
