import { vi, it, expect, describe, afterEach } from 'vitest';

import { receiptKey, readReceiptKey, saveReceiptKey } from './payroll-lock-receipt';

const request = {
  academicYearId: 'year',
  month: '2026-09',
  operationId: '95fdb6b6-205f-4bca-9f55-0240a7df0e31',
  employeeIds: ['one', 'two'],
  previewRunId: 'preview',
  sectionReviewOverrideReason: 'Private review',
};
const key = receiptKey('operator', 'tenant', request.academicYearId, request.month);

describe('payroll lock receipt recovery', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('saves just a receipt reference and count for one account, school, year and month', () => {
    const entries = new Map<string, string>();
    vi.stubGlobal('sessionStorage', {
      setItem: (k: string, value: string) => entries.set(k, value),
      getItem: (k: string) => entries.get(k),
      removeItem: (k: string) => entries.delete(k),
    });
    saveReceiptKey(key, request);
    expect(JSON.parse(entries.get(key)!)).toEqual({ operationId: request.operationId, count: 2 });
    expect(readReceiptKey(key)?.count).toBe(2);
    expect(readReceiptKey(receiptKey('operator', 'tenant', 'next', request.month))).toBeNull();
    expect(readReceiptKey(receiptKey('operator', 'tenant', 'year', '2026-10'))).toBeNull();
    expect(receiptKey('', 'tenant', 'year', request.month)).toBe('');
    expect(receiptKey('operator', '', 'year', request.month)).toBe('');
    saveReceiptKey(key, null);
    expect(entries.size).toBe(0);
  });

  it.each(['{', 'null', '{"operationId":"bad","count":1}', JSON.stringify({ operationId: request.operationId, count: -1 })])(
    'ignores invalid tab data %s',
    (value) => {
      vi.stubGlobal('sessionStorage', { getItem: () => value });
      expect(readReceiptKey(key)).toBeNull();
    }
  );

  it('keeps payroll usable if the browser blocks storage', () => {
    const denied = () => { throw new Error('storage denied'); };
    vi.stubGlobal('sessionStorage', { getItem: denied, setItem: denied, removeItem: denied });
    expect(() => saveReceiptKey(key, request)).not.toThrow();
    expect(readReceiptKey(key)).toBeNull();
    expect(() => saveReceiptKey(key, null)).not.toThrow();
  });
});
