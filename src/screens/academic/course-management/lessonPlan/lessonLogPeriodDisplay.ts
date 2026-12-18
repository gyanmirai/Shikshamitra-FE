import type { LessonLogPeriod } from 'src/redux/academicAPI/CurriculumManagementApi/LessonPlanApi/lesson-log-api';

import { formatDateTimeOffsetAsWallClockTime } from 'src/utils/dateConvertor';

export const periodClassName = ({ standardName, divisionName }: Pick<LessonLogPeriod, 'standardName' | 'divisionName'>) =>
  [standardName, divisionName].filter(Boolean).join(' · ');

export const periodTime = ({ start, end }: Pick<LessonLogPeriod, 'start' | 'end'>) =>
  [start, end]
    .map((time) => formatDateTimeOffsetAsWallClockTime(time, 'h:mm A'))
    .filter(Boolean)
    .join(' – ');

export const periodLabel = ({ periodNumber }: Pick<LessonLogPeriod, 'periodNumber'>) =>
  periodNumber == null ? 'Teaching period' : `Period ${periodNumber}`;
