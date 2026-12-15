import type { PaperProps } from '@mui/material';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useRef, useState, useEffect } from 'react';
import {
  Box,
  Alert,
  Paper,
  Stack,
  Button,
  Skeleton,
  TextField,
  IconButton,
  Typography,
  Autocomplete,
  InputAdornment,
  CircularProgress,
} from '@mui/material';

import {
  loadGoogleStopMap,
  loadGoogleStopPlace,
  createGoogleStopSearch,
  googleStopMapsConfigured,
  onGoogleStopMapsAuthorizationFailure,
} from './google-stop-maps';

import type { StopGooglePlace, StopMapCoordinates, StopPlaceSuggestion } from './google-stop-maps';

const searchLabel = 'Search on Google Maps';
const searchDelay = 300;
const minimumQueryLength = 3;

type GoogleStopLocationProps = {
  existingPlaceId?: string | null;
  coordinates: StopMapCoordinates | null;
  disabled?: boolean;
  onSelect: (place: StopGooglePlace) => void;
  onResolve: (place: StopGooglePlace) => void;
  onClear: () => void;
  onSelectionLoadingChange?: (loading: boolean) => void;
};

type SearchResult = {
  query: string;
  options: StopPlaceSuggestion[];
  failed?: boolean;
};

function GoogleSuggestionPaper({ children, ...props }: PaperProps) {
  return (
    <Paper {...props}>
      {children}
      <Typography
        component="div"
        variant="caption"
        translate="no"
        sx={(theme) => ({
          borderTop: 1,
          borderColor: 'divider',
          px: 1.5,
          py: 0.75,
          textAlign: 'right',
          whiteSpace: 'nowrap',
          fontWeight: 400,
          color: '#5E5E5E',
          ...theme.applyStyles('dark', { color: 'common.white' }),
        })}
      >
        Google Maps
      </Typography>
    </Paper>
  );
}

export function GoogleStopLocation({
  existingPlaceId,
  coordinates,
  disabled,
  onSelect,
  onResolve,
  onClear,
  onSelectionLoadingChange,
}: GoogleStopLocationProps) {
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState<SearchResult | null>(null);
  const [searchAttempt, setSearchAttempt] = useState(0);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const [restoring, setRestoring] = useState(Boolean(existingPlaceId));
  const [restoreFailed, setRestoreFailed] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(Boolean(existingPlaceId));
  const [selecting, setSelecting] = useState(false);
  const [selectionError, setSelectionError] = useState('');
  const session = useRef<ReturnType<typeof createGoogleStopSearch> | null>(null);
  const restoration = useRef<{
    id: string;
    attempt: number;
    pending: Promise<StopGooglePlace>;
  } | null>(null);
  const detailRequest = useRef(0);
  const userEditedSearch = useRef(false);
  const resolvePlace = useRef(onResolve);
  const normalizedQuery = query.trim();
  const searchOpen = open && normalizedQuery.length >= minimumQueryLength;
  const currentSearch = search?.query === normalizedQuery ? search : null;
  const searching = searchOpen && !currentSearch;

  useEffect(() => {
    resolvePlace.current = onResolve;
  }, [onResolve]);

  useEffect(
    () => () => {
      detailRequest.current += 1;
    },
    []
  );

  useEffect(() => {
    if (!existingPlaceId || !googleStopMapsConfigured) return undefined;

    let cancelled = false;
    const request = detailRequest.current;
    if (
      restoration.current?.id !== existingPlaceId ||
      restoration.current.attempt !== restoreAttempt
    ) {
      restoration.current = {
        id: existingPlaceId,
        attempt: restoreAttempt,
        pending: loadGoogleStopPlace(existingPlaceId),
      };
    }
    restoration.current.pending
      .then((place) => {
        if (cancelled || request !== detailRequest.current) return;
        if (!userEditedSearch.current) setInput(place.label);
        resolvePlace.current(place);
      })
      .catch(() => {
        if (!cancelled && request === detailRequest.current) setRestoreFailed(true);
      })
      .finally(() => {
        if (!cancelled && request === detailRequest.current) setRestoring(false);
      });
    return () => {
      cancelled = true;
    };
  }, [existingPlaceId, restoreAttempt]);

  useEffect(() => {
    if (!googleStopMapsConfigured || !searchOpen) return undefined;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        session.current ??= createGoogleStopSearch();
        const find = await session.current;
        if (cancelled) return;
        const options = await find(normalizedQuery);
        if (!cancelled) setSearch({ query: normalizedQuery, options });
      } catch {
        if (!cancelled) {
          session.current = null;
          setSearch({ query: normalizedQuery, options: [], failed: true });
        }
      }
    }, searchDelay);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [normalizedQuery, searchAttempt, searchOpen]);

  const setSelectionLoading = (loading: boolean) => {
    setSelecting(loading);
    onSelectionLoadingChange?.(loading);
  };

  const selectLocation = async (suggestion: StopPlaceSuggestion) => {
    detailRequest.current += 1;
    const request = detailRequest.current;
    session.current = null;
    setQuery('');
    setSearch(null);
    setOpen(false);
    setSelectionError('');
    setRestoreFailed(false);
    setRestoring(false);
    setSelectionLoading(true);
    try {
      const place = await suggestion.getDetails();
      if (request !== detailRequest.current) return;
      setInput(place.label);
      setSelectedLocation(true);
      onSelect(place);
    } catch {
      if (request !== detailRequest.current) return;
      setSelectionError(
        'Could not load that location. Search again or enter the details manually.'
      );
    } finally {
      if (request === detailRequest.current) setSelectionLoading(false);
    }
  };

  const clearLocation = () => {
    detailRequest.current += 1;
    userEditedSearch.current = true;
    session.current = null;
    setInput('');
    setQuery('');
    setSearch(null);
    setOpen(false);
    setSelectedLocation(false);
    setSelectionError('');
    setRestoreFailed(false);
    setRestoring(false);
    setSelectionLoading(false);
    if (selectedLocation) onClear();
  };

  if (!googleStopMapsConfigured) {
    return (
      <Stack spacing={1} alignItems="flex-start">
        <TextField
          fullWidth
          size="small"
          label={searchLabel}
          disabled
          helperText="Google Maps search is unavailable. You can enter location details manually."
        />
        {selectedLocation && (
          <Button size="small" variant="outlined" onClick={clearLocation} disabled={disabled}>
            Remove saved Google Maps location
          </Button>
        )}
      </Stack>
    );
  }

  return (
    <Stack spacing={1.5}>
      <Autocomplete
        size="small"
        options={currentSearch?.options ?? []}
        value={null}
        inputValue={input}
        open={searchOpen}
        onOpen={() => setOpen(true)}
        onClose={(_event, reason) => {
          if (reason === 'blur' || reason === 'escape') session.current = null;
          setOpen(false);
        }}
        disabled={disabled}
        clearOnBlur={false}
        forcePopupIcon={false}
        loading={searching}
        noOptionsText={currentSearch?.failed ? 'Could not load suggestions.' : 'No places found.'}
        getOptionLabel={(option) => option.label}
        getOptionKey={(option) => option.id}
        filterOptions={(options) => options}
        slots={{ paper: GoogleSuggestionPaper }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.preventDefault();
        }}
        onInputChange={(_event, text, reason) => {
          if (reason !== 'input') return;
          userEditedSearch.current = true;
          if (selecting) {
            detailRequest.current += 1;
            setSelectionLoading(false);
          }
          setInput(text);
          const nextQuery = text.trim();
          if (nextQuery !== normalizedQuery) {
            setQuery(nextQuery);
            setSearch(null);
          }
          setSelectionError('');
          setOpen(true);
          if (nextQuery.length < minimumQueryLength) session.current = null;
        }}
        onChange={(_event, suggestion) => {
          if (suggestion) selectLocation(suggestion);
        }}
        renderInput={(params) => (
          <TextField
            {...params}
            label={searchLabel}
            placeholder="Search for a place or address"
            helperText={restoring || selecting ? 'Loading location details…' : undefined}
            slotProps={{
              inputLabel: params.InputLabelProps,
              htmlInput: params.inputProps,
              input: {
                ...params.InputProps,
                startAdornment: (
                  <InputAdornment position="start">
                    <Iconify icon={GlobalIcons.search} />
                  </InputAdornment>
                ),
                endAdornment: (
                  <>
                    {(searching || selecting || restoring) && (
                      <CircularProgress size={16} aria-label="Loading Google Maps location" />
                    )}
                    {(input || selectedLocation) && (
                      <IconButton
                        type="button"
                        size="small"
                        aria-label="Clear Google Maps location"
                        disabled={disabled}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={clearLocation}
                      >
                        <Iconify icon={GlobalIcons.cancel} />
                      </IconButton>
                    )}
                    {params.InputProps.endAdornment}
                  </>
                ),
              },
            }}
          />
        )}
      />
      {currentSearch?.failed && (
        <Alert
          severity="warning"
          action={
            <Button
              type="button"
              size="small"
              color="inherit"
              disabled={disabled}
              onClick={() => {
                setSearch(null);
                setSearchAttempt((attempt) => attempt + 1);
                setOpen(true);
              }}
            >
              Retry
            </Button>
          }
        >
          Location search is unavailable. Try again or enter details manually.
        </Alert>
      )}
      {restoreFailed && (
        <Alert
          severity="warning"
          action={
            <Button
              type="button"
              size="small"
              color="inherit"
              disabled={disabled}
              onClick={() => {
                setRestoreFailed(false);
                setRestoring(true);
                setRestoreAttempt((attempt) => attempt + 1);
              }}
            >
              Retry
            </Button>
          }
        >
          Could not load the saved Google Maps location. Search to choose another location.
        </Alert>
      )}
      {selectionError && <Alert severity="warning">{selectionError}</Alert>}
      {coordinates ? (
        <GoogleStopMap coordinates={coordinates} />
      ) : (
        <Box sx={{ p: 2, borderRadius: 1, bgcolor: 'background.neutral' }}>
          <Typography variant="body2" color="text.secondary">
            Select a location to preview it on the map.
          </Typography>
        </Box>
      )}
    </Stack>
  );
}

function GoogleStopMap({ coordinates }: { coordinates: StopMapCoordinates }) {
  const container = useRef<HTMLDivElement>(null);
  const controls = useRef<ReturnType<Awaited<ReturnType<typeof loadGoogleStopMap>>> | null>(null);
  const [initialPosition] = useState(coordinates);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const { latitude, longitude } = coordinates;

  useEffect(() => {
    let cancelled = false;
    let failed = false;
    const stopListening = onGoogleStopMapsAuthorizationFailure(() => {
      failed = true;
      if (!cancelled) setStatus('failed');
    });
    loadGoogleStopMap()
      .then((mountMap) => {
        if (cancelled || failed || !container.current) return;
        const mounted = mountMap(container.current, initialPosition);
        if (failed) {
          mounted.dispose();
          return;
        }
        controls.current = mounted;
        setStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setStatus('failed');
      });

    return () => {
      cancelled = true;
      stopListening();
      controls.current?.dispose();
      controls.current = null;
    };
  }, [attempt, initialPosition]);

  useEffect(() => {
    if (status === 'ready') controls.current?.moveTo({ latitude, longitude });
  }, [latitude, longitude, status]);

  return (
    <Box
      role="region"
      aria-label="Google Maps stop preview"
      sx={{
        position: 'relative',
        height: { xs: 180, sm: 220 },
        borderRadius: 1,
        overflow: 'hidden',
        bgcolor: 'background.neutral',
      }}
    >
      <Box ref={container} sx={{ position: 'absolute', inset: 0 }} />
      {status === 'loading' && (
        <Skeleton
          variant="rectangular"
          aria-label="Loading Google Maps preview"
          sx={{ position: 'absolute', inset: 0, height: '100%' }}
        />
      )}
      {status === 'failed' && (
        <Alert
          severity="warning"
          action={
            <Button
              type="button"
              size="small"
              color="inherit"
              onClick={() => {
                setStatus('loading');
                setAttempt((value) => value + 1);
              }}
            >
              Retry
            </Button>
          }
        >
          Could not load the map preview.
        </Alert>
      )}
    </Box>
  );
}
