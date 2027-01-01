'use client';

import type { RootState } from 'src/redux/store';
import type { TabComponentType } from 'src/screens/hr/leave-request';
import type {
  AnnouncementWorklistQuery,
  AnnouncementDeliverySelection,
} from 'src/redux/communication/announcement/schoolWiseAnnouncement';

import { useSelector } from 'react-redux';
import { Box, Card } from '@mui/material';
import { useState, useEffect } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { useRouter, useSearchParams } from 'next/navigation';
import { hasGrantedPermission } from 'src/utils/permissions';
import { AnnouncementStatusOptions } from 'src/enums/communication_announcement_status_type';
import { communicationPaths, communicationPermissions } from 'src/constants/comminication-menu';
import { useGetAnnouncementByIdQuery } from 'src/redux/communication/announcement/schoolWiseAnnouncement';

import AnnouncementForm from './components/AnnouncementForm';
import AnnouncementTable from './components/announcementTable';
import { useAnnouncementLogic } from './hooks/useAnnouncementLogic';
import AnnouncementBreadcrumbs from './components/AnnouncementBreadcrumbs';
import AnnouncementActionDialogs from './components/AnnouncementActionDialogs';
import AnnouncementDeliveryDialog from './components/AnnouncementDeliveryDialog';
import SchoolManagementViewDetails from './components/SchoolWiseDetails/SchoolManagementViewDetails';

const AnnouncementWorkspace = ({
  academicYearId,
  academicYearName,
}: {
  academicYearId?: string;
  academicYearName?: string;
}) => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canAdd = hasGrantedPermission(permissions, communicationPermissions.announcementAdd);
  const canPublish = hasGrantedPermission(permissions, communicationPermissions.announcementSend);
  const canDelete = hasGrantedPermission(permissions, communicationPermissions.announcementDelete);
  const requestedStatus = searchParams.get('status');
  const [criteria, setCriteria] = useState<Omit<AnnouncementWorklistQuery, 'academicYearId'>>({
    status:
      AnnouncementStatusOptions.find(({ label }) => label === requestedStatus)?.label ??
      (canAdd ? 'Draft' : 'Delivered'),
    scope: {},
    skipCount: 0,
    maxResultCount: 10,
  });
  const { state, dialogs, handlers } = useAnnouncementLogic(criteria);
  const [deliverySelection, setDeliverySelection] = useState<AnnouncementDeliverySelection | null>(
    null
  );
  const { handleCreate } = handlers;
  const requestedCreate = searchParams.get('create') === '1';
  useEffect(() => {
    if (!requestedCreate || !academicYearId) return;
    if (canAdd) handleCreate();
    router.replace(communicationPaths.announcements, { scroll: false });
  }, [requestedCreate, academicYearId, canAdd, handleCreate, router]);
  const announcementDetail = useGetAnnouncementByIdQuery(
    dialogs.viewDialog.value && state.viewAnnouncement && academicYearId
      ? { id: state.viewAnnouncement.id, academicYearId }
      : skipToken,
    { refetchOnMountOrArgChange: true, pollingInterval: 15_000, skipPollingIfUnfocused: true }
  );
  const totalCount = state.announcementData?.totalCount;
  const { skipCount, maxResultCount } = criteria;
  useEffect(() => {
    if (totalCount === undefined || skipCount === 0 || skipCount < totalCount) return;
    const lastPage = Math.max(0, Math.ceil(totalCount / maxResultCount) - 1);
    setCriteria((current) => ({ ...current, skipCount: lastPage * maxResultCount }));
  }, [totalCount, skipCount, maxResultCount]);

  return (
    <Box sx={{ height: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
      <AnnouncementBreadcrumbs
        open={state.open && canAdd}
        editingAnnouncement={state.editingAnnouncement}
        onBackToDashboard={handlers.handleBackToDashboard}
        onCloseDialog={handlers.handleCloseDialog}
      />

      {state.open && canAdd ? (
        <Card sx={{ flex: 1, minHeight: 0 }}>
          <AnnouncementForm
            initialValues={state.editingAnnouncement}
            isEdit={!!state.editingAnnouncement}
            canPublish={canPublish}
            onClose={(result, saved) => {
              if (
                saved &&
                result &&
                AnnouncementStatusOptions.some(({ label }) => label === result.announcementStatus)
              ) {
                setCriteria((current) => ({
                  ...current,
                  status: result.announcementStatus,
                  skipCount: 0,
                }));
              }
              handlers.handleCloseDialog(null, saved);
            }}
          />
        </Card>
      ) : (
        <AnnouncementTable
          academicYearId={academicYearId}
          data={state.announcementData}
          paginationTotal={state.previousAnnouncementData?.totalCount}
          criteria={criteria}
          onCriteriaChange={(changes) => setCriteria((current) => ({ ...current, ...changes }))}
          isLoading={state.isLoading}
          error={state.announcementError}
          onRetry={handlers.refetchAnnouncements}
          onCreate={academicYearId && canAdd ? handleCreate : undefined}
          canEdit={canAdd}
          canPublish={canPublish}
          onEdit={handlers.handleEdit}
          canDelete={canDelete}
          onDelete={handlers.handleDeleteClick}
          onRemove={handlers.handleRemoveClick}
          onView={handlers.handleViewClick}
          onPublish={handlers.handlePublishClick}
          onViewDelivery={(announcement, status) => setDeliverySelection({ announcement, status })}
        />
      )}

      {deliverySelection && academicYearId && (
        <AnnouncementDeliveryDialog
          key={`${deliverySelection.announcement.id}-${deliverySelection.status}`}
          selection={deliverySelection}
          academicYearId={academicYearId}
          canPublish={canPublish}
          onClose={() => setDeliverySelection(null)}
        />
      )}
      <SchoolManagementViewDetails
        open={dialogs.viewDialog.value}
        announcement={state.viewAnnouncement}
        academicYearName={academicYearName}
        receiptSummary={announcementDetail.currentData?.announcementReceiptSummary}
        receiptsLoading={announcementDetail.isFetching && !announcementDetail.currentData}
        receiptsError={announcementDetail.isError}
        onRetryReceipts={() => announcementDetail.refetch()}
        onClose={handlers.handleViewBack}
      />
      <AnnouncementActionDialogs
        deleteDialog={dialogs.deleteDialog}
        publishModal={dialogs.publishModal}
        confirmDialog={dialogs.confirmDialog}
        editingAnnouncement={state.editingAnnouncement}
        publishingAnnouncement={state.publishingAnnouncement}
        removeAnnouncement={state.removeAnnouncement}
        isDeleteLoading={state.isDeleteLoading}
        isPublishLoading={state.isPublishLoading}
        onDeleteCommit={handlers.handleDeleteCommit}
        onRemoveCommit={handlers.handleRemoveCommit}
        onPublishCommit={handlers.handlePublishCommit}
        onCloseDeleteDialog={handlers.handleCloseDialog}
        onClosePublishDialog={handlers.handleCloseDialog}
        onCloseRemoveDialog={handlers.handleCloseDialog}
        onCloseGlobal={handlers.handleCloseDialog}
      />
    </Box>
  );
};

const Announcement = (_props: TabComponentType) => {
  const year = useSelector((state: RootState) => state.globalState.currentYear);
  return (
    <AnnouncementWorkspace key={year?.id} academicYearId={year?.id} academicYearName={year?.name} />
  );
};

export default Announcement;
