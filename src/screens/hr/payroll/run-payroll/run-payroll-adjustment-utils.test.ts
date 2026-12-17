import { it, expect, describe } from 'vitest';

import {
  getAdjustmentAmountError,
  getPayrollAdjustmentSourceLabel,
  isSystemGeneratedPayrollAdjustment,
} from './run-payroll-adjustment-utils';

describe('run payroll adjustment utils', () => {
  it.each(['0.01', '.10', '1.', '001.50', '12345678.90', '0.29'])(
    'accepts %s without rounding',
    (value) => {
      expect(getAdjustmentAmountError(value)).toBe('');
    }
  );

  it.each(['', '0', '-3', '1e3', '0.001', '1.234', '90071992547409.91', '9999999999999999.99'])(
    'rejects invalid or lossy amounts like %s',
    (value) => {
      expect(getAdjustmentAmountError(value)).not.toBe('');
    }
  );

  it('marks system-generated leave encashment adjustments as read-only source rows', () => {
    const adjustment = {
      isSystemGenerated: true,
      sourceType: 'leave_year_end_encashment',
    };

    expect(isSystemGeneratedPayrollAdjustment(adjustment)).toBe(true);
    expect(getPayrollAdjustmentSourceLabel(adjustment)).toBe('Leave encashment');
  });

  it('keeps manual adjustments editable', () => {
    expect(isSystemGeneratedPayrollAdjustment({ isSystemGenerated: false })).toBe(false);
    expect(isSystemGeneratedPayrollAdjustment(null)).toBe(false);
    expect(getPayrollAdjustmentSourceLabel({ sourceType: 'other_system_source' })).toBe('System');
  });
});
