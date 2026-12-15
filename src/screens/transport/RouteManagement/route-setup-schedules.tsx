import type { FormikProps } from 'formik';

import { getIn, setIn } from 'formik';
import { CSS } from '@dnd-kit/utilities';
import { DndContext } from '@dnd-kit/core';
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
  arrayMove,
  useSortable,
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  Box,
  Grid,
  Stack,
  Button,
  Tooltip,
  Checkbox,
  FormLabel,
  TextField,
  Typography,
  IconButton,
  FormControl,
  FormHelperText,
  FormControlLabel,
} from '@mui/material';

import { withTripVehicle } from './route-planning-model';
import { useRouteStopSorting } from './route-stop-sorting';
import { setupTripKey, getSetupDirections } from './route-setup-model';
import { TripTimeField, operatingDays, useTripVehicleOptions } from './scheduled-trip-drawer';

import type { SetupDirection, RouteSetupValues } from './route-setup-model';
import type { TripStopValues, TripVehicleOption } from './route-planning-model';

type SetupForm = FormikProps<RouteSetupValues>;
type VehicleOptions = ReturnType<typeof useTripVehicleOptions>;

const services = [
  { label: 'Pickup only', value: 'Pickup' },
  { label: 'Drop only', value: 'Drop' },
  { label: 'Pickup and drop', value: 'Both' },
];
const weekDays = [1, 2, 3, 4, 5, 6, 0];
const rowColumns = {
  xs: 'repeat(2, minmax(0, 1fr))',
  md: 'minmax(0, 1.2fr) repeat(2, minmax(0, 1fr))',
};

function fieldError(form: SetupForm, name: string) {
  const error = getIn(form.errors, name);
  return getIn(form.touched, name) && typeof error === 'string' ? error : undefined;
}

function ScheduleStopRow({
  direction,
  form,
  index,
  stop,
}: {
  direction: SetupDirection;
  form: SetupForm;
  index: number;
  stop: TripStopValues;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: stop.stopId });
  const path = `${setupTripKey(direction)}.stops[${index}]`;

  return (
    <Box
      component="li"
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      sx={{
        display: 'grid',
        gridTemplateColumns: rowColumns,
        gap: 1,
        alignItems: 'start',
        py: 1,
        px: 1,
        opacity: isDragging ? 0.72 : 1,
        position: 'relative',
        zIndex: isDragging ? 1 : 'auto',
        bgcolor: 'background.paper',
        '&:not(:last-child)': { borderBottom: 1, borderColor: 'divider' },
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        sx={{ gridColumn: { xs: '1 / -1', md: 'auto' }, minWidth: 0 }}
      >
        <Tooltip title="Drag to reorder. With a keyboard, press Space and use the arrow keys.">
          <IconButton
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={`Reorder ${stop.stopName} in ${direction}`}
            sx={{ width: 44, height: 44, cursor: 'grab', touchAction: 'none', flexShrink: 0 }}
          >
            <Iconify icon={GlobalIcons.dragHandle} />
          </IconButton>
        </Tooltip>
        <FormControlLabel
          sx={{ m: 0, minWidth: 0, overflowWrap: 'anywhere' }}
          label={stop.stopName}
          control={
            <Checkbox
              size="small"
              name={`${setupTripKey(direction)}.stops`}
              checked={stop.selected}
              onChange={(_, checked) => form.setFieldValue(`${path}.selected`, checked)}
            />
          }
        />
      </Stack>
      <Box role="group" aria-label={`Expected arrival at ${stop.stopName}`} sx={{ minWidth: 0 }}>
        <TripTimeField
          form={form}
          name={`${path}.arrivalTime`}
          label="Expected arrival"
          disabled={!stop.selected}
        />
      </Box>
      <Box role="group" aria-label={`Expected departure at ${stop.stopName}`} sx={{ minWidth: 0 }}>
        <TripTimeField
          form={form}
          name={`${path}.departureTime`}
          label="Expected departure"
          disabled={!stop.selected}
        />
      </Box>
    </Box>
  );
}

function ScheduleStopTimetable({
  form,
  direction,
}: {
  form: SetupForm;
  direction: SetupDirection;
}) {
  const tripKey = setupTripKey(direction);
  const trip = form.values[tripKey];
  const stopIds = trip.stops.map((stop) => stop.stopId);
  const path = `${tripKey}.stops`;
  const error = fieldError(form, path);
  const sortContext = useRouteStopSorting(stopIds, (from, to) => {
    const next = {
      ...form.values,
      [tripKey]: { ...trip, stops: arrayMove(trip.stops, from, to), customStopOrder: true },
    };
    const touchedStops = getIn(form.touched, path);
    if (Array.isArray(touchedStops)) {
      // Move field interaction state with its row and validate against the new sequence.
      const rowTouches = trip.stops.map((_, index) => touchedStops[index]);
      form.setTouched(setIn(form.touched, path, arrayMove(rowTouches, from, to)), false);
    }
    form.setValues(next, Boolean(touchedStops));
  });

  return (
    <Stack spacing={1}>
      <Typography variant="subtitle2">Stop Timetable</Typography>
      <Typography variant="caption" color="text.secondary">
        Select the stops served by this schedule. Arrival and departure times are optional.
      </Typography>
      {error && <FormHelperText error>{error}</FormHelperText>}
      <DndContext {...sortContext}>
        <SortableContext items={stopIds} strategy={verticalListSortingStrategy}>
          <Box
            component="ul"
            sx={{
              listStyle: 'none',
              m: 0,
              p: 0,
              border: 1,
              borderColor: 'divider',
              borderRadius: 1,
            }}
          >
            {trip.stops.map((stop, index) => (
              <ScheduleStopRow key={stop.stopId} {...{ direction, form, index, stop }} />
            ))}
          </Box>
        </SortableContext>
      </DndContext>
    </Stack>
  );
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
  const nameError = fieldError(form, `${tripKey}.name`);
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
        <Grid size={{ xs: 12, sm: 6, md: vehicleQuery.canView ? 4 : 6 }}>
          <ShakingTextField error={Boolean(nameError)}>
            <TextField
              {...form.getFieldProps(`${tripKey}.name`)}
              label="Schedule name"
              fullWidth
              size="small"
              required
              error={Boolean(nameError)}
              helperText={nameError}
            />
          </ShakingTextField>
        </Grid>
        {vehicleQuery.canView && (
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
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
        <Grid size={{ xs: 12, sm: 6, md: vehicleQuery.canView ? 4 : 6 }}>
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
          <TripTimeField form={form} name={`${tripKey}.startTime`} label="Start time" required />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TripTimeField form={form} name={`${tripKey}.endTime`} label="End time" required />
        </Grid>
        <Grid size={12}>
          <FormControl component="fieldset" required error={Boolean(daysError)}>
            <FormLabel component="legend">Operating days</FormLabel>
            <Stack direction="row" flexWrap="wrap" columnGap={1}>
              {weekDays.map((day) => (
                <FormControlLabel
                  key={day}
                  label={operatingDays[day]}
                  control={
                    <Checkbox
                      name={`${tripKey}.operatingDays`}
                      size="small"
                      checked={trip.operatingDays.includes(day)}
                      onChange={(_, checked) =>
                        form.setFieldValue(
                          `${tripKey}.operatingDays`,
                          checked
                            ? [...trip.operatingDays, day]
                            : trip.operatingDays.filter((item) => item !== day)
                        )
                      }
                    />
                  }
                />
              ))}
            </Stack>
            {daysError && <FormHelperText>{daysError}</FormHelperText>}
          </FormControl>
        </Grid>
      </Grid>
      <ScheduleStopTimetable form={form} direction={direction} />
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
  const directionError = fieldError(form, 'direction');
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
      <FormSectionCard
        title="Service Direction"
        icon={GlobalIcons.transportServiceDirection}
        descriptionTooltip="Choose which schedules this route provides."
      >
        <ShakingTextField error={Boolean(directionError)}>
          <CustomSelect
            name="direction"
            size="small"
            label="Service direction"
            value={mode}
            options={services}
            onChange={(value) => {
              if (value !== 'Pickup' && value !== 'Drop' && value !== 'Both') return;
              form.setFieldValue('direction', value);
              setExpanded((current) => (value === 'Both' ? (current ?? 'Pickup') : value));
            }}
            formControlProps={{ fullWidth: true, required: true }}
            error={Boolean(directionError)}
            helperText={directionError}
          />
        </ShakingTextField>
      </FormSectionCard>
      {getSetupDirections(mode).map((direction) => {
        const key = setupTripKey(direction);
        const trip = form.values[key];
        const vehicleLabel = trip.vehicleId
          ? (vehicles.find((option) => option.value === trip.vehicleId)?.label ??
            'Assigned vehicle')
          : undefined;
        const summary = [
          vehicleLabel,
          trip.startTime && trip.endTime ? `${trip.startTime}–${trip.endTime}` : undefined,
          trip.seatCapacity ? `${trip.seatCapacity} seats` : undefined,
        ]
          .filter(Boolean)
          .join(' · ');

        return (
          <FormSectionCard
            key={direction}
            title={`${direction} Schedule`}
            icon={direction === 'Pickup' ? GlobalIcons.transportPickup : GlobalIcons.transportDrop}
            description={expanded === direction ? undefined : summary || 'Schedule not configured'}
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
