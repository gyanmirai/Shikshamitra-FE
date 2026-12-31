'use client';

import type { RootState } from 'src/redux/store';

import dynamic from 'next/dynamic';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useState, Suspense, useEffect } from 'react';
import { Box, Button, Skeleton } from '@mui/material';
import { shikshaMitraToast } from 'src/components/toast';
import { useRouter, useSearchParams } from 'next/navigation';
import { TransportStatus } from 'src/enums/trasnport-status';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { hasGrantedPermission, hasNavigationPermission } from 'src/utils/permissions';
import { useStatusRouteStopDataMutation } from 'src/redux/transport/vehicle-management/routeStopApi';
import { useGetTransportApplicationQuery } from 'src/redux/transport/vehicle-management/member-manage-api';
import {
  transportPaths,
  transportPermissions,
  transportSeatingPermissions,
} from 'src/constants/transport-menu';

import { TransportDrawer } from '../components/transport-form-drawer';
import { isReviewable, requestErrorMessage } from './request-workflow';
import TransportRequestTable from './Components/TransportRequestTable';

import type { ITransportApplicationPayload } from './type';

const TransportRequestForm = dynamic(() => import('./Components/TransportRequestForm'));
const RouteTransferDrawer = dynamic(() => import('./Components/route-transfer-drawer'));
const TransportApplicationDetail = dynamic(
  () => import('./Components/TransportApplicationDetails/TransportApplicationDetail'),
  {
    loading: () => <Skeleton variant="rounded" height={160} aria-label="Loading request details" />,
  }
);

type Screen =
  | { mode: 'new' }
  | { mode: 'review' | 'view' | 'change-stop' | 'transfer'; request: ITransportApplicationPayload };

function RequestsWorkspace({ academicYearId }: { academicYearId?: string }) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const router = useRouter();
  const params = useSearchParams();
  const linkedRequestId = params.get('requestId');
  const requestedAction = params.get('action');
  const [localScreen, setScreen] = useState<Screen | null>(null);
  const [cancelRequest, setCancelRequest] = useState<ITransportApplicationPayload | null>(null);
  const [updateStatus, { isLoading: isCancelling }] = useStatusRouteStopDataMutation();
  const canAddStop = hasGrantedPermission(permissions, transportPermissions.stopManagement);
  const canTransfer = hasGrantedPermission(permissions, transportSeatingPermissions.write);
  const canViewRequest = hasNavigationPermission(
    permissions,
    transportPermissions.applicationManagement
  );
  const linked = useGetTransportApplicationQuery(
    { applicationId: linkedRequestId ?? '', academicYearId: academicYearId ?? '' },
    { skip: !academicYearId || !linkedRequestId || !canViewRequest }
  );
  const linkedRequest = linked.isError
    ? undefined
    : (linked.currentData as ITransportApplicationPayload | undefined);
  const linkedScreen: Screen | null = linkedRequest
    ? {
        mode:
          requestedAction === 'review' && canTransfer && isReviewable(linkedRequest.status)
            ? linkedRequest.applicationType === 2
              ? 'transfer'
              : 'review'
            : 'view',
        request: linkedRequest,
      }
    : null;
  const screen = localScreen ?? linkedScreen;
  const canAttachStop =
    hasGrantedPermission(permissions, 'Transport.RouteManagement.Add') &&
    hasGrantedPermission(permissions, `${transportPermissions.routeManagement}.Publish`);

  const closeScreen = () => {
    setScreen(null);
    if (linkedRequestId) {
      const next = new URLSearchParams(params.toString());
      next.delete('requestId');
      next.delete('action');
      router.replace(`${transportPaths.applicationManagement}${next.size ? `?${next}` : ''}`, {
        scroll: false,
      });
    }
  };
  useEffect(() => {
    if (linked.isError)
      shikshaMitraToast.error({
        message: requestErrorMessage(
          linked.error,
          'Could not load the selected transport request.'
        ),
        dedupeKey: 'transport-dashboard-request',
      });
  }, [linked.error, linked.isError]);
  const confirmCancellation = async () => {
    if (!cancelRequest?.id || !academicYearId || isCancelling) return;
    try {
      await updateStatus({
        applicationId: cancelRequest.id,
        academicYearId,
        body: { status: TransportStatus.Cancelled, remarks: 'Cancelled from Transport Requests' },
      }).unwrap();
      setCancelRequest(null);
      shikshaMitraToast.success({ message: 'Transport request cancelled.' });
    } catch (error) {
      shikshaMitraToast.error({
        message: requestErrorMessage(error, 'Could not cancel the transport request.'),
      });
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 1, minHeight: 0, minWidth: 0 }}>
      <Box
        sx={{
          height: 1,
          minHeight: 0,
          flexDirection: 'column',
          display: screen?.mode === 'view' ? 'none' : 'flex',
        }}
      >
        <CustomBreadcrumbs
          heading="Transport Requests"
          description="Manage, review, and track transport requests for students and employees."
          links={[
            { name: 'Transport', href: transportPaths.dashboard },
            { name: 'Transport Requests' },
          ]}
          action={
            <Button
              size="small"
              startIcon={<Iconify icon={GlobalIcons.addIcon} />}
              variant="contained"
              disabled={!academicYearId}
              onClick={() => setScreen({ mode: 'new' })}
            >
              Transport Application
            </Button>
          }
          sx={{ px: 1 }}
        />
        {linkedRequestId && linked.isFetching && !linkedRequest && (
          <Skeleton variant="rounded" height={48} aria-label="Loading selected request" />
        )}
        <Suspense fallback={<Skeleton variant="rounded" sx={{ flex: 1, minHeight: 0 }} />}>
          <TransportRequestTable
            academicYearId={academicYearId}
            onView={(request) => setScreen({ mode: 'view', request })}
            onReview={(request) =>
              setScreen({ mode: request.applicationType === 2 ? 'transfer' : 'review', request })
            }
            onChangeStop={(request) => setScreen({ mode: 'change-stop', request })}
            onTransfer={
              canTransfer ? (request) => setScreen({ mode: 'transfer', request }) : undefined
            }
            onCancel={setCancelRequest}
          />
        </Suspense>
      </Box>
      {academicYearId && screen?.mode === 'view' && (
        <>
          <CustomBreadcrumbs
            heading="Transport Request Details"
            description="View the requested service, route, fare, and review status."
            links={[
              { name: 'Transport', href: transportPaths.dashboard },
              { name: 'Transport Requests', onClick: closeScreen },
              { name: 'Request Details' },
            ]}
            isBack
            onBack={closeScreen}
            sx={{ px: 1 }}
          />
          <TransportApplicationDetail academicYearId={academicYearId} request={screen.request} />
        </>
      )}
      {academicYearId && screen && screen.mode !== 'view' && (
        <Suspense
          fallback={
            <TransportDrawer
              title="Transport Request"
              description="Loading request form"
              wide
              onClose={closeScreen}
            >
              <Box
                sx={{ px: { xs: 2, sm: 3 }, py: 2 }}
                role="status"
                aria-label="Loading request form"
              >
                <Skeleton variant="rounded" height={104} />
              </Box>
            </TransportDrawer>
          }
        >
          {screen.mode === 'transfer' ? (
            <RouteTransferDrawer
              academicYearId={academicYearId}
              request={screen.request}
              onClose={closeScreen}
            />
          ) : (
            <TransportRequestForm
              academicYearId={academicYearId}
              request={screen.mode === 'new' ? undefined : screen.request}
              changeStop={screen.mode === 'change-stop'}
              canAddStop={canAddStop}
              canAttachStop={canAttachStop}
              canAssignSeats={hasGrantedPermission(permissions, transportSeatingPermissions.write)}
              onClose={closeScreen}
            />
          )}
        </Suspense>
      )}
      {cancelRequest && (
        <ConfirmDialog
          open
          icon="warning"
          title="Cancel Transport Request?"
          content={
            <>
              Cancel the transport request for <strong>{cancelRequest.name}</strong>?
            </>
          }
          cancelText="Keep request"
          onClose={() => setCancelRequest(null)}
          action={
            <Button
              type="button"
              variant="contained"
              color="error"
              startIcon={<Iconify icon={GlobalIcons.cancel} />}
              loading={isCancelling}
              onClick={confirmCancellation}
            >
              Cancel request
            </Button>
          }
        />
      )}
    </Box>
  );
}

export default function TransportRequests() {
  const academicYearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  return (
    <Suspense fallback={<Skeleton variant="rounded" sx={{ flex: 1, minHeight: 0 }} />}>
      <RequestsWorkspace key={academicYearId} academicYearId={academicYearId} />
    </Suspense>
  );
}
