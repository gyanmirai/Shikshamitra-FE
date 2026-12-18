import type { FormikProps } from 'formik';
import type { StopGooglePlace } from 'src/screens/transport/StopManagement/AddStopComponents/google-stop-maps';

import dayjs from 'dayjs';
import dynamic from 'next/dynamic';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { useId, useRef, useState, useEffect, useCallback } from 'react';
import { RouteType, routeTypeOptions } from 'src/enums/route-type-options';
import { PaginatedSearchSelect } from 'src/components/paginated-search-select';
import {
  useGetTransportRequestNearbyStopsQuery,
  useLazyGetTransportRequestStopOptionsQuery,
} from 'src/redux/transport/vehicle-management/routeStopApi';
import {
  Box,
  Grid,
  Alert,
  Stack,
  Button,
  Tooltip,
  Checkbox,
  Skeleton,
  TextField,
  IconButton,
  Typography,
  Autocomplete,
  ToggleButton,
  FormControlLabel,
  ToggleButtonGroup,
} from '@mui/material';

import {
  type StopField,
  getRequestStops,
  hasRequestStops,
  requestStopLabel,
  type RequestStop,
  type RequestValues,
} from '../request-workflow';

import type { RequestRoute } from './request-fare';

const GoogleStopLocation = dynamic(
  () =>
    import('src/screens/transport/StopManagement/AddStopComponents/google-stop-location').then(
      (module) => module.GoogleStopLocation
    ),
  { ssr: false, loading: () => <Skeleton variant="rounded" height={40} /> }
);

const StopEditor = dynamic(() =>
  import('src/screens/transport/components/transport-request-setup').then(
    (module) => module.TransportRequestStopEditor
  )
);

const RouteAttachment = dynamic(() =>
  import('src/screens/transport/components/transport-request-setup').then(
    (module) => module.TransportRequestRouteAttachment
  )
);

type Props = {
  formik: FormikProps<RequestValues>;
  academicMediumId: string;
  academicStart: string;
  academicEnd: string;
  routes: RequestRoute[];
  selectedRoute?: RequestRoute;
  loadingRoutes: boolean;
  routeLoadFailed: boolean;
  retryRoutes: () => void;
  canAddStop: boolean;
  canAttachStop: boolean;
  holdReason?: string;
};

const SELECT_PAGE_SIZE = 25;
const stopActionRow = {
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) 120px' },
  columnGap: 2,
  rowGap: 1,
  alignItems: 'start',
} as const;
const rowActionStyle = { mt: { sm: 0.375 } } as const;

const routeName = (route: RequestRoute) =>
  [route.routeName, route.routeCode].filter(Boolean).join(' · ');

const routeCoverageHelp = (route: RequestRoute) => {
  if (route.serviceCoverage === 'Pickup') return 'Add a drop schedule for the selected stop.';
  if (route.serviceCoverage === 'Drop') return 'Add a pickup schedule for the selected stop.';
  return 'This route does not run the requested service at the selected stops.';
};

function routeHelp(routes: RequestRoute[], sameStop: boolean) {
  if (routes.length === 0)
    return 'No published route has all the selected stops. Choose different stops or save for review.';
  if (routes.length === 1 && sameStop) {
    const [route] = routes;
    if (route.serviceCoverage === 'Pickup')
      return `“${route.routeName}” only picks up at this stop. Choose Pickup or add a drop schedule.`;
    if (route.serviceCoverage === 'Drop')
      return `“${route.routeName}” only drops off at this stop. Choose Drop or add a pickup schedule.`;
  }
  return 'No route runs the selected service at these stops. Try a different service or update a route schedule.';
}

export default function TransportApplicationForm({
  formik,
  academicMediumId,
  academicStart,
  academicEnd,
  routes,
  selectedRoute,
  loadingRoutes,
  routeLoadFailed,
  retryRoutes,
  canAddStop,
  canAttachStop,
  holdReason,
}: Props) {
  const { values } = formik;
  const locationPanelId = useId();
  const locationPanelRef = useRef<HTMLDivElement>(null);
  const locationToggleRef = useRef<HTMLButtonElement>(null);
  const [locationField, setLocationField] = useState<StopField | null>(null);
  const [addingStop, setAddingStop] = useState(false);
  const [createdStop, setCreatedStop] = useState<RequestStop | null>(null);
  const [attachment, setAttachment] = useState<RequestStop | null>(null);
  const [resolvedPlace, setResolvedPlace] = useState<StopGooglePlace | null>(null);
  const [searchStops] = useLazyGetTransportRequestStopOptionsQuery();
  const fetchStops = useCallback(
    async (search: string, page: number) => {
      const result = await searchStops(
        { academicMediumId, search: search.trim(), pageNumber: page, pageSize: SELECT_PAGE_SIZE },
        true
      ).unwrap();
      return {
        data: result.data,
        hasMore: page * SELECT_PAGE_SIZE < result.totalCount,
      };
    },
    [academicMediumId, searchStops]
  );
  const coordinates = values.locationPlaceId
    ? resolvedPlace?.id === values.locationPlaceId
      ? { latitude: resolvedPlace.latitude, longitude: resolvedPlace.longitude }
      : null
    : values.latitude !== null && values.longitude !== null
      ? { latitude: values.latitude, longitude: values.longitude }
      : null;
  const showLocation = locationField !== null;
  useEffect(() => {
    if (locationField) locationPanelRef.current?.focus();
  }, [locationField]);
  const hasLookupLocation = Boolean(coordinates || values.locationPlaceId);
  const nearby = useGetTransportRequestNearbyStopsQuery(
    {
      academicMediumId,
      latitude: coordinates?.latitude,
      longitude: coordinates?.longitude,
      googlePlaceId: values.locationPlaceId ?? undefined,
    },
    { skip: !showLocation || !hasLookupLocation }
  );
  const sameStopForBoth = values.service === RouteType.both && values.sameStop;
  const splitStops = values.service === RouteType.both && !values.sameStop;
  const stopRouteColumnSize = showLocation ? 12 : splitStops ? 4 : 6;
  const stackStopAction = splitStops && !showLocation;
  const useDropField = values.service === RouteType.drop;
  const readyForRoutes = hasRequestStops(values);
  const hasAssignableRoute = routes.some((route) => route.canAssign !== false);
  const showRouteResult = readyForRoutes && !loadingRoutes && !routeLoadFailed;
  const routeHelper = !readyForRoutes
    ? 'Select the required stops first.'
    : loadingRoutes
      ? 'Checking routes…'
      : showRouteResult && !hasAssignableRoute
        ? routeHelp(routes, !splitStops)
        : undefined;
  const { pickup, drop } = getRequestStops(values);
  const attachmentChoices = [pickup, drop?.id === pickup?.id ? null : drop].filter(
    (stop): stop is RequestStop => Boolean(stop)
  );
  const fieldError = (field: keyof RequestValues) =>
    formik.touched[field] && formik.errors[field] ? String(formik.errors[field]) : undefined;

  const chooseRoute = (routeId: string) => {
    formik.setFieldValue('routeId', routeId, false);
    formik.setFieldError('routeId', undefined);
  };

  const selectStop = (field: StopField, stop: RequestStop | null) => {
    formik.setValues((current) => ({ ...current, [field]: stop, routeId: '' }), false);
    formik.setFieldError(field, undefined);
    formik.setFieldError('routeId', undefined);
  };

  const selectService = (service: RouteType) => {
    const stops = getRequestStops(values);
    formik.setValues(
      {
        ...values,
        service,
        pickupStop: stops.pickup ?? (service === RouteType.pickup ? stops.drop : null),
        dropStop: stops.drop ?? (service === RouteType.drop ? stops.pickup : null),
        routeId: '',
      },
      false
    );
    formik.setErrors({});
    setLocationField(null);
  };

  const closeLocation = () => {
    setLocationField(null);
    locationToggleRef.current?.focus();
  };

  const openLocation = (field: StopField, trigger: HTMLButtonElement) => {
    if (locationField === field) {
      closeLocation();
      return;
    }
    locationToggleRef.current = trigger;
    setLocationField(field);
    setCreatedStop(null);
  };

  const renderStop = (field: StopField, label: string) => (
    <Box sx={[stopActionRow, stackStopAction && { gridTemplateColumns: 'minmax(0, 1fr)' }]}>
      <ShakingTextField error={Boolean(fieldError(field))}>
        <PaginatedSearchSelect<RequestStop>
          label={label}
          name={field}
          required
          fullWidth
          size="small"
          clearSearchOnOpen
          minChars={2}
          value={values[field]}
          getOptionLabel={requestStopLabel}
          isOptionEqualToValue={(option, selected) => option.id === selected.id}
          fetchOptions={fetchStops}
          onChange={(_, stop) => selectStop(field, stop)}
          error={Boolean(fieldError(field))}
          helperText={fieldError(field)}
        />
      </ShakingTextField>
      <Button
        type="button"
        size="small"
        variant="outlined"
        color="inherit"
        aria-label={`Find stop for ${field === 'dropStop' ? 'drop' : sameStopForBoth ? 'pickup and drop' : 'pickup'}`}
        aria-expanded={locationField === field}
        aria-controls={locationField === field ? locationPanelId : undefined}
        startIcon={<Iconify icon={GlobalIcons.transportStopAddress} />}
        sx={stackStopAction ? { justifySelf: { sm: 'start' } } : rowActionStyle}
        onClick={(event) => openLocation(field, event.currentTarget)}
      >
        Find stop
      </Button>
    </Box>
  );

  return (
    <Stack spacing={2}>
      {holdReason && <Alert severity="info">On hold: {holdReason}</Alert>}
      <Grid container spacing={2} sx={{ alignItems: 'start' }}>
        <Grid size={{ xs: 12, md: showLocation ? 6 : 12 }} sx={{ minWidth: 0 }}>
          <FormSectionCard
            title="Request Details"
            icon={GlobalIcons.transportStops}
            descriptionTooltip="Stop distances are from school. Select stops first to find routes that serve them in the requested direction."
          >
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography id="transport-service-label" variant="body2" sx={{ mb: 0.5 }}>
                  Service
                </Typography>
                <ToggleButtonGroup
                  exclusive
                  fullWidth
                  size="small"
                  aria-labelledby="transport-service-label"
                  value={values.service}
                  onChange={(_, service: RouteType | null) => service && selectService(service)}
                  sx={{
                    '& .MuiToggleButton-root': { flex: 1, minWidth: 0 },
                    '& .MuiToggleButton-root.Mui-selected': {
                      bgcolor: 'success.darker',
                      color: 'common.white',
                      '&:hover': { bgcolor: 'success.darker' },
                    },
                  }}
                >
                  {routeTypeOptions.map(({ value, label }) => (
                    <ToggleButton key={value} value={value} sx={{ gap: 0.5 }}>
                      {values.service === value && <Iconify icon="mdi:check" width={16} />}
                      {label}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }} sx={{ pt: { sm: 2.5 } }}>
                <ShakingTextField error={Boolean(fieldError('startDate'))}>
                  <DatePicker
                    label="Effective start date"
                    format="DD/MM/YYYY"
                    value={values.startDate ? dayjs(values.startDate) : null}
                    minDate={academicStart ? dayjs(academicStart) : undefined}
                    maxDate={academicEnd ? dayjs(academicEnd) : undefined}
                    onChange={(date) => {
                      if (date?.isValid())
                        formik.setFieldValue('startDate', date.format('YYYY-MM-DD'), false);
                      else formik.setFieldValue('startDate', date ? 'Invalid date' : '', false);
                      formik.setFieldError('startDate', undefined);
                    }}
                    slotProps={{
                      textField: {
                        name: 'startDate',
                        size: 'small',
                        fullWidth: true,
                        error: Boolean(fieldError('startDate')),
                        helperText: fieldError('startDate') || 'Required for approval',
                      },
                    }}
                  />
                </ShakingTextField>
              </Grid>
              {values.service === RouteType.both && (
                <Grid size={12}>
                  <FormControlLabel
                    label="Use the same stop for pickup and drop"
                    control={
                      <Checkbox
                        size="small"
                        checked={values.sameStop}
                        onChange={(_, sameStop) => {
                          formik.setValues({ ...values, sameStop, routeId: '' }, false);
                          formik.setErrors({});
                          setLocationField(null);
                        }}
                      />
                    }
                  />
                </Grid>
              )}
              <Grid size={{ xs: 12, md: stopRouteColumnSize }}>
                {useDropField
                  ? renderStop('dropStop', 'Drop stop')
                  : renderStop(
                      'pickupStop',
                      sameStopForBoth ? 'Pickup and drop stop' : 'Pickup stop'
                    )}
              </Grid>
              {splitStops && (
                <Grid size={{ xs: 12, md: stopRouteColumnSize }}>
                  {renderStop('dropStop', 'Drop stop')}
                </Grid>
              )}
              <Grid size={{ xs: 12, md: stopRouteColumnSize }}>
                <ShakingTextField error={Boolean(fieldError('routeId'))}>
                  <Autocomplete
                    size="small"
                    disabled={!readyForRoutes || routeLoadFailed}
                    loading={loadingRoutes}
                    options={routes}
                    value={selectedRoute ?? null}
                    getOptionKey={(route) => route.routeId}
                    getOptionLabel={(route) =>
                      [routeName(route), route.serviceCoverage].filter(Boolean).join(' · ')
                    }
                    getOptionDisabled={(route) => route.canAssign === false}
                    disabledItemsFocusable
                    isOptionEqualToValue={(route, selection) => route.routeId === selection.routeId}
                    onChange={(_, route) => chooseRoute(route?.routeId ?? '')}
                    noOptionsText="No published routes have these stops"
                    renderValue={(route, getItemProps) => {
                      const { onDelete: _onDelete, ...itemProps } = getItemProps();
                      return (
                        <Stack
                          {...itemProps}
                          direction="row"
                          spacing={0.75}
                          alignItems="center"
                          sx={{ minWidth: 0, maxWidth: '100%' }}
                        >
                          <Typography variant="body2" noWrap>
                            {routeName(route)}
                          </Typography>
                          {route.serviceCoverage && (
                            <Label sx={{ flexShrink: 0 }}>{route.serviceCoverage}</Label>
                          )}
                        </Stack>
                      );
                    }}
                    renderOption={(optionProps, route) => {
                      const { key, ...props } = optionProps;
                      return (
                        <Box component="li" key={key} {...props}>
                          <Stack spacing={0.25} sx={{ flex: 1, minWidth: 0 }}>
                            <Stack
                              direction="row"
                              spacing={1}
                              alignItems="center"
                              useFlexGap
                              flexWrap="wrap"
                            >
                              <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                                {routeName(route)}
                              </Typography>
                              {route.serviceCoverage && <Label>{route.serviceCoverage}</Label>}
                            </Stack>
                            {route.canAssign === false && (
                              <Typography variant="caption" color="text.secondary">
                                {routeCoverageHelp(route)}
                              </Typography>
                            )}
                          </Stack>
                        </Box>
                      );
                    }}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        name="routeId"
                        label="Route"
                        required
                        error={Boolean(fieldError('routeId'))}
                        helperText={fieldError('routeId') || routeHelper}
                      />
                    )}
                  />
                </ShakingTextField>
                {routeLoadFailed && (
                  <Alert
                    severity="error"
                    sx={{ mt: 1 }}
                    action={
                      <Button color="inherit" size="small" onClick={retryRoutes}>
                        Retry
                      </Button>
                    }
                  >
                    Could not load routes.
                  </Alert>
                )}
                {readyForRoutes && values.routeId && !selectedRoute && showRouteResult && (
                  <Alert
                    severity="warning"
                    sx={{ mt: 1 }}
                    action={
                      <Button color="inherit" size="small" onClick={() => chooseRoute('')}>
                        Clear saved route
                      </Button>
                    }
                  >
                    The saved route is unavailable for the selected stops and service.
                  </Alert>
                )}
                {showRouteResult && canAttachStop && routes.length === 0 && (
                  <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 1 }}>
                    {attachmentChoices.map((stop) => (
                      <Button
                        key={stop.id}
                        size="small"
                        color="inherit"
                        variant="outlined"
                        startIcon={<Iconify icon={GlobalIcons.transportRoute} />}
                        onClick={() => setAttachment(stop)}
                      >
                        {attachmentChoices.length > 1
                          ? `Attach ${stop.stopName} to a route`
                          : 'Attach stop to a route'}
                      </Button>
                    ))}
                  </Stack>
                )}
              </Grid>
            </Grid>
            <TextField
              name="notes"
              label="Notes"
              fullWidth
              size="small"
              value={values.notes}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={Boolean(fieldError('notes'))}
              helperText={fieldError('notes')}
              multiline
              minRows={2}
              slotProps={{ htmlInput: { maxLength: 1000 } }}
            />
          </FormSectionCard>
        </Grid>
        {showLocation && (
          <Grid size={{ xs: 12, md: 6 }} sx={{ minWidth: 0 }}>
            <Box
              id={locationPanelId}
              ref={locationPanelRef}
              role="region"
              aria-labelledby={`${locationPanelId}-heading`}
              tabIndex={-1}
              sx={{ scrollMarginBlock: (theme) => theme.spacing(2) }}
            >
              <FormSectionCard
                title="Requested Location"
                titleTypographyProps={{ id: `${locationPanelId}-heading` }}
                icon={GlobalIcons.transportMap}
                descriptionTooltip="Search Google Maps for the requested location to find nearby stops."
                action={
                  <Tooltip title="Hide location options">
                    <IconButton
                      size="small"
                      aria-label="Close Requested Location"
                      onClick={closeLocation}
                    >
                      <Iconify icon={GlobalIcons.cancel} />
                    </IconButton>
                  </Tooltip>
                }
              >
                <Typography variant="subtitle2">
                  {locationField === 'dropStop'
                    ? 'Drop stop'
                    : sameStopForBoth
                      ? 'Pickup and drop stop'
                      : 'Pickup stop'}
                </Typography>
                <GoogleStopLocation
                  coordinates={coordinates}
                  existingPlaceId={values.locationPlaceId}
                  onResolve={setResolvedPlace}
                  onSelect={(place) => {
                    setResolvedPlace(place);
                    formik.setValues(
                      (current) => ({
                        ...current,
                        latitude: null,
                        longitude: null,
                        locationPlaceId: place.id,
                      }),
                      false
                    );
                  }}
                  onClear={() => {
                    setResolvedPlace(null);
                    formik.setValues(
                      (current) => ({
                        ...current,
                        latitude: null,
                        longitude: null,
                        locationPlaceId: null,
                      }),
                      false
                    );
                  }}
                />
                {hasLookupLocation && nearby.isFetching && (
                  <Skeleton variant="rounded" height={44} aria-label="Loading nearby stops" />
                )}
                {hasLookupLocation && nearby.isError && (
                  <Alert
                    severity="error"
                    action={
                      <Button color="inherit" size="small" onClick={() => nearby.refetch()}>
                        Retry
                      </Button>
                    }
                  >
                    Could not find nearby stops.
                  </Alert>
                )}
                {!nearby.isFetching && !nearby.isError && hasLookupLocation && (
                  <Stack spacing={1}>
                    <Typography variant="subtitle2">Nearby Stops</Typography>
                    {Boolean(nearby.currentData?.length) && (
                      <Typography variant="caption" color="text.secondary">
                        Straight-line distance from the requested location.
                      </Typography>
                    )}
                    {nearby.currentData?.length ? (
                      nearby.currentData.map((stop) => (
                        <Stack
                          key={stop.stopId}
                          direction="row"
                          spacing={1}
                          alignItems="center"
                          justifyContent="space-between"
                        >
                          <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                            <Typography variant="body2">{stop.stopName}</Typography>
                            <Typography variant="caption" color="text.secondary">
                              {stop.distanceKm === 0
                                ? 'Matches location'
                                : stop.distanceKm < 0.01
                                  ? 'Less than 0.01 km away'
                                  : `${stop.distanceKm.toLocaleString(undefined, { maximumFractionDigits: 2 })} km away`}
                              {stop.landmark ? ` · ${stop.landmark}` : ''}
                            </Typography>
                          </Box>
                          <Button
                            size="small"
                            variant="outlined"
                            color="inherit"
                            sx={{ flexShrink: 0 }}
                            onClick={() => {
                              if (locationField)
                                selectStop(locationField, { ...stop, id: stop.stopId });
                              closeLocation();
                            }}
                          >
                            Use stop
                          </Button>
                        </Stack>
                      ))
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        No nearby stops were found.
                      </Typography>
                    )}
                  </Stack>
                )}
                {canAddStop && !createdStop && (
                  <Button
                    size="small"
                    color="inherit"
                    variant="outlined"
                    startIcon={<Iconify icon={GlobalIcons.addIcon} />}
                    onClick={() => setAddingStop(true)}
                    sx={{ alignSelf: 'flex-start' }}
                  >
                    Add stop from request
                  </Button>
                )}
                {createdStop && (
                  <Alert
                    severity="info"
                    action={
                      canAttachStop ? (
                        <Button
                          size="small"
                          color="inherit"
                          onClick={() => setAttachment(createdStop)}
                        >
                          Attach to route
                        </Button>
                      ) : undefined
                    }
                  >
                    {canAttachStop
                      ? 'The stop is saved. Attach it to an eligible route before approval.'
                      : 'The stop is saved. A user with route setup permission can attach it to a route.'}
                  </Alert>
                )}
              </FormSectionCard>
            </Box>
          </Grid>
        )}
      </Grid>
      {addingStop && (
        <StopEditor
          stopName={values.landmark || values.locality || undefined}
          googlePlaceId={values.locationPlaceId || undefined}
          manualLandmark={values.landmark || undefined}
          onClose={() => setAddingStop(false)}
          onSaved={(stop) => {
            setAddingStop(false);
            setCreatedStop(stop);
            if (locationField) selectStop(locationField, stop);
          }}
        />
      )}
      {attachment && (
        <RouteAttachment
          academicMediumId={academicMediumId}
          stop={attachment}
          onClose={() => setAttachment(null)}
          onSaved={() => {
            setAttachment(null);
            setLocationField(null);
            setCreatedStop(null);
          }}
        />
      )}
    </Stack>
  );
}
