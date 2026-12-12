'use client';

import type { RootState } from 'src/redux/store';

import React, { useState } from 'react';
import { LoadingButton } from '@mui/lab';
import { useSelector } from 'react-redux';
import { Box, Button } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { useConfirmWithUndo } from 'src/hooks/useConfirmWithUndo';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import {
  useGetGroupsQuery,
  groupManagementApi,
  useDeleteGroupMutation,
} from 'src/redux/calendar/GroupManagement/groupManagementApi';

import GroupForm from './Components/GroupForm';
import GroupTable from './Components/GroupTable';
// View-only dialog component for rich read presentation of a group's data
import GroupViewDialog from './Components/GroupViewDialog';

import type { IGroup } from './Components/type';

type GroupManagementProps = {
  moduleLink: { name: string; href: string };
  groupManagementPath: string;
};

const GroupManagement = ({ moduleLink, groupManagementPath }: GroupManagementProps) => {
  const { currentYear } = useSelector((state: RootState) => state.globalState);

  const {
    data: groupData,
    isLoading: isLoadingGroups,
    isFetching: isFetchingGroups,
    refetch,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetGroupsQuery,
    params: { academicYearId: currentYear?.id, includeDetails: true },
  });

  const [deleteGroup, { isLoading: isDeleteLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDeleteGroupMutation,
  });

  const [open, setOpen] = useState(false); // controls form (add/edit) visibility
  const [editingGroup, setEditingGroup] = useState<IGroup | null>(null);
  const [viewingGroup, setViewingGroup] = useState<IGroup | null>(null); // controls view dialog
  const [selectedGroup, setSelectedGroup] = useState<IGroup | null>(null);
  const confirm_dialog = useBoolean();
  const { confirmWithUndo } = useConfirmWithUndo();

  const handleCloseForm = () => {
    setOpen(false);
    setEditingGroup(null);
  };

  const handleCloseView = () => {
    setViewingGroup(null);
  };

  return (
    <Box height="100%" display="flex" flexDirection="column">
      {viewingGroup ? (
        <CustomBreadcrumbs
          heading="Group Details"
          description="Review this group’s membership and audience settings."
          links={[
            moduleLink,
            {
              name: 'Group Management',
              href: groupManagementPath,
              onClick: handleCloseView,
            },
            { name: viewingGroup.name || 'Group Details' },
          ]}
          sx={{ px: 1 }}
          isBack
          onBack={handleCloseView}
        />
      ) : (
        <CustomBreadcrumbs
          heading="Group Management"
          description="Manage audience groups and their members."
          links={[moduleLink, { name: 'Group Management' }]}
          sx={{ px: 1 }}
          action={
            <Button
              size="small"
              startIcon={<Iconify icon={GlobalIcons.addIcon} />}
              variant="contained"
              onClick={() => setOpen(true)}
            >
              Add group
            </Button>
          }
        />
      )}

      {viewingGroup ? (
        <GroupViewDialog open={!!viewingGroup} group={viewingGroup} onClose={handleCloseView} />
      ) : (
        <GroupTable
          data={groupData?.items || []}
          isLoading={isLoadingGroups || isFetchingGroups}
          onEdit={(group) => {
            setEditingGroup(group);
            setOpen(true);
          }}
          onDelete={(row) => {
            setSelectedGroup(row as IGroup);
            confirm_dialog.onTrue();
          }}
          onView={(row) => {
            setViewingGroup(row as IGroup);
          }}
          setOpen={setOpen}
        />
      )}

      {open && (
        <GroupForm initialValues={editingGroup} isEdit={!!editingGroup} onClose={handleCloseForm} />
      )}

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
            onClick={async () => {
              confirmWithUndo({
                item: selectedGroup,
                message: `Group: ${selectedGroup?.name} deleted successfully`,
                onOptimisticRemove: (dispatchFn, setDeleteIndex) =>
                  dispatchFn(
                    groupManagementApi.util.updateQueryData(
                      'getGroups',
                      { academicYearId: currentYear?.id, includeDetails: true },
                      (draft: any) => {
                        const index = draft?.items?.findIndex(
                          (item: any) => item.id === selectedGroup?.id
                        );
                        setDeleteIndex(index);
                        if (index !== -1 && draft) {
                          draft.items.splice(index, 1);
                        }
                      }
                    )
                  ),
                onUndoRestore: (dispatchFn, index) => refetch(),
                onCommit: () => deleteGroup(selectedGroup?.id || ''),
              });
              confirm_dialog.onFalse();
              setSelectedGroup(null);
            }}
          >
            Yes
          </LoadingButton>
        }
      />
    </Box>
  );
};
export default GroupManagement;
