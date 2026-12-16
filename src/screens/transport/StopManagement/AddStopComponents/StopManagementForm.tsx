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
import { toFareCoordinates } from '../../RouteManagement/fare-distance-path';
import { selectStopGooglePlace } from '../Components/stop-google-place-draft';

import type { IStopPayload } from '../Components/type';
import type { StopGooglePlace } from './google-stop-maps';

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

const stopZones = ['North', 'South', 'East', 'West', 'Central'].map((value) => ({
  value,
  label: value,
}));
const stopInformationHelperSx = { minHeight: { xs: '1lh', sm: '2lh' } };

export default function StopInformation({
  formik,
  previewLocation = false,
  googleLocation,
}: {
  formik: FormikProps<IStopPayload>;
  previewLocation?: boolean;
  googleLocation?: {
    existingPlaceId?: string | null;
    onSelectionLoadingChange?: (loading: boolean) => void;
  };
}) {
  const [mapOpen, setMapOpen] = useState(false);
  const [mapExpanded, setMapExpanded] = useState(false);
  const [addressToggle, setAddressToggle] = useState<{ expanded: boolean; submitCount: number }>();
  const [fetchedPlace, setFetchedPlace] = useState<StopGooglePlace | null>(null);
  const mapId = useId();
  const zone = formik.values.zone ?? '';
  const zoneOptions =
    zone && !stopZones.some((option) => option.value === zone)
      ? [...stopZones, { value: zone, label: zone }]
      : stopZones;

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
    formik.setValues((values) => selectStopGooglePlace(values, place.id));
  };

  const clearGooglePlace = () => {
    setFetchedPlace(null);
    formik.setFieldValue('googlePlaceId', null);
  };

  const field = (name: string, label: string, options?: React.ComponentProps<typeof TextField>) => {
    const props = formik.getFieldProps(name);
    const error = fieldError(name);
    const readOnly = Boolean(googleLocation) && (name in googleValues || name === 'description');
    const reserveHelperSpace = Boolean(googleLocation) && !readOnly;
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
  const distanceField = field('approxKmFromSchool', 'Distance from school (km)', {
    required: true,
    slotProps: { htmlInput: { inputMode: 'decimal' } },
  });
  const zoneField = (
    <ShakingTextField error={Boolean(fieldError('zone'))}>
      <CustomSelect
        name="zone"
        label="Zone / area"
        required
        options={zoneOptions}
        onChange={(value) => {
          formik.setFieldTouched('zone', true, false);
          formik.setFieldValue('zone', value);
        }}
        value={zone}
        error={Boolean(fieldError('zone'))}
        helperText={fieldError('zone') ?? (googleLocation ? ' ' : undefined)}
        helperTextProps={googleLocation ? { sx: stopInformationHelperSx } : undefined}
        formControlProps={{ fullWidth: true }}
      />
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
          {googleLocation ? (
            <>
              <Grid size={{ xs: 12, sm: 3 }}>{zoneField}</Grid>
              <Grid size={{ xs: 12, sm: 3 }}>{distanceField}</Grid>
            </>
          ) : (
            <>
              <Grid size={{ xs: 12, sm: 6 }}>
                {field('landmark', 'Landmark', { required: true })}
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>{zoneField}</Grid>
              <Grid size={previewLocation ? 12 : { xs: 12, sm: 6 }}>{distanceField}</Grid>
            </>
          )}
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
