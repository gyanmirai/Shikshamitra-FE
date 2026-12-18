import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { skipToken } from '@reduxjs/toolkit/query';
import CustomSelect from 'src/components/custom-select';
import { useId, useRef, useState, useEffect } from 'react';
import { hasGrantedPermission } from 'src/utils/permissions';
import { useTheme, useColorScheme } from '@mui/material/styles';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Alert, Stack, Button, Skeleton, Typography } from '@mui/material';
import { useGetRouteSchoolGateQuery } from 'src/redux/transport/vehicle-management/route-planning-api';

import { getRouteMapWaypoints, getRouteMapSelections } from './route-map-preview-model';
import TransportMapPreview, { fullScreenMapLayout } from '../components/transport-map-preview';
import {
  googleStopMapsConfigured,
  loadGoogleDrivingRouteMap,
  onGoogleStopMapsAuthorizationFailure,
} from '../StopManagement/AddStopComponents/google-stop-maps';

import type { RouteServiceDirection } from './route-planning-model';
import type { RouteMapTrip, RouteMapDetails } from './route-map-preview-model';
import type { GoogleDrivingWaypoint } from '../StopManagement/AddStopComponents/google-stop-maps';

type RouteMapPreviewProps = RouteMapDetails & {
  academicMediumId: string;
  serviceDirection?: RouteServiceDirection | null;
  trips: readonly RouteMapTrip[];
};

type LoadedMap = Awaited<ReturnType<typeof loadGoogleDrivingRouteMap>>;

const mapHeight = { xs: 256, sm: 360 };
const mapLoadTimeout = 45_000;

function MapLoading({ status = 'Loading route map…' }: { status?: string }) {
  return (
    <Box sx={{ position: 'relative', height: mapHeight }}>
      <Typography
        role="status"
        variant="body2"
        color="text.secondary"
        sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}
      >
        {status}
      </Typography>
      <Skeleton variant="rounded" sx={{ height: 1 }} />
    </Box>
  );
}

function GoogleRouteCanvas({ waypoints }: { waypoints: GoogleDrivingWaypoint[] }) {
  const host = useRef<HTMLDivElement>(null);
  // The canvas is keyed by its scoped waypoint payload, so unrelated renders reuse this request.
  const [requestedWaypoints] = useState(waypoints);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ mount?: LoadedMap }>();
  const [mounted, setMounted] = useState(false);
  const theme = useTheme();
  const { mode, systemMode } = useColorScheme();
  const colorScheme = (mode === 'system' ? systemMode : mode) === 'dark' ? 'DARK' : 'LIGHT';
  const strokeColor = theme.palette.info.main;
  const mount = result?.mount;

  useEffect(() => {
    const controller = new AbortController();
    const fail = () => {
      if (controller.signal.aborted) return;
      window.clearTimeout(timeout);
      controller.abort();
      setResult({});
    };
    const timeout = window.setTimeout(fail, mapLoadTimeout);
    const unsubscribe = onGoogleStopMapsAuthorizationFailure(fail);
    loadGoogleDrivingRouteMap(requestedWaypoints, controller.signal).then((mountMap) => {
      window.clearTimeout(timeout);
      if (!controller.signal.aborted) setResult({ mount: mountMap });
    }, fail);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
      unsubscribe();
    };
  }, [attempt, requestedWaypoints]);

  useEffect(() => {
    const container = host.current;
    if (!container || !mount) return undefined;
    try {
      const map = mount(container, { colorScheme, strokeColor });
      setMounted(true);
      return () => map.dispose();
    } catch {
      container.replaceChildren();
      setResult({});
      return undefined;
    }
  }, [colorScheme, mount, strokeColor]);

  if (result && !mount) {
    return (
      <Alert
        severity="warning"
        action={
          <Button
            type="button"
            size="small"
            color="inherit"
            onClick={() => {
              setMounted(false);
              setResult(undefined);
              setAttempt((current) => current + 1);
            }}
          >
            Retry
          </Button>
        }
      >
        Google Maps could not load the driving route.
      </Alert>
    );
  }

  return (
    <TransportMapPreview title="Route Map" available={mounted}>
      <Box
        sx={{
          position: 'relative',
          height: mapHeight,
          overflow: 'hidden',
          borderRadius: 1,
          [fullScreenMapLayout]: { height: 1, borderRadius: 0 },
        }}
      >
        <Box ref={host} role="region" aria-label="Driving route map" sx={{ height: 1 }} />
        {!mounted && (
          <Box sx={{ position: 'absolute', inset: 0 }}>
            <MapLoading />
          </Box>
        )}
      </Box>
    </TransportMapPreview>
  );
}

function OpenRouteMapPreview({
  academicMediumId,
  serviceDirection,
  trips,
  ...details
}: RouteMapPreviewProps) {
  const [value, setValue] = useState<string | number>('');
  const tenantId = useSelector((state: RootState) => state.auth.sessionContext?.tenantId);
  const canReadSchoolGate = useSelector((state: RootState) =>
    hasGrantedPermission(state.auth.permissions, 'Transport.RouteManagement.Add')
  );
  const choices = getRouteMapSelections(serviceDirection, trips);
  const selected = choices.find((choice) => choice.value === value) ?? choices[0];
  const initial = getRouteMapWaypoints(selected, details);
  const needsSchoolGate = initial.some((point) => point.needsSchoolGate);
  const gateScope =
    needsSchoolGate && canReadSchoolGate && academicMediumId && tenantId
      ? { academicMediumId, tenantId }
      : skipToken;
  const gate = useGetRouteSchoolGateQuery(gateScope);
  const ordered =
    gateScope === skipToken || !gate.currentData
      ? initial
      : getRouteMapWaypoints(selected, details, gate.currentData);
  const missing = ordered.filter((point) => !point.location);
  const waypoints = ordered.flatMap(({ label, location }) =>
    location ? [{ label, location }] : []
  );

  return (
    <Stack spacing={2}>
      {choices.length > 1 && (
        <CustomSelect<'label' | 'value', false>
          name="routeMapSelection"
          label="Direction"
          labelKey="label"
          valueKey="value"
          size="small"
          fullWidth
          value={selected.value}
          options={choices}
          onChange={setValue}
        />
      )}
      {gateScope !== skipToken && gate.isFetching && !gate.currentData ? (
        <MapLoading status="Loading the saved school location…" />
      ) : gateScope !== skipToken && gate.isError && !gate.currentData ? (
        <Alert
          severity="warning"
          action={
            <Button type="button" size="small" color="inherit" onClick={gate.refetch}>
              Retry
            </Button>
          }
        >
          The saved school location could not be loaded.
        </Alert>
      ) : missing.length ? (
        <Alert severity="info">
          The driving route needs a map location for each point. Locations unavailable for
          <Box component="ul" sx={{ mt: 0.5, mb: 0, pl: 2 }}>
            {missing.slice(0, 5).map(({ label }) => (
              <li key={label}>{label}</li>
            ))}
            {missing.length > 5 && <li>{missing.length - 5} more</li>}
          </Box>
        </Alert>
      ) : (
        <GoogleRouteCanvas
          key={JSON.stringify([academicMediumId, tenantId, selected.value, waypoints])}
          waypoints={waypoints}
        />
      )}
    </Stack>
  );
}

export function RouteMapPreview(props: RouteMapPreviewProps) {
  const [open, setOpen] = useState(false);
  const previewId = useId();

  return (
    <FormSectionCard
      title="Route Map"
      icon={GlobalIcons.transportMap}
      descriptionTooltip="Preview the driving path from the start point through the ordered stops to the end point."
      action={
        googleStopMapsConfigured && (
          <Button
            type="button"
            size="small"
            color="inherit"
            variant="outlined"
            aria-expanded={open}
            aria-controls={previewId}
            onClick={() => setOpen((current) => !current)}
          >
            {open ? 'Hide map' : 'Show map'}
          </Button>
        )
      }
    >
      <Box id={previewId} hidden={!open && googleStopMapsConfigured}>
        {open && <OpenRouteMapPreview {...props} />}
        {!googleStopMapsConfigured && (
          <Typography variant="body2" color="text.secondary">
            Google Maps is unavailable.
          </Typography>
        )}
      </Box>
    </FormSectionCard>
  );
}
