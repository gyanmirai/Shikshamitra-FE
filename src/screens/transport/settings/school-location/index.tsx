'use client';

import type { RootState } from 'src/redux/store';
import type { SchoolPin, SchoolAddress } from 'src/redux/transport/school-location-api';

import * as yup from 'yup';
import { useState } from 'react';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { CONFIG } from 'src/config-global';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { skipToken } from '@reduxjs/toolkit/query';
import { useColorScheme } from '@mui/material/styles';
import { useRouter } from 'src/routes/hooks/use-router';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { FormSectionCard } from 'src/components/form-section-card';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { Box, Card, Alert, Stack, Button, Divider, Skeleton, Typography } from '@mui/material';
import { parseApiProblemDetail, isGenericApiProblemMessage } from 'src/utils/api-problem-details';
import { transportPaths, transportSchoolLocationPermissions } from 'src/constants/transport-menu';
import { renderUnsavedConfirmation } from 'src/components/confirm-dialog/render-unsaved-confirmation';
import {
  useGetSchoolLocationQuery,
  useSaveSchoolLocationMutation,
} from 'src/redux/transport/school-location-api';

import { SchoolLocationSearch } from './school-location-search';
import { GoogleStopMap } from '../../StopManagement/AddStopComponents/google-stop-location';
import { googleStopMapsConfigured } from '../../StopManagement/AddStopComponents/google-stop-maps';

import type { SchoolLocationSearchRequest } from './school-location-search';

type LocationFields = {
  placeId: string;
  latitude: number | null;
  longitude: number | null;
};

const schema = yup.object({
  placeId: yup.string().trim().required('School location is required.').max(512),
  latitude: yup.number().nullable().required().min(-90).max(90),
  longitude: yup.number().nullable().required().min(-180).max(180),
});

const workspaceSurface = { p: { xs: 1.5, sm: 2 }, borderRadius: 2 };
const workspaceGrid = {
  display: 'grid',
  gap: 2,
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 2fr)' },
  gridTemplateAreas: { xs: '"address" "map" "distance"', md: '"address map" "distance map"' },
  gridTemplateRows: { md: 'auto 1fr' },
  alignItems: 'start',
};

function SchoolLocationHeader({
  onBack,
  backDisabled,
}: {
  onBack: () => void;
  backDisabled?: boolean;
}) {
  return (
    <CustomBreadcrumbs
      heading="School Location"
      layout="inline"
      description="Set the school bus gate location for transport."
      links={[
        { name: 'Transport', href: transportPaths.dashboard },
        { name: 'Settings', href: transportPaths.settings.root },
        { name: 'School Location' },
      ]}
      isBack
      onBack={onBack}
      backDisabled={backDisabled}
    />
  );
}

function SchoolLocationForm({
  tenantId,
  address,
  location,
  canWrite,
}: {
  tenantId: string;
  address: SchoolAddress;
  location: SchoolPin | null;
  canWrite: boolean;
}) {
  const [save] = useSaveSchoolLocationMutation();
  const router = useRouter();
  const { mode, systemMode } = useColorScheme();
  const mapColorScheme = (mode === 'system' ? systemMode : mode) === 'dark' ? 'DARK' : 'LIGHT';
  const [loadingPlace, setLoadingPlace] = useState(false);
  const [editing, setEditing] = useState(!location);
  const canEdit = canWrite && editing;
  const [searchRequest, setSearchRequest] = useState<SchoolLocationSearchRequest>();
  const form = useFormik<LocationFields>({
    initialValues: {
      placeId: location?.placeId ?? '',
      latitude: location?.latitude ?? null,
      longitude: location?.longitude ?? null,
    },
    validationSchema: schema,
    onSubmit: async (values, helpers) => {
      const { placeId, latitude, longitude } = values;
      if (!canEdit || loadingPlace || searchRequest || latitude == null || longitude == null)
        return;
      try {
        const saved = await save({ tenantId, body: { placeId, latitude, longitude } }).unwrap();
        helpers.resetForm({ values: saved });
        setEditing(false);
        shikshaMitraToast.success({ message: 'School location saved.' });
      } catch (error) {
        const { detail } = parseApiProblemDetail(error);
        shikshaMitraToast.error({
          message: isGenericApiProblemMessage(detail)
            ? 'Could not save the school location. Try again.'
            : detail,
        });
      }
    },
  });

  const { latitude, longitude, placeId } = canEdit ? form.values : form.initialValues;
  const coordinates = latitude != null && longitude != null ? { latitude, longitude } : null;
  const addressLines = [
    address.address1,
    address.address2,
    address.address3,
    [address.city, address.state, address.postalCode, address.country].filter(Boolean).join(', '),
  ]
    .map((line) => line?.trim())
    .filter(Boolean);
  const savedAddressQuery = [address.schoolName, ...addressLines].filter(Boolean).join(', ');
  const busy = form.isSubmitting;
  const { confirmation, requestNavigation } = useUnsavedNavigation(canEdit && form.dirty, {
    push: router.push,
    blockNavigation: busy,
    renderConfirmation: (keepEditing, discard) => renderUnsavedConfirmation(keepEditing, discard),
  });

  const cancelEdit = () =>
    requestNavigation(() => {
      form.resetForm();
      setSearchRequest(undefined);
      setEditing(false);
    });

  const formContent = (
    <Card
      component="form"
      variant="outlined"
      onSubmit={form.handleSubmit}
      noValidate
      aria-busy={busy}
      sx={workspaceSurface}
    >
      {canWrite && (
        <>
          <Stack direction="row" justifyContent="flex-end" spacing={1} useFlexGap flexWrap="wrap">
            {canEdit ? (
              <>
                <Button
                  type="button"
                  color="inherit"
                  variant="outlined"
                  size="small"
                  disabled={busy || loadingPlace}
                  onClick={cancelEdit}
                  startIcon={<Iconify icon={GlobalIcons.cancel} />}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="contained"
                  size="small"
                  loading={busy}
                  disabled={
                    loadingPlace ||
                    Boolean(searchRequest) ||
                    !form.dirty ||
                    !coordinates ||
                    !placeId
                  }
                  aria-label="Save school location"
                  startIcon={<Iconify icon={GlobalIcons.submit} />}
                >
                  Save
                </Button>
              </>
            ) : (
              <Button
                type="button"
                size="small"
                variant="contained"
                startIcon={
                  <Iconify
                    icon={placeId ? GlobalIcons.unlockIcon : GlobalIcons.transportStopAddress}
                  />
                }
                onClick={() => setEditing(true)}
              >
                {placeId ? 'Unlock to edit' : 'Set school location'}
              </Button>
            )}
          </Stack>
          <Divider sx={{ my: 2 }} />
        </>
      )}

      <Box sx={workspaceGrid}>
        <FormSectionCard
          title="Saved Tenant Address"
          icon={GlobalIcons.building}
          descriptionTooltip="This address comes from the school's tenant profile."
          sx={{ gridArea: 'address' }}
        >
          <Stack spacing={0.25} sx={{ overflowWrap: 'anywhere' }}>
            <Typography variant="subtitle2">{address.schoolName}</Typography>
            <Typography variant="body2" color="text.secondary">
              {addressLines.length > 0
                ? addressLines.join(', ')
                : 'No saved address. Search for the school on the map.'}
            </Typography>
          </Stack>
          {canEdit && addressLines.length > 0 && (
            <Button
              type="button"
              size="small"
              variant="outlined"
              color="inherit"
              sx={{ alignSelf: 'flex-start' }}
              disabled={busy || loadingPlace || !googleStopMapsConfigured}
              onClick={() => setSearchRequest({ query: savedAddressQuery, immediate: true })}
            >
              Use saved address
            </Button>
          )}
        </FormSectionCard>

        <FormSectionCard
          title="School Map Location"
          icon={GlobalIcons.transportStopAddress}
          descriptionTooltip="Save the bus entrance used to measure the distance between the school and stops."
          sx={{ gridArea: 'map' }}
          action={
            canEdit || placeId ? (
              <Stack
                direction="row"
                spacing={0.5}
                alignItems="center"
                sx={{ color: 'text.secondary' }}
              >
                <Iconify
                  icon={canEdit ? GlobalIcons.unlockIcon : GlobalIcons.lockIcon}
                  width={16}
                  aria-hidden
                />
                <Typography variant="caption">{canEdit ? 'Editing' : 'Locked'}</Typography>
              </Stack>
            ) : undefined
          }
        >
          <SchoolLocationSearch
            placeId={placeId}
            request={searchRequest}
            readOnly={!canEdit}
            savedPosition={
              coordinates
                ? `${coordinates.latitude.toFixed(6)}, ${coordinates.longitude.toFixed(6)}`
                : undefined
            }
            disabled={!canEdit || busy}
            selecting={loadingPlace}
            error={form.submitCount > 0 ? form.errors.placeId : undefined}
            onSearch={setSearchRequest}
            onSelecting={setLoadingPlace}
            onSelect={(place) => {
              setSearchRequest(undefined);
              form.setValues({
                placeId: place.id,
                latitude: place.latitude,
                longitude: place.longitude,
              });
            }}
            onClear={() => form.setValues({ placeId: '', latitude: null, longitude: null })}
          />
          {coordinates && googleStopMapsConfigured ? (
            <GoogleStopMap
              key={mapColorScheme}
              coordinates={coordinates}
              pinLabel="School bus gate"
              colorScheme={mapColorScheme}
              disabled={!canEdit || busy || loadingPlace || Boolean(searchRequest)}
              onPinChange={
                canWrite
                  ? (point) => {
                      if (canEdit) form.setValues({ placeId, ...point });
                    }
                  : undefined
              }
            />
          ) : (
            <Box sx={{ p: 2, borderRadius: 1, bgcolor: 'background.neutral' }}>
              <Typography variant="body2" color="text.secondary">
                {!canEdit && !coordinates
                  ? 'No school bus gate has been saved.'
                  : googleStopMapsConfigured
                    ? 'Select a location to preview it on the map.'
                    : 'Google Maps preview is unavailable.'}
              </Typography>
            </Box>
          )}
          {canEdit && coordinates && googleStopMapsConfigured && (
            <Typography variant="caption" color="text.secondary">
              Check the pin before saving. Move it to the school bus gate if needed.
            </Typography>
          )}
        </FormSectionCard>

        <FormSectionCard
          title="Transport Distance"
          icon={GlobalIcons.transportRoute}
          sx={{ gridArea: 'distance', alignSelf: { md: 'stretch' }, display: 'flex' }}
          contentSx={{ flex: 1 }}
        >
          <Typography variant="body2" color="text.secondary">
            Distances to stops use the saved bus gate.
          </Typography>
          <Box sx={{ flex: 1, display: 'grid', placeItems: 'center' }}>
            <Box
              component="img"
              src={`${CONFIG.site.basePath}/assets/illustrations/school-bus-gate.webp`}
              alt=""
              width={720}
              height={240}
              loading="lazy"
              decoding="async"
              sx={{ display: 'block', width: 1, height: 'auto' }}
            />
          </Box>
        </FormSectionCard>
      </Box>
      {confirmation}
    </Card>
  );

  return (
    <>
      <SchoolLocationHeader
        onBack={() => requestNavigation(() => router.push(transportPaths.settings.root))}
        backDisabled={busy}
      />
      {formContent}
    </>
  );
}

export default function SchoolLocationSettings() {
  const router = useRouter();
  const tenantId = useSelector((state: RootState) => state.auth.sessionContext?.tenantId);
  const canWrite = useSelector((state: RootState) =>
    hasGrantedPermission(state.auth.permissions, transportSchoolLocationPermissions.write)
  );
  const query = useGetSchoolLocationQuery(tenantId || skipToken);
  const settings = query.currentData;

  return (
    <Stack spacing={2} sx={{ minWidth: 0 }}>
      {!(tenantId && settings) && (
        <SchoolLocationHeader onBack={() => router.push(transportPaths.settings.root)} />
      )}
      {tenantId && settings ? (
        <SchoolLocationForm key={tenantId} tenantId={tenantId} canWrite={canWrite} {...settings} />
      ) : query.isError ? (
        <Alert
          severity="error"
          action={
            <Button size="small" color="inherit" onClick={() => query.refetch()}>
              Retry
            </Button>
          }
        >
          Could not load the school location.
        </Alert>
      ) : (
        <Card
          variant="outlined"
          role="status"
          aria-label="Loading school location"
          sx={workspaceSurface}
        >
          {canWrite && (
            <>
              <Skeleton variant="rounded" width={132} height={30} sx={{ ml: 'auto' }} />
              <Divider sx={{ my: 2 }} />
            </>
          )}
          <Box sx={workspaceGrid}>
            <Skeleton variant="rounded" height={140} sx={{ gridArea: 'address' }} />
            <Skeleton variant="rounded" height={185} sx={{ gridArea: 'map' }} />
            <Skeleton variant="rounded" height={120} sx={{ gridArea: 'distance' }} />
          </Box>
        </Card>
      )}
    </Stack>
  );
}
