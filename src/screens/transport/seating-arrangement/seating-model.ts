import type {
  SeatingTiming,
  SeatSelection,
  SeatOccupancy,
  SeatCoordinate,
  SeatingStudent,
} from 'src/redux/transport/seating-api';

import { seatLayoutRows } from '../seat-layouts/seat-layout-model';

export type SeatSelectionDraft = SeatSelection & { suggested?: boolean };
export type SeatScope = SeatingTiming['direction'] | 'Both';
export const seatSelectionPayload = (selections: SeatSelectionDraft[]): SeatSelection[] =>
  selections.map(({ suggested: _suggested, ...selection }) => selection);

export const seatKey = (seat: SeatCoordinate) => `${seat.row}:${seat.position}`;

export function seatLabel(timing: SeatingTiming, seat: SeatCoordinate) {
  return timing.layout
    ? (seatLayoutRows(timing.layout.definition)
        .flat()
        .find((cell) => seatKey(cell) === seatKey(seat))?.label ?? '—')
    : '—';
}

export function ownSeat(timing: SeatingTiming, assignmentId: string | null) {
  return assignmentId
    ? timing.occupied.find((seat) => seat.assignmentId === assignmentId)
    : undefined;
}

export function availableSeats(timing: SeatingTiming, assignmentId: string | null) {
  if (!timing.layout || timing.setupIssue) return [];
  const own = ownSeat(timing, assignmentId);
  if (!own && timing.occupied.length >= timing.studentCapacity) return [];
  const occupied = new Set(
    timing.occupied
      .filter((seat) => !assignmentId || seat.assignmentId !== assignmentId)
      .map(seatKey)
  );
  return seatLayoutRows(timing.layout.definition)
    .flat()
    .filter((seat) => seat.type === 'Passenger' && !occupied.has(seatKey(seat)));
}

export function timingsForScope(timings: SeatingTiming[], scope: SeatScope) {
  return timings.filter((timing) => scope === 'Both' || timing.direction === scope);
}

export function sameVehicle(timings: SeatingTiming[]) {
  return (
    timings.length === 2 &&
    timings[0].direction !== timings[1].direction &&
    !!timings[0].vehicleId &&
    timings[0].vehicleId === timings[1].vehicleId
  );
}

const selectionFor = (
  timing: SeatingTiming,
  seat: SeatCoordinate,
  assignmentId: string | null
): SeatSelection => ({
  tripId: timing.tripId,
  layoutId: timing.layout!.id,
  row: seat.row,
  position: seat.position,
  expectedAllocationId: ownSeat(timing, assignmentId)?.allocationId ?? null,
});

export function canChooseScopedSeat(
  timings: SeatingTiming[],
  timing: SeatingTiming,
  seat: SeatCoordinate,
  assignmentId: string | null,
  linked: boolean
) {
  if (!timings.some((item) => item.tripId === timing.tripId) || (linked && !sameVehicle(timings)))
    return false;
  const affected = linked ? timings : [timing];
  return affected.every((item) =>
    availableSeats(item, assignmentId).some((cell) => seatKey(cell) === seatKey(seat))
  );
}

/** Explicitly selected workspace scope; approval suggestions continue to use chooseSeat. */
export function scopedSeatChoices(
  timings: SeatingTiming[],
  selections: SeatSelectionDraft[],
  timing: SeatingTiming,
  seat: SeatCoordinate,
  assignmentId: string | null,
  linked: boolean
): SeatSelectionDraft[] {
  if (!canChooseScopedSeat(timings, timing, seat, assignmentId, linked)) return selections;
  const affected = linked ? timings : [timing];
  const remaining = selections.filter(
    (item) => !affected.some((candidate) => candidate.tripId === item.tripId)
  );
  if (
    affected.every((item) => {
      const current = ownSeat(item, assignmentId);
      return current && seatKey(current) === seatKey(seat);
    })
  )
    return remaining;
  return [...remaining, ...affected.map((item) => selectionFor(item, seat, assignmentId))];
}

/** Includes the companion's unchanged seat when Both is selected, and never repairs stale drafts. */
export function buildSeatChange(
  timings: SeatingTiming[],
  drafts: SeatSelectionDraft[],
  assignmentId: string
): SeatSelection[] | null {
  if (!timings.length || timings.length > 2 || !drafts.length) return null;
  const results = timings.map((timing) => {
    if (!timing.layout || timing.setupIssue) return null;
    const current = ownSeat(timing, assignmentId);
    const draft = drafts.find((item) => item.tripId === timing.tripId);
    if (
      draft &&
      (draft.layoutId !== timing.layout.id ||
        (draft.expectedAllocationId ?? null) !== (current?.allocationId ?? null))
    )
      return null;
    const position = draft ?? current;
    if (
      !position ||
      !availableSeats(timing, assignmentId).some((cell) => seatKey(cell) === seatKey(position))
    )
      return null;
    return {
      changed: !current || seatKey(current) !== seatKey(position),
      selection: selectionFor(timing, position, assignmentId),
    };
  });
  const validated = results.filter((result) => result !== null);
  return validated.length === timings.length && validated.some((result) => result.changed)
    ? validated.map((result) => result.selection)
    : null;
}

export type SwapDirection = {
  timing: SeatingTiming;
  source: SeatOccupancy;
  target: SeatOccupancy;
  selection: SeatSelection;
};

export function buildSwapOptions(
  timings: SeatingTiming[],
  student: SeatingStudent,
  other: SeatingStudent
): Partial<Record<SeatScope, SwapDirection[]>> {
  const options: Partial<Record<SeatScope, SwapDirection[]>> = {};
  if (student.assignmentId === other.assignmentId) return options;
  timings.forEach((timing) => {
    if (
      !timing.layout ||
      timing.setupIssue ||
      !timing.vehicleId ||
      !student.eligibleTripIds.includes(timing.tripId) ||
      !other.eligibleTripIds.includes(timing.tripId)
    )
      return;
    const current = ownSeat(timing, student.assignmentId);
    const target = ownSeat(timing, other.assignmentId);
    if (!current?.allocationId || !target?.allocationId) return;
    const passengerSeats = seatLayoutRows(timing.layout.definition)
      .flat()
      .filter((cell) => cell.type === 'Passenger');
    if (
      ![current, target].every((seat) =>
        passengerSeats.some((cell) => seatKey(cell) === seatKey(seat))
      )
    )
      return;
    options[timing.direction] = [
      {
        timing,
        source: current,
        target,
        selection: {
          ...selectionFor(timing, target, student.assignmentId),
          swapWithAllocationId: target.allocationId,
        },
      },
    ];
  });
  if (
    options.Pickup &&
    options.Drop &&
    sameVehicle([options.Pickup[0].timing, options.Drop[0].timing])
  )
    options.Both = [...options.Pickup, ...options.Drop];
  return options;
}

export function chooseSeat(
  timings: SeatingTiming[],
  selections: SeatSelectionDraft[],
  timing: SeatingTiming,
  seat: SeatCoordinate,
  assignmentId: string | null,
  suggest = true
): SeatSelectionDraft[] {
  if (
    !timing.layout ||
    !availableSeats(timing, assignmentId).some((cell) => seatKey(cell) === seatKey(seat))
  )
    return selections;
  const selection = {
    tripId: timing.tripId,
    layoutId: timing.layout.id,
    row: seat.row,
    position: seat.position,
    expectedAllocationId: ownSeat(timing, assignmentId)?.allocationId ?? null,
  };
  const next: SeatSelectionDraft[] = [
    ...selections.filter((item) => item.tripId !== timing.tripId),
    selection,
  ];
  const other = timings.find(
    (item) =>
      item.direction !== timing.direction &&
      item.vehicleId === timing.vehicleId &&
      item.layout &&
      !item.setupIssue
  );
  if (suggest && other && !ownSeat(other, assignmentId)) {
    const previous = next.find((item) => item.tripId === other.tripId);
    if (!previous || previous.suggested) {
      const updated = next.filter((item) => item.tripId !== other.tripId);
      if (availableSeats(other, assignmentId).some((cell) => seatKey(cell) === seatKey(seat))) {
        updated.push({
          ...selection,
          tripId: other.tripId,
          layoutId: other.layout!.id,
          expectedAllocationId: null,
          suggested: true,
        });
      }
      return updated;
    }
  }
  return next;
}

export const seatingError = (error: unknown) => {
  const problem = (error as { data?: { detail?: string; errorCode?: string } })?.data;
  const messages: Record<string, string> = {
    'TR:Seating:120001': 'Check the selected seat and route timing.',
    'TR:Seating:120002':
      'The seat allocation has changed. Reload the layout and select a seat again.',
    'TR:Seating:120003': 'Release existing seat allocations before changing the vehicle or timing.',
  };
  return (
    messages[problem?.errorCode ?? ''] ?? problem?.detail ?? 'Could not save the seat allocation.'
  );
};
