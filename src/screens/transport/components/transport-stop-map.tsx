'use client';

import 'leaflet/dist/leaflet.css';

import { Box } from '@mui/material';
import { useRef, useEffect } from 'react';
import { useTheme } from '@mui/material/styles';
import { shikshaMitraToast } from 'src/components/toast';
import { useMap, Tooltip, Polyline, TileLayer, MapContainer, CircleMarker } from 'react-leaflet';

import { toFareCoordinates } from '../RouteManagement/fare-distance-path';
import TransportMapPreview, { fullScreenMapLayout } from './transport-map-preview';

import type { FareCoordinates } from '../RouteManagement/fare-distance-path';

type MapStop = {
  id: string;
  name: string;
  latitude?: number | null;
  longitude?: number | null;
};

export function ResizeTransportLeafletMap() {
  const map = useMap();

  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return undefined;
    const view = map.getContainer();
    const observer = new ResizeObserver(() => {
      if (view.clientWidth && view.clientHeight) map.invalidateSize({ pan: false });
    });
    observer.observe(view);
    return () => observer.disconnect();
  }, [map]);

  return null;
}

function MapViewport({ points }: { points: FareCoordinates[] }) {
  const map = useMap();
  const key = JSON.stringify(points);
  const previous = useRef(key);
  useEffect(() => {
    if (key === previous.current) return;
    previous.current = key;
    if (points.length === 1) map.setView(points[0], 15);
    else map.fitBounds(points, { padding: [30, 30], maxZoom: 15 });
  }, [key, map, points]);
  return null;
}

export default function TransportStopMap({
  stops,
  ordered = false,
}: {
  stops: readonly MapStop[];
  ordered?: boolean;
}) {
  const theme = useTheme();
  const tileErrorShown = useRef(false);
  const located = stops.flatMap((stop, index) => {
    const position = toFareCoordinates(stop.latitude, stop.longitude);
    return position ? [{ ...stop, position, order: index + 1 }] : [];
  });
  const points = located.map((stop) => stop.position);
  if (!points.length) return null;

  return (
    <TransportMapPreview title={ordered ? 'Assigned Stop Map' : 'Stop Location'}>
      <Box
        role="region"
        aria-label={ordered ? 'Map preview of assigned stop order' : 'Stop location map'}
        sx={{
          height: { xs: 200, sm: 240 },
          borderRadius: 1,
          overflow: 'hidden',
          isolation: 'isolate',
          bgcolor: 'background.neutral',
          [fullScreenMapLayout]: { height: 1, borderRadius: 0 },
          '& .leaflet-container': { bgcolor: 'background.neutral', fontFamily: 'inherit' },
          ...theme.applyStyles('dark', {
            '& .leaflet-tile-pane': {
              filter: 'invert(1) hue-rotate(180deg) brightness(0.85) saturate(0.75)',
            },
          }),
          '& .leaflet-tooltip.transport-stop-marker': {
            border: 0,
            bgcolor: 'transparent',
            boxShadow: 'none',
            color: 'common.white',
            fontWeight: 'fontWeightBold',
            p: 0,
          },
        }}
      >
        <MapContainer
          center={points.length === 1 ? points[0] : undefined}
          zoom={15}
          bounds={points.length > 1 ? points : undefined}
          boundsOptions={{ padding: [30, 30], maxZoom: 15 }}
          scrollWheelZoom={false}
          style={{ width: '100%', height: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            eventHandlers={{
              tileerror: () => {
                if (tileErrorShown.current) return;
                tileErrorShown.current = true;
                shikshaMitraToast.error({
                  message: 'Could not load the map. Try opening the preview again.',
                });
              },
            }}
          />
          <MapViewport points={points} />
          <ResizeTransportLeafletMap />
          {ordered && points.length === stops.length && points.length > 1 && (
            <Polyline
              positions={points}
              pathOptions={{ color: theme.palette.primary.main, dashArray: '6 6' }}
            />
          )}
          {located.map(({ id, position, order, name }) => (
            <CircleMarker
              key={id}
              center={position}
              radius={ordered ? 11 : 7}
              pathOptions={{
                color: theme.palette.common.white,
                fillColor: theme.palette.primary.dark,
                fillOpacity: 1,
                weight: 2,
              }}
            >
              {ordered ? (
                <Tooltip permanent direction="center" className="transport-stop-marker">
                  {order}
                </Tooltip>
              ) : (
                <Tooltip>{name}</Tooltip>
              )}
            </CircleMarker>
          ))}
        </MapContainer>
      </Box>
    </TransportMapPreview>
  );
}
