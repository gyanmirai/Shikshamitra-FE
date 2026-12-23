// Historical review formatting uses these data contracts only. Current requests live in
// appraisals-api, teacher-performance-pilot-api and school-cpd-api.
export enum PerformanceStaffCategory {
  Teacher = 0,
  ClassTeacher = 1,
  HodCoordinator = 2,
  PrincipalVicePrincipal = 3,
  Admin = 4,
  Accounts = 5,
  LibrarianLabAssistant = 6,
  Transport = 7,
  SecurityHousekeeping = 8,
  ItSupport = 9,
}

export enum PerformanceBoardType {
  GenericIndian = 0,
  CBSE = 1,
  GSEB = 2,
}

export enum PerformanceSqaaDomain {
  CurriculumPedagogyAssessment = 0,
  Infrastructure = 1,
  HumanResources = 2,
  LeadershipGovernance = 3,
  InclusivenessWellBeing = 4,
  BeneficiarySatisfaction = 5,
  ManagementSchoolProcesses = 6,
}

export enum PerformanceStageType {
  SelfAppraisal = 0,
  ReportingManager = 1,
  HodCoordinator = 2,
  PrincipalManagement = 3,
  HrVerification = 4,
}

export type PerformanceTemplateCriterion = {
  id?: string;
  templateId?: string;
  sectionId?: string;
  name: string;
  gujaratiName?: string | null;
  description?: string | null;
  sqaaDomain?: PerformanceSqaaDomain;
  weight: number;
  evidenceRequired: boolean;
  displayOrder: number;
};

export type PerformanceTemplateSection = {
  id?: string;
  templateId?: string;
  name: string;
  gujaratiName?: string | null;
  sqaaDomain?: PerformanceSqaaDomain;
  weight: number;
  displayOrder: number;
  criteria: PerformanceTemplateCriterion[];
};

export type PerformanceTemplate = {
  id: string;
  name: string;
  staffCategory: number;
  roleName?: string | null;
  ratingScaleMax: number;
  allowNotApplicable: boolean;
  status: number;
  description?: string | null;
  boardType?: PerformanceBoardType;
  gujaratiName?: string | null;
  sections: PerformanceTemplateSection[];
};

export type ProfessionalReviewCycle = {
  id: string;
  academicYearId?: string | null;
  name: string;
  cycleType: number;
  periodStart: string;
  periodEnd: string;
  selfReviewDueDate?: string | null;
  reviewerDueDate?: string | null;
  finalizationDueDate?: string | null;
  ratingScaleMax: number;
  allowNotApplicable: boolean;
  status: number;
  assignedCount: number;
  finalizedCount: number;
};

export type PerformanceReviewResponse = {
  id?: string;
  criterionId: string;
  rating?: number | null;
  isNotApplicable: boolean;
  comment?: string | null;
};

export type PerformanceReviewStage = {
  id: string;
  reviewAssignmentId: string;
  stageType: PerformanceStageType;
  reviewerEmployeeId?: string | null;
  status: number;
  summaryComment?: string | null;
  submittedAt?: string | null;
  responses: PerformanceReviewResponse[];
};

export type PerformanceEvidence = {
  id: string;
  reviewAssignmentId: string;
  criterionId?: string | null;
  title: string;
  fileName?: string | null;
  url?: string | null;
  notes?: string | null;
};

export type ProfessionalReview = {
  id: string;
  cycleId: string;
  cycleName: string;
  employeeId: string;
  employeeName: string;
  employeeIdentifier?: string | null;
  employeeRole?: string | null;
  templateId?: string | null;
  templateName?: string | null;
  finalScore?: number | null;
  finalRating?: string | null;
  communicationScore: number;
  problemSolvingScore: number;
  comments?: string | null;
  feedback?: string | null;
  status: number;
  submittedAt?: string | null;
  finalizedAt?: string | null;
  template?: PerformanceTemplate | null;
  stages?: PerformanceReviewStage[];
  outcome?: PerformanceOutcome | null;
};

export type PerformanceOutcome = {
  id: string;
  reviewAssignmentId: string;
  finalScore: number;
  finalRating: string;
  strengths?: string | null;
  improvementAreas?: string | null;
  recommendation: number;
  recommendationNotes?: string | null;
  incrementRecommended: boolean;
  promotionRecommended: boolean;
};

export type PerformanceDashboard = {
  activeCycles: number;
  pendingSelfReviews: number;
  pendingReviewerReviews: number;
  overdueReviews: number;
  finalizedReviews: number;
  trainingRecommendations: number;
  incrementRecommendations: number;
};

export type PerformanceSqaaEvidence = {
  domain: PerformanceSqaaDomain;
  templateCount: number;
  assignedReviewCount: number;
  mappedCriteria: number;
  evidenceRequiredCriteria: number;
  evidenceSubmitted: number;
  missingEvidence: number;
};

export type PerformanceSqaaReadinessDomain = PerformanceSqaaEvidence & {
  readinessPercentage: number;
  isReady: boolean;
};

export type PerformanceSqaaMissingEvidence = {
  reviewId: string;
  cycleId: string;
  cycleName: string;
  employeeId: string;
  employeeName: string;
  employeeIdentifier?: string | null;
  templateId: string;
  templateName: string;
  criterionId: string;
  criterionName: string;
  domain: PerformanceSqaaDomain;
};

export type PerformanceSqaaAuditPack = {
  generatedAt: string;
  overallReadinessPercentage: number;
  totalMappedCriteria: number;
  totalRequiredEvidence: number;
  totalEvidenceSubmitted: number;
  totalMissingEvidence: number;
  domains: PerformanceSqaaReadinessDomain[];
  missingEvidenceItems: PerformanceSqaaMissingEvidence[];
};
