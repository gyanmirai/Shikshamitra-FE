import { it, expect, describe } from 'vitest';

import { salaryTds, emptyTdsDraft } from './salary-tds';

describe('Salary TDS preview', () => {
  it.each([
    ['1275000', 0],
    ['1276000', 1040],
    ['1675000', 124800],
    ['2075000', 208000],
    ['2475000', 312000],
    ['5075000', 1123200],
  ])('calculates annual liability and the last installment for %s', (annualSalary, amount) => {
    expect(
      salaryTds('2027-03', { ...emptyTdsDraft, annualSalary, priorWithholding: '0' })
    ).toMatchObject({ amount, liability: amount, remaining: 1 });
  });

  it('nets prior withholding over remaining months', () => {
    expect(
      salaryTds('2026-06', { ...emptyTdsDraft, annualSalary: '1675000', priorWithholding: '24800' })
    ).toMatchObject({ amount: 10000, remaining: 10 });
  });

  it.each([
    ['2026-03', '1500000'],
    ['2027-04', '1276000'],
    ['2026-12', '5075000.01'],
  ])('requires manual review for %s and %s', (month, annualSalary) => {
    expect(
      salaryTds(month, { ...emptyTdsDraft, annualSalary, priorWithholding: '0' }).error
    ).toBeTruthy();
  });
});
