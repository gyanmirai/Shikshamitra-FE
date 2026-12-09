import { useAccountSettingHistoryPage } from 'src/screens/finance/settings/components/useAccountSettingHistoryPage';
import type { IColumn } from 'src/components/customizabaleTable/types';

import { LoadingButton } from '@mui/lab';
import { GlobalIcons } from 'src/utils/icons';
import React, { useMemo, useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import { FinanceLifecycleImpact } from '../../components/FinanceLifecycleImpact';
import { getFinanceSettingErrorMessage } from '../../components/finance-setting-error';
import { accountDeactivationBlocker } from '../../components/account-setting-lifecycle';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { FinanceImpactDialog } from 'src/screens/finance/components/FinanceImpactDialog';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { Alert, Box, Chip, Stack, Switch, TextField, Typography } from '@mui/material';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useAccountSettingPermissions } from 'src/hooks/useAccountSettingPermissions';
import AccountCategoryVersionDrawer from 'src/screens/finance/settings/components/AccountCategoryVersionDrawer';
import {
  useGetBankAccountVersionsQuery,
  usePatchBankAccountStatusMutation,
  useSetDefaultBankAccountMutation,
} from 'src/redux/finance/BankAccountManage/bankAccountApi';

import { BankAccountType, type IBankAccount, type IBankAccountTableProps } from './type';

const BankAccountTable: React.FC<IBankAccountTableProps> = ({
  data,
  emptyAction,
  onDelete,
  onEdit,
  onView,
  isLoading,
  error,
  onRetry,
  totalCount,
  onServerPagination,
  onServerSearch,
  searchTerm,
  filters,
  onServerFilter,
  page,
  rowsPerPage,
}) => {
  const [patchBankAccountStatus, { isLoading: isStatusLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: usePatchBankAccountStatusMutation,
  });
  const access = useAccountSettingPermissions('BankAccount');
  const [setDefaultBankAccount, { isLoading: isDefaultSaving }] = useSetDefaultBankAccountMutation();
  const [defaultTarget, setDefaultTarget] = useState<IBankAccount | null>(null);
  const [defaultError, setDefaultError] = useState('');

  const statusConfirm = useBoolean();
  const [statusData, setStatusData] = useState<null | IBankAccount>(null);
  const [deactivationReason, setDeactivationReason] = useState('');
  const [statusError, setStatusError] = useState('');
  const [historyItem, setHistoryItem] = useState<IBankAccount | null>(null);
  const historyPage = useAccountSettingHistoryPage(historyItem?.id);
  const history = useGetBankAccountVersionsQuery(historyPage.query, { skip: !historyItem || !access.canView });

  const handleOpenStatusConfirm = (row: IBankAccount) => {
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
        id: 'bankName',
        isFilter: true,
        label: 'Bank Name',
        filterType: 'string' as const,
        minWidth: 120,
        sticky: true,
        stickyPosition: 'left',
        align: 'left',
        render: (value, row) => (
          <Stack direction="row" gap={0.75} alignItems="center" flexWrap="wrap">
            <Typography variant="body2">{value}</Typography>
            {(row as IBankAccount).isDefault && (
              <Box
                component="span"
                role="img"
                aria-label="Default bank account"
                sx={{ display: 'inline-flex', color: 'warning.main' }}
              >
                <Iconify icon="mdi:star" width={18} />
              </Box>
            )}
          </Stack>
        ),
      },
      {
        id: 'branchName',
        isFilter: true,
        label: 'Branch Name',
        filterType: 'string' as const,
        minWidth: 130,
        align: 'left',
        render: (value) => <Typography variant="body2">{value}</Typography>,
      },
      {
        id: 'branchAddress',
        isFilter: true,
        label: 'Branch Address',
        filterType: 'string' as const,
        minWidth: 150,
        align: 'left',
        render: (value) => (
          <Typography
            variant="body2"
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
        id: 'accountHolderName',
        isFilter: true,
        label: 'Account Holder Name',
        filterType: 'string' as const,
        minWidth: 190,
        align: 'left',
        render: (value) => <Typography variant="body2">{value}</Typography>,
      },
      {
        id: 'accountType',
        isFilter: true,
        label: 'Type',
        filterType: 'enum' as const,
        enumOptions: [
          { label: 'Saving', value: 0 },
          { label: 'Current', value: 1 },
        ],
        align: 'left',
        minWidth: 80,
        render: (value) => (
          <Typography variant="body2">
            {value === BankAccountType.Saving ? 'Saving' : 'Current'}
          </Typography>
        ),
      },
      {
        id: 'maskedAccountNumber',
        isFilter: true,
        label: 'Account Number',
        filterType: 'string' as const,
        align: 'left',
        minWidth: 160,
        render: (value) => <Typography variant="body2">{value}</Typography>,
      },
      {
        id: 'purpose',
        isFilter: true,
        label: 'Purpose',
        filterType: 'string' as const,
        align: 'left',
        minWidth: 100,
        render: (value, row) => (
          <CustomTooltip title={value} arrow sx={{ textAlign: 'justify' }}>
            <Typography
              variant="inherit"
              noWrap
              sx={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                display: 'block',
                maxWidth: 0,
                minWidth: '100%',
              }}
            >
              {value}
            </Typography>
          </CustomTooltip>
        ),
      },
      {
        id: 'ifscCode',
        isFilter: true,
        label: 'IFSC Code',
        filterType: 'string' as const,
        minWidth: 120,
        align: 'left',
        render: (value) => <Typography variant="body2">{value}</Typography>,
      },
      {
        id: 'maskedUpiId',
        isFilter: true,
        label: 'UPI ID',
        filterType: 'string' as const,
        align: 'left',
        minWidth: 90,
        render: (value) => <Typography variant="body2">{value || '-'}</Typography>,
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
          const bank = row as IBankAccount;
          return (
            <Stack direction="row" spacing={1} alignItems="center">
              <Chip
                size="small"
                label={bank.isActive ? 'Active' : 'Inactive'}
                color={bank.isActive ? 'success' : 'default'}
                variant="soft"
              />
              <CustomTooltip
                title={bank.isDefault ? 'Set another active bank account as the default before deactivating this account.' : ''}
                arrow
              >
                <Box
                  component="span"
                  onClick={(event) => event.stopPropagation()}
                  sx={{ display: 'inline-flex' }}
                >
                  <Switch
                    slotProps={{
                      input: {
                        'aria-label': `${bank.isActive ? 'Deactivate' : 'Activate'} ${bank.bankName}`,
                      },
                    }}
                    size="small"
                    disabled={!access.canChangeStatus}
                    checked={bank.isActive}
                    onChange={() => handleOpenStatusConfirm(bank)}
                  />
                </Box>
              </CustomTooltip>
            </Stack>
          );
        },
      },
      {
        excludeFromExport: true,
        id: 'action',
        label: 'Actions',
        minWidth: 50,
        align: 'left',
        isSort: false,
        sticky: true,
        stickyPosition: 'right',
        stickyOnMobile: false,
        isFilter: false,
        render(value, row) {
          return (
            <Box onClick={(event) => event.stopPropagation()}>
              <AdaptiveThreeDotsActions
                directActionLimit={2}
                actions={[
                  {
                    id: 'edit',
                    label: 'Edit',
                    icon: GlobalIcons.edit,
                    onClick: () => {
                      onEdit(row as IBankAccount);
                    },
                    disabled: !access.canEdit,
                  },
                  {
                    id: 'delete',
                    label: 'Delete',
                    icon: GlobalIcons.delete,
                    onClick: () => {
                      onDelete(row as IBankAccount);
                    },
                    disabled: !access.canDelete,
                    tooltip: !access.canDelete
                      ? 'You do not have permission to delete this bank account.'
                      : (row as IBankAccount).canDelete
                        ? undefined
                        : (row as IBankAccount).isDefault
                          ? 'Set another active bank account as the default before deleting this account.'
                          : (row as IBankAccount).isActive
                            ? 'Deactivate this record before deleting it.'
                            : 'This record is referenced by other Finance records and cannot be deleted.',
                    color: 'error.main',
                  },
                  {
                    id: 'set-default',
                    label: 'Set as default',
                    icon: 'mdi:star-outline',
                    onClick: () => {
                      setDefaultError('');
                      setDefaultTarget(row as IBankAccount);
                    },
                    disabled: !access.canEdit || !(row as IBankAccount).isActive || (row as IBankAccount).isDefault,
                    tooltip: (row as IBankAccount).isDefault
                      ? 'This is the default bank account.'
                      : !(row as IBankAccount).isActive
                        ? 'Activate this bank account before setting it as the default.'
                        : undefined,
                  },
                  {
                    id: 'history',
                    label: 'Version history',
                    icon: 'solar:history-bold',
                    onClick: () => setHistoryItem(row as IBankAccount),
                  },
                ]}
                placement="right-top"
              />
            </Box>
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [access.canChangeStatus, access.canDelete, access.canEdit, onEdit, onDelete]
  );

  return (
    <>
      <CustomizableTable
        tableId="bank-account-data-table"
        handleRowClick={(row) => onView(row as IBankAccount)}
        getRowAction={(row) => ({
          label: 'View activity',
          onClick: () => onView(row as IBankAccount),
        })}
        tableTitle="Bank Accounts"
        searchFieldProps={{ placeholder: 'Search' }}
        noDataText="No bank accounts yet"
        emptyAction={emptyAction}
        columns={columns}
        data={data || []}
        isLoading={isLoading}
        refreshIndicator="none"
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
        searchTerm={searchTerm}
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
        title={nextStatus ? 'Activate Bank Account' : 'Deactivate Bank Account?'}
        content={
          <Stack spacing={2}>
            <Typography variant="body2">
              {nextStatus && 'Activate '}
              <Box component="span" fontWeight="bold" color="text.primary">
                {statusData?.bankName} ({statusData?.maskedAccountNumber})
              </Box>
              {nextStatus ? '?' : ' will be unavailable for new payment routing. Saved transactions will keep this account.'}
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
                await patchBankAccountStatus({
                  id: statusData.id,
                  body: {
                    isActive: nextStatus,
                    deactivationReason: nextStatus ? null : deactivationReason || null,
                    concurrencyStamp: statusData.concurrencyStamp,
                  },
                }).unwrap();
                shikshaMitraToast.success({
                  message: `Bank Account ${nextStatus ? 'activated' : 'deactivated'} successfully`,
                });
                statusConfirm.onFalse();
                setStatusData(null);
                setDeactivationReason('');
              } catch (error) {
                setStatusError(getFinanceSettingErrorMessage(error, 'Could not update this bank account. Refresh the list to check its usage and retry.'));
              }
            }}
          >
            {nextStatus ? 'Activate' : 'Deactivate'}
          </LoadingButton>
        }
      />
      <ConfirmDialog
        open={Boolean(defaultTarget)}
        icon="info"
        title="Set Default Bank Account"
        onClose={() => setDefaultTarget(null)}
        content={
          <Stack spacing={1}>
            <Typography variant="body2">
              Set <strong>{defaultTarget?.bankName} ({defaultTarget?.maskedAccountNumber})</strong> as the default for this academic year?
            </Typography>
            {defaultError && <Alert severity="error">{defaultError}</Alert>}
          </Stack>
        }
        action={
          <LoadingButton
            variant="contained"
            loading={isDefaultSaving}
            disabled={!access.canEdit}
            startIcon={<Iconify icon="mdi:check" />}
            onClick={async () => {
              if (!defaultTarget || !access.canEdit) return;
              setDefaultError('');
              try {
                await setDefaultBankAccount({
                  id: defaultTarget.id,
                  concurrencyStamp: defaultTarget.concurrencyStamp,
                }).unwrap();
                setDefaultTarget(null);
                shikshaMitraToast.success({ message: 'Default bank account updated.' });
              } catch (problem) {
                setDefaultError(parseApiProblemDetail(problem).detail);
              }
            }}
          >
            Set as default
          </LoadingButton>
        }
      />
      <AccountCategoryVersionDrawer
        open={Boolean(historyItem)}
        title={historyItem?.bankName || 'Bank account'}
        recordType="Bank account"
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

export default BankAccountTable;
