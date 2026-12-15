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
    loading: () => <Skeleton variant="rounded" height={48} aria-label="Loading location search" />,
  }
);

const stopZones = ['North', 'South', 'East', 'West', 'Central'].map((value) => ({
  value,
  label: value,
}));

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
  const [addressToggle, setAddressToggle] = useState<{ expanded: boolean; submitCount: number }>();
  const [fetchedPlace, setFetchedPlace] = useState<StopGooglePlace | null>(null);
  const [editingGoogleField, setEditingGoogleField] = useState<string | null>(null);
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
      : addressHasError || Boolean(addressToggle?.expanded) || Boolean(googleLocation);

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
  const googleValues: Record<string, string | number | null | undefined> = {
    'coordinates.latitude': linkedPlace?.latitude,
    'coordinates.longitude': linkedPlace?.longitude,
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
    setEditingGoogleField(null);
    formik.setValues((values) => selectStopGooglePlace(values, place.id));
  };

  const clearGooglePlace = () => {
    setFetchedPlace(null);
    setEditingGoogleField(null);
    formik.setFieldValue('googlePlaceId', null);
  };

  const field = (name: string, label: string, options?: React.ComponentProps<typeof TextField>) => {
    const props = formik.getFieldProps(name);
    const error = fieldError(name);
    const coordinateField = name.startsWith('coordinates.');
    const googleValue = googleValues[name];
    const manuallySet = props.value != null && props.value !== '';
    const showingGoogleValue =
      googleValue != null &&
      !manuallySet &&
      editingGoogleField !== name &&
      !(coordinateField && (hasLatitude || hasLongitude));
    return (
      <ShakingTextField error={Boolean(error)}>
        <TextField
          fullWidth
          size="small"
          label={label}
          {...props}
          value={showingGoogleValue ? googleValue : (props.value ?? '')}
          onFocus={showingGoogleValue ? (event) => event.target.select() : undefined}
          onChange={(event) => {
            if (googleValue == null) {
              props.onChange(event);
              return;
            }
            setEditingGoogleField(name);
            const { value } = event.target;
            const matchesGoogle = coordinateField
              ? value.trim() !== '' && Number(value) === googleValue
              : value.trim() === String(googleValue).trim();
            // A matching Google value remains a live preview instead of becoming a saved override.
            formik.setFieldValue(name, matchesGoogle ? '' : value);
          }}
          onBlur={(event) => {
            setEditingGoogleField(null);
            props.onBlur(event);
          }}
          error={Boolean(error)}
          helperText={error}
          {...options}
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
        helperText={fieldError('zone')}
        formControlProps={{ fullWidth: true }}
      />
    </ShakingTextField>
  );
  const addressFields = (
    <Grid container spacing={2}>
      <Grid size={{ xs: 12, sm: 6 }}>{field('addressLine1', 'Address line 1')}</Grid>
      <Grid size={{ xs: 12, sm: 6 }}>{field('addressLine2', 'Address line 2')}</Grid>
      <Grid size={{ xs: 12, sm: 6 }}>
        {field('pincode', 'PIN code', {
          slotProps: { htmlInput: { inputMode: 'numeric', maxLength: 6 } },
        })}
      </Grid>
      {googleLocation && <Grid size={{ xs: 12, sm: 6 }}>{distanceField}</Grid>}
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

  return (
    <Stack spacing={2}>
      <FormSectionCard
        title="Stop Information"
        icon={GlobalIcons.transportPickup}
        descriptionTooltip="Use a name and landmark that staff and families can recognize."
      >
        <Grid container spacing={2}>
          <Grid size={previewLocation || googleLocation ? 12 : { xs: 12, sm: 6 }}>
            {field('stopName', 'Stop name', { required: true })}
          </Grid>
          {!googleLocation && (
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
        <FormSectionCard
          title="Stop Location"
          icon={GlobalIcons.transportMap}
          descriptionTooltip="Search for the pickup point or enter the school's verified location details."
        >
          <GoogleStopLocation
            existingPlaceId={googleLocation.existingPlaceId}
            coordinates={effectiveCoordinates}
            disabled={formik.isSubmitting}
            onSelect={pickGooglePlace}
            onResolve={resolveGooglePlace}
            onClear={clearGooglePlace}
            onSelectionLoadingChange={googleLocation.onSelectionLoadingChange}
          />
          {linkedPlace && (
            <Typography variant="body2" color="text.secondary" role="status">
              Filled from <span translate="no">Google Maps</span>. Enter your own values to override
              them.
            </Typography>
          )}
          <Grid container spacing={2}>
            {locationFields}
            <Grid size={{ xs: 12, sm: 6 }}>
              {field('landmark', 'Landmark', { required: !formik.values.googlePlaceId })}
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>{zoneField}</Grid>
          </Grid>
          {!googleStopMapsConfigured && position && manualMapPreview}
        </FormSectionCard>
      ) : (
        previewLocation && locationSection
      )}

      <FormSectionCard
        title="Address and Instructions"
        icon={GlobalIcons.transportStopAddress}
        descriptionTooltip="Add address details or instructions for finding the pickup point."
        collapsible={previewLocation || Boolean(googleLocation)}
        expanded={addressOpen}
        onExpandedChange={(expanded) =>
          setAddressToggle({ expanded, submitCount: formik.submitCount })
        }
      >
        {addressFields}
      </FormSectionCard>

      {!previewLocation && !googleLocation && locationSection}
    </Stack>
  );
}
