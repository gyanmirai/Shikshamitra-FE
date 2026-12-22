import type { SeatingTiming, SeatingStudent } from 'src/redux/transport/seating-api';

import { it, expect, describe } from 'vitest';

import { defaultSeatLayout } from '../seat-layouts/seat-layout-model';
import {
  chooseSeat,
  buildSeatChange,
  buildSwapOptions,
  scopedSeatChoices,
  seatSelectionPayload,
} from './seating-model';

const timing = (direction: 'Pickup' | 'Drop'): SeatingTiming => ({
  tripId: direction,
  direction,
  name: direction,
  startTime: null,
  vehicleId: 'bus',
  vehicleName: 'Bus 01',
  studentCapacity: 24,
  layout: {
    id: 'layout',
    templateId: 'template',
    templateName: 'Bus',
    vehicleTypeId: 'type',
    version: 1,
    definition: defaultSeatLayout,
  },
  setupIssue: null,
  occupied: [],
  approvedStudentCount: 0,
  stopIds: ['stop'],
});

describe('direction-specific seat changes', () => {
  const student = (id: string): SeatingStudent => ({
    assignmentId: id,
    studentId: id,
    name: id,
    className: null,
    divisionName: null,
    pickupStop: 'Stop',
    dropStop: 'Stop',
    eligibleTripIds: ['Pickup', 'Drop'],
  });
  const occupied = (direction: 'Pickup' | 'Drop') => ({
    ...timing(direction),
    occupied: [
      { row: 1, position: 1, allocationId: `${direction}-a`, assignmentId: 'a' },
      { row: 1, position: 2, allocationId: `${direction}-b`, assignmentId: 'b' },
    ],
  });
  it('moves both already assigned seats together and carries both expected allocation IDs', () => {
    const timings = [occupied('Pickup'), occupied('Drop')];
    const choices = scopedSeatChoices(timings, [], timings[0], { row: 2, position: 1 }, 'a', true);
    expect(choices).toHaveLength(2);
    expect(buildSeatChange(timings, choices, 'a')).toEqual([
      {
        tripId: 'Pickup',
        layoutId: 'layout',
        row: 2,
        position: 1,
        expectedAllocationId: 'Pickup-a',
      },
      { tripId: 'Drop', layoutId: 'layout', row: 2, position: 1, expectedAllocationId: 'Drop-a' },
    ]);
  });
  it('refuses a shared seat when unavailable in either direction and refuses partial new assignments', () => {
    const timings = [timing('Pickup'), occupied('Drop')];
    expect(scopedSeatChoices(timings, [], timings[0], { row: 1, position: 1 }, 'c', true)).toEqual(
      []
    );
    const choices = scopedSeatChoices(timings, [], timings[0], { row: 2, position: 1 }, 'c', false);
    expect(buildSeatChange(timings, choices, 'c')).toBeNull();
    expect(buildSeatChange([timings[0]], choices, 'c')).toHaveLength(1);
  });
  it('offers a two-direction swap only for the same pair on the same vehicle', () => {
    const timings = [occupied('Pickup'), occupied('Drop')];
    const options = buildSwapOptions(timings, student('a'), student('b'));
    expect(options.Both?.map((row) => row.selection.swapWithAllocationId)).toEqual([
      'Pickup-b',
      'Drop-b',
    ]);
    expect(options.Pickup).toHaveLength(1);
    expect(options.Drop).toHaveLength(1);
    expect(
      buildSwapOptions(
        [timings[0], { ...timings[1], vehicleId: 'other' }],
        student('a'),
        student('b')
      ).Both
    ).toBeUndefined();
    expect(
      buildSwapOptions(timings, student('a'), { ...student('b'), eligibleTripIds: ['Pickup'] }).Both
    ).toBeUndefined();
  });
  it('rejects a stale draft instead of silently moving a changed allocation', () => {
    const pickup = occupied('Pickup');
    const choices = scopedSeatChoices([pickup], [], pickup, { row: 2, position: 1 }, 'a', false);
    const updated = {
      ...pickup,
      occupied: pickup.occupied.map((seat) =>
        seat.assignmentId === 'a' ? { ...seat, allocationId: 'new' } : seat
      ),
    };
    expect(buildSeatChange([updated], choices, 'a')).toBeNull();
  });
  it('clears a move draft when the student selects their original seat again', () => {
    const pickup = occupied('Pickup');
    const choices = scopedSeatChoices([pickup], [], pickup, { row: 2, position: 1 }, 'a', false);
    expect(
      scopedSeatChoices([pickup], choices, pickup, { row: 1, position: 1 }, 'a', false)
    ).toEqual([]);
  });
});

describe('seat suggestions', () => {
  it('suggests the same physical seat for the other direction when the bus is the same', () => {
    const pickup = timing('Pickup');
    const drop = timing('Drop');
    expect(
      chooseSeat([pickup, drop], [], pickup, { row: 3, position: 1 }, null).map((seat) => [
        seat.tripId,
        seat.row,
        seat.position,
      ])
    ).toEqual([
      ['Pickup', 3, 1],
      ['Drop', 3, 1],
    ]);
  });
  it('preserves a different manual seat and does not suggest an occupied or different-bus position', () => {
    const pickup = timing('Pickup');
    const drop = timing('Drop');
    const manual = [{ tripId: 'Drop', layoutId: 'layout', row: 2, position: 1 }];
    expect(chooseSeat([pickup, drop], manual, pickup, { row: 3, position: 1 }, null)[0]).toEqual(
      manual[0]
    );
    expect(
      chooseSeat(
        [pickup, { ...drop, vehicleId: 'other' }],
        [],
        pickup,
        { row: 3, position: 1 },
        null
      )
    ).toHaveLength(1);
    expect(
      chooseSeat(
        [
          pickup,
          {
            ...drop,
            occupied: [{ row: 3, position: 1, allocationId: 'occupied', assignmentId: 'other' }],
          },
        ],
        [],
        pickup,
        { row: 3, position: 1 },
        null
      )
    ).toHaveLength(1);
  });
  it('updates an automatic suggestion but keeps a manual choice', () => {
    const pickup = timing('Pickup');
    const drop = timing('Drop');
    const timings = [pickup, drop];
    const initial = chooseSeat(timings, [], pickup, { row: 3, position: 1 }, null);
    const updated = chooseSeat(timings, initial, pickup, { row: 4, position: 1 }, null);
    expect(updated.find((seat) => seat.tripId === 'Drop')).toMatchObject({
      row: 4,
      suggested: true,
    });
    const manual = chooseSeat(timings, updated, drop, { row: 2, position: 1 }, null, false);
    const final = chooseSeat(timings, manual, pickup, { row: 5, position: 1 }, null);
    expect(final.find((seat) => seat.tripId === 'Drop')?.row).toBe(2);
    expect(seatSelectionPayload(updated).every((seat) => !('suggested' in seat))).toBe(true);
  });
});
