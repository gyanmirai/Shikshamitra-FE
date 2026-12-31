import type { AcademicYear } from 'src/types/school';

import { learningTaskReportSchema } from '../learning-task-report-schema';

export const getAssignmentValidationSchema = (
  visibleFields: string[],
  requiredFields: string[],
  currentYear: Pick<AcademicYear, 'startDate' | 'endDate'> | null | undefined
) => learningTaskReportSchema(visibleFields, requiredFields, currentYear, 'assignment');
