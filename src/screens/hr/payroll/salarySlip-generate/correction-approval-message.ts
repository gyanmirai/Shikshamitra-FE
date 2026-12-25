import type { PayslipCorrectionApproval } from 'src/redux/hr/payslip-api';

export function correctionApprovalMessage(approval: PayslipCorrectionApproval): string | null {
  if (!approval.required || approval.canComplete) return null;
  if (approval.blockedCode === 'HR:Payroll:030052')
    return 'Payroll approval is paused. Resume it before completing this correction.';
  if (approval.blockedCode === 'HR:Payroll:030047')
    return 'Recalculate and review this correction again before it can be approved.';
  if (approval.blockedCode === 'HR:Payroll:030054')
    return 'You prepared part of this correction. Ask another person to recalculate and review it.';
  if (approval.blockedCode === 'HR:Payroll:030057')
    return 'You started this correction, so you cannot approve it. Cancel it and ask another person to start a new one.';
  return `${approval.approverName ?? 'The payroll approver'} must complete this correction.`;
}
