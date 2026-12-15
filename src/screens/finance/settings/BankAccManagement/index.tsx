'use client';

import type { RootState } from 'src/redux/store';
import type { IParams } from 'src/components/customizabaleTable/types';

import { useSearchParams } from 'next/navigation';
import { Box, Alert, Button } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { useSelector } from 'react-redux';
import CustomDialog from 'src/components/customDialog';
import { FinanceSettingDeleteDialog } from 'src/screens/finance/settings/components/FinanceSettingDeleteDialog';
import { useFinanceFormClose } from 'src/hooks/use-finance-form-close';
import React, { lazy, Suspense, useRef, useState, useEffect, useCallback } from 'react';
import { useAccountSettingPermissions } from 'src/hooks/useAccountSettingPermissions';
import { serializeFinanceTableFilters } from 'src/screens/finance/components/financeTableQuery';
import { FinanceSetupManagerHeader } from 'src/screens/finance/setup/embedding/FinanceSetupManagerHeader';
import {
  useGetBankAccountQuery,
  useDeleteBankAccountMutation,
  useLazyGetBankAccountByIdQuery,
} from 'src/redux/finance/BankAccountManage/bankAccountApi';

import BankAccountForm from './Components/BankManageForm';
import BankAccountTable from './Components/BankAccountTable';
import { accountDeletionBlocker } from '../components/account-setting-lifecycle';
import { FinanceSettingAddButton } from '../components/FinanceSettingAddButton';
import { BankActivityDrawerShell, BankActivityDrawerLoading } from './Components/BankActivityDrawerShell';

import type { IBankAccount } from './Components/type';

const BankAccountActivityContent = lazy(() => import('./Components/BankAccountActivityContent'));

function replaceActivitySelection(bankId?: string) {
  const url = new URL(window.location.href);
  if (bankId) url.searchParams.set('bankActivity', bankId);
  else url.searchParams.delete('bankActivity');
  // Let the App Router update useSearchParams and copy its internal history state.
  window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
}

const BankAccountManagement: React.FC = () => {
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const access = useAccountSettingPermissions('BankAccount');
  const canAdd = access.canAdd && Boolean(currentYear?.id);
  const searchParams = useSearchParams();
  const [activityBank, setActivityBank] = useState<IBankAccount | null>(null);
  const openActivity = useCallback((bank: IBankAccount) => {
    if (!access.canView) return;
    replaceActivitySelection(bank.id);
    setActivityBank(bank);
  }, [access.canView]);
  const activityId = searchParams.get('bankActivity') || '';
  const previousYear = useRef(currentYear?.id);
  const [activitySelectionError, setActivitySelectionError] = useState<'unavailable' | 'failed' | null>(null);
  const [activitySelectionAttempt, setActivitySelectionAttempt] = useState(0);

  const [queryParams, setQueryParams] = useState(() => ({
    page: Math.max(1, Number(searchParams.get('bankListPage')) || 1),
    pageSize: [10, 25, 50, 100].includes(Number(searchParams.get('bankListPageSize')))
      ? Number(searchParams.get('bankListPageSize'))
      : 10,
    search: searchParams.get('bankListSearch') || '',
  }));
  const [filters, setFilters] = useState<IParams['filters']>(() => {
    try {
      const saved = JSON.parse(searchParams.get('bankListFilters') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (!activityBank) return;
    const url = new URL(window.location.href);
    url.searchParams.set('bankListPage', String(queryParams.page));
    url.searchParams.set('bankListPageSize', String(queryParams.pageSize));
    url.searchParams.set('bankListSearch', queryParams.search);
    url.searchParams.set('bankListFilters', JSON.stringify(filters));
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }, [activityBank, queryParams, filters]);

  const handleServerPagination = useCallback((page: number, rowsPerPage: number) => {
    setQueryParams((prev) => ({ ...prev, page, pageSize: rowsPerPage }));
  }, []);

  const handleServerSearch = useCallback((search: string) => {
    setQueryParams((prev) => prev.search === search ? prev : ({ ...prev, search, page: 1 }));
  }, []);

  // Get bank accounts data
  const {
    currentData: bankAccountData,
    isLoading: bankAccountsLoading,
    isFetching: bankAccountFetching,
    error: bankAccountError,
    refetch,
  } = useGetBankAccountQuery(
    {
      academicYearId: currentYear?.id,
      ...queryParams,
      filters: serializeFinanceTableFilters(filters),
    },
    { skip: !currentYear?.id || !access.canView, refetchOnMountOrArgChange: 60 }
  );

  // DELETE mutation
  const [deleteBankAccount] = useDeleteBankAccountMutation();
  const [getBankAccountDetail] = useLazyGetBankAccountByIdQuery();
  const selectedListBank = bankAccountData?.items?.find((item: IBankAccount) => item.id === activityId);

  useEffect(() => {
    let cancelled = false;
    setActivitySelectionError(null);
    if (!activityId || !currentYear?.id || !access.canView || (previousYear.current && previousYear.current !== currentYear.id)) {
      setActivityBank(null);
      return undefined;
    }
    if (selectedListBank) {
      setActivityBank(selectedListBank);
      return undefined;
    }
    setActivityBank(null);
    getBankAccountDetail(activityId, activitySelectionAttempt === 0).unwrap().then((detail) => {
      if (cancelled) return;
      if (detail.academicYearId !== currentYear.id) {
        setActivitySelectionError('unavailable');
        return;
      }
      setActivityBank(detail);
    }).catch(() => {
      if (!cancelled) setActivitySelectionError('failed');
    });
    return () => { cancelled = true; };
  }, [activityId, currentYear?.id, access.canView, selectedListBank, getBankAccountDetail, activitySelectionAttempt]);

  useEffect(() => {
    if (previousYear.current !== currentYear?.id) {
      const hadYear = Boolean(previousYear.current);
      previousYear.current = currentYear?.id;
      if (!hadYear) return;
      setActivityBank(null);
      if (new URLSearchParams(window.location.search).has('bankActivity'))
        replaceActivitySelection();
    }
  }, [currentYear?.id]);

  const closeActivity = () => {
    replaceActivitySelection();
    setActivityBank(null);
    setActivitySelectionError(null);
  };
  const drawerBank =
    activityBank && (!activityId || activityBank.id === activityId) ? activityBank : selectedListBank;
  const canOpenActivity =
    access.canView && currentYear?.id && previousYear.current === currentYear.id;

  // Dialog control states
  const deleteBankAccountDialog = useBoolean();
  const addBankAccountDialog = useBoolean();

  // Global state for tracking unsaved changes

  // State to store currently selected bank account for edit/delete operations
  const [selectedBankAccount, setSelectedBankAccount] = useState<IBankAccount | null>(null);
  const openCreateDialog = () => {
    setSelectedBankAccount(null);
    addBankAccountDialog.onTrue();
  };

  /**
   * Handles closing of add/edit bank account dialog
   * @param _e - Event object
   * @param isSubmit - Boolean indicating if form was submitted
   */
  const { handleClose, confirmation: discardConfirmation } = useFinanceFormClose(
    addBankAccountDialog.value,
    () => {
      addBankAccountDialog.onFalse();
      setSelectedBankAccount(null);
    }
  );

  return (
    <Box height="100%" minHeight={0} display="flex" flexDirection="column">
      {discardConfirmation}
      <FinanceSetupManagerHeader
        editorOpen={addBankAccountDialog.value || deleteBankAccountDialog.value}
        description="Manage bank accounts used by the school. Add, edit or delete bank account details and link payment methods or branches."
        heading="Bank Accounts"

        links={[
          { name: 'Finance', href: '/finance/dashboard' },
          { name: 'Accounts', href: '/finance/reconciliation' },
          { name: 'Settings' },
          { name: 'Bank Accounts' },
        ]}
        action={
          <FinanceSettingAddButton disabled={!canAdd} onClick={openCreateDialog}>
            Add Bank Account
          </FinanceSettingAddButton>
        }
        sx={{ px: 1 }}
      />

      {!currentYear?.id ? (
        <Alert severity="info">Select an academic year to load bank accounts.</Alert>
      ) : (
        <BankAccountTable
          onView={openActivity}
          onDelete={(data) => {
            if (!access.canDelete) return;
            setSelectedBankAccount(data);
            deleteBankAccountDialog.onTrue();
          }}
          onEdit={async (data) => {
            try {
              const detail = await getBankAccountDetail(data.id).unwrap();
              setSelectedBankAccount({
                ...detail,
                usageAreas: detail.usageAreas?.length ? detail.usageAreas : data.usageAreas,
              });
              addBankAccountDialog.onTrue();
            } catch {
              // Global API handler displays the error.
            }
          }}
          emptyAction={
            canAdd && (
              <FinanceSettingAddButton onClick={openCreateDialog}>
                Add Bank Account
              </FinanceSettingAddButton>
            )
          }
          data={bankAccountData?.items || []}
          isLoading={bankAccountsLoading || bankAccountFetching}
          error={bankAccountFetching ? undefined : bankAccountError}
          onRetry={() => refetch()}
          totalCount={bankAccountData?.totalCount}
          onServerPagination={handleServerPagination}
          onServerSearch={handleServerSearch}
          searchTerm={queryParams.search}
          filters={filters}
          page={queryParams.page - 1}
          rowsPerPage={queryParams.pageSize}
          onServerFilter={(next) => {
            setFilters(next);
            setQueryParams((current) => ({ ...current, page: 1 }));
          }}
        />
      )}

      {canOpenActivity && (activityId || drawerBank) && (
        <BankActivityDrawerShell
          open
          bank={drawerBank}
          academicYearName={currentYear.name}
          onClose={closeActivity}
        >
          {drawerBank ? (
            <Suspense fallback={<BankActivityDrawerLoading />}>
              <BankAccountActivityContent open bank={drawerBank} academicYearId={currentYear.id} />
            </Suspense>
          ) : activitySelectionError ? (
            <Box sx={{ p: { xs: 2, sm: 3 } }}>
              <Alert
                severity={activitySelectionError === 'failed' ? 'error' : 'info'}
                action={
                  activitySelectionError === 'failed' && (
                    <Button
                      size="small"
                      color="inherit"
                      startIcon={<Iconify icon={GlobalIcons.refresh} />}
                      onClick={() => setActivitySelectionAttempt((attempt) => attempt + 1)}
                    >
                      Retry
                    </Button>
                  )
                }
              >
                {activitySelectionError === 'failed'
                  ? 'Unable to load the selected bank account.'
                  : 'The selected bank account is unavailable in the current academic year.'}
              </Alert>
            </Box>
          ) : (
            <BankActivityDrawerLoading />
          )}
        </BankActivityDrawerShell>
      )}

      <CustomDialog
        titleInfo="Maintain bank, account, and payment details used by Finance."
        titleInfoPlacement="right"
        open={addBankAccountDialog.value}
        guardUnsavedChanges={false}
        handleClose={() => handleClose()}
        title={selectedBankAccount ? 'Edit Bank Account' : 'Add Bank Account'}

        maxWidth="sm"
      >
        {addBankAccountDialog.value && (
          <BankAccountForm
            open={addBankAccountDialog}
            onClose={handleClose}
            editData={selectedBankAccount}
          />
        )}
      </CustomDialog>

      <FinanceSettingDeleteDialog
        open={deleteBankAccountDialog.value}
        title="Delete Bank Account"
        usages={selectedBankAccount?.usageAreas}
        blocker={accountDeletionBlocker(selectedBankAccount)}
        onClose={() => {
          setSelectedBankAccount(null);
          deleteBankAccountDialog.onFalse();
        }}
        onDelete={
          access.canDelete && selectedBankAccount?.canDelete
            ? () => deleteBankAccount(selectedBankAccount.id).unwrap()
            : undefined
        }
        successMessage="Bank account deleted successfully."
      >
        Deleting <strong>{selectedBankAccount?.bankName}</strong> ({selectedBankAccount?.branchName},{' '}
        <strong>{selectedBankAccount?.maskedAccountNumber}</strong>) permanently removes the account from Accounts Settings.
      </FinanceSettingDeleteDialog>
    </Box>
  );
};

export default BankAccountManagement;
