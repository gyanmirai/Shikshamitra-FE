'use client';

import type { IParams } from 'src/components/customizabaleTable/types';
import type { RootState } from 'src/redux/store';

import { LoadingButton } from '@mui/lab';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Box } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { calendarModuleType } from 'src/redux/tagTypes';
import { useState, useEffect, useCallback } from 'react';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { useConfirmWithUndo } from 'src/hooks/useConfirmWithUndo';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { SetupGuideManagerHeader } from 'src/components/setup-flow/setup-guide-manager-header';
import { CompactHeaderHelpContext } from 'src/components/custom-tooltip/header-help-spacing';
import { CommunicationCreateButton } from 'src/screens/communication/components/CommunicationListControls';
import {
  useGetGroupsQuery,
  groupManagementApi,
  useDeleteGroupMutation,
} from 'src/redux/calendar/GroupManagement/groupManagementApi';

import GroupForm from './Components/GroupForm';
import GroupTable from './Components/GroupTable';
import GroupDetailsDrawer from './Components/GroupDetailsDrawer';

import type { IGroup } from './Components/type';

type GroupManagementProps = {
  moduleLink: { name: string; href: string };
  groupManagementPath: string;
  exportLabel?: string;
};

const DEFAULT_LIST_PAGE = { page: 0, pageSize: 10, search: '', filters: [] as IParams['filters'] };

const GroupManagement = ({ moduleLink, groupManagementPath, exportLabel }: GroupManagementProps) => {
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const academicYearId = currentYear?.id;
  const [paging, setPaging] = useState({
    academicYearId,
    ...DEFAULT_LIST_PAGE,
  });

  const firstPageParams = {
    academicYearId,
    includeDetails: true,
    maxResultCount: DEFAULT_LIST_PAGE.pageSize,
  };
  const firstPage = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetGroupsQuery,
    params: firstPageParams,
    options: { skip: !academicYearId, refetchOnMountOrArgChange: true },
    popupConfig: { error: false },
  });
  const firstPageData = firstPage.currentData;
  // Use column criteria only when the first response contains the entire group list.
  const isServerPaged = Boolean(
    firstPageData && firstPageData.totalCount > firstPageData.items.length
  );
  const { page, pageSize, search, filters } =
    isServerPaged && paging.academicYearId === academicYearId ? paging : DEFAULT_LIST_PAGE;
  const useFirstPage = page === 0 && pageSize === DEFAULT_LIST_PAGE.pageSize && !search && !filters.length;
  const selectedPageParams = {
    ...firstPageParams,
    maxResultCount: pageSize,
    skipCount: page * pageSize,
    filter: search || undefined,
    columnFilters: filters.length ? filters : undefined,
  };
  const selectedPage = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetGroupsQuery,
    params: selectedPageParams,
    options: { skip: !academicYearId || useFirstPage, refetchOnMountOrArgChange: true },
    popupConfig: { error: false },
  });
  const list = useFirstPage ? firstPage : selectedPage;
  const groupData = list.currentData;
  const totalCount = groupData?.totalCount ?? list.data?.totalCount ?? firstPageData?.totalCount;
  const lastPage = Math.max(0, Math.ceil((totalCount ?? 0) / pageSize) - 1);

  useEffect(() => {
    if (groupData && page > lastPage) {
      setPaging({ academicYearId, page: lastPage, pageSize, search, filters });
    }
  }, [academicYearId, groupData, lastPage, page, pageSize, search, filters]);

  const [deleteGroup, { isLoading: isDeleteLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDeleteGroupMutation,
  });

  const [open, setOpen] = useState(false); // controls form (add/edit) visibility
  const [editingGroup, setEditingGroup] = useState<IGroup | null>(null);
  const [viewingGroup, setViewingGroup] = useState<IGroup | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<IGroup | null>(null);
  const confirm_dialog = useBoolean();
  const { confirmWithUndo } = useConfirmWithUndo();

  const handleAddGroup = useCallback(() => setOpen(true), []);
  const handleViewGroup = useCallback((group: IGroup) => setViewingGroup(group), []);
  const handleEditGroup = useCallback((group: IGroup) => {
    setEditingGroup(group);
    setOpen(true);
  }, []);
  const openDeleteConfirmation = confirm_dialog.onTrue;
  const handleDeleteGroup = useCallback(
    (group: IGroup) => {
      if (group.canDelete === false) return;
      setSelectedGroup(group);
      openDeleteConfirmation();
    },
    [openDeleteConfirmation]
  );

  const handleCloseForm = () => {
    setOpen(false);
    setEditingGroup(null);
  };

  const handleCloseView = () => {
    setViewingGroup(null);
  };

  return (
    <Box sx={{ height: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
      <SetupGuideManagerHeader
        editorOpen={open || Boolean(viewingGroup) || confirm_dialog.value}
        heading="Group Management"
        description="Manage audience groups and their members."
        links={[moduleLink, { name: 'Group Management', href: groupManagementPath }]}
        action={
          academicYearId && <CommunicationCreateButton label="Group" onClick={handleAddGroup} />
        }
        sx={{ px: 1, flexShrink: 0 }}
      />
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, gap: 1 }}>
        <GroupTable
          key={`${academicYearId}:${isServerPaged}`}
          data={groupData?.items || []}
          isLoading={list.isFetching && !groupData}
          isRefreshing={list.isFetching && Boolean(groupData)}
          error={list.error}
          onRetry={academicYearId ? list.refetch : undefined}
          onEdit={handleEditGroup}
          onDelete={handleDeleteGroup}
          onView={handleViewGroup}
          onAdd={academicYearId ? handleAddGroup : undefined}
          exportLabel={exportLabel}
          serverPagination={
            isServerPaged
              ? {
                  page: Math.min(page, lastPage),
                  rowsPerPage: pageSize,
                  totalCount,
                  defaultSearchTerm: search,
                  filters,
                  onServerFilter: (next) =>
                    setPaging({ academicYearId, page: 0, pageSize, search, filters: next }),
                  onServerPagination: (nextPage, nextPageSize) =>
                    setPaging({
                      academicYearId,
                      page: nextPage - 1,
                      pageSize: nextPageSize,
                      search,
                      filters,
                    }),
                  onServerSearch: (term) => {
                    const nextSearch = term.trim();
                    if (nextSearch !== search) {
                      setPaging({
                        academicYearId,
                        page: 0,
                        pageSize,
                        search: nextSearch,
                        filters,
                      });
                    }
                  },
                }
              : undefined
          }
        />
      </Box>

      <CompactHeaderHelpContext.Provider value>
        {viewingGroup && (
          <GroupDetailsDrawer key={viewingGroup.id} group={viewingGroup} onClose={handleCloseView} />
        )}

        {open && (
          <GroupForm initialValues={editingGroup} isEdit={!!editingGroup} onClose={handleCloseForm} />
        )}
      </CompactHeaderHelpContext.Provider>

      <ConfirmDialog
        open={confirm_dialog.value}
        onClose={() => {
          setSelectedGroup(null);
          confirm_dialog.onFalse();
        }}
        title="Delete"
        content={
          <>
            Are you sure you want to delete <strong>&apos;{selectedGroup?.name}&apos;</strong>{' '}
            Group?
          </>
        }
        action={
          <LoadingButton
            loading={isDeleteLoading}
            variant="contained"
            color="error"
            size="small"
            startIcon={<Iconify icon={GlobalIcons.delete} />}
            onClick={() => {
              if (!selectedGroup || selectedGroup.canDelete === false) return;
              confirmWithUndo({
                item: selectedGroup,
                message: `${selectedGroup.name} will be deleted`,
                onOptimisticRemove: (dispatchFn, setDeleteIndex) =>
                  dispatchFn(
                    groupManagementApi.util.updateQueryData(
                      'getGroups',
                      useFirstPage ? firstPageParams : selectedPageParams,
                      (draft) => {
                        const index = draft.items.findIndex(
                          (item: IGroup) => item.id === selectedGroup.id
                        );
                        setDeleteIndex(index);
                        if (index >= 0) {
                          draft.items.splice(index, 1);
                          draft.totalCount -= 1;
                        }
                      }
                    )
                  ),
                onUndoRestore: (dispatchFn) =>
                  dispatchFn(groupManagementApi.util.invalidateTags([calendarModuleType.groups])),
                onCommit: () => deleteGroup(selectedGroup.id).unwrap(),
              });
              confirm_dialog.onFalse();
              setSelectedGroup(null);
            }}
          >
            Delete
          </LoadingButton>
        }
      />
    </Box>
  );
};
export default GroupManagement;
