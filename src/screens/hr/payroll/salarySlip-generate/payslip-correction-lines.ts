import type { PayslipCorrectionLine, PayslipCorrectionLineEdit } from 'src/redux/hr/payslip-api';

import { formatPayrollCurrency } from 'src/utils/payroll-currency';

export type CorrectionLineDraft = Omit<PayslipCorrectionLine, 'id'> & {
  key: string;
  id?: string;
  salaryTds?: PayslipCorrectionLineEdit['salaryTds'];
};
type Component = { name: string; amount: number };

export const SALARY_TDS = 'SALARY_TDS';

export const correctionLineDrafts = (lines: PayslipCorrectionLine[]): CorrectionLineDraft[] =>
  lines.map((line) => ({ ...line, key: line.id }));

const toEdit = (line: CorrectionLineDraft): PayslipCorrectionLineEdit => ({
  ...(line.id && { id: line.id }),
  ...(line.earningComponentId && { earningComponentId: line.earningComponentId }),
  name: line.name,
  amount: line.amount,
  isEarning: line.isEarning,
  reason: line.reason,
  ...(line.description && { description: line.description }),
  ...(line.salaryTds && { salaryTds: line.salaryTds }),
});

/** Sends the full editable list only when it changed. Omitting it keeps the saved lines. */
export function correctionLinesPayload(drafts: CorrectionLineDraft[], saved: PayslipCorrectionLine[]) {
  const editable = (lines: CorrectionLineDraft[]) =>
    lines.filter((line) => !line.isSystemGenerated).map(toEdit);
  const adjustments = editable(drafts);
  return JSON.stringify(adjustments) === JSON.stringify(editable(correctionLineDrafts(saved)))
    ? {}
    : { adjustments };
}

// Keep these names in step with SalaryTdsCalculator.IsIncomeTax in the API.
export const isIncomeTaxLine = (line: { name: string; isEarning: boolean }) =>
  !line.isEarning &&
  ['TDS', 'TAXDEDUCTEDATSOURCE', 'INCOMETAX', 'INCOMETAX(TDS)', 'INCOMETAXTDS'].includes(
    line.name.replace(/[ .]/g, '').toUpperCase()
  );

/** Shows what changed for each component, including components the correction adds or removes. */
export function compareComponents(before: Component[] | null, after: Component[]) {
  const total = (items: Component[]) =>
    items.reduce(
      (sums, item) => sums.set(item.name, (sums.get(item.name) ?? 0) + item.amount),
      new Map<string, number>()
    );
  const issued = total(before ?? after);
  const recalculated = total(after);
  return [...new Set([...issued.keys(), ...recalculated.keys()])].map((name) => {
    const previous = issued.get(name);
    const next = recalculated.get(name);
    if (next === undefined) return { name, text: `${formatPayrollCurrency(previous ?? 0)} (removed)` };
    if (previous === undefined) return { name, text: `${formatPayrollCurrency(next)} (added)` };
    return {
      name,
      text:
        Math.abs(previous - next) < 0.005
          ? formatPayrollCurrency(next)
          : `${formatPayrollCurrency(previous)} to ${formatPayrollCurrency(next)}`,
    };
  });
}
