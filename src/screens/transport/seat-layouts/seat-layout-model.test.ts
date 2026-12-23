import type { SeatLayoutDefinition } from 'src/redux/transport/seat-layout-api';

import { it, expect, describe } from 'vitest';

import {
  seatLayoutRows,
  seatLayoutCapacity,
  validateSeatLayout,
  initialSeatLayoutForCapacity,
} from './seat-layout-model';

const definition: SeatLayoutDefinition = {
  rows: 6,
  leftSeats: 2,
  rightSeats: 2,
  numbering: 'RowLetter',
  driverPosition: 'Right',
  doorPosition: 'Left',
  lastRowSeats: 5,
  overrides: [],
};

describe('transport seat layout geometry', () => {
  it.each([1, 3, 30, 33, 36, 40, 45, 50, 100])(
    'suggests an editable layout with exactly %s physical seats',
    (capacity) => {
      const suggested = initialSeatLayoutForCapacity(capacity);
      expect(seatLayoutCapacity(suggested).physical).toBe(capacity);
      expect(validateSeatLayout(suggested)).toBe('');
      expect(seatLayoutRows(suggested).flat()).toHaveLength(capacity);
    }
  );
  it('creates five regular rows and a continuous five-seat final row', () => {
    const rows = seatLayoutRows(definition);
    expect(rows).toHaveLength(6);
    expect(rows[0].map((seat) => seat.label)).toEqual(['1A', '1B', '1C', '1D']);
    expect(rows[5].map((seat) => seat.label)).toEqual(['6A', '6B', '6C', '6D', '6E']);
    expect(seatLayoutCapacity(definition)).toEqual({
      physical: 25,
      usable: 25,
      staff: 0,
      unavailable: 0,
    });
  });

  it('counts staff and unavailable positions separately', () => {
    expect(
      seatLayoutCapacity({
        ...definition,
        overrides: [
          { row: 1, position: 1, type: 'Staff' },
          { row: 6, position: 5, type: 'Unavailable' },
        ],
      })
    ).toEqual({ physical: 25, usable: 24, staff: 1, unavailable: 1 });
  });

  it('rejects invalid and duplicate positions and excessive capacity', () => {
    expect(validateSeatLayout({ ...definition, rows: 30 })).toBeTruthy();
    expect(
      validateSeatLayout({ ...definition, overrides: [{ row: 1, position: 5, type: 'Staff' }] })
    ).toBeTruthy();
    expect(
      validateSeatLayout({
        ...definition,
        overrides: [
          { row: 1, position: 1, type: 'Staff' },
          { row: 1, position: 1, type: 'Unavailable' },
        ],
      })
    ).toBeTruthy();
  });
});
