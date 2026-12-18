'use client';

import type { RootState } from 'src/redux/store';
import type { TabComponentType } from 'src/screens/hr/leave-request';
import type { AnnouncementWorklistQuery } from 'src/redux/communication/announcement/schoolWiseAnnouncement';

import { useSelector } from 'react-redux';
import { Box, Card } from '@mui/material';
import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { hasGrantedPermission } from 'src/utils/permissions';
import { communicationPaths } from 'src/constants/comminication-menu';
import { AnnouncementStatusOptions } from 'src/enums/communication_announcement_status_type';

import AnnouncementForm from './components/AnnouncementForm';
import AnnouncementTable from './components/announcementTable';
import { useAnnouncementLogic } from './hooks/useAnnouncementLogic';
import AnnouncementBreadcrumbs from './components/AnnouncementBreadcrumbs';
import AnnouncementActionDialogs from './components/AnnouncementActionDialogs';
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
  const canCreate = useSelector((state: RootState) =>
    hasGrantedPermission(state.auth.permissions, 'Communication.Announcements.Add')
  );
  const canDelete = useSelector((state: RootState) =>
    hasGrantedPermission(state.auth.permissions, 'Communication.Announcements.Delete')
  );
  const [criteria, setCriteria] = useState<Omit<AnnouncementWorklistQuery, 'academicYearId'>>({
    status: 'Draft',
    scope: {},
    skipCount: 0,
    maxResultCount: 10,
  });
  const { state, dialogs, handlers } = useAnnouncementLogic(criteria);
  const { handleCreate } = handlers;
  const requestedCreate = searchParams.get('create') === '1';
  useEffect(() => {
    if (!requestedCreate || !academicYearId) return;
    if (canCreate) handleCreate();
    router.replace(communicationPaths.announcements, { scroll: false });
  }, [requestedCreate, academicYearId, canCreate, handleCreate, router]);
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
        open={state.open}
        editingAnnouncement={state.editingAnnouncement}
        onBackToDashboard={handlers.handleBackToDashboard}
        onCloseDialog={handlers.handleCloseDialog}
      />

      {state.open ? (
        <Card sx={{ flex: 1, minHeight: 0 }}>
          <AnnouncementForm
            initialValues={state.editingAnnouncement}
            isEdit={!!state.editingAnnouncement}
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
          onCreate={academicYearId && canCreate ? handleCreate : undefined}
          onEdit={handlers.handleEdit}
          canDelete={canDelete}
          onDelete={handlers.handleDeleteClick}
          onRemove={handlers.handleRemoveClick}
          onView={handlers.handleViewClick}
          onPublish={handlers.handlePublishClick}
        />
      )}

      <SchoolManagementViewDetails
        open={dialogs.viewDialog.value}
        announcement={state.viewAnnouncement}
        academicYearName={academicYearName}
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
