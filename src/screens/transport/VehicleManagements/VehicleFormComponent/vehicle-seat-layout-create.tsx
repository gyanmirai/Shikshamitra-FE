import type { SeatLayout, SeatPositionType } from 'src/redux/transport/seat-layout-api';

import { useFormik } from 'formik';
import { useRef, useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import SubmitButton from 'src/components/submit-button';
import { shikshaMitraToast } from 'src/components/toast';
import { FormSectionCard } from 'src/components/form-section-card';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useSaveSeatLayoutMutation } from 'src/redux/transport/seat-layout-api';
import { Grid, Stack, Button, Divider, TextField, Typography } from '@mui/material';

import SeatLayoutFields from '../../seat-layouts/seat-layout-fields';
import SeatLayoutPreview from '../../seat-layouts/seat-layout-preview';
import { seatLayoutError } from '../../seat-layouts/seat-layout-errors';
import {
  changeSeatType,
  seatLayoutCapacity,
  validateSeatLayout,
  seatLayoutNameError,
  initialSeatLayoutForCapacity,
} from '../../seat-layouts/seat-layout-model';

import type { VehicleSeatLayoutCreationState } from './register-vehicle-form';

type Props = {
  academicYearId: string;
  vehicleTypeId: string;
  vehicleTypeName: string;
  capacity: number;
  layouts: SeatLayout[];
  canCreate: boolean;
  onStateChange: (state: VehicleSeatLayoutCreationState) => void;
  onSaved: (layout: SeatLayout) => void;
};

export default function VehicleSeatLayoutCreate({
  academicYearId,
  vehicleTypeId,
  vehicleTypeName,
  capacity,
  layouts,
  canCreate,
  onStateChange,
  onSaved,
}: Props) {
  const [save] = useSaveSeatLayoutMutation();
  const [seatType, setSeatType] = useState<SeatPositionType>('Passenger');
  const saving = useRef(false);
  const form = useFormik({
    initialValues: { name: '', definition: initialSeatLayoutForCapacity(capacity) },
    validate: ({ name }) => {
      const error = seatLayoutNameError(name, layouts);
      return error ? { name: error } : {};
    },
    onSubmit: async ({ name, definition }, helpers) => {
      if (
        saving.current ||
        !canCreate ||
        validateSeatLayout(definition) ||
        seatLayoutCapacity(definition).physical !== capacity
      )
        return;
      saving.current = true;
      onStateChange('saving');
      try {
        const layout = await save({
          academicYearId,
          body: { name: name.trim(), vehicleTypeId, definition, isActive: true },
        }).unwrap();
        onSaved(layout);
        shikshaMitraToast.success({ message: 'Seat layout created and selected.' });
      } catch (error) {
        if (parseApiProblemDetail(error).errorCode === 'TR:Setting:030012') {
          helpers.setFieldError('name', seatLayoutError(error));
          helpers.setFieldTouched('name', true, false);
        } else {
          shikshaMitraToast.error({ message: seatLayoutError(error), avoidBottomActions: true });
        }
        onStateChange('editing');
      } finally {
        saving.current = false;
      }
    },
  });
  const { definition } = form.values;
  const matches = seatLayoutCapacity(definition).physical === capacity;
  const valid = !validateSeatLayout(definition);
  const disabled = form.isSubmitting || !canCreate;

  return (
    <Stack spacing={2} role="region" aria-label="Create seat layout">
      <Divider />
      <Typography variant="subtitle1">Create Seat Layout</Typography>
      <Grid container spacing={2} alignItems="flex-start">
        <Grid size={{ xs: 12, md: 6 }}>
          <FormSectionCard
            title="Layout Details"
            icon="mdi:view-grid-outline"
            descriptionTooltip="Adjust the suggested seat arrangement to match the actual vehicle."
          >
            <Stack spacing={2}>
              <TextField
                fullWidth
                size="small"
                required
                label="Layout name"
                {...form.getFieldProps('name')}
                disabled={disabled}
                error={Boolean(form.touched.name && form.errors.name)}
                helperText={form.touched.name && form.errors.name}
              />
              <TextField
                fullWidth
                size="small"
                label="Vehicle type"
                value={vehicleTypeName}
                slotProps={{ input: { readOnly: true, sx: { bgcolor: 'background.neutral' } } }}
              />
              <SeatLayoutFields
                definition={definition}
                onChange={(next) => form.setFieldValue('definition', next)}
                seatType={seatType}
                onSeatTypeChange={setSeatType}
                disabled={disabled}
                showErrors
              />
            </Stack>
          </FormSectionCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <SeatLayoutPreview
            definition={definition}
            registeredCapacity={capacity}
            stabilizeWhileEditing
            onSeatClick={
              disabled
                ? undefined
                : (row, position) =>
                    form.setFieldValue(
                      'definition',
                      changeSeatType(definition, row, position, seatType)
                    )
            }
          />
          {!matches && valid && (
            <Typography
              variant="caption"
              color="error"
              role="status"
              sx={{ display: 'block', mt: 1 }}
            >
              The layout must match the registered seating capacity of {capacity}.
            </Typography>
          )}
        </Grid>
      </Grid>
      <Stack direction="row" flexWrap="wrap" gap={1} justifyContent="flex-end">
        <Button
          type="button"
          variant="outlined"
          color="inherit"
          size="small"
          aria-label="Cancel layout creation"
          disabled={form.isSubmitting}
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          onClick={() => onStateChange('closed')}
        >
          Cancel
        </Button>
        <SubmitButton
          type="button"
          buttonText="Save & select"
          loading={form.isSubmitting}
          disabled={!matches || !valid || !canCreate}
          onClick={() => form.submitForm()}
        />
      </Stack>
    </Stack>
  );
}
