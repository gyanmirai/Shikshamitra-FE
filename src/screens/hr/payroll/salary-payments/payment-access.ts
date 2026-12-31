import type { GrantedPermission } from 'src/utils/permissions';
import type { SalaryPayment } from 'src/redux/hr/salary-payments-api';

import { hasGrantedPermission } from 'src/utils/permissions';
import { financePermissions } from 'src/constants/finance-menu';
import { hrPermissions, payslipViewPermission } from 'src/constants/hr-menus';

import { needsReview } from './salary-payment-labels';

export function salaryPaymentAccess(permissions?: GrantedPermission[]) {
  const canView = hasGrantedPermission(permissions, payslipViewPermission);
  const canRecord =
    canView && hasGrantedPermission(permissions, `${hrPermissions.payroll.generateSalarySlip}.Add`);
  const canPrepareSheet =
    canRecord &&
    hasGrantedPermission(permissions, hrPermissions.payroll.payrollStructureActions.add) &&
    hasGrantedPermission(permissions, `${hrPermissions.employee.list}.Edit`);
  const canReconcile =
    canView &&
    hasGrantedPermission(permissions, `${financePermissions.accounts.reconciliation}.View`) &&
    hasGrantedPermission(permissions, financePermissions.accounts.reconciliationAdd);

  return { canView, canRecord, canPrepareSheet, canReconcile };
}

export type PaymentAccess = ReturnType<typeof salaryPaymentAccess>;

export function paymentReviewAction(row: SalaryPayment, access: PaymentAccess) {
  if (row.isOwnPayslip || row.correctionPending) return null;
  if (needsReview(row))
    return access.canReconcile && row.paymentException?.canResolve ? 'resolve' : null;
  return access.canRecord && row.canOpenException ? 'open' : null;
}
