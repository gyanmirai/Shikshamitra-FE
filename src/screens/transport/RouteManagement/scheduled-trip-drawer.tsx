import type { FormikProps } from 'formik';
import type { RootState } from 'src/redux/store';

import dayjs from 'dayjs';
import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { getIn, useFormik } from 'formik';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';
import { hasGrantedPermission } from 'src/utils/permissions';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { transportPermissions } from 'src/constants/transport-menu';
import NumericFormatCustom from 'src/components/custom-numeric-format';
import { useGetStaffOptionsQuery } from 'src/redux/transport/vehicle-management/driver-conductor-api';
import { useSaveScheduledTripMutation } from 'src/redux/transport/vehicle-management/route-planning-api';
import { useGetVehicleOptionsQuery } from 'src/redux/transport/vehicle-management/vehicle-management-api';
import {
  Box,
  Stack,
  Button,
  Checkbox,
  FormLabel,
  TextField,
  Typography,
  FormControl,
  FormHelperText,
  FormControlLabel,
} from '@mui/material';

import { RoutePlanningDrawer } from './route-planning-drawer';
import {
  withTripVehicle,
  buildTripPayload,
  createTripValues,
  getPlanningError,
  scheduledTripSchema,
} from './route-planning-model';

import type {
  TripValues,
  PlanningStop,
  ScheduledTrip,
  TripVehicleOption,
} from './route-planning-model';

export const operatingDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function fieldError<T>(form: FormikProps<T>, name: string) {
  const error = getIn(form.errors, name);
  return getIn(form.touched, name) && typeof error === 'string' ? error : undefined;
}

export function TripTimeField<T>({
  form,
  name,
  label,
  required,
  disabled,
  ampm = false,
}: {
  form: FormikProps<T>;
  name: string;
  label: string;
  required?: boolean;
  disabled?: boolean;
  ampm?: boolean;
}) {
  const value = getIn(form.values, name) as string;
  const error = fieldError(form, name);
  return (
    <ShakingTextField error={Boolean(error)}>
      <TimePicker
        label={label}
        name={name}
        ampm={ampm}
        value={value ? dayjs(`2000-01-01T${value}`) : null}
        disabled={disabled}
        onChange={(date) => {
          if (date === null) form.setFieldValue(name, '');
          else form.setFieldValue(name, date.isValid() ? date.format('HH:mm') : 'invalid');
        }}
        slotProps={{
          field: { clearable: !required },
          textField: {
            required,
            fullWidth: true,
            size: 'small',
            error: Boolean(error),
            helperText: error,
            onBlur: () => form.setFieldTouched(name),
          },
        }}
      />
    </ShakingTextField>
  );
}

const twoColumns = {
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
  gap: 1.5,
};

const emptyVehicleOptions: TripVehicleOption[] = [];

export function useTripVehicleOptions(academicMediumId: string, enabled = true) {
  const canView = useSelector((state: RootState) =>
    hasGrantedPermission(state.auth.permissions, transportPermissions.vehicleManagement)
  );
  const query = useGetVehicleOptionsQuery(
    { academicMediumId, onlyAssignable: false },
    { skip: !enabled || !academicMediumId || !canView }
  );
  useEffect(() => {
    if (enabled && canView && query.error) {
      shikshaMitraToast.error({
        message: getPlanningError(query.error, 'Unable to load vehicle options. Try again.'),
        dedupeKey: 'transport-schedule-vehicle-options',
      });
    }
  }, [canView, enabled, query.error]);
  const options: TripVehicleOption[] = query.currentData ?? emptyVehicleOptions;
  return { ...query, canView, options };
}

function ResourceFields({
  form,
  academicMediumId,
}: {
  form: FormikProps<TripValues>;
  academicMediumId: string;
}) {
  const vehicles = useTripVehicleOptions(academicMediumId);
  const drivers = useGetStaffOptionsQuery({ academicMediumId, role: 0, onlyAssignable: false });
  const attendants = useGetStaffOptionsQuery({ academicMediumId, role: 1, onlyAssignable: false });
  const resources = [
    { name: 'vehicleId', label: 'Vehicle', query: vehicles },
    { name: 'driverStaffId', label: 'Driver', query: drivers },
    { name: 'attendantStaffId', label: 'Attendant', query: attendants },
  ] as const;

  return (
    <FormSectionCard
      title="Vehicle and Staff"
      icon={GlobalIcons.transportVehicle}
      descriptionTooltip="You can assign a vehicle or staff now or finish the schedule first."
    >
      {resources
        .filter(({ name }) => name !== 'vehicleId' || vehicles.canView)
        .map(({ name, label, query }) => {
          const options: TripVehicleOption[] = query.currentData ?? [];
          const value = form.values[name];
          const fieldOptions =
            value && !options.some((option) => option.value === value)
              ? [{ value, label: 'Current assignment' }, ...options]
              : options;
          return (
            <Stack key={name} spacing={0.5}>
              <CustomSelect
                label={label}
                name={name}
                size="small"
                value={value}
                options={[
                  { label: 'Unassigned', value: '' },
                  ...fieldOptions.map(({ label: optionLabel, value: optionValue }) => ({
                    label: optionLabel,
                    value: optionValue,
                  })),
                ]}
                onChange={(next) => {
                  if (name === 'vehicleId')
                    form.setValues(withTripVehicle(form.values, String(next ?? ''), options));
                  else form.setFieldValue(name, next || '');
                }}
                formControlProps={{ fullWidth: true }}
                disabled={query.isFetching || query.isError}
              />
              {query.isError && (
                <Button
                  size="small"
                  sx={{ alignSelf: 'flex-start' }}
                  onClick={() => query.refetch()}
                >
                  Retry loading {label.toLowerCase()} options
                </Button>
              )}
            </Stack>
          );
        })}
    </FormSectionCard>
  );
}

export function ScheduledTripDrawer({
  routeId,
  academicMediumId,
  routeStops,
  trip,
  fixedDirection = false,
  onClose,
}: {
  routeId: string;
  academicMediumId: string;
  routeStops: PlanningStop[];
  trip: ScheduledTrip;
  fixedDirection?: boolean;
  onClose: () => void;
}) {
  const [saveTrip] = useSaveScheduledTripMutation();
  const form = useFormik({
    initialValues: createTripValues(routeStops, trip),
    validationSchema: scheduledTripSchema,
    onSubmit: async (values) => {
      try {
        await saveTrip({
          routeId,
          academicMediumId,
          tripId: trip.id,
          body: { ...buildTripPayload(values), concurrencyStamp: trip.concurrencyStamp },
        }).unwrap();
        onClose();
      } catch (error) {
        shikshaMitraToast.error({
          message: getPlanningError(error, 'Unable to save the scheduled trip. Try again.'),
        });
      }
    },
  });
  const { values } = form;
  const daysError = fieldError(form, 'operatingDays');
  const stopsError =
    typeof form.errors.stops === 'string' && form.submitCount > 0 ? form.errors.stops : undefined;

  return (
    <RoutePlanningDrawer
      title="Edit Schedule"
      description="Set the operating days, capacity and stops for one pickup or drop trip."
      dirty={form.dirty}
      busy={form.isSubmitting}
      onClose={onClose}
      onSubmit={form.handleSubmit}
    >
      {trip.needsReview && (
        <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
          <Label color="warning">Needs review</Label>
          <Typography variant="body2" color="text.secondary">
            Check the schedule and stop timings copied from the previous setup.
          </Typography>
        </Stack>
      )}
      <FormSectionCard title="Schedule" icon="mdi:calendar-clock">
        <ShakingTextField error={Boolean(fieldError(form, 'name'))}>
          <TextField
            {...form.getFieldProps('name')}
            label="Trip name"
            size="small"
            fullWidth
            required
            error={Boolean(fieldError(form, 'name'))}
            helperText={fieldError(form, 'name')}
          />
        </ShakingTextField>
        <Box sx={twoColumns}>
          <CustomSelect
            label="Direction"
            disabled={fixedDirection}
            value={values.direction}
            options={[
              { label: 'Pickup', value: 'Pickup' },
              { label: 'Drop', value: 'Drop' },
            ]}
            onChange={(value) => form.setFieldValue('direction', value)}
            formControlProps={{ fullWidth: true }}
            size="small"
          />
          <ShakingTextField error={Boolean(fieldError(form, 'seatCapacity'))}>
            <NumericFormatCustom
              label="Seat capacity"
              size="small"
              required
              fullWidth
              prefix=""
              decimalScale={0}
              roundToWholeRupees={false}
              value={values.seatCapacity}
              error={Boolean(fieldError(form, 'seatCapacity'))}
              helperText={fieldError(form, 'seatCapacity')}
              onBlur={() => form.setFieldTouched('seatCapacity')}
              onValueChange={({ value }) => form.setFieldValue('seatCapacity', value)}
            />
          </ShakingTextField>
          <TripTimeField form={form} name="startTime" label="Start time" required />
          <TripTimeField form={form} name="endTime" label="Expected end time" required />
        </Box>
        <FormControl component="fieldset" error={Boolean(daysError)} required>
          <FormLabel component="legend">Operating days</FormLabel>
          <Stack direction="row" flexWrap="wrap" columnGap={1}>
            {operatingDays.map((day, index) => (
              <FormControlLabel
                key={day}
                label={day}
                control={
                  <Checkbox
                    size="small"
                    checked={values.operatingDays.includes(index)}
                    onChange={(_, checked) =>
                      form.setFieldValue(
                        'operatingDays',
                        checked
                          ? [...values.operatingDays, index]
                          : values.operatingDays.filter((value) => value !== index)
                      )
                    }
                  />
                }
              />
            ))}
          </Stack>
          {daysError && <FormHelperText>{daysError}</FormHelperText>}
        </FormControl>
      </FormSectionCard>
      <FormSectionCard
        title="Trip Stops"
        icon="mdi:map-marker-multiple-outline"
        description="Select the stops served by this trip."
      >
        {stopsError && <FormHelperText error>{stopsError}</FormHelperText>}
        {values.stops.map((stop, index) => (
          <Stack
            key={stop.stopId}
            spacing={0.75}
            sx={{ borderBottom: 1, borderColor: 'divider', pb: 1.25 }}
          >
            <FormControlLabel
              label={stop.stopName}
              control={
                <Checkbox
                  size="small"
                  checked={stop.selected}
                  onChange={(_, checked) => form.setFieldValue(`stops[${index}].selected`, checked)}
                />
              }
            />
            {stop.selected && (
              <Box sx={twoColumns}>
                <TripTimeField
                  form={form}
                  name={`stops[${index}].arrivalTime`}
                  label="Expected arrival"
                />
                <TripTimeField
                  form={form}
                  name={`stops[${index}].departureTime`}
                  label="Expected departure"
                />
              </Box>
            )}
          </Stack>
        ))}
      </FormSectionCard>
      <ResourceFields form={form} academicMediumId={academicMediumId} />
    </RoutePlanningDrawer>
  );
}
