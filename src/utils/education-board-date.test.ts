import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';

import { normalizeEducationBoardDate, serializeEducationBoardDate } from './education-board-date';

describe('education board calendar dates', () => {
  it.each([
    '2029-06-01',
    '2029-06-01T00:00:00Z',
    '2029-05-31T18:30:00Z',
    '2029-05-31T18:30:00+00:00',
    '2029-06-01T00:00:00+05:30',
  ])('preserves the school calendar date for %s', (value) => {
    expect(normalizeEducationBoardDate(value)).toBe('2029-06-01');
  });

  it('serializes the selected day at UTC midnight', () => {
    expect(serializeEducationBoardDate(dayjs('2030-05-29'))).toBe('2030-05-29T00:00:00.000Z');
    expect(serializeEducationBoardDate(null)).toBe('');
  });
});
