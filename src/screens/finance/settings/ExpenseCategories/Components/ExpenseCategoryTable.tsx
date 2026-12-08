import { useAccountSettingHistoryPage } from 'src/screens/finance/settings/components/useAccountSettingHistoryPage';
import type { IColumn } from 'src/components/customizabaleTable/types';

import { LoadingButton } from '@mui/lab';
import React, { useMemo, useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { shikshaMitraToast } from 'src/components/toast';
import { FinanceLifecycleImpact } from '../../components/FinanceLifecycleImpact';
import { getFinanceSettingErrorMessage } from '../../components/finance-setting-error';
import { accountDeactivationBlocker } from '../../components/account-setting-lifecycle';
import { FinanceImpactDialog } from 'src/screens/finance/components/FinanceImpactDialog';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { Alert, Box, Chip, Stack, Switch, TextField, Typography } from '@mui/material';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { useAccountSettingPermissions } from 'src/hooks/useAccountSettingPermissions';
import AccountCategoryVersionDrawer from 'src/screens/finance/settings/components/AccountCategoryVersionDrawer';
import {
  useGetExpenseCategoryVersionsQuery,
  usePatchExpenseCategoryStatusMutation,
} from 'src/redux/finance/expenseCategory';

import type { IExpenseCategory, IExpenseCategoryTableProps } from './type';

const ExpenseCategoryTable: React.FC<IExpenseCategoryTableProps> = ({
  data,
  emptyAction,
  onDelete,
  onEdit,
  isLoading,
  error,
  onRetry,
  totalCount,
  onServerPagination,
  onServerSearch,
  filters,
  onServerFilter,
  page,
  rowsPerPage,
}) => {
  const [patchExpenseCategoryStatus, { isLoading: isStatusLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: usePatchExpenseCategoryStatusMutation,
  });
  const access = useAccountSettingPermissions('ExpenseCategory');

  const statusConfirm = useBoolean();
  const [statusData, setStatusData] = useState<null | IExpenseCategory>(null);
  const [deactivationReason, setDeactivationReason] = useState('');
  const [statusError, setStatusError] = useState('');
  const [historyItem, setHistoryItem] = useState<IExpenseCategory | null>(null);
  const historyPage = useAccountSettingHistoryPage(historyItem?.id);
  const history = useGetExpenseCategoryVersionsQuery(historyPage.query, { skip: !historyItem || !access.canView });

  const handleOpenStatusConfirm = (row: IExpenseCategory) => {
    setStatusData(row);
    setDeactivationReason('');
    setStatusError('');
    statusConfirm.onTrue();
  };

  const nextStatus = statusData ? !statusData.isActive : false;
  const blocker = nextStatus ? undefined : accountDeactivationBlocker(statusData);

  const columns: IColumn[] = useMemo(
    () => [
      {
        id: 'name',
        isFilter: true,
        label: 'Name',
        filterType: 'string' as const,
        align: 'left',
        sticky: true,
        stickyPosition: 'left',
        render: (value) => (
          <Typography variant="caption" fontSize="13px">
            {value}
          </Typography>
        ),
      },
      {
        id: 'description',
        isFilter: true,
        label: 'Description',
        filterType: 'string' as const,
        align: 'left',
        render: (value) => (
          <Typography
            variant="caption"
            fontSize="13px"
            sx={{
              maxWidth: 300,
              whiteSpace: 'nowrap',
              textOverflow: 'ellipsis',
              overflow: 'hidden',
            }}
          >
            {value || '-'}
          </Typography>
        ),
      },
      {
        id: 'isActive',
        isFilter: true,
        label: 'Status',
        filterType: 'enum' as const,
        enumOptions: [
          { label: 'Active', value: 1 },
          { label: 'Inactive', value: 0 },
        ],
        minWidth: 140,
        sticky: true,
        stickyPosition: 'right',
        stickyOnMobile: false,
        render(value, row) {
          const expense = row as IExpenseCategory;
          return (
            <Stack direction="row" spacing={1} alignItems="center">
              <Chip
                size="small"
                label={expense.isActive ? 'Active' : 'Inactive'}
                color={expense.isActive ? 'success' : 'default'}
                variant="soft"
              />
              <Switch
                slotProps={{
                  input: {
                    'aria-label': `${expense.isActive ? 'Deactivate' : 'Activate'} ${expense.name}`,
                  },
                }}
                size="small"
                disabled={!access.canChangeStatus || expense.isSystemCategory}
                checked={expense.isActive || false}
                onClick={(event) => event.stopPropagation()}
                onChange={() => handleOpenStatusConfirm(expense)}
              />
            </Stack>
          );
        },
      },
      {
        excludeFromExport: true,
        id: 'action',
        label: 'Actions',
        minWidth: 60,
        align: 'left',
        isSort: false,
        sticky: true,
        stickyPosition: 'right',
        stickyOnMobile: false,
        isFilter: false,
        render(value, row) {
          return (
            <AdaptiveThreeDotsActions
              directActionLimit={3}
              actions={[
                {
                  id: 'history',
                  label: 'Version history',
                  icon: 'solar:history-bold',
                  onClick: () => setHistoryItem(row as IExpenseCategory),
                },
                {
                  id: 'edit',
                  label: 'Edit',
                  icon: 'solar:pen-bold',
                  onClick: () => {
                    onEdit(row as IExpenseCategory);
                  },
                  disabled: !access.canEdit || (row as IExpenseCategory).isSystemCategory,
                  tooltip: (row as IExpenseCategory).isSystemCategory
                    ? 'None is a built-in category and cannot be changed.'
                    : undefined,
                },
                {
                  id: 'delete',
                  label: 'Delete',
                  icon: 'solar:trash-bin-trash-bold',
                  onClick: () => {
                    onDelete(row as IExpenseCategory);
                  },
                  disabled: !access.canDelete || Boolean((row as IExpenseCategory).isSystemCategory),
                  tooltip: (row as IExpenseCategory).canDelete
                    ? undefined
                    : (row as IExpenseCategory).isSystemCategory
                      ? 'None is a built-in category and cannot be deleted.'
                      : (row as IExpenseCategory).isActive
                        ? 'Deactivate this record before deleting it.'
                        : 'This record is referenced by other Finance records and cannot be deleted.',
                  color: 'error.main',
                },
              ]}
              placement="right-top"
            />
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [access.canChangeStatus, access.canDelete, access.canEdit]
  );

  return (
    <>
      <CustomizableTable
        tableId="expense-category-data-table"
        tableTitle="Expense Categories"
        searchFieldProps={{ placeholder: 'Search' }}
        noDataText="No expense categories yet"
        emptyAction={emptyAction}
        columns={columns}
        data={data || []}
        isLoading={isLoading}
        error={error}
        onRetry={onRetry}
        serverSideFilter
        filters={filters}
        onServerFilter={onServerFilter}
        page={page}
        rowsPerPage={rowsPerPage}
        serverSidePagination
        serverSideSearch
        totalCount={totalCount}
        onServerPagination={onServerPagination}
        onServerSearch={onServerSearch}
      />
      <FinanceImpactDialog
        open={statusConfirm.value}
        icon={nextStatus ? 'info' : 'warning'}
        onClose={() => {
          statusConfirm.onFalse();
          setStatusData(null);
          setDeactivationReason('');
        }}
        cancelText={blocker ? 'Close' : 'Cancel'}
        title={nextStatus ? 'Activate Expense Category' : 'Deactivate Expense Category?'}
        content={
          <Stack spacing={2}>
            <Typography variant="body2">
              {nextStatus && 'Activate '}
              <Box component="span" fontWeight="bold" color="text.primary">
                {statusData?.name}
              </Box>
              {nextStatus ? '?' : ' will be unavailable for new expense setup. Saved transactions will keep this category.'}
            </Typography>
            {!nextStatus && (
              <FinanceLifecycleImpact
                usages={statusData?.usageAreas}
                blockingUsages={statusData?.deactivationBlockers}
                blocker={blocker}
              />
            )}
            {statusError && <Alert severity="error">{statusError}</Alert>}
            {!nextStatus && !blocker && (
              <TextField
                fullWidth
                multiline
                minRows={2}
                size="small"
                label="Deactivation reason"
                value={deactivationReason}
                onChange={(event) => setDeactivationReason(event.target.value)}
              />
            )}
          </Stack>
        }
        action={
          blocker ? null : <LoadingButton
            type="button"
            startIcon={<Iconify icon={nextStatus ? 'mdi:check-circle-outline' : 'mdi:cancel'} />}
            loading={isStatusLoading}
            disabled={!nextStatus && !deactivationReason.trim()}
            variant="contained"
            color={nextStatus ? 'primary' : 'warning'}
            size="small"
            onClick={async () => {
              if (!statusData || blocker || isStatusLoading) return;
              setStatusError('');
              try {
                await patchExpenseCategoryStatus({
                  id: statusData.id,
                  body: {
                    isActive: nextStatus,
                    deactivationReason: nextStatus ? null : deactivationReason || null,
                    concurrencyStamp: statusData.concurrencyStamp,
                  },
                }).unwrap();
                shikshaMitraToast.success({
                  message: `Expense Category ${nextStatus ? 'activated' : 'deactivated'} successfully`,
                });
                statusConfirm.onFalse();
                setStatusData(null);
                setDeactivationReason('');
              } catch (error) {
                setStatusError(getFinanceSettingErrorMessage(error, 'Could not update this expense category. Refresh the list to check its usage and retry.'));
              }
            }}
          >
            {nextStatus ? 'Activate' : 'Deactivate'}
          </LoadingButton>
        }
      />
      <AccountCategoryVersionDrawer
        key={historyItem?.id}
        open={Boolean(historyItem)}
        title={historyItem?.name || 'Expense category'}
        recordType="Expense category"
        data={history.currentData}
        page={historyPage.page}
        pageSize={historyPage.pageSize}
        onPageChange={historyPage.onPageChange}
        isLoading={history.isFetching}
        isError={history.isError}
        onRetry={() => {
          history.refetch();
        }}
        onClose={() => setHistoryItem(null)}
      />
    </>
  );
};

export default ExpenseCategoryTable;
