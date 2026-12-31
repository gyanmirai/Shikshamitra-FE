'use client';

import type { Medium } from 'src/types/school';
import type { RootState } from 'src/redux/store';

import { useState } from 'react';
import { LoadingButton } from '@mui/lab';
import { Box, Button } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { useDispatch, useSelector } from 'react-redux';
import CustomDialog from 'src/components/customDialog';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { academicPermissions } from 'src/constants/academic-menu';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import { AcademicArchiveDialog } from 'src/screens/academic/components/AcademicArchiveDialog';
import { AcademicSetupManagerHeader as CustomBreadcrumbs } from 'src/screens/academic/setup/embedding';
import { TimetableSettingsSummaryCards } from 'src/screens/academic/components/AcademicSummaryInsights';
import {
  useGetAssignmentTypesQuery,
  useDeleteAssignmentTypeMutation,
  useArchiveAssignmentTypeMutation,
  useRestoreAssignmentTypeMutation,
} from 'src/redux/academicAPI/HomeworkAssignmentApi/Settings/AssignmentTypesApi';

import AssignmentTypeForm from './assignmentTypeForm';
import AssignmentTypeTable from './assignmentTypeTable';

import type { IAssignmentType } from './type';

const AssignmentTypeCreation = () => {
  // Dialog control for add/edit form
  const addAssignmentTypeDialog = useBoolean();
  const insightsDrawer = useBoolean();
  // Dialog control for delete confirmation
  const deleteDialog = useBoolean();
  const archiveDialog = useBoolean();
  // State to control modal visibility (unused)
  const [, setOpen] = useState(false);
  // Get changes status from redux store
  const { isChanges } = useSelector((state: RootState) => state.confirmPopup);

  // Get current medium from global state
  const { currentMedium } = useSelector((state: RootState) => state.globalState);

  const { permissions } = useSelector((state: RootState) => state.auth);

  // Permission checks
  const canAdd = hasGrantedPermission(
    permissions,
    `${academicPermissions.homework.settings.assignmentTypes}.Add`
  );
  const canDelete = hasGrantedPermission(
    permissions,
    `${academicPermissions.homework.settings.assignmentTypes}.Delete`
  );

  // Selected assignment type data for edit/delete operations
  const [selectedData, setSelectedData] = useState<IAssignmentType | null>(null);

  // Redux dispatch function
  const dispatch = useDispatch();

  // Delete mutation hook
  const [deleteAssignmentType, { isLoading: isDeleteLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDeleteAssignmentTypeMutation,
  });
  const [archiveAssignmentType, { isLoading: isArchiveLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useArchiveAssignmentTypeMutation,
  });
  const [restoreAssignmentType, { isLoading: isRestoreLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useRestoreAssignmentTypeMutation,
  });

  /**
   * Handles dialog close with form submission check
   * @param _e - Event object (unused)
   * @param isSubmit - Boolean indicating if form was submitted
   */
  const handleClose = (_e: unknown, isSubmit?: boolean) => {
    const resetState = () => {
      setTimeout(() => {
        setOpen(false);
        setSelectedData(null);
        dispatch(setIsChanges(false));
      }, 300); // Optional: adjust delay to match your dialog close animation
    };

    if (isSubmit || (isChanges && window.confirm('Are you sure you want to leave this page?'))) {
      addAssignmentTypeDialog.onFalse();
      resetState();
    } else if (!isChanges) {
      addAssignmentTypeDialog.onFalse();
      resetState();
    }
  };

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { data: assignmentTypeData, isLoading: isFetching } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetAssignmentTypesQuery,
    params: { academicMediumId: (currentMedium as Medium)?.id, includeArchived: true },
    options: { skip: !currentMedium?.id },
  });

  const assignmentTypes = assignmentTypeData?.data || [];
  const totalTypes = assignmentTypes.length;
  const activeTypes = assignmentTypes.filter(
    (t: { status: number; usageCount?: number; assignmentTypeName: string }) => t.status === 0
  ).length;
  const inactiveTypes = assignmentTypes.filter(
    (t: { status: number; usageCount?: number; assignmentTypeName: string }) => t.status === 1
  ).length;

  let mostUsedType = '-';
  let maxUsage = 0;
  assignmentTypes.forEach(
    (t: { status: number; usageCount?: number; assignmentTypeName: string }) => {
      if (t.usageCount && t.usageCount > maxUsage) {
        maxUsage = t.usageCount;
        mostUsedType = t.assignmentTypeName;
      }
    }
  );
  const unusedTypes = assignmentTypes.filter(
    (t: { status: number; usageCount?: number; assignmentTypeName: string }) => !t.usageCount
  ).length;

  return (
    <Box height="100%" minHeight={0} display="flex" flexDirection="column">
      <CustomBreadcrumbs
        sx={{ mb: 1 }}
        links={[
          { name: 'Academics', href: '/academic/dashboard' },
          { name: 'Homework & Assignment' },
          { name: 'Settings' },
          { name: 'Assignment Type' },
        ]}
        heading="Assignment Type"
        description="Create and manage assignment types for homework and assignments. Add, edit, or delete assignment types as needed."
        action={
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              startIcon={<Iconify icon="solar:chart-2-outline" width={18} />}
              onClick={insightsDrawer.onTrue}
            >
              View full insights
            </Button>
            {canAdd && (
              <Button
                startIcon={<Iconify icon="eva:plus-fill" />}
                aria-label="Add Assignment Type"
                variant="contained"
                onClick={addAssignmentTypeDialog.onTrue}
                size="small"
                sx={{ px: '32px' }}
              >
                Assignment Type
              </Button>
            )}
          </Box>
        }
      />

      {/* Summary Cards */}
      <TimetableSettingsSummaryCards
        open={insightsDrawer.value}
        onClose={insightsDrawer.onFalse}
        hideTrigger
        cards={[
          {
            label: 'Total Types',
            value: totalTypes,
            icon: 'solar:document-bold',
            color: 'primary',
          },
          {
            label: 'Active Types',
            value: activeTypes,
            icon: 'mdi:check-circle-outline',
            color: 'success',
          },
          {
            label: 'Inactive Types',
            value: inactiveTypes,
            icon: 'mdi:close-circle-outline',
            color: 'error',
          },
          {
            label: 'Most Used Type',
            value: mostUsedType,
            icon: 'solar:star-bold',
            color: 'warning',
          },
          { label: 'Unused Types', value: unusedTypes, icon: 'solar:ghost-bold', color: 'info' },
        ]}
      />

      <AssignmentTypeTable
        isLoading={isFetching}
        data={assignmentTypes}
        canAdd={canAdd}
        canDelete={canDelete}
        onEdit={(data) => {
          setSelectedData(data);
          addAssignmentTypeDialog.onTrue();
        }}
        onDelete={(data) => {
          setSelectedData(data);
          deleteDialog.onTrue();
        }}
        onArchive={(data) => {
          setSelectedData(data);
          archiveDialog.onTrue();
        }}
        onRestore={async (data) => {
          try {
            await restoreAssignmentType({
              academicMediumId: currentMedium.id,
              assignmentTypeId: data.id,
            }).unwrap();
            shikshaMitraToast.success({ message: 'Assignment Type restored successfully' });
          } catch (error) {
            shikshaMitraToast.error({
              message: error?.data?.message || 'Failed to restore Assignment Type',
            });
          }
        }}
      />
      {/* Add/Edit Assignment Type Dialog */}
      <CustomDialog
        open={addAssignmentTypeDialog.value}
        handleClose={() => {
          addAssignmentTypeDialog.onFalse();
          setTimeout(() => {
            setSelectedData(null);
          }, 200); // Match this delay to your dialog's transition duration
        }}
        title={selectedData ? 'Update Assignment Type' : 'Add Assignment Type'}
        titleInfo="Set the assignment type name and its submission and evaluation defaults."
      >
        <AssignmentTypeForm
          open={addAssignmentTypeDialog}
          onClose={handleClose}
          editData={selectedData}
          existingTypes={assignmentTypeData?.data ?? []}
        />
      </CustomDialog>
      {/* Delete Assignment Type Dialog */}
      <ConfirmDialog
        open={deleteDialog.value}
        disableBackdropClick
        onClose={() => {
          setSelectedData(null);
          deleteDialog.onFalse();
        }}
        title="Delete Assignment Type"
        icon={<Iconify icon={GlobalIcons.delete} sx={{ color: 'error.main' }} />}
        content={
          <>
            Are you sure you want to delete assignment type{' '}
            <strong>{selectedData?.assignmentTypeName}</strong>?
          </>
        }
        action={
          <LoadingButton
            loading={isDeleteLoading}
            variant="contained"
            color="error"
            startIcon={<Iconify icon={GlobalIcons.delete} />}
            size="small"
            onClick={async () => {
              try {
                await deleteAssignmentType({
                  academicMediumId: currentMedium.id,
                  assignmentTypeId: selectedData?.id || '',
                }).unwrap();
                shikshaMitraToast.success({ message: 'Assignment Type deleted successfully' });
              } catch (error) {
                shikshaMitraToast.error({
                  message: error?.data?.message || 'Failed to delete Assignment Type',
                });
              }
              deleteDialog.onFalse();
              setSelectedData(null);
            }}
          >
            Delete
          </LoadingButton>
        }
      />
      <AcademicArchiveDialog
        open={archiveDialog.value}
        onClose={() => {
          setSelectedData(null);
          archiveDialog.onFalse();
        }}
        title="Archive Assignment Type"
        titleInfo="Archived assignment types are unavailable for future assignments."
        content={
          <>
            Archive <strong>{selectedData?.assignmentTypeName}</strong>?
          </>
        }
        loading={isArchiveLoading || isRestoreLoading}
        onConfirm={async () => {
          try {
            await archiveAssignmentType({
              academicMediumId: currentMedium.id,
              assignmentTypeId: selectedData?.id || '',
            }).unwrap();
            shikshaMitraToast.success({ message: 'Assignment Type archived successfully' });
          } catch (error) {
            shikshaMitraToast.error({
              message: error?.data?.message || 'Failed to archive Assignment Type',
            });
          }
          archiveDialog.onFalse();
          setSelectedData(null);
        }}
      />
    </Box>
  );
};

export default AssignmentTypeCreation;
