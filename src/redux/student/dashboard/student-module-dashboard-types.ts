export type StudentDashboardMode = 'admin' | 'principal' | 'leadership' | 'teacher' | 'common';
export type StudentDashboardSectionKey = 'records' | 'admissions' | 'attendance';
export type StudentModuleDashboardLink = {
  id: string;
  label: string;
  description: string;
  href: string;
  icon: string;
  permission: string;
  visibilityPermission: string;
};
export type StudentModuleDashboardContext = {
  mode: StudentDashboardMode;
  displayName: string;
  scopeLabel: string;
  sections: StudentDashboardSectionKey[];
  links: StudentModuleDashboardLink[];
  myStudents: { studentId: string; name: string; relationship: string }[];
};
export type StudentModuleDashboardMetric = {
  id: string;
  label: string;
  value: number;
  tone: 'neutral' | 'success' | 'warning';
  href: string;
  permission: string;
};
export type StudentModuleDashboardSection = {
  key: StudentDashboardSectionKey;
  academicYearId: string;
  generatedAt: string;
  description: string;
  metrics: StudentModuleDashboardMetric[];
  classStrength: StudentDashboardClassStrength[];
  classStrengthTotalCount?: number;
  attentionItems?: StudentDashboardAttentionItem[];
  attentionTotalCount?: number;
  workGroups?: StudentModuleDashboardMetric[];
  onboardingTasks?: StudentModuleDashboardMetric[];
  pipelineStages?: { id: string; label: string; value: number }[];
  admissionWorkflows?: {
    id: string;
    name: string;
    version: number;
    stages: { id: string; label: string; value: number }[];
  }[];
  attendanceToday?: StudentDashboardAttendanceToday | null;
};
export type StudentDashboardClassStrengthPage = {
  totalCount: number;
  items: {
    standardId: string | null;
    className: string;
    boys: number | null;
    girls: number | null;
    notRecorded: number | null;
    otherRecorded: number | null;
    totalStudents: number;
  }[];
};
export type StudentDashboardClassStrength = {
  standardId: string | null;
  label: string;
  students: number;
  href: string;
  divisions?: { divisionId: string | null; label: string; students: number; href: string }[];
};
export type StudentDashboardAttentionItem = {
  caseId: string;
  studentId: string;
  studentName: string;
  className: string;
  divisionName: string | null;
  blocker: string;
  ownerName: string | null;
  dueAt: string | null;
  href: string;
};
export type StudentDashboardAttendanceToday = {
  studentAttendance?: { present: number; absent: number; onApprovedLeave: number } | null;
  schoolDate: string;
  schoolToday?: string;
  timeZone?: string;
  availability: 'available' | 'outsideYear' | 'noExpected';
  provisional: boolean;
  expected: number | null;
  missing: number | null;
  draft: number | null;
  submitted: number | null;
  review: number | null;
  href: string;
  missingHref?: string;
};
export type StudentDashboardScope = {
  boardId?: string;
  mediumId?: string;
  standardId?: string;
  divisionId?: string;
};
export type StudentDashboardFilterOptions = {
  boards: { id: string; name: string; parentId?: string | null }[];
  mediums: { id: string; name: string; parentId?: string | null }[];
  standards: { id: string; name: string; parentId?: string | null }[];
  divisions: { id: string; name: string; parentId?: string | null }[];
};
// Local cache partition only; authorization always comes from the authenticated API.
export type StudentDashboardQueryIdentity = { identityKey: string };
export type StudentDashboardSectionInput = StudentDashboardQueryIdentity &
  StudentDashboardScope & {
    section: StudentDashboardSectionKey;
    academicYearId: string;
    date?: string;
  };
export type StudentDashboardClassStrengthInput = Omit<
  StudentDashboardSectionInput,
  'section' | 'date'
>;

export type TeacherDashboardClass = {
  boardId: string;
  mediumId: string;
  boardName: string;
  mediumName: string;
  standardId: string;
  divisionId: string;
  className: string;
  divisionName: string;
  studentsHref?: string | null;
  pendingLeaveHref?: string | null;
};

export type TeacherDashboardRegister = TeacherDashboardClass & {
  status: 'missing' | 'draft' | 'submitted' | 'review' | 'notScheduled';
  present?: number | null;
  absent?: number | null;
  onApprovedLeave?: number | null;
  href?: string | null;
  canMark: boolean;
};

export type TeacherStudentDashboard = {
  schoolDate: string;
  schoolToday: string;
  availability: 'available' | 'outsideYear';
  provisional: boolean;
  classes: TeacherDashboardClass[];
  activeStudents?: number | null;
  registers?: TeacherDashboardRegister[] | null;
  absentCount?: number | null;
  absences?:
    | {
        studentId: string;
        name: string;
        className: string;
        divisionName: string;
        href?: string | null;
      }[]
    | null;
  pendingLeaveCount?: number | null;
  studentsHref?: string | null;
  pendingLeaveHref?: string | null;
  canViewBirthdays: boolean;
  canViewTrend: boolean;
};

export type TeacherStudentDashboardTrend = {
  from: string | null;
  to: string | null;
  points: { date: string; percentage: number | null }[];
  belowTargetCount: number;
  threshold: number;
  reportHref?: string | null;
  belowTargetHref?: string | null;
};

export type TeacherStudentDashboardInput = StudentDashboardQueryIdentity & {
  academicYearId: string;
  divisionId?: string;
  date?: string;
};

export type TeacherStudentDashboardTrendInput = Omit<TeacherStudentDashboardInput, 'date'> & {
  from?: string;
  to?: string;
};
