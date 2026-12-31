import { it, expect, describe } from 'vitest';
import { normalizeEducationBoardDate } from 'src/utils/education-board-date';

import { paymentTermValidationSchema } from './PaymentTermValidationSchema';

const board = {
  id: 'board-1',
  startDate: '2026-04-01',
  endDate: '2027-03-31',
};

const validPaymentTerm = {
  boardId: board.id,
  paymentTermName: 'Annual Fees',
  paymentTermCode: 'ANNUAL-01',
  description: '',
  status: 'Draft',
  isDefaultTerm: false,
  invoiceCreationEnabled: true,
  demandGenerationRule: 'SpecificDate',
  demandOffsetDays: null,
  installments: [
    {
      sequence: 1,
      installmentName: 'Installment 1',
      startDate: '2026-04-01',
      endDate: '2027-03-31',
      demandDate: '2026-04-01',
      dueDate: '2026-04-15',
      allocationPercentage: 100,
      demandEnabled: true,
      gracePeriod: null,
    },
  ],
};

it.each(['Apr 2026', 'Quarter 1', 'Half-Yearly 1', 'Annual Payment', 'Installment 1'])(
  'accepts the generated installment name %s and a hyphen in the term name',
  async (installmentName) => {
    const value = {
      ...validPaymentTerm,
      paymentTermName: 'Tuition 2026-27',
      installments: [{ ...validPaymentTerm.installments[0], installmentName }],
    };
    await expect(paymentTermValidationSchema([board]).validate(value)).resolves.toMatchObject(value);
  }
);

describe('paymentTermValidationSchema invoice creation', () => {
  it.each(['OnInstallmentStartDate', 'SpecificDate'])(
    'allows one installment with no due date using %s',
    async (demandGenerationRule) => {
      const value = {
        ...validPaymentTerm,
        demandGenerationRule,
        installments: [{ ...validPaymentTerm.installments[0], dueDate: null }],
      };
      await expect(paymentTermValidationSchema([board]).validate(value)).resolves.toMatchObject(value);
    }
  );

  it('requires a date on every installment when multiple installments exist', async () => {
    const first = validPaymentTerm.installments[0];
    const value = {
      ...validPaymentTerm,
      demandGenerationRule: 'OnInstallmentStartDate',
      installments: [
        { ...first, dueDate: null, endDate: '2026-09-30', allocationPercentage: 50 },
        { ...first, sequence: 2, installmentName: 'Installment 2', startDate: '2026-10-01',
          dueDate: null, allocationPercentage: 50 },
      ],
    };
    await expect(paymentTermValidationSchema([board]).validate(value, { abortEarly: false })).rejects.toMatchObject({
      inner: expect.arrayContaining([
        expect.objectContaining({ path: 'installments[0].dueDate', message: 'Due date is required' }),
        expect.objectContaining({ path: 'installments[1].dueDate', message: 'Due date is required' }),
      ]),
    });
  });

  it.each(['OnDueDate', 'XDaysBeforeDue'])(
    'requires an explicit date when selecting the %s invoice rule',
    async (demandGenerationRule) => {
      const value = {
        ...validPaymentTerm,
        demandGenerationRule,
        demandOffsetDays: 1,
        installments: [{ ...validPaymentTerm.installments[0], dueDate: null }],
      };
      await expect(paymentTermValidationSchema([board]).validate(value)).rejects.toThrow(
        'Select an invoice date rule that does not require a due date, or enter a due date'
      );
    }
  );

  it('still validates the board period without a payment due date', async () => {
    const value = {
      ...validPaymentTerm,
      installments: [{ ...validPaymentTerm.installments[0], dueDate: null, demandDate: '2027-04-01' }],
    };
    await expect(paymentTermValidationSchema([board]).validate(value)).rejects.toThrow(
      'Invoice date must be within the selected board period'
    );
  });

  it('rejects a supplied invalid due date even for one installment', async () => {
    const value = {
      ...validPaymentTerm,
      installments: [{ ...validPaymentTerm.installments[0], dueDate: 'not-a-date' }],
    };
    await expect(paymentTermValidationSchema([board]).validate(value)).rejects.toThrow('Enter a valid due date');
  });

  it('accepts the inclusive dates of a legacy board and rejects dates outside that period', async () => {
    const legacyBoard = {
      id: board.id,
      startDate: normalizeEducationBoardDate('2029-05-31T18:30:00Z'),
      endDate: normalizeEducationBoardDate('2030-05-28T18:30:00Z'),
    };
    const schema = paymentTermValidationSchema([legacyBoard]);
    const installment = {
      ...validPaymentTerm.installments[0],
      startDate: '2029-06-01',
      endDate: '2030-05-29',
      demandDate: '2029-06-01',
      dueDate: '2030-05-29',
    };
    await expect(schema.validate({ ...validPaymentTerm, installments: [installment] })).resolves.toBeDefined();
    await expect(schema.validate({ ...validPaymentTerm, installments: [{ ...installment, dueDate: '2030-05-30' }] })).rejects.toThrow('within the selected board period');
    await expect(schema.validate({ ...validPaymentTerm, installments: [{ ...installment, startDate: '2029-05-31' }] })).rejects.toThrow('within the selected board period');
  });

  it('requires an invoice date when schedule-wide invoice creation is enabled', async () => {
    const value = {
      ...validPaymentTerm,
      installments: [{ ...validPaymentTerm.installments[0], demandDate: null }],
    };

    await expect(paymentTermValidationSchema([board]).validate(value)).rejects.toThrow(
      'Invoice date is required'
    );
  });

  it('does not require an invoice date when schedule-wide invoice creation is disabled', async () => {
    const value = {
      ...validPaymentTerm,
      invoiceCreationEnabled: false,
      installments: [{ ...validPaymentTerm.installments[0], demandDate: null }],
    };

    await expect(paymentTermValidationSchema([board]).validate(value)).resolves.toBeDefined();
  });

  it.each(['2026-03-31', '2026-04-16'])('rejects manually entered invoice date outside start and due bounds: %s', async (demandDate) => {
    const value = { ...validPaymentTerm, installments: [{ ...validPaymentTerm.installments[0], demandDate }] };
    await expect(paymentTermValidationSchema([board]).validateAt('installments', value)).rejects.toMatchObject({
      inner: expect.arrayContaining([expect.objectContaining({ path: 'installments[0].demandDate' })]),
    });
  });

  it('accepts backfilled dates inside the installment period', async () => {
    await expect(paymentTermValidationSchema([board]).validate(validPaymentTerm)).resolves.toBeDefined();
  });

  it('limits offset to the smallest gap and names the affected installment', async () => {
    const value = { ...validPaymentTerm, demandGenerationRule: 'XDaysBeforeDue', demandOffsetDays: 99 };
    await expect(paymentTermValidationSchema([board]).validateAt('demandOffsetDays', value)).rejects.toThrow('Max 14 days for Installment 1');
    await expect(paymentTermValidationSchema([board]).validate({ ...value, demandOffsetDays: 14 })).resolves.toBeDefined();
  });

  it('revalidates offset against changed installment dates', async () => {
    const value = { ...validPaymentTerm, demandGenerationRule: 'XDaysBeforeDue', demandOffsetDays: 14, installments: [{ ...validPaymentTerm.installments[0], startDate: '2026-04-14' }] };
    await expect(paymentTermValidationSchema([board]).validateAt('demandOffsetDays', value)).rejects.toThrow('Max 1 days');
  });

  it('rejects fractional offset days', async () => {
    await expect(paymentTermValidationSchema([board]).validateAt('demandOffsetDays', { ...validPaymentTerm, demandGenerationRule: 'XDaysBeforeDue', demandOffsetDays: 1.5 })).rejects.toThrow('whole number');
  });

  it('continues to allow due dates after coverage ends within the board period', async () => {
    await expect(paymentTermValidationSchema([board]).validate({ ...validPaymentTerm, installments: [{ ...validPaymentTerm.installments[0], endDate: '2026-04-10' }] })).resolves.toBeDefined();
  });

  it('uses academic board start as an additional invoice lower bound', async () => {
    const value = { ...validPaymentTerm, installments: [{ ...validPaymentTerm.installments[0], startDate: '2026-03-01', demandDate: '2026-03-15' }] };
    await expect(paymentTermValidationSchema([board]).validateAt('installments', value, { abortEarly: false })).rejects.toMatchObject({
      inner: expect.arrayContaining([expect.objectContaining({ path: 'installments[0].demandDate', message: 'Invoice date must be on or after 01/04/2026' })]),
    });
  });
});
