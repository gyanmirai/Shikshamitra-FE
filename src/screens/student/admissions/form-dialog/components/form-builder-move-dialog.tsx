import { useState } from 'react';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import { Iconify } from 'src/components/iconify';
import Typography from '@mui/material/Typography';
import CustomSelect from 'src/components/custom-select';
import { ConfirmDialog } from 'src/components/confirm-dialog';

export type FormBuilderMoveDestination = { value: string; label: string; group: string; reason: string };

type Props = {
  unit: 'field' | 'address fields' | 'section' | 'section fields';
  description: string;
  warning?: string;
  destinations: FormBuilderMoveDestination[];
  onClose: () => void;
  onMove: (destinationId: string) => string | undefined;
};

export function FormBuilderMoveDialog({ unit, description, warning, destinations, onClose, onMove }: Props) {
  const [destination, setDestination] = useState('');
  const [error, setError] = useState('');
  const enabled = destinations.some((option) => !option.reason);
  const movesSection = unit === 'section';
  const deletesSection = unit === 'section fields';
  const destinationType = movesSection ? 'step' : 'section';
  const bodyDescription = movesSection ? warning : description;
  const noDestinationMessage = deletesSection
    ? 'Add a Registration section to move these saved fields before deleting.'
    : `There are no eligible destination ${destinationType}s.`;
  return (
    <ConfirmDialog
      open
      icon={null}
      title={deletesSection ? 'Move Fields and Delete Section' : `Move ${unit}`}
      titleInfo={movesSection ? description : deletesSection ? 'Choose an existing Registration section that can hold these fields.' : undefined}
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
              (!enabled ? noDestinationMessage : undefined)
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
          color={deletesSection ? 'error' : 'primary'}
          size={deletesSection ? 'small' : undefined}
          startIcon={<Iconify icon="mdi:transfer" />}
          disabled={!enabled || !destination}
          onClick={() => setError(onMove(destination) ?? '')}
        >
          {deletesSection ? 'Move and delete' : unit === 'address fields' ? 'Move fields' : `Move ${unit}`}
        </Button>
      }
    />
  );
}
