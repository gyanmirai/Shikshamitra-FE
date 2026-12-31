import type { LeaveHalfDayPreview } from 'src/redux/hr/leaveApi';

import dayjs from 'dayjs';
import { EmployeeStatusType } from 'src/enums/employee-status-type';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';

import { formatLeaveCalendarDateForPayload } from './leave-dates';

export {
  isDateWithinAcademicYear,
  getAcademicYearStartMonth,
  parseApiDateWithoutTimezoneShift,
  formatLeaveCalendarDateForPayload,
  formatLeaveCalendarDateForDisplay,
  resolveAcademicYearIdForLeaveDate,
  shouldDisableMonthBeforeAcademicYearStart,
} from './leave-dates';

export const LEAVE_TARGET_EMPLOYEE_REQUIRED = 'HR:Leave:020033';
export const LEAVE_EMPLOYEE_NOT_FOUND = 'HR:Leave:020006';

export function selfLeaveAccessMessage(...errors: unknown[]): string | null {
  if (errors.some((error) => parseApiProblemDetail(error).errorCode === LEAVE_EMPLOYEE_NOT_FOUND)) {
    return 'HR needs to verify the staff profile linked to your account. Contact HR for help.';
  }
  if (errors.some((error) => (error as { status?: unknown } | null)?.status === 403)) {
    return 'You do not have access to My Leave. Contact HR for help.';
  }
  return null;
}

export const LEAVE_POLICY_NOT_FOUND = 'HR:Leave:020015';
export const LEAVE_MAX_DAYS_EXCEEDED = 'HR:Leave:020016';
export const LEAVE_INSUFFICIENT_BALANCE = 'HR:Leave:020017';
export const LEAVE_WORKED_DAYS = 'HR:Leave:WorkedDaysConfirmationRequired';
export const LEAVE_NOTICE_PERIOD = 'HR:Leave:020018';
export const LEAVE_PAST_DATE = 'HR:Leave:020013';
export const LEAVE_POLICY_INACTIVE = 'HR:Leave:020019';
export const LEAVE_DATES_OUTSIDE_ACADEMIC_YEAR = 'HR:Leave:020028';
export const LEAVE_NO_BUSINESS_DAYS_IN_RANGE = 'HR:Leave:020032';
export const SELF_EMPLOYEE_ID = 'self';
export const SELF_OPTION = { id: SELF_EMPLOYEE_ID, label: 'Self' } as const;
export const APPLY_LEAVE_ROW_ACTION_LABELS = ['View', 'Cancel'] as const;

export type HalfDayLeaveSession = 1 | 2;

export const HALF_DAY_SESSION_OPTIONS: { id: HalfDayLeaveSession; name: string }[] = [
  { id: 1, name: 'Morning' },
  { id: 2, name: 'Afternoon' },
];

export function getLeaveRequestSessionLabel(halfDay?: boolean, session?: number | null): string {
  if (!halfDay) return 'Full day';

  const sessionName = HALF_DAY_SESSION_OPTIONS.find(({ id }) => id === session)?.name;
  return `Half day (${sessionName ?? 'session unspecified'})`;
}

export type LeaveCenterContext = 'hr' | 'self';
export type LeaveCenterTab = 'team' | 'my-requests' | 'approvals' | 'balance';
export type LeaveAttachmentMode = 'hr' | 'self';
export type LeaveRequestMode = 'hr' | 'self';
export type EmployeeOption = {
  id: string;
  label: string;
  status?: EmployeeStatusType | number | string | null;
  employeeStatusType?: EmployeeStatusType | number | string | null;
};

export type LeavePolicyOption = {
  id?: string | null;
  rules?: Array<{
    id?: string | null;
    paidType?: string | null;
    entitlementMode?: string | null;
    isActive?: boolean | null;
    leaveCount?: number | null;
    isUnlimited?: boolean | null;
    minNoticeDays?: number | null;
    maxDaysPerRequest?: number | null;
    attachmentRequiredAfterDays?: number | null;
    allowHalfDay?: boolean | null;
    allowNegativeBalance?: boolean | null;
  }> | null;
};

export type PaidTypeOption = {
  id: 'Paid' | 'Unpaid';
  name: string;
  entitlementMode?: string | null;
  leaveCount?: number | null;
  isUnlimited?: boolean | null;
  color?: string | null;
};

export type LeaveBalanceBucket = {
  paidType?: string | null;
  leaveType?: string | null;
  leaveTypeName?: string | null;
  entitlementMode?: string | null;
  remainingDays?: number | string | null;
  isUnlimited?: boolean | null;
  unlimited?: boolean | null;
  allowNegativeBalance?: boolean | null;
};

export type EffectiveLeavePolicyPreview = {
  id?: string | null;
  allowedPaidTypes?: Array<string | null | undefined> | null;
  rules?: LeavePolicyOption['rules'];
} | null;

export interface LeaveRequestFormValuesForPayload {
  employee: EmployeeOption | null;
  paidType: string;
  startDate: dayjs.Dayjs | null;
  endDate: dayjs.Dayjs | null;
  halfDay: boolean;
  halfDaySession?: HalfDayLeaveSession | null;
  reason: string;
  docs: unknown;
}

export function getLeavePolicyMinNoticeDays(
  policy: LeavePolicyOption | null | undefined,
  paidType: string | null | undefined
): number | undefined {
  const rule = getActiveLeavePolicyRules(policy).find((item) => item.paidType === paidType);
  const noticeDays = rule?.minNoticeDays;
  return typeof noticeDays === 'number' && Number.isInteger(noticeDays) && noticeDays >= 0
    ? noticeDays
    : undefined;
}

export function getMinimumLeaveStartDate(
  minNoticeDays = 0,
  today: dayjs.ConfigType = dayjs()
): dayjs.Dayjs {
  return dayjs(today).startOf('day').add(minNoticeDays, 'day');
}

export function isLeaveNoticePeriodSatisfied(
  startDate: dayjs.Dayjs | null,
  minNoticeDays = 0,
  today: dayjs.ConfigType = dayjs()
): boolean {
  if (!startDate?.isValid()) {
    return true;
  }

  return !startDate.startOf('day').isBefore(getMinimumLeaveStartDate(minNoticeDays, today), 'day');
}

export function getLeaveNoticePeriodMessage(
  minNoticeDays = 0,
  today: dayjs.ConfigType = dayjs()
): string {
  return `Leave must be requested at least ${minNoticeDays} day(s) in advance. Earliest available date is ${getMinimumLeaveStartDate(minNoticeDays, today).format('DD-MM-YYYY')}.`;
}

export function shouldEnforceLeaveNoticePeriod(
  mode: LeaveRequestMode,
  isAdminUser: boolean,
  employee: EmployeeOption | null
): boolean {
  if (mode === 'self' || isAdminUser) {
    return mode === 'self';
  }

  return !employee?.id || employee.id === SELF_EMPLOYEE_ID;
}

/** Past dates are for HR entering another person's leave. Everyone's own request starts today or later. */
export function canEnterPastLeaveDates(
  mode: LeaveRequestMode,
  employee: EmployeeOption | null,
  authEmployeeId?: string
): boolean {
  return (
    mode !== 'self' &&
    Boolean(employee?.id) &&
    employee?.id !== SELF_EMPLOYEE_ID &&
    employee?.id !== authEmployeeId
  );
}

export function getActiveLeavePolicyRules(policy: LeavePolicyOption | null | undefined) {
  return (policy?.rules || []).filter((rule) => rule?.isActive !== false);
}

export function resolveLeavePolicyPreviewEmployeeId(
  employee: EmployeeOption | null | undefined,
  authEmployeeId: string | null | undefined,
  mode: LeaveRequestMode
): string | undefined {
  if (mode === 'self' || employee?.id === SELF_EMPLOYEE_ID) {
    return authEmployeeId || undefined;
  }

  return employee?.id || undefined;
}

export function isLeavePolicyPreviewEmployeeResolutionBlocked(
  employee: EmployeeOption | null | undefined,
  authEmployeeId: string | null | undefined,
  mode: LeaveRequestMode
): boolean {
  return (mode === 'self' || employee?.id === SELF_EMPLOYEE_ID) && !authEmployeeId;
}

const paidTypeLabel = (paidType: string) => (paidType === 'Unpaid' ? 'Unpaid' : 'Paid');

export function getVisiblePaidTypeOptionsForEffectivePolicy(
  leavePolicy: EffectiveLeavePolicyPreview,
  hasResolvedEmployee: boolean,
  isPreviewLoading = false,
  hasPreviewError = false
): PaidTypeOption[] {
  const fallback: PaidTypeOption[] = [
    { id: 'Paid', name: 'Paid', color: '#2E7D32' },
    { id: 'Unpaid', name: 'Unpaid', color: '#ED6C02' },
  ];
  if (!hasResolvedEmployee) {
    return fallback;
  }

  if (isPreviewLoading || hasPreviewError || !leavePolicy?.id) {
    return [];
  }

  const activeRules = getActiveLeavePolicyRules(leavePolicy);
  const allowedPaidTypes = new Set(
    [...(leavePolicy.allowedPaidTypes || []), ...activeRules.map((rule) => rule?.paidType)]
      .filter(Boolean)
      .map((item) => paidTypeLabel(String(item)))
  );
  if (allowedPaidTypes.size === 0) {
    return [];
  }

  return fallback
    .filter((item) => allowedPaidTypes.has(item.id))
    .map((item) => {
      const matchingRule = activeRules.find(
        (rule) => paidTypeLabel(String(rule?.paidType)) === item.id
      );
      return {
        ...item,
        entitlementMode: matchingRule?.entitlementMode,
        leaveCount: matchingRule?.leaveCount,
        isUnlimited: matchingRule?.isUnlimited,
      };
    });
}

export function isSelectedPaidTypeVisible(
  paidType: string | null | undefined,
  visiblePaidTypes: PaidTypeOption[] | null | undefined
): boolean {
  if (!paidType) {
    return true;
  }

  return (visiblePaidTypes || []).some((item) => item?.id === paidTypeLabel(paidType));
}

function toFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : null;
}

function isUnlimitedBalanceBucket(bucket: LeaveBalanceBucket): boolean {
  const remainingDays = toFiniteNumber(bucket.remainingDays);
  return Boolean(
    bucket.isUnlimited ||
    bucket.unlimited ||
    String(bucket.entitlementMode || '').toLowerCase() === 'unlimited' ||
    bucket.remainingDays === null ||
    remainingDays === null
  );
}

type LeaveBalancePage = { items?: LeaveBalanceBucket[] | null } | null | undefined;

export function findLeaveBalanceBucket(
  balanceData: LeaveBalancePage,
  paidType: string | null | undefined
): LeaveBalanceBucket | null {
  if (!paidType) {
    return null;
  }

  const normalizedPaidType = paidTypeLabel(paidType);
  return (
    (balanceData?.items || []).find((item: LeaveBalanceBucket) => {
      const itemPaidType = item.paidType ?? item.leaveTypeName ?? item.leaveType;
      return paidTypeLabel(String(itemPaidType || '')) === normalizedPaidType;
    }) || null
  );
}

export function getLeaveRequestBalanceWarning(
  balanceData: LeaveBalancePage,
  paidType: string | null | undefined,
  requestedUnits: number
): string | null {
  const bucket = findLeaveBalanceBucket(balanceData, paidType);
  if (
    !bucket ||
    requestedUnits <= 0 ||
    bucket.allowNegativeBalance ||
    isUnlimitedBalanceBucket(bucket)
  ) {
    return null;
  }

  const remainingDays = toFiniteNumber(bucket.remainingDays);
  if (remainingDays === null || requestedUnits <= remainingDays) {
    return null;
  }

  return `${paidTypeLabel(String(paidType))} leave balance is ${remainingDays} day(s), and the estimated request is ${requestedUnits} day(s). Final days and eligibility depend on the effective policy and staff work calendar, including weekends and holidays, and will be checked on submission.`;
}

export function buildCreateLeaveRequestFormData(
  values: LeaveRequestFormValuesForPayload,
  preview?: LeaveHalfDayPreview,
  confirmedEmployeeId?: string,
  confirmedWorkedDates: string[] = []
): FormData {
  const formData = new FormData();

  if (confirmedEmployeeId) {
    formData.append('forEmployeeId', confirmedEmployeeId);
  } else if (values.employee && values.employee.id !== SELF_EMPLOYEE_ID) {
    formData.append('forEmployeeId', values.employee.id);
  }

  formData.append('paidType', values.paidType);
  formData.append('startDate', formatLeaveCalendarDateForPayload(values.startDate));
  formData.append('endDate', formatLeaveCalendarDateForPayload(values.endDate));
  formData.append('halfDay', String(values.halfDay));
  if (values.halfDay && preview) {
    Object.entries(buildHalfDayConfirmation(preview)).forEach(([field, value]) => {
      formData.append(field, value);
    });
  } else if (values.halfDay && values.halfDaySession != null) {
    formData.append('halfDaySession', String(values.halfDaySession));
  }
  formData.append('reason', values.reason.trim());
  confirmedWorkedDates.forEach((date) => formData.append('confirmedWorkedDates', date));

  const { docs } = values;
  if (docs instanceof File) {
    formData.append('File', docs);
  } else if (Array.isArray(docs) && docs.length > 0 && docs[0] instanceof File) {
    formData.append('File', docs[0]);
  }

  return formData;
}

/** Days already marked as worked that this unpaid leave would remove pay for, when the server asks to confirm them. */
export function getWorkedDatesToConfirm(error: unknown): string[] {
  if (parseApiProblemDetail(error).errorCode !== LEAVE_WORKED_DAYS) return [];
  const problem = error as { data?: { workedDates?: unknown; data?: { workedDates?: unknown } } };
  const dates = problem.data?.data?.workedDates ?? problem.data?.workedDates;
  return Array.isArray(dates) ? dates.filter((date) => typeof date === 'string') : [];
}

export function buildHalfDayConfirmation(preview: LeaveHalfDayPreview) {
  return {
    confirmedDate: preview.date,
    shiftHalf: preview.shiftHalf,
    confirmedSchoolTimeZoneId: preview.schoolTimeZoneId,
    confirmedLeaveStart: preview.leaveStart,
    confirmedLeaveEnd: preview.leaveEnd,
    confirmedExpectedWorkStart: preview.expectedWorkStart,
    confirmedExpectedWorkEnd: preview.expectedWorkEnd,
  };
}

export function countLeaveUnits(
  startDate: dayjs.Dayjs | null,
  endDate: dayjs.Dayjs | null,
  halfDay: boolean
): number {
  if (!startDate?.isValid() || !endDate?.isValid()) {
    return 0;
  }

  if (halfDay) {
    return startDate.isSame(endDate, 'day') ? 0.5 : 0;
  }

  const start = startDate.startOf('day');
  const end = endDate.startOf('day');
  if (end.isBefore(start)) {
    return 0;
  }

  let count = 0;
  for (let cursor = start; !cursor.isAfter(end, 'day'); cursor = cursor.add(1, 'day')) {
    if (cursor.day() !== 0) {
      count += 1;
    }
  }

  return count;
}

export function buildEmployeeSelectOptions(
  employees: EmployeeOption[],
  isAdminUser: boolean
): EmployeeOption[] {
  const activeEmployees = employees.filter(isActiveEmployeeOption);
  return isAdminUser ? activeEmployees : [SELF_OPTION, ...activeEmployees];
}

export function isActiveEmployeeOption(employee: EmployeeOption): boolean {
  if (employee.id === SELF_EMPLOYEE_ID) {
    return true;
  }

  const status = employee.status ?? employee.employeeStatusType;
  if (status === undefined || status === null || status === '') {
    return false;
  }

  if (typeof status === 'number') {
    return status === EmployeeStatusType.Active;
  }

  const normalizedStatus = String(status).trim().toLowerCase();
  return normalizedStatus === 'active' || normalizedStatus === String(EmployeeStatusType.Active);
}

export function isAdminFromProfile(profile: unknown): boolean {
  if (!profile || typeof profile !== 'object' || !('role' in profile)) {
    return false;
  }

  const role = profile?.role;
  if (Array.isArray(role)) {
    return role.some((item) => String(item).toLowerCase() === 'admin');
  }

  return String(role || '').toLowerCase() === 'admin';
}

export function getLeaveCenterVisibleTabs(
  context: LeaveCenterContext,
  canReviewLeaves: boolean
): LeaveCenterTab[] {
  if (context === 'hr' && canReviewLeaves) {
    return ['team', 'approvals', 'balance', 'my-requests'];
  }
  return ['balance', 'my-requests'];
}

export function resolveLeaveCenterTab(
  requestedTab: LeaveCenterTab,
  visibleTabs: LeaveCenterTab[],
  fallbackTab: LeaveCenterTab
): LeaveCenterTab {
  if (visibleTabs.includes(requestedTab)) {
    return requestedTab;
  }

  if (visibleTabs.includes(fallbackTab)) {
    return fallbackTab;
  }

  return visibleTabs[0] ?? 'my-requests';
}

export function buildLeaveAttachmentDownloadPath(
  leaveRequestId: string,
  mode: LeaveAttachmentMode = 'hr'
): string {
  const encodedId = encodeURIComponent(leaveRequestId);
  return mode === 'self'
    ? `/leave-management/my/${encodedId}/attachment/download`
    : `/leave-management/${encodedId}/attachment/download`;
}

export function buildLeaveAttachmentDownloadUrl(
  leaveRequestId: string,
  mode: LeaveAttachmentMode = 'hr'
): string {
  const apiRoot = process.env.NEXT_PUBLIC_API_URL;
  const path = `/api${buildLeaveAttachmentDownloadPath(leaveRequestId, mode)}`;
  return apiRoot ? `${apiRoot.replace(/\/$/, '')}${path}` : path;
}

export function getLeaveAttachmentLabel(
  detail:
    { id?: string; attachmentFileName?: string | null; fileName?: string | null } | null | undefined
): string {
  return (
    detail?.attachmentFileName ||
    detail?.fileName ||
    (detail?.id ? `leave-attachment-${String(detail.id).slice(0, 8)}` : 'View attachment')
  );
}

export function isEmployeeSelectionValidForCreate(
  employee: EmployeeOption | null,
  isAdminUser: boolean
): boolean {
  return Boolean(employee?.id) && (!isAdminUser || employee?.id !== SELF_EMPLOYEE_ID);
}

export { parseApiProblemDetail };
