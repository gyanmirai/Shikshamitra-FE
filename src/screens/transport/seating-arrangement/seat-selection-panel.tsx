import type { SeatOccupancy, SeatingTiming, SeatCoordinate } from 'src/redux/transport/seating-api';

import { useState } from 'react';
import {
  Grid,
  Stack,
  Checkbox,
  MenuItem,
  TextField,
  Typography,
  FormControlLabel,
} from '@mui/material';

import SeatLayoutPreview from '../seat-layouts/seat-layout-preview';
import {
  ownSeat,
  seatKey,
  seatLabel,
  chooseSeat,
  sameVehicle,
  availableSeats,
  scopedSeatChoices,
  canChooseScopedSeat,
} from './seating-model';

import type { SeatSelectionDraft } from './seating-model';

type Props = {
  timings: SeatingTiming[];
  primary: SeatingTiming;
  assignmentId: string | null;
  selections: SeatSelectionDraft[];
  onChange: (selections: SeatSelectionDraft[]) => void;
  disabled?: boolean;
  onSwap?: (occupancy: SeatOccupancy) => void;
  showLinkedControl?: boolean;
};

export default function SeatSelectionPanel({
  timings,
  primary,
  assignmentId,
  selections,
  onChange,
  disabled,
  onSwap,
  showLinkedControl,
}: Props) {
  const [linkSeats, setLinkSeats] = useState(true);
  const showLink = showLinkedControl && sameVehicle(timings);
  const linked = !!showLink && linkSeats;
  const selected = selections.find((seat) => seat.tripId === primary.tripId);
  const current = ownSeat(primary, assignmentId);
  const target = selected ?? current;
  const displayedOccupancy = linked
    ? timings.flatMap((timing) => timing.occupied)
    : primary.occupied;
  const occupied = (row: number, position: number) =>
    displayedOccupancy.find((seat) => seat.row === row && seat.position === position);
  const select = (timing: SeatingTiming, seat: SeatCoordinate, suggest = true) =>
    onChange(
      showLinkedControl
        ? scopedSeatChoices(timings, selections, timing, seat, assignmentId, linked)
        : chooseSeat(timings, selections, timing, seat, assignmentId, suggest)
    );
  const choices = (timing: SeatingTiming) =>
    availableSeats(timing, assignmentId).filter(
      (seat) => !linked || canChooseScopedSeat(timings, timing, seat, assignmentId, true)
    );
  const occupancySelectable = (row: number, position: number) => {
    const cell = occupied(row, position);
    return (
      (!linked || canChooseScopedSeat(timings, primary, { row, position }, assignmentId, true)) &&
      (!cell ||
        (cell.assignmentId === assignmentId && assignmentId !== null) ||
        Boolean(onSwap && current && cell.allocationId))
    );
  };
  if (!primary.layout)
    return (
      <Typography color="text.secondary" variant="body2">
        {primary.setupIssue ?? 'Configure a seat layout for this vehicle.'}
      </Typography>
    );
  return (
    <Grid container spacing={2} alignItems="flex-start">
      <Grid size={{ xs: 12, sm: 7 }}>
        <SeatLayoutPreview
          definition={primary.layout.definition}
          embedded
          seating={{
            occupied: (row, position) => Boolean(occupied(row, position)),
            selected: (row, position) => target?.row === row && target.position === position,
            selectable: (row, position) => !disabled && occupancySelectable(row, position),
          }}
          onSeatClick={
            disabled
              ? undefined
              : (row, position) => {
                  const cell = occupied(row, position);
                  if (cell && cell.assignmentId !== assignmentId) {
                    onSwap?.(cell);
                    return;
                  }
                  select(primary, { row, position });
                }
          }
        />
      </Grid>
      <Grid size={{ xs: 12, sm: 5 }}>
        <Stack spacing={2}>
          {showLink && (
            <FormControlLabel
              label="Use the same seat for pickup and drop"
              control={
                <Checkbox
                  checked={linkSeats}
                  disabled={disabled}
                  onChange={(event) => {
                    setLinkSeats(event.target.checked);
                    if (event.target.checked) {
                      const first = selections[0];
                      const timing = timings.find((item) => item.tripId === first?.tripId);
                      onChange(
                        first &&
                          timing &&
                          canChooseScopedSeat(timings, timing, first, assignmentId, true)
                          ? scopedSeatChoices(timings, [], timing, first, assignmentId, true)
                          : []
                      );
                    }
                  }}
                />
              }
            />
          )}
          {timings.map((timing) => {
            const choice = selections.find((seat) => seat.tripId === timing.tripId);
            const own = ownSeat(timing, assignmentId);
            const value = choice ?? own;
            const suggested = choice?.suggested;
            return (
              <TextField
                key={timing.tripId}
                select
                fullWidth
                size="small"
                label={`${timing.direction} seat`}
                value={value ? seatKey(value) : ''}
                disabled={disabled || !timing.layout || !!timing.setupIssue}
                helperText={
                  suggested
                    ? 'Same vehicle · same seat suggested'
                    : timing.setupIssue ||
                      (timing.vehicleId !== primary.vehicleId ? timing.vehicleName : undefined)
                }
                onChange={(event) => {
                  const choiceSeat = choices(timing).find(
                    (seat) => seatKey(seat) === event.target.value
                  );
                  if (choiceSeat) select(timing, choiceSeat, timing.tripId === primary.tripId);
                  else
                    onChange(
                      linked ? [] : selections.filter((seat) => seat.tripId !== timing.tripId)
                    );
                }}
              >
                <MenuItem value="">Assign later</MenuItem>
                {choices(timing).map((seat) => (
                  <MenuItem key={seatKey(seat)} value={seatKey(seat)}>
                    {seatLabel(timing, seat)}
                  </MenuItem>
                ))}
              </TextField>
            );
          })}
        </Stack>
      </Grid>
    </Grid>
  );
}
