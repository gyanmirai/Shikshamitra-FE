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
import { useAcademicDiscardGuard } from 'src/screens/academic/components/useAcademicDiscardGuard';
import { AcademicSetupManagerHeader as CustomBreadcrumbs } from 'src/screens/academic/setup/embedding';
import { TimetableSettingsSummaryCards } from 'src/screens/academic/components/AcademicSummaryInsights';
import {
  useGetHomeworkTypesQuery,
  useDeleteHomeworkTypeMutation,
  useArchiveHomeworkTypeMutation,
  useRestoreHomeworkTypeMutation,
} from 'src/redux/academicAPI/HomeworkAssignmentApi/Settings/HomeworkTypesApi';

import HomeworkTypeForm from './homeworkTypeForm';
import HomeworkTypeTable from './homeworkTypeTable';

import type { IHomeworkType } from './type';

const HomeworkTypeCreation = () => {
  // Dialog control for add/Update Homework Type
  const addHomeworkTypeDialog = useBoolean();
  const insightsDrawer = useBoolean();

  // Dialog control for delete confirmation
  const deleteDialog = useBoolean();
  const archiveDialog = useBoolean();

  // Modal open/close state
  const [, setOpen] = useState(false);

  // Track unsaved changes from redux store
  const { isChanges } = useSelector((state: RootState) => state.confirmPopup);

  // Get current medium from global state
  const { currentMedium: medium } = useSelector((state: RootState) => state.globalState);

  const { permissions } = useSelector((state: RootState) => state.auth);

  // Permission checks
  const canAdd = hasGrantedPermission(
    permissions,
    `${academicPermissions.homework.settings.homeworkTypes}.Add`
  );
  const canDelete = hasGrantedPermission(
    permissions,
    `${academicPermissions.homework.settings.homeworkTypes}.Delete`
  );

  // Currently selected homework type for edit/delete
  const [selectedData, setSelectedData] = useState<IHomeworkType | null>(null);

  // Redux dispatch function
  const dispatch = useDispatch();
  const { requestNavigation, confirmation: discardConfirmation } =
    useAcademicDiscardGuard(isChanges);

  // Delete mutation hook
  const [deleteHomeworkType, { isLoading: isDeleteLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDeleteHomeworkTypeMutation,
  });
  const [archiveHomeworkType, { isLoading: isArchiveLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useArchiveHomeworkTypeMutation,
  });
  const [restoreHomeworkType, { isLoading: isRestoreLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useRestoreHomeworkTypeMutation,
  });

  /**
   * Handles closing of the add/edit dialog
   * @param _e - Event object
   * @param isSubmit - Boolean indicating if form was submitted
   */
  const handleClose = (_e: unknown, isSubmit?: boolean) => {
    const resetState = () => {
      setTimeout(() => {
        setOpen(false);
        setSelectedData(null);
        dispatch(setIsChanges(false));
      }, 200); // Adjust delay as needed
    };

    if (!isSubmit && isChanges) {
      requestNavigation(() => handleClose(null, true));
      return;
    }
    if (isSubmit) {
      addHomeworkTypeDialog.onFalse();
      resetState();
    } else if (!isChanges) {
      addHomeworkTypeDialog.onFalse();
      resetState();
    }
  };

  const {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    data: homeworkTypeData,
    isLoading,
    isFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetHomeworkTypesQuery,
    params: { academicMediumId: (medium as Medium)?.id, includeArchived: true },
    options: {
      skip: !(medium as Medium)?.id,
    },
  });

  const homeworkTypes = homeworkTypeData?.data || [];
  const totalTypes = homeworkTypes.length;
  const activeTypes = homeworkTypes.filter(
    (t: { status: number; usageCount?: number; homeworkTypeName: string }) => t.status === 0
  ).length;
  const inactiveTypes = homeworkTypes.filter(
    (t: { status: number; usageCount?: number; homeworkTypeName: string }) => t.status === 1
  ).length;

  let mostUsedType = '-';
  let maxUsage = 0;
  homeworkTypes.forEach((t: { status: number; usageCount?: number; homeworkTypeName: string }) => {
    if (t.usageCount && t.usageCount > maxUsage) {
      maxUsage = t.usageCount;
      mostUsedType = t.homeworkTypeName;
    }
  });
  const unusedTypes = homeworkTypes.filter(
    (t: { status: number; usageCount?: number; homeworkTypeName: string }) => !t.usageCount
  ).length;

  return (
    <Box height="100%" minHeight={0} display="flex" flexDirection="column">
      <CustomBreadcrumbs
        sx={{ mb: 1 }}
        heading="Homework Type"
        links={[
          { name: 'Academics', href: '/academic/dashboard' },
          { name: 'Homework & Assignment' },
          { name: 'Settings' },
          { name: 'Homework Type' },
        ]}
        description="Create and manage homework types for homework and assignments. Add, edit, or delete assignment types as needed."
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
                variant="contained"
                startIcon={<Iconify icon="mdi:plus" />}
                aria-label="Add Homework Type"
                onClick={addHomeworkTypeDialog.onTrue}
                size="small"
                sx={{ px: '32px' }}
              >
                Homework Type
              </Button>
            )}
          </Box>
        }
      />

      {discardConfirmation}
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

      <HomeworkTypeTable
        isLoading={isLoading || isFetching}
        data={homeworkTypes}
        canAdd={canAdd}
        canDelete={canDelete}
        onEdit={(data) => {
          setSelectedData(data);
          addHomeworkTypeDialog.onTrue();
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
            await restoreHomeworkType({
              academicMediumId: (medium as Medium)?.id || '',
              homeworkTypeId: data.id || '',
            }).unwrap();
            shikshaMitraToast.success({ message: 'Homework Type restored successfully' });
          } catch (error) {
            shikshaMitraToast.error({
              message: error?.data?.message || 'Failed to restore Homework Type',
            });
          }
        }}
      />

      <CustomDialog
        open={addHomeworkTypeDialog.value}
        handleClose={() => handleClose(null)}
        guardUnsavedChanges={false}
        title={selectedData ? 'Update Homework Type' : 'Add Homework Type'}
        titleInfo="Set the homework type name and its submission defaults."
      >
        <HomeworkTypeForm
          open={addHomeworkTypeDialog}
          onClose={handleClose}
          editData={selectedData}
          existingTypes={homeworkTypeData?.data ?? []}
        />
      </CustomDialog>

      <ConfirmDialog
        open={deleteDialog.value}
        disableBackdropClick
        onClose={() => {
          setSelectedData(null);
          deleteDialog.onFalse();
        }}
        title="Delete Homework Type"
        icon={<Iconify icon={GlobalIcons.delete} sx={{ color: 'error.main' }} />}
        content={
          <>
            Are you sure you want to delete Homework Type{' '}
            <strong>{selectedData?.homeworkTypeName}</strong>?
          </>
        }
        action={
          <LoadingButton
            loading={isDeleteLoading}
            variant="contained"
            size="small"
            color="error"
            startIcon={<Iconify icon={GlobalIcons.delete} />}
            onClick={async () => {
              try {
                await deleteHomeworkType({
                  academicMediumId: (medium as Medium)?.id || '',
                  homeworkTypeId: selectedData?.id || '',
                }).unwrap();
                shikshaMitraToast.success({ message: 'Homework Type deleted successfully' });
              } catch (error) {
                shikshaMitraToast.error({
                  message: error?.data?.message || 'Failed to delete Homework Type',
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
        title="Archive Homework Type"
        titleInfo="Archived homework types are unavailable for future homework."
        content={
          <>
            Archive <strong>{selectedData?.homeworkTypeName}</strong>?
          </>
        }
        loading={isArchiveLoading || isRestoreLoading}
        onConfirm={async () => {
          try {
            await archiveHomeworkType({
              academicMediumId: (medium as Medium)?.id || '',
              homeworkTypeId: selectedData?.id || '',
            }).unwrap();
            shikshaMitraToast.success({ message: 'Homework Type archived successfully' });
          } catch (error) {
            shikshaMitraToast.error({
              message: error?.data?.message || 'Failed to archive Homework Type',
            });
          }
          archiveDialog.onFalse();
          setSelectedData(null);
        }}
      />
    </Box>
  );
};

export default HomeworkTypeCreation;
