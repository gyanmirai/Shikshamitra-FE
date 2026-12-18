import type { FormikProps } from 'formik';

import isEqual from 'lodash/isEqual';
import { CSS } from '@dnd-kit/utilities';
import { DndContext } from '@dnd-kit/core';
import { useState, useCallback } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { getIn, useFormik, yupToFormErrors, validateYupSchema } from 'formik';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import {
  arrayMove,
  useSortable,
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  Box,
  Stack,
  Button,
  Tooltip,
  Checkbox,
  TextField,
  Typography,
  IconButton,
  DialogActions,
  FormHelperText,
  InputAdornment,
  FormControlLabel,
} from '@mui/material';

import { formatScheduleTimes } from './route-summary';
import { TripTimeField } from './route-timing-fields';
import { useRouteStopSorting } from './route-stop-sorting';
import { scheduledTripSchema } from './route-planning-model';

import type { SetupTrip } from './route-setup-model';

function TimetableRow({
  form,
  index,
  filtered,
  showDeparture,
}: {
  form: FormikProps<SetupTrip>;
  index: number;
  filtered: boolean;
  showDeparture: boolean;
}) {
  const stop = form.values.stops[index];
  const path = `stops[${index}]`;
  const historicalTimeError = getIn(form.errors, `${path}.departureTime`);
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: stop.stopId, disabled: filtered });

  return (
    <Box
      component="li"
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1.2fr) minmax(0, 1fr)' },
        alignItems: 'start',
        gap: 1,
        p: 1,
        bgcolor: 'background.paper',
        opacity: isDragging ? 0.8 : 1,
        position: 'relative',
        zIndex: isDragging ? 1 : 'auto',
        '&:not(:last-child)': { borderBottom: 1, borderColor: 'divider' },
      }}
    >
      <Stack direction="row" alignItems="center" sx={{ minWidth: 0 }}>
        <Tooltip title="Drag to reorder. With a keyboard, press Space and use the arrow keys.">
          <span>
            <IconButton
              type="button"
              ref={setActivatorNodeRef}
              {...attributes}
              {...listeners}
              disabled={filtered}
              aria-label={`Reorder ${stop.stopName}`}
              sx={{ width: 44, height: 44, cursor: 'grab', touchAction: 'none' }}
            >
              <Iconify icon={GlobalIcons.dragHandle} />
            </IconButton>
          </span>
        </Tooltip>
        <FormControlLabel
          sx={{ m: 0, minWidth: 0, overflowWrap: 'anywhere' }}
          label={stop.stopName}
          control={
            <Checkbox
              size="small"
              checked={stop.selected}
              onChange={(_, checked) => form.setFieldValue(`${path}.selected`, checked)}
            />
          }
        />
      </Stack>
      <Stack
        spacing={1}
        role="group"
        aria-label={`${showDeparture ? 'Timings' : 'Expected arrival'} at ${stop.stopName}`}
        sx={{ minWidth: 0 }}
      >
        <TripTimeField
          form={form}
          name={`${path}.arrivalTime`}
          label="Expected arrival"
          disabled={!stop.selected}
          ampm
        />
        {showDeparture && (
          <TripTimeField
            form={form}
            name={`${path}.departureTime`}
            label="Expected departure"
            disabled={!stop.selected}
            ampm
          />
        )}
        {!showDeparture &&
          historicalTimeError &&
          (form.submitCount > 0 || getIn(form.touched, path)) && (
            <FormHelperText error>
              A previously saved stop time conflicts with this timetable.
            </FormHelperText>
          )}
      </Stack>
    </Box>
  );
}

export function StopTimetableDialog({
  trip,
  showDeparture = false,
  onApply,
  onClose,
}: {
  trip: SetupTrip;
  showDeparture?: boolean;
  onApply: (trip: SetupTrip) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const form = useFormik({
    initialValues: trip,
    validateOnChange: false,
    validate: (values) => {
      try {
        validateYupSchema(values, scheduledTripSchema, true);
        return {};
      } catch (error) {
        const { stops } = yupToFormErrors<SetupTrip>(error);
        return stops ? { stops } : {};
      }
    },
    onSubmit: (values) =>
      onApply({
        ...values,
        customStopOrder:
          trip.customStopOrder ||
          values.stops.some((stop, index) => stop.stopId !== trip.stops[index].stopId),
      }),
  });
  const term = search.trim().toLowerCase();
  const visibleRows = form.values.stops.flatMap((stop, index) =>
    stop.stopName.toLowerCase().includes(term) ? [{ stop, index }] : []
  );
  const stopIds = form.values.stops.map((stop) => stop.stopId);
  const count = form.values.stops.filter((stop) => stop.selected).length;
  const sorting = useRouteStopSorting(stopIds, (from, to) => {
    form.setValues(
      {
        ...form.values,
        stops: arrayMove(form.values.stops, from, to),
      },
      form.submitCount > 0
    );
  });
  const dirty = !isEqual(form.values.stops, trip.stops);

  const requestClose = useCallback(() => {
    if (dirty) setConfirmDiscard(true);
    else onClose();
  }, [dirty, onClose]);

  return (
    <>
      <CustomDialog
        open
        title="Stop Timetable"
        titleInfo="Choose the stops this schedule serves and set any expected arrival times."
        handleClose={requestClose}
        guardUnsavedChanges={false}
        maxWidth="sm"
        formProps={{
          noValidate: true,
          onSubmit: (event) => {
            event.preventDefault();
            event.stopPropagation();
            setSearch('');
            form.handleSubmit();
          },
        }}
      >
        <DialogScrollContent>
          <Stack spacing={1.5}>
            <Typography variant="subtitle2">
              {trip.direction} Schedule · {formatScheduleTimes(trip, 'h:mm A')}
            </Typography>
            <TextField
              size="small"
              fullWidth
              label="Search stops"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Iconify icon={GlobalIcons.search} />
                    </InputAdornment>
                  ),
                },
              }}
            />
            <Typography variant="body2" color="text.secondary">
              Arrival times are optional.
            </Typography>
            {typeof form.errors.stops === 'string' && (
              <FormHelperText error role="alert">
                {form.errors.stops}
              </FormHelperText>
            )}
            {visibleRows.length ? (
              <DndContext {...sorting}>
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
                    {visibleRows.map(({ stop, index }) => (
                      <TimetableRow
                        key={stop.stopId}
                        {...{ form, index }}
                        filtered={Boolean(term)}
                        showDeparture={showDeparture}
                      />
                    ))}
                  </Box>
                </SortableContext>
              </DndContext>
            ) : (
              <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                {term ? 'No stops match your search.' : 'Assign stops to the route first.'}
              </Typography>
            )}
          </Stack>
        </DialogScrollContent>
        <DialogActions>
          <Typography variant="body2" color="text.secondary" sx={{ mr: 'auto' }}>
            {count} {count === 1 ? 'stop' : 'stops'} selected
          </Typography>
          <Button
            size="small"
            variant="outlined"
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
            onClick={requestClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="small"
            variant="contained"
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.submit} />}
          >
            Apply
          </Button>
        </DialogActions>
      </CustomDialog>
      <ConfirmDialog
        open={confirmDiscard}
        title="Discard Unsaved Changes?"
        content="Your changes to this stop timetable will be lost."
        cancelText="Keep editing"
        onClose={() => setConfirmDiscard(false)}
        action={
          <Button size="small" color="error" variant="contained" onClick={onClose}>
            Discard changes
          </Button>
        }
      />
    </>
  );
}
