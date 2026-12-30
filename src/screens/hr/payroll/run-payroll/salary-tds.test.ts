import { it, expect, describe } from 'vitest';

import { emptyTdsDraft, salaryTdsRequest } from './salary-tds';

describe('Salary TDS preview request', () => {
  it.each(['2026-03', '2027-04', '2031-10'])('lets the server select the schedule for %s', (month) => {
    expect(salaryTdsRequest(month, { ...emptyTdsDraft, annualSalary: '5075000.01', priorWithholding: '0' }))
      .toEqual({ body: { month, annualSalary: 5075000.01, priorWithholding: 0 } });
  });

  it.each([['0', '0'], ['1.001', '0'], ['1000', '-5'], ['1000', '1.5'], ['1000', '']])(
    'rejects incomplete or invalid salary %s and prior withholding %s',
    (annualSalary, priorWithholding) => {
      expect(salaryTdsRequest('2026-12', { ...emptyTdsDraft, annualSalary, priorWithholding }).error).toBeTruthy();
    }
  );
});
