'use client';

import type { RootState } from 'src/redux/store';
import type { IParams } from 'src/components/customizabaleTable/types';

import { LoadingButton } from '@mui/lab';
import { useState, useCallback } from 'react';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { useSelector } from 'react-redux';
import CustomDialog from 'src/components/customDialog';
import { Box, Alert, Stack } from '@mui/material';
import { FinanceLifecycleImpact } from '../components/FinanceLifecycleImpact';
import { FinanceImpactDialog } from 'src/screens/finance/components/FinanceImpactDialog';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useFinanceFormClose } from 'src/hooks/use-finance-form-close';
import { useAccountSettingPermissions } from 'src/hooks/useAccountSettingPermissions';
import { serializeFinanceTableFilters } from 'src/screens/finance/components/financeTableQuery';
import { FinanceSetupManagerHeader } from 'src/screens/finance/setup/embedding/FinanceSetupManagerHeader';
import {
  useGetIncomeCategoriesQuery,
  useDeleteIncomeCategoryMutation,
} from 'src/redux/finance/incomeCategory';

import IncomeCategoryForm from './Components/IncomeCategoryForm';
import IncomeCategoryTable from './Components/IncomeCategoryTable';
import { accountDeletionBlocker } from '../components/account-setting-lifecycle';
import { FinanceSettingAddButton } from '../components/FinanceSettingAddButton';
import { getFinanceSettingErrorMessage } from '../components/finance-setting-error';

import type { IIncomeCategory } from './Components/type';

const FinanceIncomeCategoriesScreen = () => {
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const access = useAccountSettingPermissions('IncomeCategory');
  const academicYearId = currentYear?.id;
  const canAdd = access.canAdd && Boolean(academicYearId);

  const [queryParams, setQueryParams] = useState({ page: 1, pageSize: 10, search: '' });
  const [filters, setFilters] = useState<IParams['filters']>([]);

  const handleServerPagination = useCallback((page: number, rowsPerPage: number) => {
    setQueryParams((prev) => ({ ...prev, page, pageSize: rowsPerPage }));
  }, []);

  const handleServerSearch = useCallback((search: string) => {
    setQueryParams((prev) => ({ ...prev, search, page: 1 }));
  }, []);

  // Use custom hook to fetch income categories
  const {
    currentData: incomeCategoryData,
    isLoading: incomeCategoryLoading,
    isFetching: incomeCategoryFetching,
    error: incomeCategoryError,
    refetch,
  } = useGetIncomeCategoriesQuery({
      academicYearId,
      ...queryParams,
      filters: serializeFinanceTableFilters(filters),
    }, { skip: !academicYearId || !access.canView, refetchOnMountOrArgChange: 60 });

  // DELETE mutation
  const [deleteIncomeCategory, { isLoading: isDeleting }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDeleteIncomeCategoryMutation,
    popupConfig: { error: false },
  });

  // Dialog control states
  const deleteIncomeCategoryDialog = useBoolean();
  const addIncomeCategoryDialog = useBoolean();

  // State management
  const [selectedIncomeCategory, setSelectedIncomeCategory] = useState<IIncomeCategory | null>(
    null
  );
  const [deleteError, setDeleteError] = useState('');
  const deleteBlocker = accountDeletionBlocker(selectedIncomeCategory);
  const canDeleteSelectedCategory =
    access.canDelete &&
    selectedIncomeCategory?.canDelete &&
    !selectedIncomeCategory.isSystemCategory &&
    !selectedIncomeCategory.isActive &&
    !selectedIncomeCategory.isUsedInDownstream;
  const openCreateDialog = () => {
    setSelectedIncomeCategory(null);
    addIncomeCategoryDialog.onTrue();
  };

  /**
   * Handles closing of the income category form dialog
   */
  const { handleClose, confirmation: discardConfirmation } = useFinanceFormClose(
    addIncomeCategoryDialog.value,
    () => {
      addIncomeCategoryDialog.onFalse();
      setSelectedIncomeCategory(null);
    }
  );


  return (
    <Box height="100%" display="flex" flexDirection="column">
      {discardConfirmation}
      <FinanceSetupManagerHeader
        editorOpen={addIncomeCategoryDialog.value || deleteIncomeCategoryDialog.value || isDeleting}
        description="This screen displays all the created income categories with an option to create a new income category."
        heading="Income Category"

        links={[
          { name: 'Finance', href: '/finance/dashboard' },
          { name: 'Accounts', href: '/finance/income-tracking' },
          { name: 'Settings' },
          { name: 'Income Category' },
        ]}
        action={
          <FinanceSettingAddButton disabled={!canAdd} onClick={openCreateDialog}>
            Add Income Category
          </FinanceSettingAddButton>
        }
      />

      {academicYearId ? (
        <IncomeCategoryTable
          onDelete={(data) => {
            if (!access.canDelete || data.isSystemCategory) return;
            setDeleteError('');
            setSelectedIncomeCategory(data);
            deleteIncomeCategoryDialog.onTrue();
          }}
          onEdit={(data) => {
            setSelectedIncomeCategory(data);
            addIncomeCategoryDialog.onTrue();
          }}
          emptyAction={
            canAdd && (
              <FinanceSettingAddButton onClick={openCreateDialog}>
                Add Income Category
              </FinanceSettingAddButton>
            )
          }
          data={incomeCategoryData?.items || []}
          isLoading={incomeCategoryLoading || (incomeCategoryFetching && !incomeCategoryData)}
          error={incomeCategoryError}
          onRetry={() => refetch()}
          totalCount={incomeCategoryData?.totalCount}
          onServerPagination={handleServerPagination}
          onServerSearch={handleServerSearch}
          filters={filters}
          page={queryParams.page - 1}
          rowsPerPage={queryParams.pageSize}
          onServerFilter={(next) => {
            setFilters(next);
            setQueryParams((current) => ({ ...current, page: 1 }));
          }}
        />
      ) : (
        <Alert severity="info">Select an academic year to manage income categories.</Alert>
      )}

      <CustomDialog
        titleInfo="Maintain the category name and description used to organize Finance records."
        titleInfoPlacement="right"
        open={addIncomeCategoryDialog.value}
        guardUnsavedChanges={false}
        handleClose={() => handleClose()}
        title={selectedIncomeCategory ? 'Edit Income Category' : 'Add Income Category'}

        maxWidth="sm"
      >
        {addIncomeCategoryDialog.value && (
          <IncomeCategoryForm
            open={addIncomeCategoryDialog}
            onClose={handleClose}
            editData={selectedIncomeCategory}
          />
        )}
      </CustomDialog>

      <FinanceImpactDialog
        open={deleteIncomeCategoryDialog.value}
        onClose={() => {
          if (isDeleting) return;
          setSelectedIncomeCategory(null);
          setDeleteError('');
          deleteIncomeCategoryDialog.onFalse();
        }}
        disableBackdropClick
        disableEscapeKeyDown={isDeleting}
        disableCancel={isDeleting}
        title="Delete Income Category?"
        cancelText={deleteBlocker ? 'Close' : 'Cancel'}
        content={
          <Stack spacing={2}>
            <Box>
              <strong>{selectedIncomeCategory?.name}</strong>
              {deleteBlocker ? ' cannot be deleted yet.' : ' will be permanently removed.'}
            </Box>
            <FinanceLifecycleImpact usages={selectedIncomeCategory?.usageAreas} blocker={deleteBlocker} />
            {deleteError && <Alert severity="error">{deleteError}</Alert>}
          </Stack>
        }
        action={
          deleteBlocker ? null : <LoadingButton
            type="button"
            startIcon={<Iconify icon="mdi:delete-outline" />}
            variant="contained"
            color="error"
            size="small"
            loading={isDeleting}
            disabled={isDeleting || !canDeleteSelectedCategory}
            onClick={async () => {
              if (isDeleting || !canDeleteSelectedCategory) return;
              setDeleteError('');
              try {
                await deleteIncomeCategory(selectedIncomeCategory.id).unwrap();
                deleteIncomeCategoryDialog.onFalse();
                setSelectedIncomeCategory(null);
              } catch (error) {
                const problem = parseApiProblemDetail(error);
                const fallback =
                  problem.errorCode === 'Finance:Accounts:Settings:CategoryInUse'
                    ? 'This income category is now referenced by other Finance records and cannot be deleted.'
                    : problem.errorCode === 'Finance:Accounts:Settings:ActiveRecordCannotBeDeleted'
                      ? 'Deactivate this category before deleting it.'
                      : 'Could not delete the income category. Refresh the list to check it before retrying.';
                setDeleteError(getFinanceSettingErrorMessage(error, fallback, problem));
              }
            }}
          >
            Delete
          </LoadingButton>
        }
      />
    </Box>
  );
};

export default FinanceIncomeCategoriesScreen;
