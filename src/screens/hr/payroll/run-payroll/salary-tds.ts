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

export const supportsSalaryTds = (monthKey: string) =>
  /^(2026-(0[4-9]|1[0-2])|2027-0[1-3])$/.test(monthKey);

// Keep the preview in integer paise until annual rounding. The API recomputes before saving.
export function salaryTds(monthKey: string, draft: SalaryTdsDraft) {
  if (!supportsSalaryTds(monthKey))
    return { error: 'Use manual review outside April 2026 to March 2027.' };
  const { annualSalary, priorWithholding } = draft;
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(annualSalary) || Number(annualSalary) <= 0)
    return { error: 'Enter the projected salary for the tax year.' };
  const [whole, fraction = ''] = annualSalary.split('.');
  const paise = Number(whole + fraction.padEnd(2, '0'));
  if (paise > 507500000) return { error: 'Review surcharge and TDS manually for this salary.' };
  if (!/^\d{1,7}$/.test(priorWithholding))
    return { error: 'Enter prior TDS in whole rupees, including zero.' };
  const taxable = Math.max(0, Math.round(paise / 1000) * 10 - 75000);
  let taxPaise = Math.max(0, taxable - 2400000) * 30;
  for (let band = 1; band <= 5; band += 1) {
    taxPaise += Math.min(400000, Math.max(0, taxable - band * 400000)) * band * 5;
  }
  taxPaise = Math.min(taxPaise, Math.max(0, taxable - 1200000) * 100);
  const liability = Math.round((taxPaise * 104) / 100000) * 10;
  const balance = liability - Number(priorWithholding);
  if (balance < 0) return { error: 'Prior TDS exceeds annual tax. Review manually.' };
  const month = Number(monthKey.slice(5));
  const remaining = month < 4 ? 4 - month : 16 - month;
  return {
    liability,
    remaining,
    amount: Math.round(balance / remaining),
    input: {
      annualSalary: Number(annualSalary),
      priorWithholding: Number(priorWithholding),
      confirmedResidentSalaryOnly: draft.confirmedResidentSalaryOnly,
    },
  };
}
