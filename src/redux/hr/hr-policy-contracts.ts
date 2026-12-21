export type PolicyStatus = 'draft' | 'active' | 'archived';
export type EditablePolicyStatus = Exclude<PolicyStatus, 'archived'>;

export type PagedResult<T> = {
  items: T[];
  totalCount: number;
};

export type WorkCalendarPolicy = {
  id: string;
  academicYearId: string;
  name: string;
  status: PolicyStatus;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  weeklyOffPattern: string;
  customWeeklyOffs: number[];
  holidaySyncMode: string;
  holidays?: WorkCalendarHoliday[];
  holidaySummary?: WorkCalendarHolidaySummary;
  version: number;
  creationTime?: string | null;
  creatorId?: string | null;
  lastModificationTime?: string | null;
  lastModifierId?: string | null;
  createdAt?: string | null;
  lastUpdatedAt?: string | null;
};

export type WorkCalendarHoliday = {
  id?: string | null;
  workCalendarPolicyId?: string | null;
  academicYearId: string;
  date: string;
  fromDate?: string | null;
  toDate?: string | null;
  dayCount?: number | null;
  holidayName: string;
  source: 'central_calendar' | 'manual' | string;
  calendarHolidayId?: string | null;
  isIncluded: boolean;
  notes?: string | null;
};

export type WorkCalendarHolidaySummary = {
  totalCount: number;
  includedCount: number;
  removedCount: number;
  manualCount: number;
  centralCount: number;
};

export type PayrollPolicy = {
  id: string;
  academicYearId: string;
  workCalendarPolicyId: string;
  name: string;
  status: PolicyStatus;
  isDefault: boolean;
  dayCalculationType: string;
  manualDays?: number | null;
  manualMonthDays: Array<{ year: number; month: number; manualDays: number }>;
  saturdayWorkPolicy: string;
  holidayOverrides: Array<{
    date: string;
    holidayName: string;
    includedInPayroll: boolean;
    calendarHolidayId?: string | null;
  }>;
  version: number;
  creationTime?: string | null;
  creatorId?: string | null;
  lastModificationTime?: string | null;
  lastModifierId?: string | null;
  createdAt?: string | null;
  lastUpdatedAt?: string | null;
};

export type AttendancePolicy = {
  id: string;
  academicYearId: string;
  workCalendarPolicyId: string;
  workCalendarPolicyName?: string | null;
  name: string;
  status: PolicyStatus;
  isDefault: boolean;
  captureMode: 'manual_status' | 'manual_with_time' | 'integrated';
  fullDayThresholdPercentage: number;
  halfDayThresholdPercentage: number;
  absentThresholdPercentage: number;
  missingPunchBehavior: string;
  manualCorrectionAllowed: boolean;
  graceTime: number;
  maxLateAllowedPerMonth: number;
  penaltyType: string;
  penaltyCountThreshold: number;
  penaltyDeductionAmount?: number | null;
  earlyExitEnabled: boolean;
  earlyExitGraceTime: number;
  overtimeEnabled: boolean;
  overtimeRate?: string | null;
  minOvertimeMinutes?: number | null;
  holidayWorkBehavior: string;
  payrollPreviewEnabled: boolean;
  version: number;
  creationTime?: string | null;
  creatorId?: string | null;
  lastModificationTime?: string | null;
  lastModifierId?: string | null;
  createdAt?: string | null;
  lastUpdatedAt?: string | null;
};

export type LeavePolicySummary = {
  id: string;
  academicYearId?: string;
  name?: string;
  policyTitle?: string;
  title?: string;
  status?: PolicyStatus | string;
  isDefault?: boolean;
  allowedPaidTypes?: string[];
  rules?: Array<{
    id?: string;
    paidType: 'Paid' | 'Unpaid' | string;
    entitlementMode?: 'Limited' | 'Unlimited' | string;
    leaveCount?: number | null;
    isUnlimited?: boolean;
    requiresApproval?: boolean;
    allowHalfDay?: boolean;
    allowNegativeBalance?: boolean;
    minNoticeDays?: number | null;
    maxDaysPerRequest?: number | null;
    attachmentRequiredAfterDays?: number | null;
  }>;
};

export type HrPolicyAssignment = {
  payrollPolicyName?: string | null;
  attendancePolicyName?: string | null;
  leavePolicyName?: string | null;
  id: string;
  academicYearId: string;
  targetType: 'employee' | 'group';
  targetKey: string;
  targetDisplayName?: string | null;
  targetOrganizationNames?: string[] | null;
  attendancePolicyId: string;
  payrollPolicyId: string;
  leavePolicyId?: string | null;
  effectiveFrom: string;
  effectiveTo?: string | null;
  isActive: boolean;
  priority: number;
  assignmentReason?: string | null;
  creationTime?: string | null;
  creatorId?: string | null;
  lastModificationTime?: string | null;
  lastModifierId?: string | null;
  createdAt?: string | null;
  lastUpdatedAt?: string | null;
};

export type CreateUpdateWorkCalendarPolicy = Omit<
  Partial<WorkCalendarPolicy>,
  'id' | 'version' | 'createdAt' | 'lastUpdatedAt' | 'status'
> & {
  status?: EditablePolicyStatus;
};

export type CreateUpdatePayrollPolicy = Omit<
  Partial<PayrollPolicy>,
  'id' | 'version' | 'createdAt' | 'lastUpdatedAt' | 'status'
> & {
  status?: EditablePolicyStatus;
};

export type CreateUpdateAttendancePolicy = Omit<
  Partial<AttendancePolicy>,
  'id' | 'version' | 'createdAt' | 'lastUpdatedAt' | 'status'
> & {
  status?: EditablePolicyStatus;
};

export type CreateUpdateHrPolicyAssignment = Omit<
  Partial<HrPolicyAssignment>,
  'id' | 'createdAt' | 'lastUpdatedAt'
>;

export type EmployeePolicyOverrideRequest = {
  employeeId: string;
  academicYearId: string;
  assignmentId?: string | null;
  payrollPolicyId: string;
  attendancePolicyId: string;
  leavePolicyId: string;
  effectiveFrom: string;
  effectiveTo?: string | null;
  assignmentReason?: string | null;
  confirmationToken?: string | null;
};

export type DisableEmployeePolicyOverrideRequest = {
  employeeId: string;
  academicYearId: string;
  assignmentId?: string | null;
  effectiveDate: string;
  assignmentReason?: string | null;
  confirmationToken?: string | null;
};

export type EffectiveEmployeePolicies = {
  employeeId: string;
  academicYearId?: string;
  date: string;
  assignment?: HrPolicyAssignment | null;
  policySource: string;
  matchedAssignmentId?: string | null;
  matchedTargetType?: string | null;
  matchedTargetKey?: string | null;
  matchedTargetDisplayName?: string | null;
  matchedPriority?: number | null;
  attendancePolicy: AttendancePolicy;
  payrollPolicy: PayrollPolicy;
  leavePolicy?: LeavePolicySummary | null;
  attendanceWorkCalendarPolicy?: WorkCalendarPolicy | null;
  payrollWorkCalendarPolicy?: WorkCalendarPolicy | null;
  resolutionSteps?: EffectivePolicyResolutionStep[];
  resolutionSummary?: string | null;
  riskSummary?: string | null;
  recommendedAction?: string | null;
};

export type EffectivePolicyResolutionStep = {
  source: string;
  targetType: string;
  targetKey?: string | null;
  targetDisplayName?: string | null;
  assignmentId?: string | null;
  priority?: number | null;
  status: 'matched' | 'skipped' | string;
  skipReason: string;
  payrollPolicyId?: string | null;
  attendancePolicyId?: string | null;
  leavePolicyId?: string | null;
};

export type PolicyAssignmentResolutionPreview = {
  current: EffectiveEmployeePolicies;
  proposed?: EffectiveEmployeePolicies | null;
  isComplete: boolean;
  scope: 'selected_staff' | 'selected_group_only';
  unavailableReason?: string | null;
};

export type PolicyAssignmentResolutionPreviewArgs = {
  assignmentId?: string;
  assignment: CreateUpdateHrPolicyAssignment;
  date: string;
  sampleEmployeeId?: string;
};

export type PolicyHolidayImpactPreview = {
  academicYearId: string;
  workCalendarPolicyId?: string | null;
  payrollPolicyId?: string | null;
  attendancePolicyId?: string | null;
  items: Array<{
    date: string;
    fromDate?: string | null;
    toDate?: string | null;
    dayCount?: number | null;
    calendarHolidayId: string;
    holidayName: string;
    workCalendarPolicyId?: string | null;
    workCalendarPolicyName?: string | null;
    calendarSource: string;
    attendanceImpact: string;
    isAttendanceWorkingDay: boolean;
    isPunchRequired: boolean;
    holidayWorkBehavior: string;
    payrollImpact: string;
    isPaidInPayroll: boolean;
    payableUnit: number;
    payrollBasisDayDelta?: number;
    payrollOverrideSource: string;
    attendanceBehaviorText?: string;
    payrollBasisImpactText?: string;
    hasDifference: boolean;
  }>;
};

export type HrPolicyImpactSeverity = 'info' | 'warning' | 'blocking';

export type HrPolicyImpactWarning = {
  severity: HrPolicyImpactSeverity;
  code: string;
  message: string;
  conflict?: HrPolicyAssignmentConflict | null;
};

export type HrPolicyImpactPreview = {
  policyType: string;
  policyId?: string | null;
  academicYearId: string;
  action: string;
  currentVersion?: number | null;
  proposedVersion?: number | null;
  affectedEmployeeCount: number;
  affectedAssignmentCount: number;
  affectedEmployees: Array<{
    employeeId: string;
    employeeCode: string;
    employeeName: string;
    department?: string | null;
    roleId?: string | null;
    shiftId?: string | null;
    employeeType?: string | null;
  }>;
  affectedPayrollMonths: Array<{
    year: number;
    month: number;
    label: string;
    count: number;
    status: string;
  }>;
  lockedPayrollMonths: Array<{
    year: number;
    month: number;
    label: string;
    count: number;
    status: string;
  }>;
  affectedAttendanceEvaluationMonths: Array<{
    year: number;
    month: number;
    label: string;
    count: number;
    status: string;
  }>;
  hasStalePayrollRisk: boolean;
  warnings: HrPolicyImpactWarning[];
  effectiveAssignmentConflicts?: HrPolicyEffectiveAssignmentConflict[];
  requiresConfirmation?: boolean;
  confirmationToken?: string | null;
  expiresAt?: string | null;
  blockingWarnings?: HrPolicyImpactWarning[];
  ruleDifferencesStatus?: 'calculated' | 'new_policy' | 'not_calculated';
  ruleDifferences?: HrPolicyVersionCompare['differences'];
  resolutionSummary?: string | null;
  riskSummary?: string | null;
  recommendedAction?: string | null;
};

export type HrPolicyEffectiveAssignmentConflict = {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  date: string;
  winningAssignment?: HrPolicyEffectiveAssignmentCandidate | null;
  candidateAssignments: HrPolicyEffectiveAssignmentCandidate[];
};

export type HrPolicyEffectiveAssignmentCandidate = {
  assignmentId?: string | null;
  targetType: string;
  targetKey: string;
  targetDisplayName?: string | null;
  payrollPolicyId: string;
  payrollPolicyName: string;
  attendancePolicyId: string;
  attendancePolicyName: string;
  leavePolicyId?: string | null;
  leavePolicyName?: string | null;
  effectiveFrom: string;
  effectiveTo?: string | null;
  priority: number;
  status: string;
  skipReason: string;
};

export type HrPolicyAssignmentConflict = {
  assignmentId: string;
  targetType: string;
  targetKey: string;
  targetDisplayName?: string | null;
  payrollPolicyId: string;
  payrollPolicyName: string;
  attendancePolicyId: string;
  attendancePolicyName: string;
  leavePolicyId?: string | null;
  leavePolicyName?: string | null;
  effectiveFrom: string;
  effectiveTo?: string | null;
  priority: number;
  suggestedFixes: string[];
};

export type HrPolicyAuditSummary = {
  policyType: string;
  policyId: string;
  name: string;
  version: number;
  creationTime: string;
  creatorId?: string | null;
  createdByName?: string | null;
  lastModificationTime?: string | null;
  lastModifierId?: string | null;
  lastModifiedByName?: string | null;
  lastDefaultSetSummary?: string | null;
  latestAssignmentReason?: string | null;
  events?: Array<{
    timestamp: string;
    actorId?: string | null;
    actorName?: string | null;
    action: string;
    sourceMethod?: string | null;
    changedFieldsSummary?: string | null;
  }>;
};

export type HrAuditChangedField = {
  field: string;
  oldValue?: string | null;
  newValue?: string | null;
};

export type HrAuditEvent = {
  id: string;
  academicYearId?: string | null;
  entityType: string;
  entityId: string;
  entityName: string;
  action: string;
  actorUserId?: string | null;
  actorNameSnapshot?: string | null;
  occurredAt: string;
  occurredAtUtc?: string;
  occurredAtDisplay?: string;
  actorDisplayName?: string;
  actionLabel?: string;
  reason?: string | null;
  summary: string;
  changedFields: HrAuditChangedField[];
  changedFieldCount?: number;
  contextJson?: string | null;
  correlationId?: string | null;
  sourceAuditLogId?: string | null;
};

export type HrAuditEventListArgs = {
  payrollMonth?: string;
  academicYearId?: string;
  entityType?: string;
  entityId?: string;
  action?: string;
  actorUserId?: string;
  fromDate?: string;
  toDate?: string;
  search?: string;
  skipCount?: number;
  maxResultCount?: number;
  sorting?: string;
};

export type HrPolicyType = 'work_calendar' | 'payroll' | 'attendance';
export type HrPolicyVersionType = HrPolicyType | 'leave';

export type HrPolicyVersion = {
  id: string;
  policyType: HrPolicyVersionType;
  policyId: string;
  academicYearId: string;
  versionNumber: number;
  name: string;
  status: string;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  changeAction: string;
  changeReason?: string | null;
  creationTime: string;
  creatorId?: string | null;
  createdByName?: string | null;
  summary?: string | null;
  changedFieldCount?: number;
  snapshotJson: string;
};

export type HrPolicyVersionCompare = {
  policyType: HrPolicyVersionType;
  policyId: string;
  fromVersion: HrPolicyVersion;
  toVersion: HrPolicyVersion;
  differences: Array<{
    field: string;
    fromValue?: string | null;
    toValue?: string | null;
    fieldKey?: string;
    fieldLabel?: string;
    category?: string;
    fromDisplayValue?: string | null;
    toDisplayValue?: string | null;
    fromRawValue?: string | null;
    toRawValue?: string | null;
  }>;
};

export type PolicyListArgs = {
  isActive?: boolean;
  payrollPolicyId?: string;
  attendancePolicyId?: string;
  leavePolicyId?: string;
  activeOnDate?: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  academicYearId?: string;
  maxResultCount?: number;
  skipCount?: number;
  search?: string;
  targetType?: string;
  isArchived?: boolean;
};

export type PolicyHolidayImpactPreviewArgs = {
  academicYearId?: string;
  workCalendarPolicyId?: string;
  payrollPolicyId?: string;
  attendancePolicyId?: string;
  fromDate?: string;
  toDate?: string;
  month?: string;
};

export type PolicyAssignmentPreviewArgs = {
  selfService?: boolean;
  academicYearId?: string;
  date?: string;
  employeeId?: string;
  groupId?: string;
};
