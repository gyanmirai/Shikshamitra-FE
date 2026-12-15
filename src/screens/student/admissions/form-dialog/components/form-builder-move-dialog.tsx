import { useState } from 'react';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import { Iconify } from 'src/components/iconify';
import Typography from '@mui/material/Typography';
import CustomSelect from 'src/components/custom-select';
import { ConfirmDialog } from 'src/components/confirm-dialog';

type Props = {
  unit: 'field' | 'address fields' | 'section';
  description: string;
  warning?: string;
  destinations: { value: string; label: string; group: string; reason: string }[];
  onClose: () => void;
  onMove: (destinationId: string) => string | undefined;
};

export function FormBuilderMoveDialog({ unit, description, warning, destinations, onClose, onMove }: Props) {
  const [destination, setDestination] = useState('');
  const [error, setError] = useState('');
  const enabled = destinations.some((option) => !option.reason);
  const movesSection = unit === 'section';
  const destinationType = movesSection ? 'step' : 'section';
  const bodyDescription = movesSection ? warning : description;
  return (
    <ConfirmDialog
      open
      icon={null}
      title={`Move ${unit}`}
      titleInfo={movesSection ? description : undefined}
      onClose={onClose}
      content={
        <Stack spacing={1.5}>
          {bodyDescription && <Typography variant="body2">{bodyDescription}</Typography>}
          <CustomSelect
            fullWidth
            size="small"
            label={`Destination ${destinationType}`}
            options={destinations}
            groupKey={destinations.some((option) => option.group) ? 'group' : undefined}
            disabledValues={destinations
              .filter((option) => option.reason)
              .map((option) => option.value)}
            disabledReasonKey="reason"
            disabled={!destinations.length}
            value={destination}
            error={Boolean(error)}
            helperText={
              error ||
              (!enabled ? `There are no eligible destination ${destinationType}s.` : undefined)
            }
            onChange={(value) => {
              setDestination(String(value));
              setError('');
            }}
          />
        </Stack>
      }
      action={
        <Button
          type="button"
          variant="contained"
          startIcon={<Iconify icon="mdi:transfer" />}
          disabled={!enabled || !destination}
          onClick={() => setError(onMove(destination) ?? '')}
        >
          {unit === 'address fields' ? 'Move fields' : `Move ${unit}`}
        </Button>
      }
    />
  );
}
