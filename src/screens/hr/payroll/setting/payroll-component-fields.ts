import { hrPermissions } from 'src/constants/hr-menus';

export type ComponentKind = 'earning' | 'deduction';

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
