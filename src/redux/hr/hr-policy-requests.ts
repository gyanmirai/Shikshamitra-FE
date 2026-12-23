import { employeeType } from 'src/redux/tagTypes';

import type {
  PolicyListArgs,
  PolicyAssignmentPreviewArgs,
  PolicyHolidayImpactPreviewArgs,
} from './hr-policy-contracts';

export const buildPolicyListParams = ({
  academicYearId,
  maxResultCount = 50,
  skipCount = 0,
  search,
  isArchived,
  isActive,
}: PolicyListArgs) => ({
  academicYearId,
  maxResultCount,
  skipCount,
  search,
  isArchived,
  isActive,
});

export const policyInvalidationTags = [
  employeeType.attendanceRule,
  employeeType.runPayroll,
  employeeType.salarySlip,
];
export const impactHeaders = (token?: string) =>
  token ? { 'X-HR-Policy-Impact-Token': token } : undefined;

export const buildPolicyHolidayImpactPreviewParams = ({
  academicYearId,
  workCalendarPolicyId,
  payrollPolicyId,
  attendancePolicyId,
  fromDate,
  toDate,
  month,
}: PolicyHolidayImpactPreviewArgs) => ({
  academicYearId,
  workCalendarPolicyId,
  payrollPolicyId,
  attendancePolicyId,
  fromDate: month ? undefined : fromDate,
  toDate: month ? undefined : toDate,
  month,
});

export const buildPolicyAssignmentPreviewParams = ({
  academicYearId,
  date,
  employeeId,
  groupId,
}: PolicyAssignmentPreviewArgs) => ({
  academicYearId,
  date,
  employeeId: employeeId || undefined,
  groupId: groupId || undefined,
});
