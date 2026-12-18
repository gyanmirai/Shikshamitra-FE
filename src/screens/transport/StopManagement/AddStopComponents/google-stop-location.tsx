import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useId, useRef, useState, useEffect } from 'react';
import { searchInputFocus } from 'src/theme/styles/search-input-focus';
import {
  Box,
  Alert,
  Stack,
  Button,
  Tooltip,
  Skeleton,
  TextField,
  IconButton,
  Typography,
  InputAdornment,
  FormHelperText,
} from '@mui/material';

import TransportMapPreview, { fullScreenMapLayout } from '../../components/transport-map-preview';
import {
  loadGoogleStopMap,
  loadGoogleStopPlace,
  loadGoogleStopSelection,
  googleStopMapsConfigured,
  loadGoogleStopAutocomplete,
  onGoogleStopMapsAuthorizationFailure,
} from './google-stop-maps';

import type {
  StopGooglePlace,
  StopMapColorScheme,
  StopMapCoordinates,
  GoogleStopAutocomplete,
} from './google-stop-maps';

const searchLabel = 'Search on Google Maps';
const searchPlaceholder = 'Search for a place or address';

type GoogleStopLocationProps = {
  existingPlaceId?: string | null;
  coordinates: StopMapCoordinates | null;
  previewId?: string;
  error?: string;
  disabled?: boolean;
  pinLabel?: string;
  onPinChange?: (coordinates: StopMapCoordinates) => void;
  onSelect: (place: StopGooglePlace) => void;
  onResolve?: (place: StopGooglePlace) => void;
  onClear: () => void;
  onSelectionLoadingChange?: (loading: boolean) => void;
};

export function GoogleStopLocation({
  existingPlaceId,
  coordinates,
  previewId,
  error,
  disabled,
  pinLabel,
  onPinChange,
  onSelect,
  onResolve,
  onClear,
  onSelectionLoadingChange,
}: GoogleStopLocationProps) {
  const searchId = useId();
  const searchErrorId = `${searchId}-error`;
  const widgetHost = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<GoogleStopAutocomplete | null>(null);
  const linkedLabel = useRef('');
  const ignoreSavedPlace = useRef(false);
  const selectionRequest = useRef(0);
  const [selectedLocation, setSelectedLocation] = useState(Boolean(existingPlaceId));
  const callbacks = useRef({
    onSelect,
    onResolve,
    onSelectionLoadingChange,
    disabled,
    selectedLocation,
  });
  const restoration = useRef<{
    id: string;
    attempt: number;
    pending: Promise<StopGooglePlace>;
  } | null>(null);
  const [searchStatus, setSearchStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [searchAttempt, setSearchAttempt] = useState(0);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const [restoreStatus, setRestoreStatus] = useState<'idle' | 'loading' | 'failed'>(
    existingPlaceId && googleStopMapsConfigured ? 'loading' : 'idle'
  );
  const [selecting, setSelecting] = useState(false);
  const [selectionFailed, setSelectionFailed] = useState(false);

  useEffect(() => {
    callbacks.current = {
      onSelect,
      onResolve,
      onSelectionLoadingChange,
      disabled,
      selectedLocation,
    };
    if (widgetRef.current) {
      widgetRef.current.disabled = Boolean(disabled);
      widgetRef.current.noClearButton = selectedLocation;
    }
  }, [disabled, onSelect, onResolve, onSelectionLoadingChange, selectedLocation]);

  useEffect(() => {
    if (searchStatus === 'ready') {
      widgetRef.current?.setAttribute('aria-invalid', error ? 'true' : 'false');
    }
  }, [error, searchStatus]);

  useEffect(() => {
    const host = widgetHost.current;
    if (!googleStopMapsConfigured || !host) return undefined;

    let active = true;
    let hasFailed = false;
    let widget: GoogleStopAutocomplete | undefined;
    const showSearchError = () => {
      if (!active) return;
      hasFailed = true;
      setSearchStatus('failed');
    };
    const preventImplicitSubmit = (event: KeyboardEvent) => {
      // The widget handles selection before the event reaches this host.
      if (event.key === 'Enter') event.preventDefault();
    };
    const selectLocation = async (event: Event) => {
      if (hasFailed || callbacks.current.disabled) return;
      selectionRequest.current += 1;
      const request = selectionRequest.current;
      setSelectionFailed(false);
      setSelecting(true);
      callbacks.current.onSelectionLoadingChange?.(true);

      try {
        const place = await loadGoogleStopSelection(event);
        if (!active || request !== selectionRequest.current) return;
        ignoreSavedPlace.current = true;
        linkedLabel.current = place.label;
        setRestoreStatus('idle');
        setSelectedLocation(true);
        callbacks.current.onSelect(place);
      } catch {
        if (active && request === selectionRequest.current) setSelectionFailed(true);
      } finally {
        if (active && request === selectionRequest.current) {
          setSelecting(false);
          callbacks.current.onSelectionLoadingChange?.(false);
        }
      }
    };

    const stopListening = onGoogleStopMapsAuthorizationFailure(showSearchError);
    loadGoogleStopAutocomplete()
      .then((PlaceAutocompleteElement) => {
        if (!active || hasFailed) return;
        widget = new PlaceAutocompleteElement({
          description: pinLabel
            ? 'Search for the school.'
            : 'Search for the pickup or drop location.',
          placeholder: searchPlaceholder,
          requestedRegion: 'in',
          disabled: Boolean(callbacks.current.disabled),
          noClearButton: callbacks.current.selectedLocation,
        });
        widget.id = searchId;
        widget.setAttribute('name', 'googlePlaceId');
        widget.setAttribute('aria-label', searchLabel);
        widget.setAttribute('aria-describedby', searchErrorId);
        widget.value = linkedLabel.current;
        widget.addEventListener('gmp-select', selectLocation);
        widget.addEventListener('gmp-error', showSearchError);
        widget.addEventListener('keydown', preventImplicitSubmit);
        widgetRef.current = widget;
        host.append(widget);
        if (!hasFailed) setSearchStatus('ready');
      })
      .catch(showSearchError);

    return () => {
      active = false;
      stopListening();
      widget?.removeEventListener('gmp-select', selectLocation);
      widget?.removeEventListener('gmp-error', showSearchError);
      widget?.removeEventListener('keydown', preventImplicitSubmit);
      widget?.remove();
      widgetRef.current = null;
    };
  }, [searchAttempt, searchId, searchErrorId, pinLabel]);

  useEffect(() => {
    if (!existingPlaceId || !googleStopMapsConfigured || ignoreSavedPlace.current) return undefined;

    let active = true;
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
    restoration.current.pending.then(
      (place) => {
        if (!active || ignoreSavedPlace.current) return;
        linkedLabel.current = place.label;
        const widget = widgetRef.current;
        if (widget && !widget.value) widget.value = place.label;
        callbacks.current.onResolve?.(place);
        setRestoreStatus('idle');
      },
      () => {
        if (active && !ignoreSavedPlace.current) setRestoreStatus('failed');
      }
    );
    return () => {
      active = false;
    };
  }, [existingPlaceId, restoreAttempt]);

  const clearLocation = () => {
    selectionRequest.current += 1;
    ignoreSavedPlace.current = true;
    linkedLabel.current = '';
    if (widgetRef.current) {
      widgetRef.current.value = '';
      widgetRef.current.focus();
    }
    setSelectedLocation(false);
    setSelectionFailed(false);
    setRestoreStatus('idle');
    setSelecting(false);
    onSelectionLoadingChange?.(false);
    onClear();
  };
  const clearSelection = selectedLocation && (
    <Tooltip title="Clear selected location">
      <span>
        <IconButton
          type="button"
          aria-label="Clear selected location"
          onClick={clearLocation}
          disabled={disabled}
          sx={{ width: 44, height: 44 }}
        >
          <Iconify icon={GlobalIcons.cancel} />
        </IconButton>
      </span>
    </Tooltip>
  );

  if (!googleStopMapsConfigured) {
    return (
      <Stack spacing={1}>
        <TextField
          fullWidth
          size="small"
          placeholder={searchPlaceholder}
          error={Boolean(error)}
          helperText={error}
          slotProps={{
            htmlInput: { 'aria-label': searchLabel },
            input: selectedLocation
              ? { endAdornment: <InputAdornment position="end">{clearSelection}</InputAdornment> }
              : undefined,
          }}
          disabled
        />
        <Typography variant="caption" color="text.secondary">
          Google Maps search is unavailable. Contact your administrator to configure it.
        </Typography>
      </Stack>
    );
  }

  return (
    <TransportMapPreview title="Stop Location" available={Boolean(coordinates)}>
      <Stack spacing={1.5} sx={{ [fullScreenMapLayout]: { height: 1, p: 2 } }}>
        <Stack
          direction="row"
          spacing={0.5}
          alignItems="center"
          sx={{
            display: searchStatus === 'failed' && !selectedLocation ? 'none' : undefined,
            position: 'relative',
            zIndex: 2,
          }}
        >
          <Box
            ref={widgetHost}
            hidden={searchStatus !== 'ready'}
            sx={(theme) => {
              const focus = searchInputFocus(theme, Boolean(error));
              return {
                flex: 1,
                minWidth: 0,
                '& > gmp-place-autocomplete': {
                  display: 'block',
                  width: 1,
                  maxWidth: 1,
                  minWidth: 0,
                  minHeight: 0,
                  height: { xs: 44, sm: 38 },
                  boxSizing: 'border-box',
                  fontFamily: theme.typography.fontFamily,
                  fontSize: theme.typography.body2.fontSize,
                  borderColor: error ? 'error.main' : 'divider',
                  colorScheme: 'light',
                  borderRadius: 1,
                  ...theme.applyStyles('dark', { colorScheme: 'dark' }),
                },
                '& > gmp-place-autocomplete::part(input)': {
                  boxSizing: 'border-box',
                  minHeight: 0,
                  height: { xs: 42, sm: 36 },
                  py: 0,
                  ...(selectedLocation && { paddingInlineEnd: theme.spacing(5) }),
                },
                '& > gmp-place-autocomplete:focus-within': {
                  ...focus,
                },
                '& > gmp-place-autocomplete::part(focus-ring)': {
                  borderColor: focus.borderColor,
                  outlineColor: focus.borderColor,
                },
              };
            }}
          />
          {searchStatus === 'loading' && (
            <Skeleton
              variant="rounded"
              aria-label="Loading Google Maps search"
              sx={{ flex: 1, height: { xs: 44, sm: 38 } }}
            />
          )}
          {clearSelection && (
            <Box
              sx={
                searchStatus === 'ready'
                  ? {
                      position: 'absolute',
                      insetInlineEnd: 0,
                      top: '50%',
                      transform: 'translateY(-50%)',
                    }
                  : undefined
              }
            >
              {clearSelection}
            </Box>
          )}
        </Stack>
        {error && (
          <FormHelperText id={searchErrorId} error>
            {error}
          </FormHelperText>
        )}
        {(selecting || restoreStatus === 'loading') && (
          <Typography variant="caption" color="text.secondary" role="status">
            Loading location details…
          </Typography>
        )}
        {searchStatus === 'failed' && (
          <Alert
            severity="warning"
            action={
              <Button
                type="button"
                size="small"
                color="inherit"
                disabled={disabled || selecting}
                onClick={() => {
                  setSearchStatus('loading');
                  setSearchAttempt((attempt) => attempt + 1);
                }}
              >
                Retry
              </Button>
            }
          >
            Google Maps search is unavailable. Try again.
          </Alert>
        )}
        {restoreStatus === 'failed' && (
          <Alert
            severity="warning"
            action={
              <Button
                type="button"
                size="small"
                color="inherit"
                disabled={disabled}
                onClick={() => {
                  setRestoreStatus('loading');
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
        {selectionFailed && (
          <Alert severity="warning">
            Could not load that location. Search and select it again.
          </Alert>
        )}
        {coordinates ? (
          <GoogleStopMap
            id={previewId}
            coordinates={coordinates}
            pinLabel={pinLabel}
            onPinChange={onPinChange}
            disabled={disabled}
            allowFullScreen={false}
          />
        ) : (
          <Box id={previewId} sx={{ p: 2, borderRadius: 1, bgcolor: 'background.neutral' }}>
            <Typography variant="body2" color="text.secondary">
              Select a location to preview it on the map.
            </Typography>
          </Box>
        )}
      </Stack>
    </TransportMapPreview>
  );
}

export function GoogleStopMap({
  id,
  coordinates,
  pinLabel,
  colorScheme,
  onPinChange,
  disabled,
  allowFullScreen = true,
}: {
  id?: string;
  coordinates: StopMapCoordinates;
  pinLabel?: string;
  colorScheme?: StopMapColorScheme;
  onPinChange?: GoogleStopLocationProps['onPinChange'];
  disabled?: boolean;
  allowFullScreen?: boolean;
}) {
  const container = useRef<HTMLDivElement>(null);
  const controls = useRef<ReturnType<Awaited<ReturnType<typeof loadGoogleStopMap>>> | null>(null);
  const [initialPosition] = useState(coordinates);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const { latitude, longitude } = coordinates;
  const pinChange = useRef(onPinChange);

  useEffect(() => {
    pinChange.current = disabled ? undefined : onPinChange;
  }, [disabled, onPinChange]);

  const canMovePin = Boolean(onPinChange);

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
        const mounted = pinLabel
          ? mountMap(container.current, initialPosition, {
              pinLabel,
              colorScheme,
              onPinChange: canMovePin ? (point) => pinChange.current?.(point) : undefined,
            })
          : mountMap(container.current, initialPosition);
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
  }, [attempt, initialPosition, pinLabel, colorScheme, canMovePin]);

  useEffect(() => {
    if (status === 'ready') controls.current?.moveTo({ latitude, longitude });
  }, [latitude, longitude, status]);

  useEffect(() => {
    if (canMovePin && status === 'ready') controls.current?.setPinEnabled(!disabled);
  }, [canMovePin, disabled, status]);

  const preview = (
    <Box
      id={id}
      role="region"
      aria-label={pinLabel ? 'Google Maps school preview' : 'Google Maps stop preview'}
      sx={{
        position: 'relative',
        height: pinLabel
          ? { xs: 260, sm: 'clamp(320px, 47dvh, 540px)' }
          : { xs: 180, sm: 220, md: 'clamp(170px, 27dvh, 250px)' },
        borderRadius: 1,
        overflow: 'hidden',
        isolation: 'isolate',
        bgcolor: 'background.neutral',
        [fullScreenMapLayout]: { flex: 1, height: 1, minHeight: 240 },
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

  return allowFullScreen ? (
    <TransportMapPreview title={pinLabel ? 'School Map Location' : 'Stop Location'}>
      {preview}
    </TransportMapPreview>
  ) : (
    preview
  );
}
