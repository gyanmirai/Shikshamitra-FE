import type { SeatPositionType, SeatLayoutDefinition } from 'src/redux/transport/seat-layout-api';

import {
  Box,
  Grid,
  Stack,
  Checkbox,
  MenuItem,
  TextField,
  FormHelperText,
  FormControlLabel,
} from '@mui/material';

import { geometryError, updateSeatGeometry, validateSeatLayout } from './seat-layout-model';

type Props = {
  definition: SeatLayoutDefinition;
  onChange: (definition: SeatLayoutDefinition) => void;
  seatType: SeatPositionType;
  onSeatTypeChange: (type: SeatPositionType) => void;
  showErrors?: boolean;
  disabled?: boolean;
};

export default function SeatLayoutFields({
  definition,
  onChange,
  seatType,
  onSeatTypeChange,
  showErrors,
  disabled,
}: Props) {
  const update = (changes: Partial<SeatLayoutDefinition>) =>
    onChange(updateSeatGeometry(definition, changes));
  const numberField = (
    field: 'rows' | 'leftSeats' | 'rightSeats' | 'lastRowSeats',
    label: string,
    min: number
  ) => {
    const value = definition[field];
    const invalid = Boolean(
      showErrors && (value === null || !Number.isInteger(value) || value < min || value > 100)
    );
    return (
      <TextField
        label={label}
        name={field}
        required
        disabled={disabled}
        fullWidth
        size="small"
        type="number"
        value={value === null || !Number.isFinite(value) ? '' : value}
        onChange={(event) =>
          update({ [field]: event.target.value === '' ? NaN : Number(event.target.value) })
        }
        error={invalid}
        helperText={invalid ? `Enter a whole number from ${min} to 100.` : undefined}
        slotProps={{ htmlInput: { min, max: 100, step: 1 } }}
      />
    );
  };
  const invalid = showErrors ? validateSeatLayout(definition) : '';
  return (
    <Stack spacing={2}>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 4 }}>{numberField('rows', 'Rows', 1)}</Grid>
        <Grid size={{ xs: 6, sm: 4 }}>{numberField('leftSeats', 'Left seats', 0)}</Grid>
        <Grid size={{ xs: 6, sm: 4 }}>{numberField('rightSeats', 'Right seats', 0)}</Grid>
        <Grid size={12}>
          <TextField
            select
            label="Seat numbering"
            fullWidth
            size="small"
            value={definition.numbering}
            disabled={disabled}
            onChange={(event) =>
              update({ numbering: event.target.value as SeatLayoutDefinition['numbering'] })
            }
          >
            <MenuItem value="RowLetter">Row + letter</MenuItem>
            <MenuItem value="Numeric">Numeric</MenuItem>
          </TextField>
        </Grid>
        <Grid size={{ xs: 6 }}>
          <TextField
            select
            label="Driver position"
            fullWidth
            size="small"
            disabled={disabled}
            value={definition.driverPosition}
            onChange={(event) =>
              update({
                driverPosition: event.target.value as SeatLayoutDefinition['driverPosition'],
              })
            }
          >
            <MenuItem value="Left">Left</MenuItem>
            <MenuItem value="Right">Right</MenuItem>
          </TextField>
        </Grid>
        <Grid size={{ xs: 6 }}>
          <TextField
            select
            label="Door position"
            fullWidth
            size="small"
            disabled={disabled}
            value={definition.doorPosition}
            onChange={(event) =>
              update({ doorPosition: event.target.value as SeatLayoutDefinition['doorPosition'] })
            }
          >
            <MenuItem value="Left">Left</MenuItem>
            <MenuItem value="Right">Right</MenuItem>
          </TextField>
        </Grid>
      </Grid>
      <Box sx={{ pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
        <FormControlLabel
          label="Full-width last row"
          control={
            <Checkbox
              checked={definition.lastRowSeats !== null}
              disabled={disabled}
              onChange={(_, checked) =>
                update({
                  lastRowSeats: checked
                    ? Math.min(100, (definition.leftSeats + definition.rightSeats || 4) + 1)
                    : null,
                })
              }
            />
          }
        />
        {definition.lastRowSeats !== null && (
          <Box sx={{ mt: 1 }}>{numberField('lastRowSeats', 'Last row seats', 1)}</Box>
        )}
      </Box>
      <TextField
        select
        label="Seat type"
        size="small"
        fullWidth
        value={seatType}
        disabled={disabled || !!geometryError(definition)}
        helperText="Choose a type and select seats in the preview."
        onChange={(event) => onSeatTypeChange(event.target.value as SeatPositionType)}
      >
        <MenuItem value="Passenger">Passenger seat</MenuItem>
        <MenuItem value="Staff">Staff seat</MenuItem>
        <MenuItem value="Unavailable">Unavailable</MenuItem>
      </TextField>
      {invalid && (
        <FormHelperText error role="alert">
          {invalid}
        </FormHelperText>
      )}
    </Stack>
  );
}
