import type {
  SeatingTiming,
  SeatCoordinate,
  SeatingStudent,
} from 'src/redux/transport/seating-api';

import { useId } from 'react';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import {
  Box,
  Grid,
  Alert,
  Stack,
  Button,
  Checkbox,
  MenuItem,
  TextField,
  Typography,
  ToggleButton,
  FormControlLabel,
  ToggleButtonGroup,
} from '@mui/material';

import SeatLayoutPreview from '../seat-layouts/seat-layout-preview';
import {
  ownSeat,
  seatKey,
  seatLabel,
  sameVehicle,
  availableSeats,
  timingsForScope,
} from './seating-model';

import type { SeatScope, SeatSelectionDraft } from './seating-model';

export function SeatDirectionControl({
  value,
  allowed,
  onChange,
  disabled,
  label = 'Apply to',
}: {
  value: SeatScope;
  allowed: SeatScope[];
  onChange: (scope: SeatScope) => void;
  disabled?: boolean;
  label?: string;
}) {
  const labelId = useId();
  return (
    <Stack spacing={0.5}>
      <Typography id={labelId} variant="body2">
        {label}
      </Typography>
      <ToggleButtonGroup
        exclusive
        fullWidth
        size="small"
        aria-labelledby={labelId}
        value={value}
        disabled={disabled}
        onChange={(_, next: SeatScope | null) => next && onChange(next)}
        sx={{
          '& .MuiToggleButton-root': { flex: 1, minWidth: 0, gap: 0.5 },
          '& .MuiToggleButton-root.Mui-selected': {
            bgcolor: 'action.selected',
            color: 'text.primary',
          },
        }}
      >
        {(['Pickup', 'Drop', 'Both'] as const).map((scope) => (
          <ToggleButton key={scope} value={scope} disabled={!allowed.includes(scope)}>
            {value === scope && <Iconify icon="mdi:check" width={16} />}
            {scope}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </Stack>
  );
}

type Props = {
  primary: SeatingTiming;
  timings: SeatingTiming[];
  students: SeatingStudent[];
  student?: SeatingStudent;
  scope: SeatScope;
  linked: boolean;
  drafts: SeatSelectionDraft[];
  candidate?: SeatCoordinate;
  writable: boolean;
  expanded?: boolean;
  swapOnly: boolean;
  onSwapModeChange: (swapOnly: boolean) => void;
  onScopeChange: (scope: SeatScope) => void;
  onLinkedChange: (linked: boolean) => void;
  onSeatClick: (timing: SeatingTiming, seat: SeatCoordinate) => void;
};

export default function WorkspaceSeatPanel({
  primary,
  timings,
  students,
  student,
  scope,
  linked,
  drafts,
  candidate,
  writable,
  expanded = false,
  swapOnly,
  onSwapModeChange,
  onScopeChange,
  onLinkedChange,
  onSeatClick,
}: Props) {
  const ready = timings.filter((timing) => timing.layout && !timing.setupIssue);
  const scoped = student ? timingsForScope(ready, scope) : [primary];
  const active = scoped.find((timing) => timing.tripId === primary.tripId) ?? scoped[0] ?? primary;
  const assignmentId = student?.assignmentId ?? null;
  const current = ownSeat(active, assignmentId);
  const selectedSeat =
    drafts.find((seat) => seat.tripId === active.tripId) ?? (!student ? candidate : undefined);
  const isMoving = Boolean(student && scoped.some((timing) => ownSeat(timing, assignmentId)));
  const allowed: SeatScope[] = ready.map((timing) => timing.direction);
  if (ready.length === 2) allowed.push('Both');
  const canLink = scope === 'Both' && sameVehicle(scoped);
  const linkedSelection = canLink && linked;
  const fullDirection = (linkedSelection ? scoped : [active]).find(
    (timing) => !ownSeat(timing, assignmentId) && timing.occupied.length >= timing.studentCapacity
  );
  const available = new Map(
    scoped.map((timing) => [
      timing.tripId,
      new Set(availableSeats(timing, assignmentId).map(seatKey)),
    ])
  );
  const availableInScope = (timing: SeatingTiming, seat: SeatCoordinate) =>
    (linkedSelection ? scoped : [timing]).every((item) =>
      available.get(item.tripId)?.has(seatKey(seat))
    );
  const canSwap = Boolean(student && scoped.some((timing) => ownSeat(timing, assignmentId)));
  const occupied = (row: number, position: number) =>
    active.occupied.find((seat) => seat.row === row && seat.position === position);
  const occupant = (row: number, position: number) => {
    const cell = occupied(row, position);
    return cell && students.find((item) => item.assignmentId === cell.assignmentId);
  };
  const canSelect = (row: number, position: number) => {
    if (!writable || !active.layout || active.setupIssue) return false;
    const cell = occupied(row, position);
    if (cell && cell.assignmentId !== assignmentId) {
      // Without an active student, occupied seats are an alternative way to select their owner.
      return Boolean(occupant(row, position) && (!student || current?.allocationId));
    }
    return !swapOnly && availableInScope(active, { row, position });
  };
  const tooltip = (row: number, position: number) => {
    const cell = occupied(row, position);
    if (cell) {
      const owner = occupant(row, position);
      if (!owner) return 'Assigned seat';
      const details = [
        [owner.className, owner.divisionName].filter(Boolean).join(' - '),
        active.direction === 'Pickup' ? owner.pickupStop : owner.dropStop,
      ]
        .filter(Boolean)
        .join(' · ');
      return (
        <Stack sx={{ px: 1, py: 0.5 }}>
          <Typography variant="caption" fontWeight="medium">
            {owner.name}
          </Typography>
          {details && (
            <Typography variant="caption" color="text.secondary">
              {details}
            </Typography>
          )}
        </Stack>
      );
    }
    if (linkedSelection && !availableInScope(active, { row, position }))
      return 'This seat is not available for both directions.';
    return undefined;
  };
  if (!active.layout)
    return (
      <Alert severity="warning">
        {active.setupIssue ?? 'Configure a seat layout for this vehicle.'}
      </Alert>
    );

  const map = (
    <SeatLayoutPreview
      definition={active.layout.definition}
      embedded
      seating={{
        occupied: (row, position) => Boolean(occupied(row, position)),
        current: (row, position) => current?.row === row && current.position === position,
        selected: (row, position) =>
          selectedSeat?.row === row && selectedSeat.position === position,
        selectable: canSelect,
        tooltip,
        seatSize: expanded ? 56 : 48,
      }}
      onSeatClick={writable ? (row, position) => onSeatClick(active, { row, position }) : undefined}
    />
  );

  if (!student)
    return (
      <Stack spacing={2}>
        {!!fullDirection && (
          <Alert severity="warning">{fullDirection.direction} student capacity is full.</Alert>
        )}
        <Typography variant="body2" color="text.secondary" textAlign="center">
          {candidate
            ? `Seat ${seatLabel(active, candidate)} selected. Choose an unassigned student from the list.`
            : 'Select a student or an available seat. Select an assigned seat to view its student.'}
        </Typography>
        {map}
      </Stack>
    );

  return (
    <Grid container spacing={2} alignItems="flex-start">
      <Grid size={{ xs: 12, md: 6 }}>
        <Stack spacing={1}>
          {!!fullDirection && (
            <Alert severity="warning">{fullDirection.direction} student capacity is full.</Alert>
          )}
          {active.tripId !== primary.tripId && (
            <Typography variant="body2" color="text.secondary">
              {active.direction} · {active.vehicleName}
            </Typography>
          )}
          {map}
        </Stack>
      </Grid>
      <Grid size={{ xs: 12, md: 6 }}>
        <Stack spacing={2}>
          <Stack spacing={0.5} sx={{ borderRadius: 1, p: 1.5, bgcolor: 'background.neutral' }}>
            <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
              <Typography variant="subtitle2">{student.name}</Typography>
              <Label color={isMoving ? 'success' : 'default'}>
                {isMoving ? 'Assigned' : 'Unassigned'}
              </Label>
            </Stack>
            <Typography variant="caption" color="text.secondary">
              {[
                student.className,
                student.divisionName,
                active.direction === 'Pickup' ? student.pickupStop : student.dropStop,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Typography>
          </Stack>
          <Stack direction="row" alignItems="center" spacing={1} justifyContent="space-between">
            <Typography variant="subtitle1">
              {swapOnly ? 'Swap Seats' : isMoving ? 'Move Seat' : 'Assign Seat'}
            </Typography>
            {(canSwap || swapOnly) && (
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                disabled={!writable}
                startIcon={
                  <Iconify
                    icon={swapOnly ? 'mdi:arrow-right-bold-outline' : 'mdi:swap-horizontal'}
                  />
                }
                onClick={() => onSwapModeChange(!swapOnly)}
              >
                {swapOnly ? 'Move seat' : 'Swap seats'}
              </Button>
            )}
          </Stack>
          {allowed.length > 1 && (
            <SeatDirectionControl
              value={scope}
              allowed={allowed}
              disabled={!writable}
              onChange={onScopeChange}
            />
          )}
          {canLink && !swapOnly && (
            <FormControlLabel
              label="Use same seat for both"
              control={
                <Checkbox
                  size="small"
                  checked={linked}
                  disabled={!writable}
                  onChange={(_, checked) => onLinkedChange(checked)}
                />
              }
            />
          )}
          {!swapOnly &&
            scoped.map((timing) => {
              const saved = ownSeat(timing, assignmentId);
              const draft = drafts.find((item) => item.tripId === timing.tripId);
              const value = draft ?? saved;
              return (
                <TextField
                  key={timing.tripId}
                  select
                  size="small"
                  fullWidth
                  label={`${timing.direction} seat`}
                  value={value ? seatKey(value) : ''}
                  disabled={!writable}
                  helperText={
                    timing.vehicleId !== active.vehicleId ? timing.vehicleName : undefined
                  }
                  onChange={(event) => {
                    const choice = availableSeats(timing, assignmentId).find(
                      (seat) => seatKey(seat) === event.target.value
                    );
                    if (choice) onSeatClick(timing, choice);
                  }}
                >
                  <MenuItem value="" disabled>
                    Select seat
                  </MenuItem>
                  {availableSeats(timing, assignmentId)
                    .filter(
                      (seat) =>
                        availableInScope(timing, seat) ||
                        seatKey(seat) === (value && seatKey(value))
                    )
                    .map((seat) => (
                      <MenuItem key={seatKey(seat)} value={seatKey(seat)}>
                        {seatLabel(timing, seat)}
                      </MenuItem>
                    ))}
                </TextField>
              );
            })}
          {!swapOnly && (
            <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1, overflow: 'hidden' }}>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '1.2fr 1fr 1fr',
                  gap: 1,
                  p: 1,
                  bgcolor: 'background.neutral',
                }}
              >
                {['Direction', 'Current', 'New'].map((heading) => (
                  <Typography key={heading} variant="caption" fontWeight="medium">
                    {heading}
                  </Typography>
                ))}
              </Box>
              {scoped.map((timing) => {
                const old = ownSeat(timing, assignmentId);
                const draft = drafts.find((item) => item.tripId === timing.tripId);
                return (
                  <Box
                    key={timing.tripId}
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: '1.2fr 1fr 1fr',
                      gap: 1,
                      p: 1,
                      borderTop: 1,
                      borderColor: 'divider',
                      alignItems: 'center',
                    }}
                  >
                    <Typography variant="body2">{timing.direction}</Typography>
                    <Typography variant="body2">{old ? seatLabel(timing, old) : '—'}</Typography>
                    <Typography
                      variant="body2"
                      color={draft ? 'info.main' : 'text.secondary'}
                      fontWeight={draft ? 'medium' : 'normal'}
                    >
                      {draft ? seatLabel(timing, draft) : old ? seatLabel(timing, old) : '—'}
                    </Typography>
                  </Box>
                );
              })}
            </Box>
          )}
          {!!drafts.length && (
            <Typography variant="caption" color="text.secondary">
              Seat changes are pending until you save.
            </Typography>
          )}
          {!drafts.length && (
            <Typography variant="caption" color="text.secondary">
              {swapOnly
                ? 'Choose another student’s assigned seat to review the exchange.'
                : isMoving
                  ? 'Choose an available seat to move, or another assigned seat to swap.'
                  : 'Choose an available seat to assign.'}
            </Typography>
          )}
        </Stack>
      </Grid>
    </Grid>
  );
}
