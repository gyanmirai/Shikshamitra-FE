export type DailyTimetableScope = {
  date: string;
  academicYearId: string;
  academicMediumId: string;
  standardId?: string;
  accessKey?: string;
  sessionOwner?: string;
};

export type DailyTimetableDayType =
  'workingDay' | 'event' | 'holiday' | 'nonWorkingDay' | 'halfDay' | 'noPublishedTimetable';

export type DailyTimetableCoverage =
  'scheduled' | 'uncovered' | 'awaitingAcknowledgement' | 'partialCover' | 'substituted';

export type DailyTimetablePeriod = {
  slotId: string;
  slotSubjectId?: string | null;
  periodNumber?: number | null;
  start: string;
  end: string;
  kind: 'break' | 'period';
  subjectName?: string | null;
  originalTeacherId?: string | null;
  originalTeacherName?: string | null;
  effectiveTeacherId?: string | null;
  effectiveTeacherName?: string | null;
  roomName?: string | null;
  coverageStatus: DailyTimetableCoverage;
  coverNeedsReview?: boolean;
  cover: { id: string; start: string; end: string; status: string }[];
};

export type DailyTimetableDivision = {
  standardId: string;
  standardName: string;
  divisionId: string;
  divisionName: string;
  timetableId?: string | null;
  dayType: DailyTimetableDayType;
  dayTitle?: string | null;
  periods: DailyTimetablePeriod[];
};

export type DailyTimetablePage = {
  items: DailyTimetableDivision[];
  totalCount: number;
};
