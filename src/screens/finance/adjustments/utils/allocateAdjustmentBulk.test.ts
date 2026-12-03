import { describe, expect, it } from 'vitest';

import { allocateAdjustmentBulk } from './allocateAdjustmentBulk';

const lines = [
  { dueFeeId: 'june', capacity: 100 },
  { dueFeeId: 'july', capacity: 400 },
  { dueFeeId: 'august', capacity: 400 },
];

describe('adjustment bulk amounts', () => {
  it('sets the same amount on checked installments only', () => {
    const result = allocateAdjustmentBulk(lines, ['june', 'july'],
      { june: '10', july: '20', august: '30' }, '75', 'perInstallment');
    expect(result.amounts).toEqual({ june: '75', july: '75', august: '30' });
  });

  it('enables per-installment allocation without a prior checkbox selection', () => {
    expect(allocateAdjustmentBulk(lines, [], {}, '75', 'perInstallment')).toEqual({
      amounts: { june: '75', july: '75', august: '75' },
    });
  });

  it('includes every outstanding installment when applying a per-installment amount', () => {
    const unpaid = [
      { dueFeeId: 'june', capacity: 500, kind: 1 },
      { dueFeeId: 'july', capacity: 500, kind: 1 },
      { dueFeeId: 'august', capacity: 500, kind: 1 },
    ];
    expect(allocateAdjustmentBulk(unpaid, [], {}, '100', 'perInstallment')).toEqual({
      amounts: { june: '100', july: '100', august: '100' },
    });
    expect(allocateAdjustmentBulk(unpaid, ['june', 'july', 'august'],
      { june: '10', july: '10', august: '10' }, '100', 'perInstallment'))
      .toEqual({ amounts: { june: '100', july: '100', august: '100' } });
  });

  it('distributes an overall amount exactly and respects each line capacity', () => {
    expect(allocateAdjustmentBulk(lines, ['june'], {}, '500', 'equalTotal'))
      .toEqual({ amounts: { june: '100', july: '200', august: '200' } });
    expect(allocateAdjustmentBulk(lines, [], {}, '1', 'equalTotal'))
      .toEqual({ amounts: { june: '0.33', july: '0.33', august: '0.34' } });
  });

  it('selects additional outstanding installments in the same adjustment category', () => {
    expect(allocateAdjustmentBulk([
      { dueFeeId: 'project', capacity: 250, kind: 1 },
      { dueFeeId: 'school', capacity: 20000, kind: 1 },
      { dueFeeId: 'library', capacity: 200, kind: 1 },
      { dueFeeId: 'credit', capacity: 500, kind: 0 },
    ], ['project'], {}, '10000', 'equalTotal')).toEqual({
      amounts: { project: '250', school: '9550', library: '200' },
    });
  });

  it('can include every outstanding installment in the distributed amount', () => {
    expect(allocateAdjustmentBulk([
      { dueFeeId: 'june', capacity: 500, kind: 2 },
      { dueFeeId: 'july', capacity: 500, kind: 2 },
      { dueFeeId: 'august', capacity: 500, kind: 2 },
    ], ['june', 'july', 'august'], {}, '600', 'equalTotal')).toEqual({
      amounts: { june: '200', july: '200', august: '200' },
    });
  });

  it('distributes a staff adjustment only across checked installments', () => {
    const eligible = [
      { dueFeeId: 'june', capacity: 500, kind: 2 },
      { dueFeeId: 'july', capacity: 500, kind: 2 },
      { dueFeeId: 'august', capacity: 500, kind: 2 },
    ];
    expect(allocateAdjustmentBulk(eligible, ['july', 'august'], {}, '600', 'equalTotal'))
      .toEqual({ amounts: { july: '300', august: '300' } });
    expect(allocateAdjustmentBulk(eligible, ['july', 'august'], { june: '15' }, '100', 'perInstallment'))
      .toEqual({ amounts: { july: '100', august: '100' } });
    expect(allocateAdjustmentBulk(eligible, ['july', 'august'], {}, '1100', 'equalTotal').error)
      .toMatch(/total exceeds/i);
    expect(allocateAdjustmentBulk(eligible, [], {}, '600', 'equalTotal'))
      .toEqual({ amounts: { june: '200', july: '200', august: '200' } });
  });

  it('does not mix unpaid fees with paid credit during automatic distribution', () => {
    const mixed = [
      { dueFeeId: 'pending', capacity: 250, kind: 1 },
      { dueFeeId: 'credit', capacity: 500, kind: 0 },
    ];
    expect(allocateAdjustmentBulk(mixed, ['pending'], {}, '100', 'equalTotal'))
      .toEqual({ amounts: { pending: '100' } });
    expect(allocateAdjustmentBulk(mixed, ['pending'], {}, '300', 'equalTotal').error)
      .toMatch(/total exceeds/i);
    expect(allocateAdjustmentBulk(mixed, [], {}, '100', 'equalTotal').error)
      .toMatch(/select one/i);
    expect(allocateAdjustmentBulk(mixed, [], {}, '100', 'perInstallment').error)
      .toMatch(/select one/i);
  });

  it('validates the per-installment amount before selecting rows', () => {
    expect(allocateAdjustmentBulk(lines, [], {}, '0', 'perInstallment').error)
      .toMatch(/positive amount/i);
    expect(allocateAdjustmentBulk(lines, [], {}, '1.234', 'perInstallment').error)
      .toMatch(/two decimal places/i);
    expect(allocateAdjustmentBulk(lines, [], {}, '101', 'perInstallment').error)
      .toMatch(/available balance/i);
  });

  it('rejects an amount above the selected available balance without changing values', () => {
    const existing = { june: '10', july: '20' };
    expect(allocateAdjustmentBulk(lines, ['june', 'july'], existing, '101', 'perInstallment').error)
      .toMatch(/available/i);
    expect(allocateAdjustmentBulk(lines, ['june', 'july'], existing, '901', 'equalTotal').error)
      .toMatch(/available/i);
    expect(existing).toEqual({ june: '10', july: '20' });
  });
});
