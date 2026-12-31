export type RecordsOutcome =
  'Promote' | 'Repeat' | 'Hold' | 'Graduate' | 'Withdraw' | 'Transfer' | 'Return';
export type StudentDirectoryColumnFilter = {
  column: 'name' | 'grNumber' | 'classDivision' | 'rollNo' | 'status';
  operator:
    'contains' | 'equals' | 'startsWith' | 'endsWith' | 'greaterThan' | 'lessThan' | 'between';
  value?: string;
  min?: number;
  max?: number;
};
export type StudentDirectoryInput = {
  columnFilters?: StudentDirectoryColumnFilter[];
  skipCount?: number;
  maxResultCount?: number;
  search?: string;
  sorting?: string;
  population?: 'All' | 'Active' | 'Former';
  academicYearId?: string;
  studentId?: string;
  studentIds?: string[];
  includeActiveStudentList?: boolean;
  requireEnrollment?: boolean;
  activeEnrollmentOnly?: boolean;
  includePendingDetails?: boolean;
  boardId?: string;
  mediumId?: string;
  academicMediumStageId?: string;
  standardId?: string;
  divisionId?: string;
  boardIds?: string[];
  mediumIds?: string[];
  standardIds?: string[];
  divisionIds?: string[];
};
export type StudentDirectoryOption = {
  boardType?: string;
  id: string;
  name: string;
  parentId?: string | null;
  stageId?: string | null;
};
export type StudentDirectoryOptions = {
  academicYears: StudentDirectoryOption[];
  boards: StudentDirectoryOption[];
  mediums: StudentDirectoryOption[];
  stages?: StudentDirectoryOption[];
  standards: StudentDirectoryOption[];
  divisions: StudentDirectoryOption[];
};
export type StudentDirectoryItem = {
  id: string;
  studentId: string;
  firstName?: string | null;
  middleName?: string | null;
  lastName?: string | null;
  grNumber?: string | null;
  grNo?: number | null;
  rollNo?: number | null;
  status: number | string;
  pendingDetailsCount?: number | null;
  academicYearId?: string | null;
  isCurrentAcademicYear?: boolean | null;
  standardId?: string | null;
  standardName?: string | null;
  divisionId?: string | null;
  divisionName?: string | null;
  academicMediumId?: string | null;
  academicMediumName?: string | null;
  entrySource:
    | 'ActivatedOnboarding'
    | 'CompletedOnboarding'
    | 'LegacyOverride'
    | 'LegacyNeedsApproval'
    | 'ActiveStudentList';
  hasPhoto: boolean;
  maskedFields: string[];
};
export type RecordsPage<T> = { items: T[]; totalCount: number };
