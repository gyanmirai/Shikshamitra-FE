import type { DayType, HolidayCategory } from 'src/enums/academic-calendar';

export interface CalendarFormValues {
  academicMediumId: string;
  name: string;
  description: string;
  startDate: string | null;
  endDate: string | null;
  isDefault: boolean;
}

export interface CalendarDayFormValues {
  date: string | null;
  endDate: string | null;
  dayType: DayType | '';
  holidayCategory: HolidayCategory | '';
  title: string;
  description: string;
  appliesToAll: boolean;
  standardIds: string[];
  divisionId: string;
  startTime: string;
  endTime: string;
  venue: string;
  examTypeId: string;
  linkedExamId: string;
  examStartTime: string;
  examEndTime: string;
  ptmMode: string;
  roomId: string;
  meetingLink: string;
  changeReason: string;
}

export interface CalendarRecord extends Omit<
  CalendarFormValues,
  'academicMediumId' | 'startDate' | 'endDate'
> {
  academicMediumId?: string;
  startDate: string;
  endDate: string;
  id: string;
  status: number;
  totalHolidays: number;
  totalWorkingDays: number;
  rangeEndDate?: string;
}

export type CalendarDayInput = Partial<Omit<CalendarDayFormValues, 'holidayCategory'>> & {
  holidayCategory?: string | number;
  deleteIds?: string[];
  id?: string;
  standardId?: string;
  standardName?: string;
  rangeEndDate?: string;
  examTypeName?: string;
  linkedExamName?: string;
};

export interface ImpactLog {
  id: string;
  status: number;
  impactType: number;
  affectedEntityName: string;
  affectedDate: string;
  suggestedNewDate?: string;
  message?: string;
}
