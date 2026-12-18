import type { PaperProps } from '@mui/material/Paper';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useRef, useMemo, useState, useEffect } from 'react';
import ShakingTextField from 'src/components/shaking-text-field';
import { searchInputFocus } from 'src/theme/styles/search-input-focus';
import { Paper, Stack, TextField, Typography, Autocomplete, InputAdornment } from '@mui/material';

import {
  loadGoogleStopPlace,
  createGoogleStopSearch,
  googleStopMapsConfigured,
} from '../../StopManagement/AddStopComponents/google-stop-maps';

import type {
  StopGooglePlace,
  GoogleStopSuggestion,
} from '../../StopManagement/AddStopComponents/google-stop-maps';

export type SchoolLocationSearchRequest = { query: string; immediate?: boolean };

type Props = {
  label?: string;
  name?: string;
  placeId: string;
  request?: SchoolLocationSearchRequest;
  readOnly: boolean;
  savedPosition?: string;
  disabled: boolean;
  selecting: boolean;
  error?: string;
  onBlur?: () => void;
  onSearch: (request?: SchoolLocationSearchRequest) => void;
  onSelect: (place: StopGooglePlace) => void;
  onClear: () => void;
  onSelecting: (selecting: boolean) => void;
};

type LookupResult = {
  request: SchoolLocationSearchRequest;
  options: GoogleStopSuggestion[];
  failed?: boolean;
};

type LocationOption = Omit<GoogleStopSuggestion, 'resolve'> & {
  resolve?: GoogleStopSuggestion['resolve'];
};

function LocationResults({ children, ...props }: PaperProps) {
  return (
    <Paper {...props}>
      {children}
      <Typography
        component="div"
        variant="caption"
        translate="no"
        sx={{ borderTop: 1, borderColor: 'divider', px: 1.5, py: 0.75, textAlign: 'right' }}
      >
        Google Maps
      </Typography>
    </Paper>
  );
}

export function SchoolLocationSearch({
  label: fieldLabel = 'School location',
  name,
  placeId,
  request,
  readOnly,
  savedPosition,
  disabled,
  selecting,
  error,
  onBlur,
  onSearch,
  onSelect,
  onClear,
  onSelecting,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const searchSession = useRef<ReturnType<typeof createGoogleStopSearch> | null>(null);
  const savedPlace = useRef<{ id: string; details: Promise<StopGooglePlace> } | null>(null);
  const [result, setResult] = useState<LookupResult>();
  const [closedRequest, setClosedRequest] = useState<SchoolLocationSearchRequest>();
  const [placeLabels, setPlaceLabels] = useState(() => new Map<string, string>());
  const [failedSelection, setFailedSelection] = useState<SchoolLocationSearchRequest>();
  const [pendingLabel, setPendingLabel] = useState<string>();

  const knownLabel = placeLabels.get(placeId);
  const selected = useMemo(
    () => (placeId ? { id: placeId, label: knownLabel ?? 'Saved school location' } : null),
    [knownLabel, placeId]
  );
  const query = request?.query.trim() ?? '';
  const visibleResult = result?.request === request ? result : undefined;
  const open = Boolean(request && request !== closedRequest && !disabled && !selecting);
  const detailsError =
    failedSelection && failedSelection === request
      ? 'Could not open this location. Search and select it again.'
      : undefined;

  useEffect(() => {
    if (request?.immediate) inputRef.current?.focus();
    if (!request || query.length < 2 || disabled || !googleStopMapsConfigured) return undefined;

    let active = true;
    const timer = window.setTimeout(
      async () => {
        searchSession.current ??= createGoogleStopSearch();
        try {
          const options = await searchSession.current(query);
          if (active) setResult({ request, options });
        } catch {
          if (active) setResult({ request, options: [], failed: true });
        }
      },
      request.immediate ? 0 : 300
    );

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [disabled, query, request]);

  useEffect(() => {
    if (!placeId || knownLabel || !googleStopMapsConfigured) return undefined;

    let active = true;
    if (savedPlace.current?.id !== placeId) {
      savedPlace.current = { id: placeId, details: loadGoogleStopPlace(placeId) };
    }
    savedPlace.current.details.then(
      ({ id, label }) => {
        if (active) setPlaceLabels((labels) => new Map(labels).set(id, label));
      },
      () => {
        /* Keep showing the saved pin if its Google place name cannot be restored. */
      }
    );
    return () => {
      active = false;
    };
  }, [knownLabel, placeId]);

  const selectPlace = async (resolve: GoogleStopSuggestion['resolve'], label: string) => {
    setFailedSelection(undefined);
    setPendingLabel(label);
    onSelecting(true);
    searchSession.current = null;

    try {
      const place = await resolve();
      setPlaceLabels((labels) =>
        labels.has(place.id) ? labels : new Map(labels).set(place.id, place.label || label)
      );
      onSelect(place);
      onSearch(undefined);
    } catch {
      setFailedSelection(request);
    } finally {
      setPendingLabel(undefined);
      onSelecting(false);
    }
  };

  const helper = googleStopMapsConfigured
    ? detailsError || error || (selecting ? 'Loading location details…' : undefined)
    : 'Google Maps search is unavailable.';

  if (readOnly) {
    if (!selected) return null;

    return (
      <Stack
        component="dl"
        direction={{ xs: 'column', sm: 'row' }}
        spacing={{ xs: 0.25, sm: 2 }}
        sx={{ m: 0 }}
      >
        <Typography component="dt" variant="body2" color="text.secondary" sx={{ flexShrink: 0 }}>
          Saved bus gate
        </Typography>
        <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: 'anywhere' }}>
          {knownLabel ?? savedPosition}
        </Typography>
      </Stack>
    );
  }

  return (
    <ShakingTextField error={Boolean(error)}>
      <Autocomplete<LocationOption>
        fullWidth
        size="small"
        forcePopupIcon={false}
        clearOnBlur={false}
        disabled={disabled || selecting || !googleStopMapsConfigured}
        open={open}
        onOpen={() => setClosedRequest(undefined)}
        onClose={() => setClosedRequest(request)}
        value={selected}
        inputValue={pendingLabel ?? request?.query ?? selected?.label ?? ''}
        options={visibleResult?.options ?? []}
        filterOptions={(options) => options}
        getOptionKey={(option) => option.id}
        getOptionLabel={(option) => option.label}
        isOptionEqualToValue={(option, value) => option.id === value.id}
        loading={open && query.length >= 2 && !visibleResult}
        loadingText="Searching Google Maps…"
        noOptionsText={
          query.length < 2
            ? 'Enter at least 2 characters.'
            : visibleResult?.failed
              ? 'Could not search Google Maps. Try again.'
              : 'No matching places. Try the full place name or street address.'
        }
        slots={{ paper: LocationResults }}
        onInputChange={(_event, value, reason) => {
          if (reason === 'input') {
            onSearch({ query: value });
          }
        }}
        onChange={async (_event, option, reason) => {
          if (reason === 'clear') {
            searchSession.current = null;
            setFailedSelection(undefined);
            onSearch(undefined);
            onClear();
          } else if (option?.resolve) {
            await selectPlace(option.resolve, option.label);
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.preventDefault();
        }}
        renderInput={(params) => (
          <TextField
            {...params}
            inputRef={inputRef}
            name={name}
            required
            label={fieldLabel}
            placeholder="Search for a place or address"
            error={Boolean(error || detailsError)}
            sx={(theme) => {
              const { borderColor, ...focus } = searchInputFocus(theme);
              return {
                '& .MuiOutlinedInput-root.Mui-focused:not(.Mui-error)': {
                  ...focus,
                  '& .MuiOutlinedInput-notchedOutline': { borderColor },
                },
                '& .MuiInputLabel-root.Mui-focused:not(.Mui-error)': { color: borderColor },
              };
            }}
            helperText={helper}
            onBlur={() => {
              if (selected) onSearch(undefined);
              onBlur?.();
            }}
            slotProps={{
              input: {
                ...params.InputProps,
                startAdornment: (
                  <InputAdornment position="start">
                    <Iconify icon={GlobalIcons.search} />
                  </InputAdornment>
                ),
              },
            }}
          />
        )}
      />
    </ShakingTextField>
  );
}
