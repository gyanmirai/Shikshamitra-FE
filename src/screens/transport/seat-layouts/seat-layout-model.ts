import type {
  SeatLayout,
  SeatPositionType,
  SeatLayoutDefinition,
} from 'src/redux/transport/seat-layout-api';

export const defaultSeatLayout: SeatLayoutDefinition = {
  rows: 6,
  leftSeats: 2,
  rightSeats: 2,
  driverPosition: 'Right',
  doorPosition: 'Left',
  numbering: 'RowLetter',
  lastRowSeats: null,
  overrides: [],
};

/** Suggest an editable two-plus-two arrangement whose physical capacity matches the vehicle. */
export function initialSeatLayoutForCapacity(capacity: number): SeatLayoutDefinition {
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100) return defaultSeatLayout;
  const fullRows = Math.floor(capacity / 4);
  const remainder = capacity % 4;
  if (remainder === 1 && fullRows > 0)
    return { ...defaultSeatLayout, rows: fullRows, lastRowSeats: 5 };
  return {
    ...defaultSeatLayout,
    rows: Math.ceil(capacity / 4),
    lastRowSeats: remainder || null,
  };
}

export function seatLayoutNameError(name: string, layouts: SeatLayout[], excludingId?: string) {
  const normalized = name.trim().toLowerCase();
  if (!normalized || normalized.length > 100) return 'Enter a name of 1 to 100 characters.';
  return layouts.some(
    (row) => row.id !== excludingId && row.name.trim().toLowerCase() === normalized
  )
    ? 'Seat layout name already exists.'
    : undefined;
}

const positionsInRow = (definition: SeatLayoutDefinition, row: number) =>
  row === definition.rows && definition.lastRowSeats !== null
    ? definition.lastRowSeats
    : definition.leftSeats + definition.rightSeats;

const countPhysicalSeats = (definition: SeatLayoutDefinition) =>
  (definition.rows - Number(definition.lastRowSeats !== null)) *
    (definition.leftSeats + definition.rightSeats) +
  (definition.lastRowSeats ?? 0);

export function geometryError(definition: SeatLayoutDefinition) {
  const { rows, leftSeats, rightSeats, lastRowSeats } = definition;
  const whole = (value: number, min: number) =>
    Number.isInteger(value) && value >= min && value <= 100;
  if (
    !whole(rows, 1) ||
    !whole(leftSeats, 0) ||
    !whole(rightSeats, 0) ||
    leftSeats + rightSeats < 1 ||
    leftSeats + rightSeats > 100 ||
    (lastRowSeats !== null && !whole(lastRowSeats, 1)) ||
    countPhysicalSeats(definition) > 100
  )
    return 'Enter whole numbers and configure 1 to 100 physical seats.';
  return '';
}

export function seatLayoutCapacity(definition: SeatLayoutDefinition) {
  if (geometryError(definition)) return { physical: 0, usable: 0, staff: 0, unavailable: 0 };
  const physical = countPhysicalSeats(definition);
  const staff = definition.overrides.filter((seat) => seat.type === 'Staff').length;
  const unavailable = definition.overrides.filter((seat) => seat.type === 'Unavailable').length;
  return { physical, usable: physical - unavailable, staff, unavailable };
}

export function validateSeatLayout(definition: SeatLayoutDefinition) {
  const geometry = geometryError(definition);
  if (geometry) return geometry;
  const positions = new Set<string>();
  const invalidPosition = definition.overrides.some((cell) => {
    const key = `${cell.row}:${cell.position}`;
    if (
      !Number.isInteger(cell.row) ||
      !Number.isInteger(cell.position) ||
      cell.row < 1 ||
      cell.row > definition.rows ||
      cell.position < 1 ||
      cell.position > positionsInRow(definition, cell.row) ||
      positions.has(key) ||
      !['Staff', 'Unavailable'].includes(cell.type)
    )
      return true;
    positions.add(key);
    return false;
  });
  if (invalidPosition) return 'Each seat type must refer to a unique position in the layout.';
  const { usable, staff } = seatLayoutCapacity(definition);
  return usable - staff < 1 ? 'Keep at least one usable student seat.' : '';
}

function letter(index: number): string {
  return index <= 26
    ? String.fromCharCode(64 + index)
    : letter(Math.floor((index - 1) / 26)) + String.fromCharCode(65 + ((index - 1) % 26));
}

export function seatLayoutRows(definition: SeatLayoutDefinition) {
  if (geometryError(definition)) return [];
  let sequence = 0;
  return Array.from({ length: definition.rows }, (_row, rowIndex) => {
    const row = rowIndex + 1;
    return Array.from({ length: positionsInRow(definition, row) }, (_position, index) => {
      const position = index + 1;
      const label =
        definition.numbering === 'Numeric' ? String(sequence + 1) : `${row}${letter(position)}`;
      sequence += 1;
      const type: SeatPositionType =
        definition.overrides.find((cell) => cell.row === row && cell.position === position)?.type ??
        'Passenger';
      return { row, position, label, type };
    });
  });
}

export function updateSeatGeometry(
  definition: SeatLayoutDefinition,
  changes: Partial<SeatLayoutDefinition>
) {
  const next = { ...definition, ...changes };
  if (geometryError(next)) return next;
  return {
    ...next,
    overrides: next.overrides.filter(
      (cell) => cell.row <= next.rows && cell.position <= positionsInRow(next, cell.row)
    ),
  };
}

export function changeSeatType(
  definition: SeatLayoutDefinition,
  row: number,
  position: number,
  type: SeatPositionType
) {
  const overrides = definition.overrides.filter(
    (cell) => cell.row !== row || cell.position !== position
  );
  return {
    ...definition,
    overrides: type === 'Passenger' ? overrides : [...overrides, { row, position, type }],
  };
}
