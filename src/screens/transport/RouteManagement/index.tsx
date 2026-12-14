'use client';

import type { RootState } from 'src/redux/store';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useRef, Suspense, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { shikshaMitraToast } from 'src/components/toast';
import { useRouter, useSearchParams } from 'next/navigation';
import { hasGrantedPermission } from 'src/utils/permissions';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { Box, Card, Button, Skeleton, Typography } from '@mui/material';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import { useGetPricingModelQuery } from 'src/redux/transport/pricing-model-api';
import { transportPaths, transportPermissions } from 'src/constants/transport-menu';
import { useGetRouteByIdQuery } from 'src/redux/transport/vehicle-management/route-management-api';

import RouteTable from './Components/RouteTable';
import { RouteSetupScreen } from './route-setup-screen';
import { getPlanningError } from './route-planning-model';
import NewRouteForm from './RouteFormComponent/RouteForm';
import { RouteSummaryDrawer } from './route-summary-drawer';
import { RoutePlanningWorkspace } from './route-planning-workspace';
import {
  routeListHref,
  routeSetupHref,
  routeSummaryHref,
  routeWorkspaceHref,
} from './route-planning-paths';

const rootCrumb = { name: 'Transport', href: transportPaths.dashboard };

function RoutesScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const dispatch = useDispatch();
  const academicMediumId = useSelector((state: RootState) => state.globalState.currentMedium?.id);
  const academicYearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const isChanges = useSelector((state: RootState) => state.confirmPopup.isChanges);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canEdit = hasGrantedPermission(permissions, 'Transport.RouteManagement.Add');
  const farePermission = transportPermissions.settings.feeConfiguration;
  const canEditPricing =
    hasGrantedPermission(permissions, `${farePermission}.View`) &&
    hasGrantedPermission(permissions, `${farePermission}.Add`);
  const canReviewMigration = hasGrantedPermission(
    permissions,
    'ShikshaMitra.Module.Transport.RouteManagement.MigrationReview'
  );
  const setup = params.get('setup');
  const activeDraft = useRef<{ routeId: string; academicMediumId: string } | null>(null);
  const setupKey =
    activeDraft.current?.routeId === setup &&
    activeDraft.current.academicMediumId === academicMediumId
      ? 'new'
      : setup;
  useEffect(() => {
    if (!setup) activeDraft.current = null;
  }, [setup]);
  const canAddStop = hasGrantedPermission(permissions, transportPermissions.stopManagement);
  const routeId = params.get('routeId');
  const requestedView = params.get('view');
  const pricingQuery = useGetPricingModelQuery(
    { academicYearId: academicYearId ?? '' },
    {
      skip:
        !academicYearId ||
        !canEditPricing ||
        !(setup || (routeId && (!requestedView || requestedView === 'stops'))),
    }
  );
  const pricing = pricingQuery.currentData;
  const model = pricing?.current ?? pricing?.scheduled[0];
  const stopPricing =
    canEdit && model?.model === 'StopBased' && pricing
      ? {
          feePeriod: model.feePeriod,
          start: model.effectiveFrom,
          end: pricing.academicYearEnd,
          today: pricing.today,
        }
      : undefined;
  const canEditFareDistance = canEditPricing && model?.model === 'DistanceBased';
  useEffect(() => {
    if (pricingQuery.error) {
      shikshaMitraToast.error({
        message: getPlanningError(
          pricingQuery.error,
          'Unable to load the transport pricing model.'
        ),
        dedupeKey: 'transport-route-pricing-model',
      });
    }
  }, [pricingQuery.error]);
  const query = params.toString();
  const viewingSummary = requestedView === 'summary';
  const view =
    requestedView === 'trips' || (requestedView === 'migration' && canReviewMigration)
      ? requestedView
      : 'stops';
  const legacyEditRequested = params.get('edit') === 'legacy';
  const legacyDetail = useGetRouteByIdQuery(
    { routeId, academicMediumId },
    {
      skip: !legacyEditRequested || !routeId || !academicMediumId,
    }
  );
  const legacyRoute = legacyDetail.currentData;
  const editingLegacy =
    legacyEditRequested &&
    (!legacyRoute?.publicationStatus || legacyRoute.publicationStatus === 'Legacy');

  const legacyNavigation = useUnsavedNavigation(Boolean(editingLegacy && routeId && isChanges), {
    guardContextChanges: editingLegacy,
    push: router.push,
    onNavigationApproved: () => dispatch(setIsChanges(false)),
  });
  useEffect(() => {
    if (legacyDetail.error) {
      shikshaMitraToast.error({
        message: getPlanningError(
          legacyDetail.error,
          'Unable to load the existing route. Try again.'
        ),
      });
    }
  }, [legacyDetail.error]);

  function closeLegacy(_event?: unknown, isSubmit?: boolean) {
    const close = () => {
      if (routeId) router.replace(routeWorkspaceHref(routeId, view, query), { scroll: false });
      dispatch(setIsChanges(false));
    };
    if (isSubmit) close();
    else legacyNavigation.requestNavigation(close);
  }

  function navigateLegacy(href: string) {
    legacyNavigation.requestNavigation(() => router.push(href));
  }

  if (academicMediumId && routeId && !viewingSummary && !setup) {
    if (editingLegacy) {
      return (
        <Box sx={{ height: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <CustomBreadcrumbs
            heading="Edit Existing Route"
            description="Edit the existing transport route setup."
            isBack
            onBack={() => closeLegacy()}
            links={[
              {
                ...rootCrumb,
                onClick: (event) => {
                  event.preventDefault();
                  navigateLegacy(rootCrumb.href);
                },
              },
              {
                name: 'Routes',
                href: routeListHref(query),
                onClick: (event) => {
                  event.preventDefault();
                  navigateLegacy(routeListHref(query));
                },
              },
              { name: 'Edit Existing Route' },
            ]}
          />
          <Card sx={{ flex: 1, minHeight: 0, mt: 1 }}>
            {legacyDetail.isError ? (
              <Button size="small" sx={{ m: 1 }} onClick={() => legacyDetail.refetch()}>
                Retry loading route
              </Button>
            ) : legacyRoute ? (
              <NewRouteForm
                selectedRoute={legacyRoute}
                onClose={(event, isSubmit) => closeLegacy(event, isSubmit)}
              />
            ) : (
              <Skeleton variant="rounded" height={160} />
            )}
          </Card>
          {legacyNavigation.confirmation}
        </Box>
      );
    }
    return (
      <RoutePlanningWorkspace
        key={`${academicMediumId}:${routeId}`}
        routeId={routeId}
        academicMediumId={academicMediumId}
        academicYearId={academicYearId}
        view={view}
        canEdit={canEdit}
        canEditFareDistance={canEditFareDistance}
        stopPricing={stopPricing}
        canReviewMigration={canReviewMigration}
        editDetails={params.get('edit') === 'details'}
        onEditLegacy={() => router.push(`${routeWorkspaceHref(routeId, view, query)}&edit=legacy`)}
      />
    );
  }

  return (
    <Box
      sx={{ height: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
    >
      <CustomBreadcrumbs
        heading="Routes"
        description="Create routes and manage their ordered stops and scheduled trips."
        links={[rootCrumb, { name: 'Routes' }]}
        action={
          academicMediumId &&
          canEdit && (
            <Button
              startIcon={<Iconify icon={GlobalIcons.addIcon} />}
              variant="contained"
              size="small"
              onClick={() => router.push(routeSetupHref('new', query), { scroll: false })}
            >
              Create route
            </Button>
          )
        }
      />
      {academicMediumId ? (
        <RouteTable
          key={academicMediumId}
          academicMediumId={academicMediumId}
          canEdit={canEdit}
          onCreate={() => router.push(routeSetupHref('new', query), { scroll: false })}
        />
      ) : (
        <Card role="status" sx={{ mt: 1, p: { xs: 2, sm: 3 } }}>
          <Typography variant="body2" color="text.secondary">
            Select an academic medium to manage routes.
          </Typography>
        </Card>
      )}
      {academicMediumId && canEdit && setupKey && (
        <RouteSetupScreen
          key={`${academicMediumId}:${setupKey}`}
          academicMediumId={academicMediumId}
          canAddStop={canAddStop}
          pricing={stopPricing}
          existingId={setupKey === 'new' ? undefined : setupKey}
          onClose={() => router.replace(routeListHref(query), { scroll: false })}
          onDraftCreated={(id) => {
            activeDraft.current = { routeId: id, academicMediumId };
            if (setup !== id) router.replace(routeSetupHref(id, query), { scroll: false });
          }}
          onPublished={(id) => router.replace(routeSummaryHref(id, query), { scroll: false })}
        />
      )}
      {academicMediumId && routeId && viewingSummary && !setup && (
        <RouteSummaryDrawer
          key={`${academicMediumId}:${routeId}`}
          routeId={routeId}
          academicMediumId={academicMediumId}
          canEdit={canEdit}
          canManage={canEdit || canReviewMigration || canEditPricing}
          onClose={() => router.replace(routeListHref(query), { scroll: false })}
          onResume={() => router.replace(routeSetupHref(routeId, query), { scroll: false })}
          onManage={() => router.push(routeWorkspaceHref(routeId, 'stops', query))}
        />
      )}
    </Box>
  );
}

export default function RouteManagement() {
  return (
    <Suspense fallback={<Skeleton variant="rounded" sx={{ height: 1 }} />}>
      <RoutesScreen />
    </Suspense>
  );
}
