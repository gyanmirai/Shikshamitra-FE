import dayjs from 'dayjs';
import { it, expect, describe } from 'vitest';

import { suggestNextServiceDate } from './maintenance-service-date';

const types = [
  { name: 'Oil change', defaultServiceIntervalDays: 90 },
  { name: 'General service', defaultServiceIntervalDays: 30 },
  { name: 'Repair', defaultServiceIntervalDays: null },
];

describe('suggestNextServiceDate', () => {
  it('suggests the earliest date from the services performed', () => {
    expect(
      suggestNextServiceDate(dayjs('2027-04-01'), ['Oil change', 'General service', 'Repair'], types)?.format(
        'YYYY-MM-DD'
      )
    ).toBe('2027-05-01');
  });

  it('uses the actual service date and ignores unselected services', () => {
    expect(
      suggestNextServiceDate(dayjs('2027-04-01'), ['Oil change'], types)?.format('YYYY-MM-DD')
    ).toBe('2027-06-30');
  });

  it('leaves the suggestion blank without a valid service date or matching interval', () => {
    expect(suggestNextServiceDate(null, ['Oil change'], types)).toBeNull();
    expect(suggestNextServiceDate(dayjs('2027-04-01'), ['Repair'], types)).toBeNull();
    expect(suggestNextServiceDate(dayjs('invalid'), ['Oil change'], types)).toBeNull();
  });
});
