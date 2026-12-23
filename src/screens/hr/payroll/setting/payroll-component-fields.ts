import type { PayrollComponentOption } from 'src/redux/hr/payroll-component-options';

import { hrPermissions } from 'src/constants/hr-menus';

export type ComponentKind = 'earning' | 'deduction';

export type PayrollComponentRecord = PayrollComponentOption & {
  description?: string | null;
  earningType?: string;
  deductionType?: string;
  calculationType?: string;
  calculationBase?: string;
  selectedDeductionComponentId?: string | null;
  customComponent?: { componentName?: string; componentOf?: string } | null;
  amount?: number | null;
  percentage?: number | null;
  visibleInPayslip?: boolean;
};

export const componentFields = {
  earning: {
    label: 'Earning',
    name: 'earningComponentName',
    type: 'earningType',
    dependency: 'selectedEarningComponentId',
    table: 'hr-earning-components',
    permission: hrPermissions.payroll.settings.earningComponents,
  },
  deduction: {
    label: 'Deduction',
    name: 'deductionComponentName',
    type: 'deductionType',
    dependency: 'selectedDeductionComponentId',
    table: 'hr-deduction-components',
    permission: hrPermissions.payroll.settings.deductionComponents,
  },
} as const;
