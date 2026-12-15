'use client';

import 'leaflet/dist/leaflet.css';

import { useRef, useState, useEffect } from 'react';
import SubmitButton from 'src/components/submit-button';
import { shikshaMitraToast } from 'src/components/toast';
import { Box, Stack, MenuItem, TextField } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';
import { Polyline, TileLayer, MapContainer, useMapEvents, CircleMarker } from 'react-leaflet';

import {
  toFareCoordinates,
  buildFareDistancePath,
  readFareDistanceRoute,
} from './fare-distance-path';

import type { FareCoordinates } from './fare-distance-path';
import type { PlanningStop, ScheduledTrip } from './route-planning-model';

const calculationFailure =
  'The map could not calculate this route. Try again or enter the distance manually.';

type Props = {
  service: 'Pickup' | 'Drop';
  stop: PlanningStop;
  stops: PlanningStop[];
  trips: ScheduledTrip[];
  onDistance: (distance: number) => void;
  onCalculationChange: (pending: boolean) => void;
  onInputsChange: () => void;
};

function SchoolPin({ onSelect }: { onSelect: (point: FareCoordinates) => void }) {
  useMapEvents({ click: ({ latlng }) => onSelect([latlng.lat, latlng.lng]) });
  return null;
}

export default function RouteFareDistanceMap({
  service,
  stop,
  stops,
  trips,
  onDistance,
  onCalculationChange,
  onInputsChange,
}: Props) {
  const [tripId, setTripId] = useState(trips.length === 1 ? trips[0].id : '');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [geometry, setGeometry] = useState<FareCoordinates[]>([]);
  const [isCalculating, setIsCalculating] = useState(false);
  const controller = useRef<AbortController>(null);
  useEffect(() => () => controller.current?.abort(), []);

  const selectedTrip = trips.find((trip) => trip.id === tripId);
  const stopLocation = toFareCoordinates(stop.latitude, stop.longitude);
  const school =
    latitude.trim() && longitude.trim()
      ? toFareCoordinates(Number(latitude), Number(longitude))
      : null;
  const showInvalidLocation = Boolean(latitude.trim() && longitude.trim() && !school);

  function clearCalculation() {
    setGeometry([]);
    onInputsChange();
  }

  async function calculate() {
    if (!school || !selectedTrip || isCalculating) return;
    const path = buildFareDistancePath(service, stop.stopId, school, selectedTrip.stops, stops);
    if (!path) {
      shikshaMitraToast.warning({
        message: 'Add map locations for the stops on this trip, or enter the distance manually.',
      });
      return;
    }

    const request = new AbortController();
    controller.current = request;
    setGeometry([]);
    setIsCalculating(true);
    onCalculationChange(true);
    try {
      const points = path.map(([lat, lng]) => `${lng},${lat}`).join(';');
      const response = await fetch(
        `https://router.project-osrm.org/route/v1/driving/${points}?overview=full&geometries=geojson`,
        { signal: AbortSignal.any([request.signal, AbortSignal.timeout(15000)]) }
      );
      const result = response.ok ? readFareDistanceRoute(await response.json()) : null;
      if (!result || result.distanceKm > 9999.99) {
        shikshaMitraToast.error({ message: calculationFailure });
        return;
      }
      if (!request.signal.aborted) {
        setGeometry(result.geometry);
        onDistance(result.distanceKm);
      }
    } catch {
      if (!request.signal.aborted) {
        shikshaMitraToast.error({ message: calculationFailure });
      }
    } finally {
      if (!request.signal.aborted) {
        setIsCalculating(false);
        onCalculationChange(false);
      }
    }
  }

  return (
    <FormSectionCard
      title="Map Distance"
      icon="mdi:map-marker-path"
      description="Select the school on the map, or enter its coordinates."
      sx={{ minWidth: 0 }}
    >
      <Stack spacing={2}>
        <TextField
          select
          size="small"
          label="Scheduled trip"
          value={tripId}
          disabled={isCalculating}
          onChange={(event) => {
            setTripId(event.target.value);
            clearCalculation();
          }}
        >
          {trips.map((trip) => (
            <MenuItem key={trip.id} value={trip.id}>
              {trip.name}
            </MenuItem>
          ))}
        </TextField>
        {stopLocation && (
          <Box sx={{ height: 240, borderRadius: 1, overflow: 'hidden', isolation: 'isolate' }}>
            <MapContainer
              center={stopLocation}
              zoom={14}
              style={{ height: '100%' }}
              scrollWheelZoom={false}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <CircleMarker center={stopLocation} radius={6} />
              {school && <CircleMarker center={school} radius={9} />}
              {geometry.length > 0 && <Polyline positions={geometry} />}
              <SchoolPin
                onSelect={([lat, lng]) => {
                  if (isCalculating) return;
                  setLatitude(lat.toFixed(6));
                  setLongitude(lng.toFixed(6));
                  clearCalculation();
                }}
              />
            </MapContainer>
          </Box>
        )}
        <Stack direction={{ xs: 'column', sm: 'row' }} gap={2}>
          <TextField
            fullWidth
            size="small"
            label="School latitude"
            value={latitude}
            disabled={isCalculating}
            error={showInvalidLocation}
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
            onChange={(event) => {
              setLatitude(event.target.value);
              clearCalculation();
            }}
          />
          <TextField
            fullWidth
            size="small"
            label="School longitude"
            value={longitude}
            disabled={isCalculating}
            error={showInvalidLocation}
            helperText={showInvalidLocation ? 'Enter valid school coordinates.' : undefined}
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
            onChange={(event) => {
              setLongitude(event.target.value);
              clearCalculation();
            }}
          />
        </Stack>
        <Box>
          <SubmitButton
            type="button"
            buttonText="Calculate distance"
            loading={isCalculating}
            disabled={!school || !selectedTrip}
            onClick={() => calculate()}
          />
        </Box>
      </Stack>
    </FormSectionCard>
  );
}
