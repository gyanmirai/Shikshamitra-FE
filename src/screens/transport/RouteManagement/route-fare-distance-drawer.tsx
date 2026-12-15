'use client';

import * as yup from 'yup';
import dynamic from 'next/dynamic';
import { useFormik } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useRef, useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { FormSectionCard } from 'src/components/form-section-card';
import { Stack, Button, Skeleton, Typography } from '@mui/material';
import NumericFormatCustom from 'src/components/custom-numeric-format';
import {
  useGetRoutePricingDistanceQuery,
  useSaveRoutePricingDistanceMutation,
} from 'src/redux/transport/vehicle-management/route-planning-api';

import { getPlanningError } from './route-planning-model';
import { RoutePlanningDrawer } from './route-planning-drawer';

import type { PlanningStop, ScheduledTrip } from './route-planning-model';

const RouteFareDistanceMap = dynamic(() => import('./route-fare-distance-map'), {
  ssr: false,
  loading: () => <Skeleton variant="rounded" height={300} aria-label="Loading route map" />,
});

type Props = {
  academicYearId: string;
  academicMediumId: string;
  routeId: string;
  stop: PlanningStop;
  stops: PlanningStop[];
  trips: ScheduledTrip[];
  onClose: () => void;
};

const distanceSchema = yup.object({
  distanceKm: yup
    .string()
    .required('Enter the route distance.')
    .matches(/^\d{1,4}(\.\d{1,2})?$/, 'Enter a distance from 0 to 9,999.99 km.'),
});

export function RouteFareDistanceDrawer({
  academicYearId,
  academicMediumId,
  routeId,
  stop,
  stops,
  trips,
  onClose,
}: Props) {
  const [showMap, setShowMap] = useState(false);
  const [mapPending, setMapPending] = useState(false);
  const mapBaseline = useRef<{ distanceKm: string; source: 'Manual' | 'Map' }>(null);
  const target = { academicYearId, academicMediumId, routeId, stopId: stop.stopId };
  const load = useGetRoutePricingDistanceQuery(target);
  useEffect(() => {
    if (load.error) {
      shikshaMitraToast.error({
        message: getPlanningError(load.error, 'Unable to load the fare distance. Try again.'),
        dedupeKey: 'transport-load-fare-distance',
      });
    }
  }, [load.error]);
  const [save] = useSaveRoutePricingDistanceMutation();
  const stored = load.currentData;
  const loading = load.isFetching && stored === undefined;
  const matchingTrips = trips.filter(
    (trip) =>
      trip.direction === 'Pickup' &&
      !trip.needsReview &&
      trip.stops.some((item) => item.stopId === stop.stopId)
  );
  const form = useFormik({
    initialValues: {
      distanceKm: stored ? String(stored.distanceKm) : '',
      source: stored?.source ?? 'Manual',
    },
    enableReinitialize: true,
    validationSchema: distanceSchema,
    onSubmit: async (values) => {
      try {
        await save({
          target,
          body: { distanceKm: Number(values.distanceKm), source: values.source },
        }).unwrap();
        onClose();
      } catch (error) {
        shikshaMitraToast.error({
          message: getPlanningError(error, 'Unable to save the fare distance. Try again.'),
        });
      }
    },
  });

  return (
    <RoutePlanningDrawer
      title="Set Distance to School"
      description="Save the one-way route distance from this stop to school. The fare covers pickup and drop."
      dirty={form.dirty}
      busy={form.isSubmitting}
      submitDisabled={loading || load.isError || !form.dirty || mapPending}
      onClose={onClose}
      onSubmit={form.handleSubmit}
    >
      <FormSectionCard title={stop.stopName} icon={GlobalIcons.transportMap}>
        <Stack spacing={2}>
          {loading ? (
            <Skeleton variant="rounded" height={44} aria-label="Loading fare distance" />
          ) : load.isError ? (
            <Button size="small" variant="outlined" onClick={() => load.refetch()}>
              Retry loading fare distance
            </Button>
          ) : (
            <>
              <NumericFormatCustom
                fullWidth
                size="small"
                required
                name="distanceKm"
                label="One-way distance to school (km)"
                prefix=""
                thousandSeparator={false}
                roundToWholeRupees={false}
                decimalScale={2}
                value={form.values.distanceKm}
                disabled={mapPending}
                error={Boolean(form.touched.distanceKm && form.errors.distanceKm)}
                helperText={
                  (form.touched.distanceKm && form.errors.distanceKm) ||
                  (form.values.source === 'Map' ? 'Calculated from the map.' : undefined)
                }
                onBlur={form.handleBlur}
                onValueChange={({ value }, { source }) => {
                  if (source === 'event') {
                    mapBaseline.current = null;
                    form.setValues({ distanceKm: value, source: 'Manual' });
                  }
                }}
              />
              {matchingTrips.length > 0 ? (
                <Button
                  type="button"
                  size="small"
                  variant="outlined"
                  sx={{ alignSelf: 'flex-start' }}
                  startIcon={<Iconify icon={GlobalIcons.transportMap} />}
                  onClick={() => {
                    if (showMap) setMapPending(false);
                    setShowMap(!showMap);
                  }}
                >
                  {showMap ? 'Hide map' : 'Calculate from map'}
                </Button>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  Add this stop to a pickup trip to calculate the distance from the map.
                </Typography>
              )}
            </>
          )}
        </Stack>
      </FormSectionCard>
      {showMap && !loading && !load.isError && (
        <RouteFareDistanceMap
          service="Pickup"
          stop={stop}
          stops={stops}
          trips={matchingTrips}
          onCalculationChange={setMapPending}
          onDistance={(distance) => {
            mapBaseline.current ??= form.values;
            form.setValues({ distanceKm: String(distance), source: 'Map' });
          }}
          onInputsChange={() => {
            if (mapBaseline.current) form.setValues(mapBaseline.current);
            mapBaseline.current = null;
          }}
        />
      )}
    </RoutePlanningDrawer>
  );
}
