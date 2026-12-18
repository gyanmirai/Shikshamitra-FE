'use client';

import type { RootState } from 'src/redux/store';

import dynamic from 'next/dynamic';
import { useSelector } from 'react-redux';
import { useState, Suspense } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Button, Skeleton } from '@mui/material';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { TransportStatus } from 'src/enums/trasnport-status';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { transportPaths, transportPermissions } from 'src/constants/transport-menu';
import { useStatusRouteStopDataMutation } from 'src/redux/transport/vehicle-management/routeStopApi';

import { requestErrorMessage } from './request-workflow';
import { TransportDrawer } from '../components/transport-form-drawer';
import TransportRequestTable from './Components/TransportRequestTable';

import type { ITransportApplicationPayload } from './type';

const TransportRequestForm = dynamic(() => import('./Components/TransportRequestForm'));
const TransportApplicationDetail = dynamic(
  () => import('./Components/TransportApplicationDetails/TransportApplicationDetail'),
  {
    loading: () => <Skeleton variant="rounded" height={160} aria-label="Loading request details" />,
  }
);

type Screen =
  | { mode: 'new' }
  | { mode: 'review' | 'view' | 'change-stop'; request: ITransportApplicationPayload };

function RequestsWorkspace({ academicYearId }: { academicYearId?: string }) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const [screen, setScreen] = useState<Screen | null>(null);
  const [cancelRequest, setCancelRequest] = useState<ITransportApplicationPayload | null>(null);
  const [updateStatus, { isLoading: isCancelling }] = useStatusRouteStopDataMutation();
  const canAddStop = hasGrantedPermission(permissions, transportPermissions.stopManagement);
  const canAttachStop =
    hasGrantedPermission(permissions, 'Transport.RouteManagement.Add') &&
    hasGrantedPermission(permissions, `${transportPermissions.routeManagement}.Publish`);

  const closeScreen = () => setScreen(null);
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
        <Suspense fallback={<Skeleton variant="rounded" sx={{ flex: 1, minHeight: 0 }} />}>
          <TransportRequestTable
            academicYearId={academicYearId}
            onView={(request) => setScreen({ mode: 'view', request })}
            onReview={(request) => setScreen({ mode: 'review', request })}
            onChangeStop={(request) => setScreen({ mode: 'change-stop', request })}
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
          <TransportRequestForm
            academicYearId={academicYearId}
            request={screen.mode === 'new' ? undefined : screen.request}
            changeStop={screen.mode === 'change-stop'}
            canAddStop={canAddStop}
            canAttachStop={canAttachStop}
            onClose={closeScreen}
          />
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
  return <RequestsWorkspace key={academicYearId} academicYearId={academicYearId} />;
}
