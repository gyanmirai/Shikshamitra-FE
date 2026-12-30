import type { SalaryTdsPreview } from 'src/redux/runPayroll/runPayrollApi';

import { useState, useEffect } from 'react';
import { usePreviewSalaryTdsMutation } from 'src/redux/runPayroll/runPayrollApi';

import { salaryTdsRequest } from './salary-tds';

import type { SalaryTdsDraft } from './salary-tds';

type Answer = { key: string; preview?: SalaryTdsPreview };

export function useSalaryTds(month: string, draft?: SalaryTdsDraft) {
  const [preview] = usePreviewSalaryTdsMutation();
  const [answer, setAnswer] = useState<Answer>();
  const request = draft && salaryTdsRequest(month, draft);
  const salary = request?.body?.annualSalary;
  const prior = request?.body?.priorWithholding;
  const key = JSON.stringify([month, salary, prior]);

  useEffect(() => {
    setAnswer(undefined);
    if (salary == null || prior == null) return undefined;
    let pending: ReturnType<typeof preview> | undefined;
    let active = true;
    const timer = setTimeout(() => {
      pending = preview({ month, annualSalary: salary, priorWithholding: prior });
      pending.unwrap().then(
        (result) => { if (active) setAnswer({ key, preview: result }); },
        () => { if (active) setAnswer({ key }); }
      );
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
      pending?.abort();
      pending?.reset();
    };
  }, [key, month, salary, prior, preview]);

  if (!draft) return null;
  if (!request?.body) return { error: request?.error };
  if (answer?.key !== key) return { error: 'Calculating TDS...' };
  const result = answer.preview;
  if (result?.status === 'RULES_UNAVAILABLE')
    return { error: 'No rules for this month. Choose Manual salary TDS after review.' };
  if (result?.status === 'MANUAL_REVIEW')
    return { error: 'Review surcharge and TDS manually for this salary.' };
  if (result?.status === 'EXCESS_WITHHELD')
    return { error: 'Prior TDS exceeds annual tax. Review manually.' };
  if (result?.status !== 'CALCULATED' || !result.ruleId || result.monthlyTax == null ||
      result.annualTax == null || !result.remainingMonths)
    return { error: 'Could not calculate TDS. Check the inputs and try again.' };
  return {
    liability: result.annualTax,
    remaining: result.remainingMonths,
    amount: result.monthlyTax,
    input: {
      annualSalary: request.body.annualSalary,
      priorWithholding: request.body.priorWithholding,
      confirmedResidentSalaryOnly: draft.confirmedResidentSalaryOnly,
      ruleId: result.ruleId,
    },
  };
}
