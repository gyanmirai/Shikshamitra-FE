import { it, expect, describe } from 'vitest';

import {
  getConcessionRefundPaymentCommand,
  requiresConcessionRefundPayment,
} from './concessionRefundPayment';

const impact = {
  autoCreateRefund: true,
  refundRequestAmount: 400,
  refundPreviewFingerprint: 'reviewed-refund',
  allowedRefundMethods: ['Cash', 'Cheque', 'Demand Draft (DD)', 'BankTransfer', 'Upi'],
  canCompleteCashRefund: true,
};

describe('concession refund payment', () => {
  it('only requires a method for automatic positive refunds', () => {
    expect(requiresConcessionRefundPayment(impact)).toBe(true);
    expect(requiresConcessionRefundPayment({ ...impact, autoCreateRefund: false })).toBe(false);
    expect(requiresConcessionRefundPayment({ ...impact, refundRequestAmount: 0 })).toBe(false);
  });

  it.each([
    ['Cheque', { payeeName: 'Anita Rao' }],
    ['Demand Draft (DD)', { payeeName: 'Anita Rao' }],
    ['UPI', { beneficiaryName: 'Anita Rao', upiId: 'anita@okaxis' }],
    [
      'Bank Transfer (NEFT/RTGS/IMPS)',
      {
        beneficiaryName: 'Anita Rao',
        beneficiaryBankName: 'State Bank of India',
        beneficiaryAccountNumber: '000123456789',
        ifscCode: 'SBIN0001234',
      },
    ],
  ] as const)(
    'sends recipient fields and the reviewed source fingerprint for %s',
    (method, paymentDetails) => {
      expect(
        getConcessionRefundPaymentCommand(impact, {
          method,
          paymentDetails: {
            ...paymentDetails,
            transactionId: 'ignore',
            sourceBankAccount: 'ignore',
          },
        })
      ).toEqual({ method, paymentDetails, previewFingerprint: 'reviewed-refund' });
    }
  );

  it('requests cash review without confirming a handover or routing an expense', () => {
    const cash = {
      method: 'Cash',
      paymentDetails: { receivedBy: ' Anita Rao ' },
    };
    expect(getConcessionRefundPaymentCommand(impact, cash)).toEqual({
      ...cash,
      paymentDetails: { receivedBy: 'Anita Rao' },
      previewFingerprint: 'reviewed-refund',
    });
    expect(
      getConcessionRefundPaymentCommand(impact, { ...cash, paymentDetails: { receivedBy: '' } })
    ).toBeUndefined();
    expect(
      getConcessionRefundPaymentCommand(
        { ...impact, canCompleteCashRefund: false, canFundCashRefund: false },
        cash
      )
    ).toEqual(getConcessionRefundPaymentCommand(impact, cash));
    expect(
      getConcessionRefundPaymentCommand({ ...impact, refundBlocker: 'blocked' }, cash)
    ).toBeUndefined();
    expect(
      getConcessionRefundPaymentCommand({ ...impact, refundPreviewFingerprint: undefined }, cash)
    ).toBeUndefined();
    expect(
      getConcessionRefundPaymentCommand(impact, {
        method: 'UPI',
        paymentDetails: { beneficiaryName: 'Anita', upiId: 'invalid' },
      })
    ).toBeUndefined();
  });
});
