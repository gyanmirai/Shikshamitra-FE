import type { RootState, AppDispatch } from 'src/redux/store';
import type { AnnouncementWorklistQuery } from 'src/redux/communication/announcement/schoolWiseAnnouncement';

import { useState, useCallback } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { useBoolean } from 'src/hooks/use-boolean';
import { useDispatch, useSelector } from 'react-redux';
import { useConfirmWithUndo } from 'src/hooks/useConfirmWithUndo';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import { AnnouncementStatus } from 'src/enums/communication_announcement_status_type';
import {
  useGetAnnouncementWorklistQuery,
  schoolWiseAnnouncementApi,
  useDeleteAnnouncementMutation,
  useRemoveAnnouncementMutation,
  usePublishAnnouncementMutation,
} from 'src/redux/communication/announcement/schoolWiseAnnouncement';

import type { ISchoolWiseAnnouncement } from '../type';

// ----------------------------------------------------------------------

export const useAnnouncementLogic = (
  listCriteria: Omit<AnnouncementWorklistQuery, 'academicYearId'>
) => {
  const dispatch = useDispatch<AppDispatch>();
  const { isChanges } = useSelector((state: RootState) => state.confirmPopup);
  const academicYearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const { confirmWithUndo } = useConfirmWithUndo();

  // -- State --
  const [open, setOpen] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<ISchoolWiseAnnouncement | null>(
    null
  );
  const [viewAnnouncement, setViewAnnouncement] = useState<ISchoolWiseAnnouncement | null>(null);
  const [removeAnnouncement, setRemoveAnnouncement] = useState<ISchoolWiseAnnouncement | null>(
    null
  );
  const [publishingAnnouncement, setPublishingAnnouncement] =
    useState<ISchoolWiseAnnouncement | null>(null);

  // -- Boolean Hooks --
  const viewDialog = useBoolean();
  const confirmDialog = useBoolean(); // For "Remove" reason form
  const publishModal = useBoolean();
  const deleteDialog = useBoolean();

  // -- API Queries & Mutations --
  const listQuery = academicYearId ? { ...listCriteria, academicYearId } : skipToken;
  const { hasUpcomingChanges } =
    schoolWiseAnnouncementApi.endpoints.getAnnouncementWorklist.useQueryState(listQuery, {
      selectFromResult: ({ currentData }) => ({
        hasUpcomingChanges: Boolean(
          currentData?.counts.Scheduled ||
          currentData?.counts.Delivered ||
          currentData?.hasCompletedSending
        ),
      }),
    });
  const {
    currentData: announcementData,
    data: previousAnnouncementData,
    isFetching,
    error: announcementError,
    refetch,
  } = useGetAnnouncementWorklistQuery(listQuery, {
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
    refetchOnReconnect: true,
    pollingInterval: hasUpcomingChanges && !open && !viewDialog.value ? 15_000 : 0,
    skipPollingIfUnfocused: true,
  });

  const [deleteAnnouncement, { isLoading: isDeleteLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDeleteAnnouncementMutation,
  });

  const [publishAnnouncement, { isLoading: isPublishLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: usePublishAnnouncementMutation,
  });
  const [submitRemoval] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useRemoveAnnouncementMutation,
    popupConfig: {
      success: true,
      successMessage: 'Announcement removed',
      errorMessage: 'Could not remove the announcement',
    },
  });

  // -- Handlers --

  /**
   * Memoization Justification:
   * Used to reset all dialog states. Dependencies are static dispatch/setters mostly,
   * but needed as a stable reference for `onClose` props to prevent child re-renders.
   */
  const handleCloseDialog = useCallback(
    (_e?: React.SyntheticEvent | null, isSubmit?: boolean) => {
      const resetState = () => {
        // Delay for dialog transition to finish before clearing state
        setTimeout(() => {
          setEditingAnnouncement(null);
          setOpen(false);
          deleteDialog.onFalse();
          publishModal.onFalse();
          confirmDialog.onFalse();
          setPublishingAnnouncement(null);
          setRemoveAnnouncement(null);
          dispatch(setIsChanges(false));
        }, 200);
      };

      if (isSubmit || (isChanges && window.confirm('Are you sure you want to leave this page?'))) {
        resetState();
      } else if (!isChanges) {
        resetState();
      }
    },
    [confirmDialog, deleteDialog, dispatch, isChanges, publishModal]
  );

  const handleEdit = useCallback((row: ISchoolWiseAnnouncement) => {
    setOpen(true);
    setEditingAnnouncement(row);
  }, []);

  const handleCreate = useCallback(() => {
    setOpen(true);
    setEditingAnnouncement(null);
  }, []);

  const handleDeleteClick = useCallback(
    (row: ISchoolWiseAnnouncement) => {
      deleteDialog.onTrue();
      setEditingAnnouncement(row);
    },
    [deleteDialog]
  );

  const handleRemoveClick = useCallback(
    (row: ISchoolWiseAnnouncement) => {
      confirmDialog.onTrue();
      setRemoveAnnouncement(row);
    },
    [confirmDialog]
  );

  const handleViewClick = useCallback(
    (row: ISchoolWiseAnnouncement) => {
      viewDialog.onTrue();
      setOpen(false);
      setViewAnnouncement(row);
    },
    [viewDialog]
  );

  const handlePublishClick = useCallback(
    (row: ISchoolWiseAnnouncement) => {
      publishModal.onTrue();
      setPublishingAnnouncement(row);
    },
    [publishModal]
  );

  const handleBackToDashboard = useCallback(() => {
    setOpen(false);
    setEditingAnnouncement(null);
  }, []);

  const handleViewBack = useCallback(() => {
    viewDialog.onFalse();
  }, [viewDialog]);

  // -- Action Commit Handlers --

  const removeFromWorklist = useCallback(
    (item: ISchoolWiseAnnouncement, movedToDeleted = false) =>
      schoolWiseAnnouncementApi.util.updateQueryData(
        'getAnnouncementWorklist',
        listQuery as AnnouncementWorklistQuery,
        (draft) => {
          const index = draft.items.findIndex((row) => row.id === item.id);
          if (index < 0) return;
          const status = AnnouncementStatus[draft.items[index].status];
          draft.items.splice(index, 1);
          draft.totalCount -= 1;
          draft.counts.All = Math.max(0, (draft.counts.All ?? 0) - 1);
          draft.counts[status] = Math.max(0, (draft.counts[status] ?? 0) - 1);
          if (movedToDeleted) draft.counts.Deleted = (draft.counts.Deleted ?? 0) + 1;
        }
      ),
    [listQuery]
  );

  const handleDeleteCommit = useCallback(async () => {
    if (!editingAnnouncement || !academicYearId) return;

    confirmWithUndo({
      item: editingAnnouncement,
      onOptimisticRemove: (dispatchFn) => dispatchFn(removeFromWorklist(editingAnnouncement)),
      onUndoRestore: () => refetch(),
      onCommit: () => deleteAnnouncement({ id: editingAnnouncement.id, academicYearId }),
    });
    deleteDialog.onFalse();
    setEditingAnnouncement(null);
  }, [
    academicYearId,
    confirmWithUndo,
    deleteAnnouncement,
    deleteDialog,
    editingAnnouncement,
    refetch,
    removeFromWorklist,
  ]);

  const handlePublishCommit = useCallback(async () => {
    if (!publishingAnnouncement || !academicYearId) return;

    confirmWithUndo({
      item: publishingAnnouncement,
      onOptimisticRemove: (dispatchFn) => dispatchFn(removeFromWorklist(publishingAnnouncement)),
      onUndoRestore: () => refetch(),
      onCommit: () =>
        publishAnnouncement({ id: publishingAnnouncement.id, academicYearId, publishNow: true }),
    });
    publishModal.onFalse();
    setPublishingAnnouncement(null);
  }, [
    academicYearId,
    confirmWithUndo,
    publishAnnouncement,
    publishModal,
    publishingAnnouncement,
    refetch,
    removeFromWorklist,
  ]);

  const handleRemoveCommit = useCallback(
    async (reason: string) => {
      if (!removeAnnouncement || !academicYearId) return;
      const result = await submitRemoval({ id: removeAnnouncement.id, academicYearId, reason });
      if ('error' in result) return;
      dispatch(removeFromWorklist(removeAnnouncement, true));
      handleCloseDialog(null, true);
    },
    [
      academicYearId,
      dispatch,
      handleCloseDialog,
      removeAnnouncement,
      removeFromWorklist,
      submitRemoval,
    ]
  );

  return {
    state: {
      open,
      editingAnnouncement,
      viewAnnouncement,
      removeAnnouncement,
      publishingAnnouncement,
      announcementData,
      previousAnnouncementData,
      announcementError,
      isLoading: isFetching,
      isDeleteLoading,
      isPublishLoading,
    },
    dialogs: {
      viewDialog,
      confirmDialog,
      publishModal,
      deleteDialog,
    },
    handlers: {
      handleCloseDialog,
      handleEdit,
      handleCreate,
      handleDeleteClick,
      handleRemoveClick,
      handleViewClick,
      handlePublishClick,
      handleBackToDashboard,
      handleViewBack,
      handleDeleteCommit,
      handleRemoveCommit,
      handlePublishCommit,
      refetchAnnouncements: academicYearId ? refetch : undefined,
    },
  };
};
