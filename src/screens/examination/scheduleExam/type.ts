import type { Dayjs } from 'dayjs';

export interface IScheduledExam {
  id: string;
  examId: string;
  class: string;
  subjectName: string;
  examType: string;
  examName: string;
  examDate: string | Dayjs | null;
  startTime: string | Dayjs | null;
  endTime: string | Dayjs | null;
  examDuration: string;
  totalMarks: string;
  status: number;
}

/**
 * Single source of truth for a subject across all steps.
 * Step 1 populates identity fields; Step 2 populates schedule fields.
 * Never duplicated into a separate array.
 */
export interface IExamSubject {
  id?: string;
  name?: string;
  code?: string;
  color?: string;
  subjectId: string;
  subjectName: string;
  subjectColor: string;
  subjectCode?: string;
  electiveGroupId?: string;
  electiveGroupName?: string;
  /** For elective group entries: scheduling mode per-group (UI-only, not sent to backend) */
  schedulingMode?: 'combined' | 'separate';
  // Step 2 schedule fields — null until the user fills them
  examDate: Dayjs | null;
  startTime: Dayjs | null;
  endTime: Dayjs | null;
  totalMarks: number | string;
  passingMarks: number | string;
  notes: string;
  gradeScalingId?: string | null;
  /** For elective group entries: raw individual subjects from API (used in Separate mode) */
  subjects?: Partial<IExamSubject>[];
  assignedStudentCount?: number;
  isExamSelectionDisabled?: boolean;
}

/** Room details keyed by subjectId → divisionId */
export type IRoomDetails = Record<string, Record<string, IDivisionRoomDetail>>;

export interface IDivisionRoomDetail {
  roomIds: string[];
  capacity: number;
}

export type ScheduleSubject = Omit<
  Partial<IExamSubject>,
  'examDate' | 'startTime' | 'endTime' | 'subjects' | 'notes' | 'totalMarks' | 'passingMarks'
> & {
  notes?: string | null;
  totalMarks?: number | string | null;
  passingMarks?: number | string | null;
  electiveGroupSubjects?: ScheduleSubject[];
  subjects?: ScheduleSubject[];
  electiveGroupColor?: string;
  examDate?: string | Dayjs | null;
  startTime?: string | Dayjs | null;
  endTime?: string | Dayjs | null;
  date?: string;
  scheduleDate?: string;
  fromTime?: string;
  toTime?: string;
  start?: string;
  end?: string;
  marks?: number;
  passingMark?: number;
};

export interface IExamFormValues {
  id?: string;
  createdBy?: string;
  createdByName?: string;
  standardId?: string;
  standard?: string;
  divisionIds?: string[];
  lastUpdatedAt?: string;
  examId: string;
  examType: string;
  examTypeName: string;
  examName: string;
  className: string;
  gradingScaleId?: string | null;
  divisions: string[];
  /** Single array for ALL steps — replaces the old selectedSubjects + subjects split */
  subjects: IExamSubject[];
  description: string;
  isRoomAssign: boolean;
  syncToAcademicCalendar: boolean;
  /** key: subjectId → divisionId → { roomIds, capacity } */
  roomDetails: IRoomDetails;
  status?: number;
  startDate?: string;
  endDate?: string;
  startDateTime?: string;
  endDateTime?: string;
  startTime?: string;
  endTime?: string;
  creatorName?: string;
  standardName?: string;
  issueCount?: number;
  warningCount?: number;
  missingRoomAssignmentCount?: number;
  subjectCount?: number;
}

// Legacy aliases kept for gradual migration — remove after all consumers are updated
/** @deprecated Use IExamSubject */
export type IExamTime = IExamSubject;
/** @deprecated Use IDivisionRoomDetail inside IRoomDetails */
export interface ISubjectRoomDetail {
  divisions: Record<string, IDivisionRoomDetail>;
  copyPastSubject: string;
  examDate: string | Dayjs | null;
}

export type ExamPreview = Omit<
  Partial<IExamFormValues>,
  'subjects' | 'status' | 'startDate' | 'endDate' | 'startTime' | 'endTime'
> & {
  status?: number | string | null;
  startDate?: string | null;
  endDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
};

export interface IScheduledExamTableProps {
  isScheduleExamButton?: boolean;
  isAction?: boolean;
  data?: IExamFormValues[];
  openDialog?: boolean;
  setOpenDialog?: (value: boolean) => void;
  editData?: IExamFormValues | null;
  setEditData?: (value: IExamFormValues | null) => void;
  onDelete: (data: IExamFormValues) => void;
  onViewTimetable: (data: IExamFormValues) => void;
  getExams: {
    data?: {
      items?: IScheduledExam[];
      ongoingCount?: number;
      publishedCount?: number;
      completedCount?: number;
      pendingCount?: number;
      totalCount?: number;
    };
    isFetching?: boolean;
    isLoading?: boolean;
    isError?: boolean;
    error?: { status: number };
    refetch: () => unknown;
  };
  activeStatus?: number;
  onStatusChange?: (status: number) => void;
  selectedClass?: string;
  onClassChange?: (classId: string) => void;
  dateRange?: [Dayjs | null, Dayjs | null];
  onDateRangeChange?: (range: [Dayjs | null, Dayjs | null]) => void;
  page?: number;
  rowsPerPage?: number;
  totalCount?: number;
  onServerPagination?: (page: number, rowsPerPage: number) => void;
  insightsOpen?: boolean;
  onOpenInsights?: () => void;
  onCloseInsights?: () => void;
}

export interface INewExamFormProps {
  onClose: () => void;
  onBusyChange?: (busy: boolean) => void;
  editData?: Pick<IExamFormValues, 'examId'> | null;
}
