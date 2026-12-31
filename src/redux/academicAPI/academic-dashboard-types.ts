export type AcademicDashboardMode = 'admin' | 'leadership' | 'classTeacher' | 'teacher' | 'common';

export type AcademicDashboardClassAssignment = {
  id: string;
  academicYearId?: string | null;
  standardId: string;
  standardName: string;
  divisionId: string;
  divisionName: string;
  displayName: string;
};

export type AcademicDashboardContext = {
  defaultMode: AcademicDashboardMode;
  supportsSectionDashboard?: boolean;
  availableModes: AcademicDashboardMode[];
  displayName: string;
  classAssignments: AcademicDashboardClassAssignment[];
};

type AcademicDashboardReadinessItem = {
  key: string;
  title: string;
  status: 'complete' | 'partial' | 'missing' | string;
  severity: 'success' | 'critical' | 'warning' | 'info' | string;
  completedCount: number;
  totalCount: number;
  missingCount: number;
  description: string;
  actionLabel: string;
  actionHref: string;
};

type AcademicDashboardActionCenterItem = {
  id: string;
  title: string;
  summary: string;
  severity: 'critical' | 'warning' | 'info' | string;
  source: string;
  count: number;
  actionLabel: string;
  actionHref: string;
};

type AcademicDashboardDataHealthItem = {
  key: string;
  title: string;
  status: 'healthy' | 'needsAttention' | string;
  severity: 'success' | 'warning' | 'critical' | 'info' | string;
  detail: string;
  actionHref: string;
};

export type AdminAcademicDashboardData = {
  curriculumCompletion: number;
  totalStudents: number;
  totalTeachers: number;
  assignedSubjects: number;
  electiveGroups: number;
  pendingElectiveGroups: number;
  timetableRate: number;
  activeTimetables: number;
  pendingTimetables: number;
  conflictsCount: number;
  readinessRate: number;
  pendingGradeEntries: number;
  pendingEvaluations: number;
  upcomingExams: number;
  insights: Array<{
    title: string;
    summary: string;
    severity: 'critical' | 'warning' | 'info';
    source: string;
    actionLabel: string;
    actionHref: string;
  }>;
  recentActivities: Array<{
    id: string;
    action: string;
    actor: string;
    time: string;
    type: 'create' | 'update' | 'schedule' | 'configure' | 'publish' | 'delete';
  }>;
  configurationStatus: Array<{
    label: string;
    status: 'configured' | 'active' | 'missing' | 'complete' | 'partial';
    path: string;
    icon: string;
  }>;
  operationalStatus: Array<{
    module: string;
    status: string;
    level: 'success' | 'warning' | 'error' | 'info';
    progress: number;
    icon: string;
  }>;
  readinessItems?: AcademicDashboardReadinessItem[];
  actionCenterItems?: AcademicDashboardActionCenterItem[];
  dataHealthItems?: AcademicDashboardDataHealthItem[];
  subjectPassFailChart: {
    subjectNames: string[];
    passCounts: number[];
    failCounts: number[];
  };
  plannedVsActualProgressChart: {
    intervals: string[];
    plannedPercentages: number[];
    actualPercentages: number[];
  };
  classSyllabusProgressChart: {
    classNames: string[];
    completionPercentages: number[];
  };
};

export type AdminAcademicDashboardCurriculumData = Pick<
  AdminAcademicDashboardData,
  | 'curriculumCompletion'
  | 'totalStudents'
  | 'totalTeachers'
  | 'assignedSubjects'
  | 'electiveGroups'
  | 'pendingElectiveGroups'
  | 'insights'
  | 'configurationStatus'
>;

export type AdminAcademicDashboardTimetableData = Pick<
  AdminAcademicDashboardData,
  | 'timetableRate'
  | 'activeTimetables'
  | 'pendingTimetables'
  | 'conflictsCount'
  | 'insights'
  | 'configurationStatus'
  | 'operationalStatus'
>;

export type AdminAcademicDashboardAssessmentData = Pick<
  AdminAcademicDashboardData,
  | 'readinessRate'
  | 'pendingGradeEntries'
  | 'pendingEvaluations'
  | 'upcomingExams'
  | 'insights'
  | 'operationalStatus'
>;

export type AdminAcademicDashboardAnalyticsData = Pick<
  AdminAcademicDashboardData,
  'recentActivities' | 'subjectPassFailChart' | 'classSyllabusProgressChart'
>;

export type PrincipalAcademicDashboardData = {
  schoolPerformanceIndex: number;
  schoolAverageGrade: string;
  averageAttendance: string;
  totalTeachers: number;
  totalStudents: number;
  performanceIndexHelper: string;
  syllabusProgress: number;
  mathProgress: number;
  mathTarget: number;
  scienceProgress: number;
  scienceTarget: number;
  englishProgress: number;
  englishTarget: number;
  readinessRate: number;
  evaluationLag: string;
  upcomingExams: number;
  insights: Array<{
    title: string;
    summary: string;
    severity: 'critical' | 'warning' | 'info';
    source: string;
    actionLabel: string;
    actionHref?: string;
  }>;
  readinessItems?: AcademicDashboardReadinessItem[];
  actionCenterItems?: AcademicDashboardActionCenterItem[];
  dataHealthItems?: AcademicDashboardDataHealthItem[];
  chapterCompletionChart: {
    standardNames: string[];
    completionPercentages: number[];
  };
  subjectPassFailChart: {
    subjectNames: string[];
    passCounts: number[];
    failCounts: number[];
  };
  teacherPerformanceComparison: Array<{
    teacherName: string;
    averageScore: number;
  }>;
  upcomingExamsList: Array<{
    id: string;
    examName: string;
    date: string;
    time: string;
    className: string;
    roomName: string;
  }>;
  topPerformers: Array<{
    id: string;
    name: string;
    avatarUrl: string;
    totalMarks: number;
  }>;
  bottomPerformers: Array<{
    id: string;
    name: string;
    avatarUrl: string;
    totalMarks: number;
  }>;
};

export type PrincipalAcademicDashboardAnalyticsData = Pick<
  PrincipalAcademicDashboardData,
  | 'chapterCompletionChart'
  | 'subjectPassFailChart'
  | 'teacherPerformanceComparison'
  | 'upcomingExamsList'
  | 'topPerformers'
  | 'bottomPerformers'
>;

export type PrincipalAcademicDashboardOverviewData = Omit<
  PrincipalAcademicDashboardData,
  keyof PrincipalAcademicDashboardAnalyticsData
>;

export type PrincipalAcademicDashboardPerformanceData = Pick<
  PrincipalAcademicDashboardOverviewData,
  | 'schoolPerformanceIndex'
  | 'schoolAverageGrade'
  | 'averageAttendance'
  | 'totalTeachers'
  | 'totalStudents'
  | 'performanceIndexHelper'
>;

export type PrincipalAcademicDashboardCurriculumData = Pick<
  PrincipalAcademicDashboardOverviewData,
  | 'syllabusProgress'
  | 'mathProgress'
  | 'mathTarget'
  | 'scienceProgress'
  | 'scienceTarget'
  | 'englishProgress'
  | 'englishTarget'
>;

export type PrincipalAcademicDashboardOperationsData = Omit<
  PrincipalAcademicDashboardOverviewData,
  keyof PrincipalAcademicDashboardPerformanceData | keyof PrincipalAcademicDashboardCurriculumData
>;

export type TeacherAcademicDashboardData = {
  attendanceRate: number;
  todaysLecturesCount: number;
  lecturesDone: number;
  lecturesOngoing: number;
  pendingAttendanceClasses: number;
  assignedClassesCount: number;
  assignedSubjectsCount: number;
  systemAlertsCount: number;
  evaluationsRate: number;
  pendingHomework: number;
  pendingEvaluations: number;
  upcomingExams: number;
  studentsAttentionCount: number;
  insights: Array<{
    title: string;
    summary: string;
    severity: 'critical' | 'warning' | 'info';
    source: string;
    actionLabel: string;
    actionHref?: string;
  }>;
  readinessItems?: AcademicDashboardReadinessItem[];
  actionCenterItems?: AcademicDashboardActionCenterItem[];
  dataHealthItems?: AcademicDashboardDataHealthItem[];
  todaySchedule: Array<{
    id: string;
    time: string;
    subject: string;
    classDivision: string;
    room: string;
    status: 'completed' | 'ongoing' | 'upcoming';
    attendanceMarked: boolean;
  }>;
  pendingTasks: Array<{
    id: string;
    title: string;
    count: number;
    priority: 'high' | 'medium' | 'low';
    action: string;
    icon: string;
    path: string;
  }>;
  studentsAttention: Array<{
    id: string;
    name: string;
    classDivision: string;
    attendance: number | null;
    performance: number;
    warning: string;
    avatarUrl: string;
  }>;
  recentActivities: Array<{
    id: string;
    action: string;
    actor: string;
    time: string;
    type:
      | 'create'
      | 'update'
      | 'schedule'
      | 'configure'
      | 'publish'
      | 'delete'
      | 'info'
      | 'success'
      | 'secondary';
  }>;
  homeworkStatus: {
    completed: number;
    pending: number;
    graded: number;
  };
  upcomingExamsList: Array<{
    id: string;
    examName: string;
    date: string;
    time: string;
    className: string;
    roomName: string;
  }>;
  performanceDistribution: {
    excellent: number;
    good: number;
    average: number;
    needsImprovement: number;
  };
  chapterProgressChart: {
    standardNames: string[];
    completionPercentages: number[];
  };
};

export type TeacherAcademicDashboardAnalyticsData = Pick<
  TeacherAcademicDashboardData,
  'performanceDistribution' | 'chapterProgressChart'
>;

export type TeacherAcademicDashboardOverviewData = Omit<
  TeacherAcademicDashboardData,
  keyof TeacherAcademicDashboardAnalyticsData
>;

export type TeacherAcademicDashboardAssignmentsData = Pick<
  TeacherAcademicDashboardOverviewData,
  | 'attendanceRate'
  | 'todaysLecturesCount'
  | 'lecturesDone'
  | 'lecturesOngoing'
  | 'pendingAttendanceClasses'
  | 'assignedClassesCount'
  | 'assignedSubjectsCount'
  | 'pendingHomework'
  | 'todaySchedule'
>;

export type TeacherAcademicDashboardAttentionData = Pick<
  TeacherAcademicDashboardOverviewData,
  'studentsAttentionCount' | 'studentsAttention' | 'insights'
>;

export type TeacherAcademicDashboardAssessmentData = Omit<
  TeacherAcademicDashboardOverviewData,
  keyof TeacherAcademicDashboardAssignmentsData | keyof TeacherAcademicDashboardAttentionData
>;
