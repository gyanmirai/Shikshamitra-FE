import type { ComponentProps } from 'react';
import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { useState, useCallback } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Stack, Typography } from '@mui/material';
import { hasGrantedPermission } from 'src/utils/permissions';
import { FormSectionCard } from 'src/components/form-section-card';
import { transportPermissions } from 'src/constants/transport-menu';
import { PaginatedSearchSelect } from 'src/components/paginated-search-select';
import { useGetPricingModelQuery } from 'src/redux/transport/pricing-model-api';
import { useLazyGetRoutesQuery } from 'src/redux/transport/vehicle-management/route-management-api';

import { TransportFormDrawer } from './transport-form-drawer';
import { RouteSetupScreen } from '../RouteManagement/route-setup-screen';
import { getRouteStopPricing } from '../RouteManagement/route-setup-model';
import { StopEditorDrawer } from '../StopManagement/AddStopComponents/stop-editor-drawer';
import { googleStopMapsConfigured } from '../StopManagement/AddStopComponents/google-stop-maps';

export function TransportRequestStopEditor({
  googlePlaceId,
  ...props
}: Pick<
  ComponentProps<typeof StopEditorDrawer>,
  'stopName' | 'googlePlaceId' | 'manualLandmark' | 'onClose' | 'onSaved'
>) {
  return (
    <StopEditorDrawer
      {...props}
      googlePlaceId={googlePlaceId}
      googleSearch={googleStopMapsConfigured || Boolean(googlePlaceId)}
    />
  );
}

type RouteChoice = {
  id: string;
  routeName: string;
  routeCode: string;
  status?: number | string;
  publicationStatus?: 'Draft' | 'Published' | 'Legacy';
};

function routeLabel(route: RouteChoice) {
  return route.routeCode ? `${route.routeName} (${route.routeCode})` : route.routeName;
}

export function TransportRequestRouteAttachment({
  academicMediumId,
  stop,
  onClose,
  onSaved,
}: {
  academicMediumId: string;
  stop: NonNullable<ComponentProps<typeof RouteSetupScreen>['attachmentStop']>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [route, setRoute] = useState<RouteChoice | null>(null);
  const [routeId, setRouteId] = useState('');
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const academicYearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const pricingPermission = transportPermissions.settings.feeConfiguration;
  const canViewPricing = hasGrantedPermission(permissions, `${pricingPermission}.View`);
  const canEditPricing =
    canViewPricing && hasGrantedPermission(permissions, `${pricingPermission}.Add`);

  const [getRoutes] = useLazyGetRoutesQuery();
  const fetchRoutes = useCallback(
    async (search: string, pageNumber: number) => {
      const pageSize = 25;
      const result = await getRoutes(
        { academicMediumId, search, pageNumber, pageSize },
        true
      ).unwrap();
      return {
        data: result.data as RouteChoice[],
        hasMore: pageNumber * pageSize < result.totalCount,
      };
    },
    [academicMediumId, getRoutes]
  );
  const pricing = useGetPricingModelQuery(
    { academicYearId: academicYearId ?? '' },
    {
      skip: !routeId || !academicYearId || !canViewPricing,
    }
  );

  if (routeId) {
    return (
      <RouteSetupScreen
        key={routeId}
        academicMediumId={academicMediumId}
        canAddStop={hasGrantedPermission(permissions, transportPermissions.stopManagement)}
        pricing={getRouteStopPricing(pricing.currentData, canEditPricing)}
        existingId={routeId}
        attachmentStop={stop}
        onClose={onClose}
        onDraftCreated={() => {}}
        onPublished={() => {
          onSaved();
          onClose();
        }}
      />
    );
  }

  return (
    <TransportFormDrawer
      title="Attach Stop to Route"
      description="Choose a route, then update its stop order and pickup or drop schedule."
      dirty={false}
      busy={false}
      submitLabel="Open Route Setup"
      submitDisabled={!route}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        if (route) setRouteId(route.id);
      }}
    >
      <FormSectionCard title="Select Route" icon={GlobalIcons.transportRoute}>
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">
            Add {stop.stopName} to the appropriate pickup or drop schedule before approving the
            request.
          </Typography>
          <PaginatedSearchSelect<RouteChoice>
            label="Route"
            required
            fullWidth
            minChars={0}
            value={route}
            onChange={(_, next) => setRoute(next)}
            fetchOptions={fetchRoutes}
            getOptionKey={(option) => option.id}
            getOptionLabel={routeLabel}
            isOptionEqualToValue={(option, selected) => option.id === selected.id}
            getOptionDisabled={(option) =>
              option.publicationStatus !== 'Draft' &&
              (option.status === 1 || option.status === 'Inactive')
            }
            noOptionsText="No matching routes."
          />
        </Stack>
      </FormSectionCard>
    </TransportFormDrawer>
  );
}
