import { it, expect, describe } from 'vitest';

import {
  numberingSchema,
  defaultNumbering,
  numberingFormValues,
  numberingContextMatches,
} from './admission-numbering-model';

const values = () => numberingFormValues(defaultNumbering);
describe('application numbering format', () => {
  it('rejects a response for a different kind or board, including a legacy registration response', () => {
    const legacy = { ...defaultNumbering, kind: undefined, scope: undefined };
    expect(numberingContextMatches(legacy, { kind: 1, scope: 0 })).toBe(true);
    expect(numberingContextMatches(legacy, { kind: 0 })).toBe(false);
    expect(numberingContextMatches(legacy, { kind: 1, scope: 1 })).toBe(false);
    const board = { ...defaultNumbering, kind: 0 as const, scope: 1 as const, boardType: 0 };
    expect(numberingContextMatches(board, { kind: 0, scope: 1, boardType: 0 })).toBe(true);
    expect(numberingContextMatches(board, { kind: 0, scope: 1, boardType: 1 })).toBe(false);
  });
  it('keeps the configured minimum as editable text without deriving a next number locally', () => {
    expect(numberingFormValues({ ...defaultNumbering, startingNumber: 51 })).toMatchObject({
      startingNumber: '51',
      expectedVersion: 0,
    });
  });
  it.each(['', '0', '-1', '1.5', '1000000000', '2e3'])(
    'rejects invalid starting number %s',
    async (startingNumber) => {
      await expect(numberingSchema.validate({ ...values(), startingNumber })).rejects.toThrow();
    }
  );
  it('requires a matching year token for resets', async () => {
    await expect(numberingSchema.validate({ ...values(), yearFormat: 0 })).rejects.toThrow(
      'Year format must match'
    );
    await expect(
      numberingSchema.validate({ ...values(), yearFormat: 2, resetPolicy: 2 })
    ).resolves.toBeDefined();
  });
  it('allows continuous numbering and optional separators and suffix', async () => {
    await expect(
      numberingSchema.validate({
        ...values(),
        yearFormat: 0,
        resetPolicy: 0,
        separator: '',
        suffix: '',
      })
    ).resolves.toBeDefined();
  });
});
