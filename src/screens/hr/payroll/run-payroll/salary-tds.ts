export const SALARY_TDS = 'SALARY_TDS';
export const MANUAL_SALARY_TDS = 'MANUAL_SALARY_TDS';

// Match SalaryTdsCalculator.IsWithheldIncomeTax for validation only. A name never authorizes withholding.
export const isSalaryTdsName = (name: string) =>
  ['TDS', 'TAXDEDUCTEDATSOURCE', 'INCOMETAX', 'INCOMETAX(TDS)', 'INCOMETAXTDS'].includes(
    name.trim().replace(/ \(\d{4}-\d{2} correction\)$/, '').replace(/[ .]/g, '').toUpperCase()
  );

export const reservedTdsName = 'Choose Manual salary TDS to enter a verified withholding amount.';
export const manualTdsReason = 'Explain how you verified the amount for this tax year. Exclude personal and bank details.';

export type SalaryTdsDraft = {
  annualSalary: string;
  priorWithholding: string;
  confirmedResidentSalaryOnly: boolean;
};

export const emptyTdsDraft: SalaryTdsDraft = {
  annualSalary: '',
  priorWithholding: '',
  confirmedResidentSalaryOnly: false,
};

export function salaryTdsRequest(month: string, { annualSalary, priorWithholding }: SalaryTdsDraft) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return { error: 'Choose a payroll month.' };
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(annualSalary) || Number(annualSalary) <= 0)
    return { error: 'Enter the projected salary for the tax year.' };
  if (!/^\d{1,10}$/.test(priorWithholding))
    return { error: 'Enter prior TDS in whole rupees, including zero.' };
  return { body: { month, annualSalary: Number(annualSalary), priorWithholding: Number(priorWithholding) } };
}
