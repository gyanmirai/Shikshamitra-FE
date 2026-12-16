'use client';

import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useRef, Suspense, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { useRouter, useSearchParams } from 'next/navigation';
import { hasGrantedPermission } from 'src/utils/permissions';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { Box, Card, Button, Skeleton, Typography } from '@mui/material';
import { useGetPricingModelQuery } from 'src/redux/transport/pricing-model-api';
import { transportPaths, transportPermissions } from 'src/constants/transport-menu';
import { useGetRouteByIdQuery } from 'src/redux/transport/vehicle-management/route-management-api';

import RouteTable from './Components/RouteTable';
import { RouteSetupScreen } from './route-setup-screen';
import { getPlanningError } from './route-planning-model';
import { RouteSummaryDrawer } from './route-summary-drawer';
import { RouteOperationsDrawer } from './route-planning-workspace';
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
  const academicMediumId = useSelector((state: RootState) => state.globalState.currentMedium?.id);
  const academicYearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canEdit = hasGrantedPermission(permissions, 'Transport.RouteManagement.Add');
  const canEditLegacy = hasGrantedPermission(permissions, transportPermissions.routeManagement);
  const farePermission = transportPermissions.settings.feeConfiguration;
  const canEditPricing =
    hasGrantedPermission(permissions, `${farePermission}.View`) &&
    hasGrantedPermission(permissions, `${farePermission}.Add`);
  const canReviewMigration = hasGrantedPermission(
    permissions,
    'ShikshaMitra.Module.Transport.RouteManagement.MigrationReview'
  );
  const query = params.toString();
  const routeId = params.get('routeId');
  const requestedView = params.get('view');
  const oldEdit = params.get('edit');
  const requestedSetup = params.get('setup');
  const oldEditId =
    !requestedSetup && (oldEdit === 'legacy' || oldEdit === 'details') ? routeId : null;
  const setup = requestedSetup || oldEditId;
  const checkLegacyEdit = Boolean(setup && setup !== 'new' && !canEdit && canEditLegacy);
  const legacyDetail = useGetRouteByIdQuery(
    { routeId: setup, academicMediumId },
    { skip: !academicMediumId || !checkLegacyEdit }
  );
  const legacyRoute = legacyDetail.currentData;
  const setupAuthorized =
    canEdit ||
    (checkLegacyEdit &&
      Boolean(legacyRoute) &&
      (!legacyRoute?.publicationStatus || legacyRoute.publicationStatus === 'Legacy'));
  const viewingSummary = requestedView === 'summary';
  const view =
    requestedView === 'trips' || (requestedView === 'migration' && canReviewMigration)
      ? requestedView
      : 'stops';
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
  const pricingQuery = useGetPricingModelQuery(
    { academicYearId: academicYearId ?? '' },
    {
      skip:
        !academicYearId ||
        !canEditPricing ||
        !((setup && setupAuthorized) || (!setup && routeId && !viewingSummary && view === 'stops')),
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
  useEffect(() => {
    if (checkLegacyEdit && legacyDetail.error) {
      shikshaMitraToast.error({
        message: getPlanningError(
          legacyDetail.error,
          'Unable to load the existing route. Try again.'
        ),
      });
    }
  }, [checkLegacyEdit, legacyDetail.error]);

  useEffect(() => {
    if (!academicMediumId || !setup) return;
    if (oldEditId && setupAuthorized) {
      router.replace(routeSetupHref(oldEditId, query), { scroll: false });
    } else if (!setupAuthorized && (!checkLegacyEdit || legacyDetail.isError || legacyRoute)) {
      router.replace(routeListHref(query), { scroll: false });
    }
  }, [
    academicMediumId,
    setup,
    oldEditId,
    setupAuthorized,
    checkLegacyEdit,
    legacyDetail.isError,
    legacyRoute,
    router,
    query,
  ]);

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
          canEditLegacy={canEditLegacy}
          onCreate={() => router.push(routeSetupHref('new', query), { scroll: false })}
        />
      ) : (
        <Card role="status" sx={{ mt: 1, p: { xs: 2, sm: 3 } }}>
          <Typography variant="body2" color="text.secondary">
            Select an academic medium to manage routes.
          </Typography>
        </Card>
      )}
      {academicMediumId && setupAuthorized && setupKey && (
        <RouteSetupScreen
          key={`${academicMediumId}:${setupKey}`}
          academicMediumId={academicMediumId}
          canEditPlanning={canEdit}
          canAddStop={canAddStop}
          pricing={stopPricing}
          existingId={setupKey === 'new' ? undefined : setupKey}
          onClose={() => router.replace(routeListHref(query), { scroll: false })}
          onDraftCreated={(id) => {
            activeDraft.current = { routeId: id, academicMediumId };
            if (setup !== id) router.replace(routeSetupHref(id, query), { scroll: false });
          }}
          onPublished={() => router.replace(routeListHref(query), { scroll: false })}
        />
      )}
      {academicMediumId && routeId && viewingSummary && !setup && (
        <RouteSummaryDrawer
          key={`${academicMediumId}:${routeId}`}
          routeId={routeId}
          academicMediumId={academicMediumId}
          canEdit={canEdit}
          canEditLegacy={canEditLegacy}
          canManage={canEdit || canReviewMigration || canEditPricing}
          onClose={() => router.replace(routeListHref(query), { scroll: false })}
          onEdit={() => router.replace(routeSetupHref(routeId, query), { scroll: false })}
          onManage={() =>
            router.push(routeWorkspaceHref(routeId, 'stops', query), { scroll: false })
          }
        />
      )}
      {academicMediumId && routeId && !viewingSummary && !setup && (
        <RouteOperationsDrawer
          key={`${academicMediumId}:${routeId}`}
          routeId={routeId}
          academicMediumId={academicMediumId}
          academicYearId={academicYearId}
          view={view}
          canEdit={canEdit}
          canEditFareDistance={canEditFareDistance}
          stopPricing={stopPricing}
          canReviewMigration={canReviewMigration}
          onClose={() => router.replace(routeSummaryHref(routeId, query), { scroll: false })}
          onPublished={() => router.replace(routeListHref(query), { scroll: false })}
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
