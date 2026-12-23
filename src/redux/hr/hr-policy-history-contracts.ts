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
