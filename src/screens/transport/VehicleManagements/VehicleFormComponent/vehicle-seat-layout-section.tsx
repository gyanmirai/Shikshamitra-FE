import type { FormikProps } from 'formik';
import type { SeatPositionType } from 'src/redux/transport/seat-layout-api';

import { useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { skipToken } from '@reduxjs/toolkit/query';
import { FormSectionCard } from 'src/components/form-section-card';
import { useGetSeatLayoutOptionsQuery } from 'src/redux/transport/seat-layout-api';
import { Grid, Stack, Alert, Button, MenuItem, TextField, Typography } from '@mui/material';

import SeatLayoutFields from '../../seat-layouts/seat-layout-fields';
import SeatLayoutPreview from '../../seat-layouts/seat-layout-preview';
import { changeSeatType, seatLayoutCapacity } from '../../seat-layouts/seat-layout-model';

import type { IVehicleData } from '../Components/type';
import type { VehicleRegistrationValues } from './register-vehicle-form';

type Props = {
  academicYearId?: string;
  savedVehicle?: IVehicleData;
  form: Pick<
    FormikProps<VehicleRegistrationValues>,
    'values' | 'touched' | 'errors' | 'setFieldValue' | 'setFieldTouched'
  >;
};

export default function VehicleSeatLayoutSection({ academicYearId, savedVehicle, form }: Props) {
  const [customizing, setCustomizing] = useState(false);
  const [seatType, setSeatType] = useState<SeatPositionType>('Passenger');
  const { vehicleTypeId, seatLayout, seatingCapacity } = form.values;
  const query = useGetSeatLayoutOptionsQuery(
    academicYearId && vehicleTypeId ? { academicYearId, vehicleTypeId } : skipToken
  );
  const layouts = query.currentData ?? [];
  const selectedId = seatLayout?.templateId ?? '';
  const compatible = seatLayout?.vehicleTypeId === vehicleTypeId;
  const mismatch = Boolean(
    seatLayout &&
    (!compatible || seatLayoutCapacity(seatLayout.definition).physical !== Number(seatingCapacity))
  );
  const fieldError = typeof form.errors.seatLayout === 'string' ? form.errors.seatLayout : '';
  const select = (id: string) => {
    if (!id && !savedVehicle?.seatLayout) {
      form.setFieldValue('seatLayout', undefined);
      setCustomizing(false);
      return;
    }
    const layout = layouts.find((item) => item.id === id);
    if (!layout) return;
    form.setFieldValue('seatLayout', {
      templateId: layout.id,
      templateName: layout.name,
      vehicleTypeId: layout.vehicleTypeId,
      templateConcurrencyStamp: layout.concurrencyStamp,
      expectedVersion: savedVehicle?.seatLayout?.version,
      definition: layout.definition,
    });
    if (!seatingCapacity)
      form.setFieldValue('seatingCapacity', String(seatLayoutCapacity(layout.definition).physical));
    setCustomizing(false);
  };
  return (
    <FormSectionCard
      title="Seat Layout"
      icon="mdi:seat-passenger"
      descriptionTooltip="Select a reusable layout or customize the seating of this vehicle. You can configure it later."
    >
      <Stack spacing={2}>
        {query.isError && (
          <Alert
            severity="error"
            action={
              <Button size="small" color="inherit" onClick={() => query.refetch()}>
                Retry
              </Button>
            }
          >
            Could not load seat layouts.
          </Alert>
        )}
        <Grid container spacing={2} alignItems="center">
          <Grid size={{ xs: 12, sm: 8 }}>
            <TextField
              select
              fullWidth
              size="small"
              label="Seat layout"
              name="seatLayout"
              value={selectedId}
              disabled={!vehicleTypeId || query.isFetching || query.isError}
              error={Boolean(mismatch || (form.touched.seatLayout && fieldError))}
              helperText={
                !vehicleTypeId
                  ? 'Select a vehicle type first.'
                  : mismatch
                    ? 'Choose a matching layout or adjust the seating capacity.'
                    : (form.touched.seatLayout && fieldError) ||
                      (!layouts.length && !seatLayout && !query.isFetching && !query.isError
                        ? 'No active layouts. Configure a layout in Vehicle Setup.'
                        : undefined)
              }
              onChange={(event) => select(event.target.value)}
            >
              {!savedVehicle?.seatLayout && <MenuItem value="">Configure later</MenuItem>}
              {seatLayout && !layouts.some((item) => item.id === selectedId) && (
                <MenuItem value={selectedId} disabled>
                  {seatLayout.templateName} (saved layout)
                </MenuItem>
              )}
              {layouts.map((layout) => (
                <MenuItem key={layout.id} value={layout.id}>
                  {layout.name} · {seatLayoutCapacity(layout.definition).physical} seats
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          {seatLayout && compatible && (
            <Grid size={{ xs: 12, sm: 4 }}>
              <Button
                color="inherit"
                variant="outlined"
                size="small"
                startIcon={<Iconify icon={GlobalIcons.edit} />}
                onClick={() => setCustomizing(!customizing)}
              >
                {customizing ? 'Close editor' : 'Customize layout'}
              </Button>
            </Grid>
          )}
        </Grid>
        {seatLayout && (
          <>
            <Typography variant="body2" color="text.secondary">
              This layout is saved separately for the registered vehicle.
            </Typography>
            <Grid container spacing={2} alignItems="flex-start">
              {customizing && compatible && (
                <Grid size={{ xs: 12, md: 6 }}>
                  <SeatLayoutFields
                    definition={seatLayout.definition}
                    onChange={(definition) =>
                      form.setFieldValue('seatLayout', { ...seatLayout, definition })
                    }
                    seatType={seatType}
                    onSeatTypeChange={setSeatType}
                    showErrors
                  />
                </Grid>
              )}
              <Grid size={{ xs: 12, md: customizing && compatible ? 6 : 12 }}>
                <SeatLayoutPreview
                  definition={seatLayout.definition}
                  onSeatClick={
                    customizing && compatible
                      ? (row, position) =>
                          form.setFieldValue('seatLayout', {
                            ...seatLayout,
                            definition: changeSeatType(
                              seatLayout.definition,
                              row,
                              position,
                              seatType
                            ),
                          })
                      : undefined
                  }
                />
              </Grid>
            </Grid>
          </>
        )}
      </Stack>
    </FormSectionCard>
  );
}
