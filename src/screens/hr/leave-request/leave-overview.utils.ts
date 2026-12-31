import { normalizeLeaveStatus } from './leave-status.utils';

export interface LeaveBucketBreakdown {
  bucketId: string;
  bucketName: string;
  total: number;
  used: number;
  pendingDays: number;
  remaining: number;
  isUnlimited: boolean;
}

export interface LeaveOverviewData {
  totalLeaves: number;
  usedLeaves: number;
  remainingLeaves: number;
  pendingLeaveDays: number;
  bucketBreakdown: LeaveBucketBreakdown[];
}

export const EMPTY_LEAVE_OVERVIEW: LeaveOverviewData = {
  totalLeaves: 0,
  usedLeaves: 0,
  remainingLeaves: 0,
  pendingLeaveDays: 0,
  bucketBreakdown: [],
};

type LeaveType = { paidType?: string | null; leaveType?: string | null };
type Days = number | string | null;
type LeaveBalance = LeaveType & {
  leaveTypeName?: string | null;
  entitledDays?: Days;
  accruedDays?: Days;
  usedDays?: Days;
  pendingDays?: Days;
  remainingDays?: Days;
  isUnlimited?: boolean;
  unlimited?: boolean;
  entitlementMode?: string | number;
  allowNegativeBalance?: boolean;
};
type LeaveHistory = LeaveType & { status?: string | number; totalDays?: Days };
type LeavePage<T> = { items?: readonly T[] | null };

const UNLIMITED_REMAINING_DAYS_THRESHOLD = 1_000_000;

function toFiniteNumber(value: unknown): number {
  const numberValue = Number(value ?? 0);
  return Number.isFinite(numberValue) ? numberValue : 0;
}

function isUnlimitedLeaveBalance(item: LeaveBalance): boolean {
  const remainingDays = toFiniteNumber(item?.remainingDays);

  return Boolean(
    item?.isUnlimited ||
    item?.unlimited ||
    String(item?.entitlementMode || '').toLowerCase() === 'unlimited' ||
    remainingDays >= UNLIMITED_REMAINING_DAYS_THRESHOLD
  );
}

export function formatLeaveDays(value: number): string {
  if (!Number.isFinite(value)) {
    return '0';
  }

  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(value);
}

function normalizeLeaveTypeName(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

function getPaidType(item: LeaveType): string {
  return String(item?.paidType ?? item?.leaveType ?? '')
    .trim()
    .toLowerCase() === 'unpaid'
    ? 'Unpaid'
    : 'Paid';
}

function getLeaveUnits(item: LeaveHistory): number {
  return toFiniteNumber(item?.totalDays);
}

function hasAuthoritativePendingDays(items: readonly LeaveBalance[]): boolean {
  return items.some((item) => item?.pendingDays != null);
}

export function needsPendingHistory(balanceData?: LeavePage<LeaveBalance> | null): boolean {
  return balanceData?.items?.some((item) => item.pendingDays == null) ?? false;
}

function getPendingUnits(item: LeaveBalance): number {
  return toFiniteNumber(item?.pendingDays);
}

function getAccruedOrEntitledDays(item: LeaveBalance): number {
  return item?.accruedDays == null
    ? toFiniteNumber(item?.entitledDays)
    : toFiniteNumber(item?.accruedDays);
}

function resolvePendingDaysForBalanceItem({
  item,
  bucketName,
  pendingDaysByPaidType,
  pendingDaysByLeaveTypeName,
}: {
  item: LeaveBalance;
  bucketName: string;
  pendingDaysByPaidType: Map<string, number>;
  pendingDaysByLeaveTypeName: Map<string, number>;
}): number {
  if (item?.pendingDays != null) {
    return getPendingUnits(item);
  }

  const paidType = getPaidType(item);
  if (pendingDaysByPaidType.has(paidType)) {
    return pendingDaysByPaidType.get(paidType) ?? 0;
  }

  return pendingDaysByLeaveTypeName.get(normalizeLeaveTypeName(bucketName)) ?? 0;
}

export function shouldFetchHrEmployeeLeaveOverview({
  enabled,
  isSelfMode,
  academicYearId,
  employeeId,
}: {
  enabled: boolean;
  isSelfMode: boolean;
  academicYearId?: string | null;
  employeeId?: string | null;
}): boolean {
  return Boolean(enabled && !isSelfMode && academicYearId && employeeId);
}

export function buildLeaveOverview(
  balanceData?: LeavePage<LeaveBalance> | null,
  historyData?: LeavePage<LeaveHistory> | null
): LeaveOverviewData {
  const balanceItems = balanceData?.items ?? [];
  const historyItems = historyData?.items ?? [];

  if (!balanceItems.length) {
    return EMPTY_LEAVE_OVERVIEW;
  }

  const finiteBalanceItems = balanceItems.filter((item) => !isUnlimitedLeaveBalance(item));

  const totalLeaves = finiteBalanceItems.reduce(
    (sum: number, item) => sum + getAccruedOrEntitledDays(item),
    0
  );
  const usedLeaves = balanceItems.reduce(
    (sum: number, item) => sum + toFiniteNumber(item.usedDays),
    0
  );
  const remainingLeaves = finiteBalanceItems.reduce(
    (sum: number, item) => sum + toFiniteNumber(item.remainingDays),
    0
  );
  const useBalancePendingDays = hasAuthoritativePendingDays(balanceItems);
  const pendingItems = historyItems.filter(
    (item) => normalizeLeaveStatus(item?.status) === 'PENDING'
  );
  const pendingLeaveDays = useBalancePendingDays
    ? balanceItems.reduce((sum: number, item) => sum + getPendingUnits(item), 0)
    : pendingItems.reduce((sum: number, item) => sum + getLeaveUnits(item), 0);
  const pendingDaysByPaidType = new Map<string, number>();
  const pendingDaysByLeaveTypeName = new Map<string, number>();
  if (needsPendingHistory(balanceData)) {
    pendingItems.forEach((item) => {
      const paidType = getPaidType(item);
      const units = getLeaveUnits(item);
      pendingDaysByPaidType.set(paidType, (pendingDaysByPaidType.get(paidType) ?? 0) + units);
      const name = normalizeLeaveTypeName(item.leaveType);
      if (name)
        pendingDaysByLeaveTypeName.set(name, (pendingDaysByLeaveTypeName.get(name) ?? 0) + units);
    });
  }

  return {
    totalLeaves,
    usedLeaves,
    remainingLeaves,
    pendingLeaveDays,
    bucketBreakdown: balanceItems.map((item) => {
      const paidType = getPaidType(item);
      const bucketName = item.paidType ?? item.leaveTypeName ?? paidType;
      const bucketId = paidType;
      const isUnlimited = isUnlimitedLeaveBalance(item);
      const pendingDays = resolvePendingDaysForBalanceItem({
        item,
        bucketName,
        pendingDaysByPaidType,
        pendingDaysByLeaveTypeName,
      });

      return {
        bucketId,
        bucketName,
        total: isUnlimited ? 0 : getAccruedOrEntitledDays(item),
        used: toFiniteNumber(item.usedDays),
        pendingDays,
        remaining: isUnlimited ? 0 : toFiniteNumber(item.remainingDays),
        isUnlimited,
      };
    }),
  };
}
