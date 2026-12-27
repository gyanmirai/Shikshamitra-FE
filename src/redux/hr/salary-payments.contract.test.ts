
import { it, expect, describe, expectTypeOf } from 'vitest';
import { paymentReviewAction } from 'src/screens/hr/payroll/salary-payments/payment-access';
import {
  needsReview,
  outcomeLabels,
  sheetIssueLabels,
} from 'src/screens/hr/payroll/salary-payments/salary-payment-labels';

import { salaryPaymentParams } from './salary-payments-api';
import { salaryPaymentExample as sample } from './salary-payments.v1.fixture';

import type {
  BankSheet,
  OpenException,
  ResolveException,
  SalaryPaymentPage,
  SalaryPaymentQuery,
  SalaryPaymentSelection,
  SalaryPaymentSelectionRequest,
} from './salary-payments-api';

type Wire<T> = { -readonly [K in keyof T]: Wire<T[K]> };

describe('salary payments v1 wire examples', () => {
  it('matches the server DTOs, including nullable evidence and both decisions', () => {
    type Example = Wire<typeof sample>;
    expectTypeOf<Example['page']>().toMatchTypeOf<SalaryPaymentPage>();
    expectTypeOf<Example['selected']>().toMatchTypeOf<SalaryPaymentSelection>();
    expectTypeOf<Example['selection']>().toMatchTypeOf<SalaryPaymentSelectionRequest>();
    expectTypeOf<Example['bank']>().toMatchTypeOf<Omit<BankSheet, 'receive'>>();
    expectTypeOf<Example['open']>().toMatchTypeOf<OpenException>();
    expectTypeOf<Example['confirmed'] & { id: string }>().toMatchTypeOf<ResolveException>();
    expectTypeOf<Example['unpaid'] & { id: string }>().toMatchTypeOf<ResolveException>();
    expect(sample.issues).toEqual(Object.keys(sheetIssueLabels).sort());
    expect(sample.outcomes).toEqual(['RECORDED', ...Object.keys(outcomeLabels)].sort());
  });

  it('binds indexed filters and keeps local access state out of the request', () => {
    const { filters, ...query } = sample.query;
    const args: SalaryPaymentQuery = { ...query, filters: [...filters], monthYear: sample.monthYear };
    expect(salaryPaymentParams({ ...args, accessKey: 'local-only' })).toEqual({
      ...query,
      monthYear: sample.monthYear,
      'filters[0].column': 'netPay',
      'filters[0].type': 'between',
      'filters[0].value': '100',
      'filters[0].maximum': '200',
    });
  });

  it('withholds an open return after access changes and keeps the original paid flag', () => {
    const access = { canView: true, canRecord: true, canPrepareSheet: true, canReconcile: true };
    const [pending, disputed, confirmed] = sample.page.items;
    expect(paymentReviewAction(pending, access)).toBe('open');
    expect(disputed.isPaid).toBe(true);
    expect(needsReview(disputed)).toBe(true);
    expect(paymentReviewAction(disputed, access)).toBe('resolve');
    expect(paymentReviewAction(disputed, { ...access, canReconcile: false })).toBeNull();
    expect(needsReview(confirmed)).toBe(false);
  });
});
