import type { FormikProps } from 'formik';

import { getIn } from 'formik';
import { varAlpha } from 'src/theme/styles';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useRef, useState, useEffect } from 'react';
import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import NumericFormatCustom from 'src/components/custom-numeric-format';
import { focusFirstFormikError } from 'src/components/custom-stepper/formik-validation';
import {
  Box,
  Grid,
  Stack,
  Button,
  Divider,
  FormLabel,
  Typography,
  FormControl,
  ToggleButton,
  FormHelperText,
} from '@mui/material';

import { withTripVehicle } from './route-planning-model';
import { StopTimetableDialog } from './stop-timetable-dialog';
import { formatScheduleTimes, formatOperatingDays } from './route-summary';
import { setupTripKey, getSetupDirections, setupOperatingDays } from './route-setup-model';
import { TripTimeField, operatingDays, useTripVehicleOptions } from './scheduled-trip-drawer';

import type { TripVehicleOption } from './route-planning-model';
import type { SetupDirection, RouteSetupValues } from './route-setup-model';

type SetupForm = FormikProps<RouteSetupValues>;
type VehicleOptions = ReturnType<typeof useTripVehicleOptions>;

function fieldError(form: SetupForm, name: string) {
  const error = getIn(form.errors, name);
  return getIn(form.touched, name) && typeof error === 'string' ? error : undefined;
}

function ScheduleFields({
  form,
  direction,
  vehicles,
  vehicleQuery,
}: {
  form: SetupForm;
  direction: SetupDirection;
  vehicles: TripVehicleOption[];
  vehicleQuery: VehicleOptions;
}) {
  const tripKey = setupTripKey(direction);
  const trip = form.values[tripKey];
  const daysError = fieldError(form, `${tripKey}.operatingDays`);
  const timetableError =
    getIn(form.touched, `${tripKey}.stops`) && getIn(form.errors, `${tripKey}.stops`);
  const count = trip.stops.filter((stop) => stop.selected).length;
  const [timetableOpen, setTimetableOpen] = useState(false);
  const capacityError = fieldError(form, `${tripKey}.seatCapacity`);
  const vehicleCapacity = vehicles.find(
    (option) => option.value === trip.vehicleId
  )?.seatingCapacity;
  const hasRatedCapacity = typeof vehicleCapacity === 'number' && vehicleCapacity > 0;
  const readOnlyCapacity =
    hasRatedCapacity &&
    Number(trip.seatCapacity) > 0 &&
    Number(trip.seatCapacity) <= vehicleCapacity;
  const vehicleOptions = [
    { label: 'Unassigned', value: '' },
    ...vehicles.map(({ label, value }) => ({ label, value })),
    ...(trip.vehicleId && !vehicles.some((option) => option.value === trip.vehicleId)
      ? [{ label: 'Current assignment', value: trip.vehicleId }]
      : []),
  ];

  return (
    <Stack spacing={2}>
      <Grid container spacing={2}>
        {vehicleQuery.canView && (
          <Grid size={{ xs: 12, sm: 6 }}>
            <Stack spacing={0.5}>
              <CustomSelect
                name={`${tripKey}.vehicleId`}
                label="Vehicle"
                fullWidth
                size="small"
                value={trip.vehicleId}
                options={vehicleOptions}
                disabled={!vehicleQuery.currentData && vehicleQuery.isFetching}
                helperText={
                  !vehicleQuery.currentData && vehicleQuery.isFetching
                    ? 'Loading vehicles…'
                    : undefined
                }
                onChange={(value) =>
                  form.setFieldValue(tripKey, withTripVehicle(trip, String(value ?? ''), vehicles))
                }
              />
              {vehicleQuery.isError && (
                <Button
                  size="small"
                  sx={{ alignSelf: 'flex-start' }}
                  onClick={() => vehicleQuery.refetch()}
                >
                  Retry loading vehicles
                </Button>
              )}
            </Stack>
          </Grid>
        )}
        <Grid size={{ xs: 12, sm: vehicleQuery.canView ? 6 : 12 }}>
          <ShakingTextField error={Boolean(capacityError)}>
            <NumericFormatCustom
              name={`${tripKey}.seatCapacity`}
              label="Seat capacity"
              required
              fullWidth
              size="small"
              value={trip.seatCapacity}
              valueIsNumericString
              prefix=""
              decimalScale={0}
              roundToWholeRupees={false}
              onBlur={form.handleBlur}
              onValueChange={(value, source) => {
                if (source.source === 'event')
                  form.setFieldValue(`${tripKey}.seatCapacity`, value.value);
              }}
              slotProps={{ input: { readOnly: readOnlyCapacity } }}
              error={Boolean(capacityError)}
              helperText={
                capacityError ??
                (hasRatedCapacity ? `Selected vehicle has ${vehicleCapacity} seats.` : undefined)
              }
            />
          </ShakingTextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TripTimeField
            form={form}
            name={`${tripKey}.startTime`}
            label="Start time"
            required
            ampm
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TripTimeField form={form} name={`${tripKey}.endTime`} label="End time" required ampm />
        </Grid>
        <Grid size={12}>
          <FormControl component="fieldset" required error={Boolean(daysError)}>
            <FormLabel component="legend">Operating days</FormLabel>
            <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mt: 0.75 }}>
              {setupOperatingDays.map((day) => {
                const selected = trip.operatingDays.includes(day);
                return (
                  <ToggleButton
                    key={day}
                    value={day}
                    selected={selected}
                    aria-pressed={selected}
                    onClick={() =>
                      form.setFieldValue(
                        `${tripKey}.operatingDays`,
                        selected
                          ? trip.operatingDays.filter((item) => item !== day)
                          : [...trip.operatingDays, day]
                      )
                    }
                    sx={(theme) => ({
                      minHeight: 44,
                      minWidth: 60,
                      px: 1,
                      gap: 0.5,
                      textTransform: 'none',
                      '&.Mui-selected, &.Mui-selected:hover': {
                        borderColor: 'primary.main',
                        bgcolor: 'primary.lighter',
                        color: 'primary.darker',
                        ...theme.applyStyles('dark', {
                          bgcolor: varAlpha(theme.vars.palette.primary.mainChannel, 0.16),
                          color: 'primary.light',
                        }),
                      },
                    })}
                  >
                    {selected && <Iconify icon={GlobalIcons.approvedIcon} width={16} aria-hidden />}
                    {operatingDays[day]}
                  </ToggleButton>
                );
              })}
            </Stack>
            {daysError && <FormHelperText>{daysError}</FormHelperText>}
          </FormControl>
        </Grid>
      </Grid>
      <Divider />
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        justifyContent="space-between"
        spacing={1}
      >
        <Box>
          <Typography variant="subtitle2">Stop Timetable</Typography>
          <Typography variant="body2" color="text.secondary">
            {count} {count === 1 ? 'stop' : 'stops'} selected
          </Typography>
          {timetableError && (
            <FormHelperText error>
              {typeof timetableError === 'string'
                ? timetableError
                : 'Review the times in the stop timetable.'}
            </FormHelperText>
          )}
        </Box>
        <Button
          name={`${tripKey}.stops`}
          type="button"
          size="small"
          variant="outlined"
          startIcon={<Iconify icon={GlobalIcons.edit} />}
          onClick={() => setTimetableOpen(true)}
        >
          Edit stop timetable
        </Button>
      </Stack>
      {timetableOpen && (
        <StopTimetableDialog
          trip={trip}
          onClose={() => setTimetableOpen(false)}
          onApply={(updated) => {
            form.setFieldValue(tripKey, updated, true);
            setTimetableOpen(false);
          }}
        />
      )}
    </Stack>
  );
}

export function RouteSetupSchedules({
  form,
  academicMediumId,
}: {
  form: SetupForm;
  academicMediumId: string;
}) {
  const mode = form.values.direction;
  const [expanded, setExpanded] = useState<SetupDirection | null>(() =>
    mode === 'Drop' ? 'Drop' : 'Pickup'
  );
  const previousTouched = useRef(form.touched);
  const vehicleQuery = useTripVehicleOptions(academicMediumId);
  const vehicles = vehicleQuery.options;
  const { errors, touched } = form;

  useEffect(() => {
    const previous = previousTouched.current;
    if (previous === touched) return;
    previousTouched.current = touched;
    const directions = getSetupDirections(mode);
    const hasError = (direction: SetupDirection) => {
      const key = setupTripKey(direction);
      return Boolean(touched[key] && errors[key]);
    };
    if (expanded && hasError(expanded)) return;
    const invalid = directions.find((direction) => {
      const key = setupTripKey(direction);
      return hasError(direction) && previous[key] !== touched[key];
    });
    if (!invalid) return;
    const key = setupTripKey(invalid);
    setExpanded(invalid);
    requestAnimationFrame(() => focusFirstFormikError({ [key]: errors[key] }));
  }, [errors, expanded, mode, touched]);

  return (
    <Stack spacing={2}>
      {getSetupDirections(mode).map((direction) => {
        const key = setupTripKey(direction);
        const trip = form.values[key];
        const count = trip.stops.filter((stop) => stop.selected).length;
        const summary = [
          formatScheduleTimes(trip, 'h:mm A'),
          formatOperatingDays(trip.operatingDays),
          `${count} ${count === 1 ? 'stop' : 'stops'} selected`,
        ].join(' · ');

        return (
          <FormSectionCard
            key={direction}
            title={`${direction} Schedule`}
            icon={direction === 'Pickup' ? GlobalIcons.transportPickup : GlobalIcons.transportDrop}
            description={expanded === direction ? undefined : summary}
            descriptionTooltip={
              direction === 'Pickup'
                ? 'Set the pickup time, operating days and stops served by this schedule.'
                : 'Drop starts in reverse pickup order. Reorder its stops independently if needed.'
            }
            action={
              touched[key] && errors[key] ? <Label color="error">Needs attention</Label> : undefined
            }
            collapsible
            expanded={expanded === direction}
            onExpandedChange={(open) => setExpanded(open ? direction : null)}
          >
            {expanded === direction && (
              <ScheduleFields {...{ form, direction, vehicles, vehicleQuery }} />
            )}
          </FormSectionCard>
        );
      })}
    </Stack>
  );
}
