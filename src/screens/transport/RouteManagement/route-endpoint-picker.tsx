import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useRef, useState, useEffect } from 'react';
import { useDebounceEffect } from 'src/hooks/use-debounce';
import ShakingTextField from 'src/components/shaking-text-field';
import { Box, Stack, Button, TextField, Typography, Autocomplete } from '@mui/material';
import { useGetRouteStopOptionsQuery } from 'src/redux/transport/vehicle-management/route-planning-api';

import { useRouteEndpointLabel } from './route-endpoint-label';
import { SchoolLocationSearch } from '../settings/school-location/school-location-search';
import { googleStopMapsConfigured } from '../StopManagement/AddStopComponents/google-stop-maps';

import type { RouteEndpoint } from './route-endpoints-model';
import type { StopGooglePlace } from '../StopManagement/AddStopComponents/google-stop-maps';
import type { SchoolLocationSearchRequest } from '../settings/school-location/school-location-search';

type Props = {
  label: string;
  name?: string;
  value: RouteEndpoint | null;
  academicMediumId: string;
  error?: string;
  onChange: (value: RouteEndpoint | null) => void;
  onBlur?: () => void;
  disabled?: boolean;
};

type PickerOption = { key: string; label: string; endpoint?: RouteEndpoint };

const googleAction = { key: 'google', label: 'Search on Google Maps' };
const retryAction = { key: 'retry', label: 'Retry stop search' };

function RouteMapSearch({
  label,
  name,
  disabled,
  error,
  onSelect,
  onCancel,
}: Pick<Props, 'label' | 'name' | 'disabled' | 'error'> & {
  onSelect: (place: StopGooglePlace) => void;
  onCancel: () => void;
}) {
  const active = useRef(false);
  const [selecting, setSelecting] = useState(false);
  const [request, setRequest] = useState<SchoolLocationSearchRequest | undefined>({
    query: '',
    immediate: true,
  });

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  return (
    <Stack spacing={0.75}>
      <SchoolLocationSearch
        label={label}
        name={name}
        placeId=""
        request={request}
        readOnly={false}
        disabled={Boolean(disabled)}
        selecting={selecting}
        error={error}
        onSearch={setRequest}
        onSelect={(place) => {
          if (active.current) onSelect(place);
        }}
        onClear={() => setRequest(undefined)}
        onSelecting={setSelecting}
      />
      <Button size="small" sx={{ alignSelf: 'flex-start' }} onClick={onCancel} disabled={disabled}>
        Back to saved stops
      </Button>
    </Stack>
  );
}

export function RouteEndpointPicker({
  label,
  name,
  value,
  academicMediumId,
  error,
  onChange,
  onBlur,
  disabled,
}: Props) {
  const [open, setOpen] = useState(false);
  const [maps, setMaps] = useState(false);
  const [input, setInput] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const returnFocus = useRef(false);
  const keepMenuOpen = useRef(false);
  const displayLabel = useRouteEndpointLabel(value);
  const query = input?.trim() ?? '';

  useDebounceEffect(() => setSearch(query), 300);
  const stopQuery = useGetRouteStopOptionsQuery(
    { academicMediumId, search },
    {
      skip: !open || maps || !academicMediumId || Boolean(disabled),
    }
  );

  useEffect(() => {
    if (!maps && returnFocus.current) {
      returnFocus.current = false;
      inputRef.current?.focus();
    }
  }, [maps]);

  const selected: PickerOption | null = value && {
    key: value.stopId ?? `${value.source}:${value.placeId ?? ''}`,
    label: displayLabel,
    endpoint: value,
  };
  const options: PickerOption[] =
    search === query
      ? (stopQuery.currentData ?? []).map((stop) => ({
          key: stop.id,
          label: stop.stopName,
          endpoint: {
            source: 'Stop',
            stopId: stop.id,
            label: stop.stopName,
            latitude: stop.latitude,
            longitude: stop.longitude,
            ...(stop.googlePlaceId && { placeId: stop.googlePlaceId }),
          },
        }))
      : [];
  const loading = stopQuery.isFetching || search !== query;
  const status = stopQuery.error && 'status' in stopQuery.error ? stopQuery.error.status : null;
  const forbidden = status === 401 || status === 403;

  if (loading) options.push({ key: 'status', label: 'Searching stops…' });
  else if (stopQuery.isError) {
    options.push({
      key: 'status',
      label: forbidden ? 'You do not have access to these stops.' : 'Unable to load stops.',
    });
    if (!forbidden) options.push(retryAction);
  } else if (!options.length) {
    options.push({
      key: 'status',
      label: search ? 'No matching stops.' : 'No active stops available.',
    });
  }
  if (googleStopMapsConfigured) options.push(googleAction);
  else options.push({ key: 'map-unavailable', label: 'Google Maps search is unavailable.' });

  const closeMapSearch = () => {
    returnFocus.current = true;
    setMaps(false);
  };

  if (maps) {
    return (
      <RouteMapSearch
        label={label}
        name={name}
        disabled={disabled}
        error={error}
        onCancel={closeMapSearch}
        onSelect={(place) => {
          onChange({
            source: 'Map',
            placeId: place.id,
            label: place.label,
            latitude: place.latitude,
            longitude: place.longitude,
          });
          closeMapSearch();
        }}
      />
    );
  }

  return (
    <ShakingTextField error={Boolean(error)}>
      <Autocomplete<PickerOption>
        fullWidth
        size="small"
        disabled={disabled}
        open={open}
        onOpen={() => setOpen(true)}
        onClose={(_event, reason) => {
          const retrying = reason === 'selectOption' && keepMenuOpen.current;
          keepMenuOpen.current = false;
          if (retrying) return;
          setOpen(false);
          setInput(null);
        }}
        value={selected}
        inputValue={input ?? selected?.label ?? ''}
        options={options}
        getOptionLabel={(option) => option.label}
        getOptionKey={(option) => option.key}
        getOptionDisabled={(option) =>
          !option.endpoint && option !== googleAction && option !== retryAction
        }
        isOptionEqualToValue={(option, target) => option.key === target.key}
        filterOptions={(items) => items}
        onInputChange={(_event, next, reason) => {
          if (reason === 'input') setInput(next);
        }}
        onChange={(_event, option) => {
          if (option === retryAction) {
            keepMenuOpen.current = true;
            stopQuery.refetch();
            return;
          }
          setInput(null);
          if (option === googleAction) {
            setOpen(false);
            setMaps(true);
          } else if (!option || option.endpoint) {
            onChange(option?.endpoint ?? null);
          }
        }}
        onKeyDown={(event) => {
          if (open && event.key === 'Enter') event.preventDefault();
        }}
        renderOption={({ key, ...props }, option) => (
          <Box
            component="li"
            key={key}
            {...props}
            sx={{
              gap: 1,
              ...(option === googleAction && { borderTop: 1, borderColor: 'divider' }),
            }}
          >
            {option === googleAction && <Iconify icon={GlobalIcons.transportStopAddress} />}
            {option === retryAction && <Iconify icon={GlobalIcons.refresh} />}
            {option.label}
          </Box>
        )}
        renderInput={(params) => (
          <TextField
            {...params}
            inputRef={inputRef}
            name={name}
            label={label}
            required
            placeholder="Search saved stops"
            error={Boolean(error)}
            helperText={
              error ||
              (value?.source === 'Map' && (
                <Typography component="span" variant="caption" translate="no">
                  Google Maps
                </Typography>
              ))
            }
            onBlur={onBlur}
          />
        )}
      />
    </ShakingTextField>
  );
}
