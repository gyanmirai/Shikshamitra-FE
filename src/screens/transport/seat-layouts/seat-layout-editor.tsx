import type {
  SeatLayout,
  SeatLayoutBody,
  SeatPositionType,
} from 'src/redux/transport/seat-layout-api';

import { useState } from 'react';
import { useFormik } from 'formik';
import { Scrollbar } from 'src/components/scrollbar';
import { FormSectionCard } from 'src/components/form-section-card';
import { Grid, Stack, Alert, Button, MenuItem, TextField, Typography } from '@mui/material';
import { useGetVehicleTypesQuery } from 'src/redux/transport/vehicle-management/vehicleSettingsApi';

import SeatLayoutFields from './seat-layout-fields';
import SeatLayoutPreview from './seat-layout-preview';
import { TransportDrawer, TransportFormDrawer } from '../components/transport-form-drawer';
import { changeSeatType, defaultSeatLayout, validateSeatLayout } from './seat-layout-model';

import type { VehicleSettingRow } from '../settings/vehicle-settings-model';

type Props = {
  academicYearId: string;
  layouts: SeatLayout[];
  original?: SeatLayout;
  duplicate?: boolean;
  readOnly?: boolean;
  onClose: () => void;
  onSave: (body: SeatLayoutBody, id?: string) => Promise<void>;
};

export default function SeatLayoutEditor({
  academicYearId,
  layouts,
  original,
  duplicate,
  readOnly,
  onClose,
  onSave,
}: Props) {
  const types = useGetVehicleTypesQuery({ academicYearId }, { skip: Boolean(readOnly) });
  const vehicleTypes: VehicleSettingRow[] = types.currentData ?? [];
  const [seatType, setSeatType] = useState<SeatPositionType>('Passenger');
  const initialValues: SeatLayoutBody = {
    name: original ? (duplicate ? `${original.name.slice(0, 95)} copy` : original.name) : '',
    vehicleTypeId: original?.vehicleTypeId ?? '',
    definition: original?.definition ?? defaultSeatLayout,
    isActive: duplicate ? true : (original?.isActive ?? true),
    concurrencyStamp: duplicate ? undefined : original?.concurrencyStamp,
  };
  const form = useFormik({
    initialValues,
    validate: (values) => {
      const errors: { name?: string; vehicleTypeId?: string } = {};
      if (!values.name.trim() || values.name.trim().length > 100)
        errors.name = 'Enter a name of 1 to 100 characters.';
      else if (
        layouts.some(
          (row) =>
            row.id !== (duplicate ? undefined : original?.id) &&
            row.name.toLowerCase() === values.name.trim().toLowerCase()
        )
      )
        errors.name = 'Seat layout name already exists.';
      if (!values.vehicleTypeId) errors.vehicleTypeId = 'Choose a vehicle type.';
      else if (!vehicleTypes.some((type) => type.id === values.vehicleTypeId && type.isActive))
        errors.vehicleTypeId = 'Choose an active vehicle type.';
      return errors;
    },
    onSubmit: async (values) => {
      if (validateSeatLayout(values.definition)) return;
      await onSave({ ...values, name: values.name.trim() }, duplicate ? undefined : original?.id);
    },
  });
  const {definition} = form.values;
  if (readOnly && original) {
    return (
      <TransportDrawer
        title="View Seat Layout"
        description="Review the saved vehicle seating layout."
        wide
        onClose={onClose}
      >
        <Scrollbar sx={{ flex: 1, minHeight: 0, p: 2 }}>
          <Typography variant="subtitle1" sx={{ mb: 1 }}>
            {original.name} · {original.vehicleTypeName}
          </Typography>
          <SeatLayoutPreview definition={original.definition} />
        </Scrollbar>
      </TransportDrawer>
    );
  }
  return (
    <TransportFormDrawer
      title={original && !duplicate ? 'Edit Seat Layout' : 'Add Seat Layout'}
      description="Configure reusable seat positions for a vehicle type."
      wide
      desktopMaxWidth={1200}
      dirty={form.dirty}
      busy={form.isSubmitting}
      onClose={onClose}
      onSubmit={form.handleSubmit}
      submitDisabled={types.isFetching || types.isError}
    >
      <Grid container spacing={2} alignItems="flex-start">
        <Grid size={{ xs: 12, md: 6 }}>
          <FormSectionCard
            title="Layout Details"
            icon="mdi:view-grid-outline"
            descriptionTooltip="Set the rows, seats, numbering and vehicle type."
          >
            <Stack spacing={2}>
              {types.isError && (
                <Alert
                  severity="error"
                  action={
                    <Button size="small" color="inherit" onClick={() => types.refetch()}>
                      Retry
                    </Button>
                  }
                >
                  Could not load vehicle types.
                </Alert>
              )}
              <TextField
                fullWidth
                size="small"
                required
                label="Layout name"
                {...form.getFieldProps('name')}
                error={Boolean(form.touched.name && form.errors.name)}
                helperText={form.touched.name && form.errors.name}
              />
              <TextField
                select
                fullWidth
                size="small"
                required
                label="Vehicle type"
                {...form.getFieldProps('vehicleTypeId')}
                disabled={types.isFetching || types.isError}
                error={Boolean(form.touched.vehicleTypeId && form.errors.vehicleTypeId)}
                helperText={form.touched.vehicleTypeId && form.errors.vehicleTypeId}
              >
                {vehicleTypes
                  .filter((type) => type.isActive || type.id === original?.vehicleTypeId)
                  .map((type) => (
                    <MenuItem key={type.id} value={type.id} disabled={!type.isActive}>
                      {type.name ?? type.typeName}
                    </MenuItem>
                  ))}
              </TextField>
              <SeatLayoutFields
                definition={definition}
                onChange={(next) => form.setFieldValue('definition', next)}
                seatType={seatType}
                onSeatTypeChange={setSeatType}
                showErrors={form.submitCount > 0}
              />
            </Stack>
          </FormSectionCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <SeatLayoutPreview
            definition={definition}
            onSeatClick={(row, position) =>
              form.setFieldValue('definition', changeSeatType(definition, row, position, seatType))
            }
          />
        </Grid>
      </Grid>
    </TransportFormDrawer>
  );
}
