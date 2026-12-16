import type { HRDashboardPayrollPreview } from 'src/redux/hr/hrDashboardApi';

export function validatedPayrollPreview(data?: HRDashboardPayrollPreview) {
  if (!data || !/^\d{4}-(0[1-9]|1[0-2])$/.test(data.month)) return undefined;
  const counts = [
    data.employeeCount,
    data.reviewedCount,
    data.lockedCount,
    data.pendingCount,
    data.missingAttendanceCount,
    data.missingSalaryStructureCount,
    data.policyConfigurationIssueCount,
  ];
  if (counts.some((count) => !Number.isSafeInteger(count) || count < 0)) return undefined;
  if (data.reviewedCount + data.lockedCount + data.pendingCount !== data.employeeCount)
    return undefined;
  if (
    typeof data.canPreview !== 'boolean' ||
    typeof data.canLock !== 'boolean' ||
    !Array.isArray(data.blockingIssues)
  )
    return undefined;
  return data;
}

export function getPayrollReadiness(data: HRDashboardPayrollPreview, current: boolean) {
  if (!current) {
    return {
      label: 'Saved count',
      description: 'These are saved counts. Refresh to confirm payroll readiness.',
    };
  }
  if (data.employeeCount > 0 && data.lockedCount === data.employeeCount) {
    return { label: 'All locked', description: 'All staff in this scope have issued payslips.' };
  }
  if (
    data.canLock &&
    data.employeeCount > 0 &&
    data.reviewedCount === data.employeeCount &&
    !data.blockingIssues.length
  )
    return { label: 'Ready to lock', description: 'Payroll is ready to lock.' };
  return {
    label: 'Needs review',
    description: data.canPreview ? 'Preview is available for review.' : 'Payroll is blocked.',
  };
}
