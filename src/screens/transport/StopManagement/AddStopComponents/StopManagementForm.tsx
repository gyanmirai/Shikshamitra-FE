'use client';

import type { FormikProps } from 'formik';

import { getIn } from 'formik';
import dynamic from 'next/dynamic';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useId, useState, useCallback } from 'react';
import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Grid, Stack, Button, Skeleton, TextField, Typography } from '@mui/material';

import { googleStopMapsConfigured } from './google-stop-maps';
import { useStopRoadDistance } from './use-stop-road-distance';
import { toFareCoordinates } from '../../RouteManagement/fare-distance-path';
import { selectStopGooglePlace } from '../Components/stop-google-place-draft';

import type { IStopPayload } from '../Components/type';
import type { StopGooglePlace, StopMapCoordinates } from './google-stop-maps';

const TransportStopMap = dynamic(() => import('../../components/transport-stop-map'), {
  ssr: false,
  loading: () => <Skeleton variant="rounded" height={240} aria-label="Loading map preview" />,
});

const GoogleStopLocation = dynamic(
  () => import('./google-stop-location').then((module) => module.GoogleStopLocation),
  {
    ssr: false,
    loading: () => <Skeleton variant="rounded" height={40} aria-label="Loading location search" />,
  }
);

const stopInformationHelperSx = { minHeight: { xs: '1lh', sm: '2lh' } };

export default function StopInformation({
  formik,
  zones,
  onAddZone,
  previewLocation = false,
  googleLocation,
}: {
  formik: FormikProps<IStopPayload>;
  zones: {
    currentData?: string[];
    isFetching?: boolean;
    isError?: boolean;
    refetch?: () => unknown;
  };
  onAddZone?: () => void;
  previewLocation?: boolean;
  googleLocation?: {
    existingPlaceId?: string | null;
    onSelectionLoadingChange?: (loading: boolean) => void;
    schoolOrigin?: StopMapCoordinates | null;
    schoolOriginUnavailable?: boolean;
  };
}) {
  const [mapOpen, setMapOpen] = useState(false);
  const [mapExpanded, setMapExpanded] = useState(false);
  const [addressToggle, setAddressToggle] = useState<{ expanded: boolean; submitCount: number }>();
  const [fetchedPlace, setFetchedPlace] = useState<StopGooglePlace | null>(null);
  const { setFieldValue } = formik;
  const setRoadDistance = useCallback(
    (distance: number) => {
      setFieldValue('approxKmFromSchool', distance);
    },
    [setFieldValue]
  );
  const roadDistance = useStopRoadDistance(
    googleLocation?.schoolOrigin,
    formik.initialValues.approxKmFromSchool,
    setRoadDistance
  );
  const mapId = useId();
  const zone = formik.values.zone ?? '';
  const savedZone = formik.initialValues.zone ?? '';
  const zoneOptions = (zones.currentData ?? []).map((value) => ({ value, label: value }));
  if (savedZone && !zoneOptions.some((option) => option.value === savedZone)) {
    zoneOptions.push({ value: savedZone, label: savedZone });
  }

  const fieldError = (name: string) =>
    getIn(formik.touched, name) || formik.submitCount > 0
      ? (getIn(formik.errors, name) as string | undefined)
      : undefined;

  const addressHasError = Boolean(fieldError('pincode') || fieldError('description'));
  // A new failed submission reveals address errors, while the user can still collapse the card.
  const addressOpen =
    addressToggle?.submitCount === formik.submitCount
      ? addressToggle.expanded
      : addressHasError || Boolean(addressToggle?.expanded);

  const linkedPlace = fetchedPlace?.id === formik.values.googlePlaceId ? fetchedPlace : null;
  const latitude = formik.values.coordinates?.latitude;
  const longitude = formik.values.coordinates?.longitude;
  const hasLatitude = Boolean(String(latitude ?? '').trim());
  const hasLongitude = Boolean(String(longitude ?? '').trim());
  const position =
    hasLatitude && hasLongitude ? toFareCoordinates(Number(latitude), Number(longitude)) : null;
  const effectiveCoordinates = position
    ? { latitude: position[0], longitude: position[1] }
    : linkedPlace && { latitude: linkedPlace.latitude, longitude: linkedPlace.longitude };
  const googleValues: Record<string, string | null | undefined> = {
    landmark: linkedPlace?.landmark,
    addressLine1: linkedPlace?.addressLine1,
    addressLine2: linkedPlace?.addressLine2,
    pincode: linkedPlace?.pinCode,
  };

  const resolveGooglePlace = useCallback((place: StopGooglePlace) => {
    setFetchedPlace((current) => current ?? place);
  }, []);

  const pickGooglePlace = (place: StopGooglePlace) => {
    setFetchedPlace(place);
    if (place.id === formik.values.googlePlaceId) return;
    const clearDistance = roadDistance.changeStop(place);
    formik.setValues((values) => ({
      ...selectStopGooglePlace(values, place.id),
      ...(clearDistance && { approxKmFromSchool: null }),
    }));
  };

  const clearGooglePlace = () => {
    setFetchedPlace(null);
    const clearDistance = roadDistance.changeStop(null);
    formik.setValues((values) => ({
      ...values,
      googlePlaceId: null,
      ...(clearDistance && { approxKmFromSchool: null }),
    }));
  };

  const field = (name: string, label: string, options?: React.ComponentProps<typeof TextField>) => {
    const props = formik.getFieldProps(name);
    const error = fieldError(name);
    const readOnly = Boolean(googleLocation) && (name in googleValues || name === 'description');
    const reserveHelperSpace =
      Boolean(googleLocation) && !readOnly && name !== 'approxKmFromSchool';
    const showGoogleValue = props.value == null || props.value === '';
    const googleValue = showGoogleValue ? googleValues[name] : null;
    return (
      <ShakingTextField error={Boolean(error)}>
        <TextField
          fullWidth
          size="small"
          label={label}
          {...props}
          value={googleValue ?? props.value ?? ''}
          onChange={readOnly ? undefined : props.onChange}
          onBlur={readOnly ? undefined : props.onBlur}
          error={Boolean(error)}
          helperText={error ?? (reserveHelperSpace ? ' ' : undefined)}
          {...options}
          slotProps={{
            ...options?.slotProps,
            ...(readOnly && { input: { readOnly: true, sx: { bgcolor: 'background.neutral' } } }),
            ...(reserveHelperSpace && { formHelperText: { sx: stopInformationHelperSx } }),
          }}
        />
      </ShakingTextField>
    );
  };

  const showMap = Boolean(position && mapOpen);
  const locationFields = (
    <>
      <Grid size={{ xs: 12, sm: 6 }}>
        {field('coordinates.latitude', 'Latitude', {
          slotProps: { htmlInput: { inputMode: 'decimal' } },
        })}
      </Grid>
      <Grid size={{ xs: 12, sm: 6 }}>
        {field('coordinates.longitude', 'Longitude', {
          slotProps: { htmlInput: { inputMode: 'decimal' } },
        })}
      </Grid>
    </>
  );
  const { suggestedDistance } = roadDistance;
  const enteredDistance = formik.values.approxKmFromSchool;
  const hasDistance = enteredDistance != null && String(enteredDistance).trim() !== '';
  const showSuggestion =
    suggestedDistance != null && (!hasDistance || suggestedDistance !== Number(enteredDistance));
  const distanceHelp = (() => {
    if (!googleLocation) return undefined;
    if (roadDistance.calculating) return 'Calculating road distance…';
    if (roadDistance.failed) return 'Could not calculate the road distance. Enter it manually.';
    if (googleLocation.schoolOrigin === null)
      return 'Save the school bus gate or enter the distance manually.';
    if (googleLocation.schoolOriginUnavailable || !googleStopMapsConfigured)
      return 'Enter the distance manually.';
    if (showSuggestion) return `New road distance: ${suggestedDistance} km.`;
    if (roadDistance.source === 'map')
      return 'Road distance from the saved school gate. You can edit it.';
    if (!linkedPlace && roadDistance.source === 'empty')
      return 'Select a stop to calculate the road distance.';
    return undefined;
  })();
  const distanceField = (
    <Stack spacing={0.5} alignItems="flex-start">
      {field('approxKmFromSchool', 'Distance from school (km)', {
        required: true,
        helperText: fieldError('approxKmFromSchool') ?? distanceHelp,
        onChange: (event) => {
          roadDistance.editManually();
          formik.handleChange(event);
        },
        disabled: formik.isSubmitting,
        slotProps: {
          htmlInput: { inputMode: 'decimal' },
          formHelperText: { 'aria-live': 'polite' },
        },
      })}
      {showSuggestion && (
        <Button
          type="button"
          size="small"
          onClick={roadDistance.useSuggested}
          disabled={formik.isSubmitting}
        >
          Use new distance
        </Button>
      )}
    </Stack>
  );
  const emptyZones = zones.currentData?.length === 0 && !zones.isFetching && !zones.isError;
  const zoneField = (
    <ShakingTextField error={Boolean(fieldError('zone'))}>
      <CustomSelect
        name="zone"
        label="Zone / area"
        required
        options={zoneOptions}
        isLoading={Boolean(zones.isFetching && !zones.currentData && !savedZone)}
        noOptionsMessage={
          zones.isError && !zones.currentData
            ? 'Could not load zones and areas.'
            : 'No active zones or areas available.'
        }
        menuAction={
          emptyZones && onAddZone ? { label: 'Add zone / area', onClick: onAddZone } : undefined
        }
        onChange={(value) => {
          formik.setFieldTouched('zone', true, false);
          formik.setFieldValue('zone', value);
        }}
        value={zone}
        error={Boolean(fieldError('zone'))}
        helperText={
          zones.isError && !zones.currentData
            ? 'Could not load zones and areas.'
            : (fieldError('zone') ?? (googleLocation ? ' ' : undefined))
        }
        helperTextProps={googleLocation ? { sx: stopInformationHelperSx } : undefined}
        formControlProps={{ fullWidth: true }}
      />
      {zones.isError && !zones.currentData && (
        <Button type="button" size="small" onClick={() => zones.refetch?.()}>
          Retry loading zones
        </Button>
      )}
    </ShakingTextField>
  );
  const pinField = field('pincode', 'PIN code', {
    slotProps: { htmlInput: { inputMode: 'numeric', maxLength: 6 } },
  });
  const addressFields = (
    <Grid container spacing={2}>
      {googleLocation && (
        <>
          <Grid size={{ xs: 12, sm: 6 }}>{field('landmark', 'Landmark')}</Grid>
          <Grid size={{ xs: 12, sm: 6 }}>{pinField}</Grid>
        </>
      )}
      <Grid size={{ xs: 12, sm: 6 }}>{field('addressLine1', 'Address line 1')}</Grid>
      <Grid size={{ xs: 12, sm: 6 }}>{field('addressLine2', 'Address line 2')}</Grid>
      {!googleLocation && <Grid size={{ xs: 12, sm: 6 }}>{pinField}</Grid>}
      <Grid size={12}>
        {field('description', 'Stop instructions', { multiline: true, minRows: 2 })}
      </Grid>
    </Grid>
  );
  const manualMapPreview = (
    <Stack spacing={1} alignItems="flex-start">
      {!position && (
        <Typography id={`${mapId}-hint`} variant="caption" color="text.secondary">
          Enter a valid latitude and longitude to preview the map.
        </Typography>
      )}
      <Button
        type="button"
        variant="outlined"
        size="small"
        startIcon={<Iconify icon={GlobalIcons.transportMap} />}
        aria-expanded={showMap}
        aria-controls={mapId}
        aria-describedby={position ? undefined : `${mapId}-hint`}
        disabled={!position || formik.isSubmitting}
        onClick={() => setMapOpen((open) => !open)}
      >
        {showMap ? 'Hide map' : 'Preview on map'}
      </Button>
      <Box id={mapId} hidden={!showMap} sx={{ width: 1 }}>
        {position && mapOpen && (
          <TransportStopMap
            stops={[
              {
                id: 'current-stop',
                name: formik.values.stopName || 'Stop',
                latitude: position[0],
                longitude: position[1],
              },
            ]}
          />
        )}
      </Box>
    </Stack>
  );

  const locationSection = (
    <FormSectionCard
      title="Stop Location"
      icon={GlobalIcons.transportMap}
      descriptionTooltip="Enter both coordinates if the school has verified the location."
    >
      <Grid container spacing={2}>
        {locationFields}
      </Grid>
      {distanceField}
      {previewLocation && manualMapPreview}
    </FormSectionCard>
  );
  const addressSection = (
    <FormSectionCard
      title="Address and Instructions"
      icon={GlobalIcons.transportStopAddress}
      descriptionTooltip={
        googleLocation
          ? 'Review the saved details or select a place to fill the location fields from Google Maps.'
          : 'Add address details or instructions for finding the pickup point.'
      }
      collapsible={previewLocation && !googleLocation}
      expanded={addressOpen}
      onExpandedChange={(expanded) =>
        setAddressToggle({ expanded, submitCount: formik.submitCount })
      }
      sx={googleLocation ? { height: 1 } : undefined}
    >
      {addressFields}
    </FormSectionCard>
  );

  return (
    <Stack spacing={2}>
      <FormSectionCard
        title="Stop Information"
        icon={GlobalIcons.transportPickup}
        descriptionTooltip="Use a name and landmark that staff and families can recognize."
      >
        <Grid container spacing={2}>
          <Grid size={previewLocation && !googleLocation ? 12 : { xs: 12, sm: 6 }}>
            {field('stopName', 'Stop name', { required: true })}
          </Grid>
          {!googleLocation && (
            <Grid size={{ xs: 12, sm: 6 }}>
              {field('landmark', 'Landmark', { required: true })}
            </Grid>
          )}
          <Grid size={{ xs: 12, sm: 6 }}>{zoneField}</Grid>
        </Grid>
      </FormSectionCard>

      {googleLocation ? (
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 7 }}>
            <FormSectionCard
              title="Stop Location"
              icon={GlobalIcons.transportMap}
              descriptionTooltip="Search for the pickup or drop point to fill the location details."
              sx={{ height: 1, overflow: 'visible', position: 'relative', zIndex: 1 }}
              action={
                googleStopMapsConfigured && (
                  <Button
                    type="button"
                    variant="outlined"
                    size="small"
                    startIcon={<Iconify icon={GlobalIcons.fullPreview} />}
                    aria-expanded={mapExpanded && Boolean(effectiveCoordinates)}
                    aria-controls={mapId}
                    disabled={!effectiveCoordinates || formik.isSubmitting}
                    onClick={() => setMapExpanded((expanded) => !expanded)}
                  >
                    {mapExpanded && effectiveCoordinates ? 'Reduce map' : 'Expand map'}
                  </Button>
                )
              }
            >
              <GoogleStopLocation
                beforePreview={distanceField}
                existingPlaceId={googleLocation.existingPlaceId}
                coordinates={effectiveCoordinates}
                previewId={mapId}
                expanded={mapExpanded}
                error={fieldError('googlePlaceId')}
                disabled={formik.isSubmitting}
                onSelect={pickGooglePlace}
                onResolve={resolveGooglePlace}
                onClear={clearGooglePlace}
                onSelectionLoadingChange={googleLocation.onSelectionLoadingChange}
              />
              <Box
                role="status"
                sx={{
                  position: 'absolute',
                  width: '1px',
                  height: '1px',
                  overflow: 'hidden',
                  clipPath: 'inset(50%)',
                  whiteSpace: 'nowrap',
                }}
              >
                {linkedPlace && 'Location fields filled from Google Maps.'}
              </Box>
              {!googleStopMapsConfigured && position && manualMapPreview}
            </FormSectionCard>
          </Grid>
          <Grid size={{ xs: 12, md: 5 }}>{addressSection}</Grid>
        </Grid>
      ) : (
        <>
          {previewLocation && locationSection}
          {addressSection}
          {!previewLocation && locationSection}
        </>
      )}
    </Stack>
  );
}
