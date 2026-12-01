'use client';

import { FinanceListSkeleton } from 'src/screens/finance/components/FinanceContentSkeletons';

import type { RootState } from 'src/redux/store';
import type { IParams } from 'src/components/customizabaleTable/types';
import type { PaymentTermListItem } from 'src/redux/finance/paymentTerm';

import { LoadingButton } from '@mui/lab';
import { useSelector } from 'react-redux';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { shikshaMitraToast } from 'src/components/toast';
import { useGetYearQuery } from 'src/redux/year/yearApi';
import { useGetAcademicHierarchyQuery } from 'src/redux/board/boardApi';
import { hasGrantedPermission } from 'src/utils/permissions';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { FinanceSettingDeleteDialog } from 'src/screens/finance/settings/components/FinanceSettingDeleteDialog';
import { FinanceSettingAddButton } from 'src/screens/finance/settings/components/FinanceSettingAddButton';
import { financePermissions } from 'src/constants/finance-menu';
import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { serializeFinanceTableFilters } from 'src/screens/finance/components/financeTableQuery';
import { FinanceSetupManagerHeader } from 'src/screens/finance/setup/embedding/FinanceSetupManagerHeader';
import {
  Box,
  Card,
  Alert,
  Stack,
  Button,
  Dialog,
  Select,
  MenuItem,
  InputLabel,
  DialogTitle,
  FormControl,
  DialogActions,
  DialogContent,
} from '@mui/material';
import {
  useGetPaymentTermsQuery,
  usePublishVersionMutation,
  useLazyGetPaymentTermsQuery,
  useDeletePaymentTermMutation,
  useClonePaymentTermsMutation,
  useArchivePaymentTermMutation,
  useRestorePaymentTermMutation,
  useLazyGetPaymentTermByIdQuery,
} from 'src/redux/finance/paymentTerm';

import PaymentTermForm from './Components/PaymentTermForm';
import { getCloneAcademicYears } from './cloneAcademicYears';
import { BOARD_DEFAULT_REPLACEMENT_MESSAGE } from './paymentTermLabels';
import PaymentTermTable, { canDeletePaymentTerm } from './Components/PaymentTermTable';
import PaymentTermDetailsDrawer from './Components/PaymentTermDetailsDrawer';
import { ArchivePaymentTermDialog } from './Components/ArchivePaymentTermDialog';

import type { IPaymentTerm } from './type';
import type { IBoard } from './hooks/usePaymentTermForm';

type PaymentTermDetailsTab = 'details' | 'versions';

interface PaymentTermTableQuery {
  page: number;
  pageSize: number;
  search: string;
  filters: IParams['filters'];
}

interface PaymentTermDetailsTarget {
  id: string;
  tab: PaymentTermDetailsTab;
}

const mapListItemToPaymentTerm = (item: PaymentTermListItem): IPaymentTerm => ({
  id: item.id,
  paymentTermName: item.name,
  paymentTermCode: item.code,
  boardId: item.boardId,
  description: '',
  status: item.status,
  academicYearId: item.academicYearId,
  totalInstallments: item.installmentCount,
  installments: [],
  invoiceCreationEnabled: true,
  isDefaultTerm: item.isDefault,
  holidayShiftingMethod: 'None',
  demandGenerationRule: 'OnInstallmentStartDate',
  demandOffsetDays: null,
  initialDemandStatus: 'Draft',
  currentVersionNumber: item.currentVersionNumber,
  currentVersionStatus: item.hasDraft
    ? 'Draft'
    : item.hasPublishedVersion
      ? 'Published'
      : undefined,
  hasDraft: item.hasDraft,
  isUsedInDownstream: item.referencedStructureCount > 0,
  canDirectEdit: item.canDirectEdit,
});

const PaymentTerm = () => {
  const [tableQuery, setTableQuery] = useState<PaymentTermTableQuery>({
    page: 1,
    pageSize: 10,
    search: '',
    filters: [],
  });
  const [selectedPaymentTerm, setSelectedPaymentTerm] = useState<IPaymentTerm | null>(null);
  const selectedPaymentTermId = selectedPaymentTerm?.id;
  const [detailsTarget, setDetailsTarget] = useState<PaymentTermDetailsTarget | null>(null);
  const [publishTarget, setPublishTarget] = useState<PaymentTermListItem | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<PaymentTermListItem | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<PaymentTermListItem | null>(null);
  const [cloneSourceYearId, setCloneSourceYearId] = useState('');
  const [selectedBoardId, setSelectedBoardId] = useState('');

  const addPaymentTermDrawer = useBoolean();
  const deletePaymentTermDialog = useBoolean();
  const cloneDialog = useBoolean();

  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const { data: boardData, isLoading: boardsLoading } = useGetAcademicHierarchyQuery(
    currentYear?.id ?? '',
    { skip: !currentYear?.id }
  );
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const paymentTermPermissions = financePermissions.fees.settings.paymentTermActions;
  const canView = hasGrantedPermission(permissions, paymentTermPermissions.view);
  const canCreate = hasGrantedPermission(permissions, paymentTermPermissions.create);
  const createAction = canCreate && (
    <FinanceSettingAddButton
      onClick={() => {
        setSelectedPaymentTerm(null);
        addPaymentTermDrawer.onTrue();
      }}
    >
      Payment Term
    </FinanceSettingAddButton>
  );
  const canEdit = hasGrantedPermission(permissions, paymentTermPermissions.edit);
  const canPublish = hasGrantedPermission(permissions, paymentTermPermissions.publish);
  const canArchive = hasGrantedPermission(permissions, paymentTermPermissions.archive);
  const canRestore = hasGrantedPermission(permissions, paymentTermPermissions.restore);
  const canClone = hasGrantedPermission(permissions, paymentTermPermissions.clone);
  const canDelete = hasGrantedPermission(permissions, paymentTermPermissions.delete);
  const targetAcademicYearId = currentYear?.id ?? '';
  const yearsQuery = useGetYearQuery(undefined, { skip: !canClone || !cloneDialog.value });
  const { sources: cloneSourceYears, previousYear } = useMemo(
    () => getCloneAcademicYears(yearsQuery.data?.items ?? [], currentYear),
    [yearsQuery.data?.items, currentYear]
  );
  useEffect(() => {
    if (cloneDialog.value) setCloneSourceYearId(previousYear?.id ?? '');
  }, [cloneDialog.value, targetAcademicYearId, previousYear?.id]);
  const cloneSourceYear = cloneSourceYears.find((year) => year.id === cloneSourceYearId);
  const boards = useMemo<IBoard[]>(() => {
    if (!boardData?.items || !targetAcademicYearId) return [];
    return boardData.items.filter((board) => board.academicYearId === targetAcademicYearId);
  }, [boardData?.items, targetAcademicYearId]);

  useEffect(() => {
    if (boards.some((board) => board.id === selectedBoardId)) return;
    setSelectedBoardId(boards[0]?.id ?? '');
    setTableQuery((current) => ({ ...current, page: 1 }));
  }, [boards, selectedBoardId]);

  const paymentTermPage = useGetPaymentTermsQuery(
    {
      academicYearId: targetAcademicYearId,
      boardId: selectedBoardId,
      includeArchived: true,
      search: tableQuery.search || undefined,
      filters: serializeFinanceTableFilters(tableQuery.filters),
      page: tableQuery.page,
      pageSize: tableQuery.pageSize,
    },
    { skip: !targetAcademicYearId || !selectedBoardId || !canView }
  );

  const [fetchSourceTerms] = useLazyGetPaymentTermsQuery();
  const [fetchPaymentTermById] = useLazyGetPaymentTermByIdQuery();
  const [deletePaymentTerm, deleteState] = useDeletePaymentTermMutation();
  const [clonePaymentTerms, cloneState] = useClonePaymentTermsMutation();
  const [publishVersion, publishState] = usePublishVersionMutation();
  const [archivePaymentTerm, archiveState] = useArchivePaymentTermMutation();
  const [restorePaymentTerm, restoreState] = useRestorePaymentTermMutation();

  const handleClose = useCallback(
    (_event?: React.SyntheticEvent | null, isSubmit?: boolean) => {
      addPaymentTermDrawer.onFalse();
      setSelectedPaymentTerm(null);
      if (isSubmit) paymentTermPage.refetch();
    },
    [addPaymentTermDrawer, paymentTermPage]
  );

  const handleCloneSubmit = useCallback(async () => {
    if (!cloneSourceYears.some((year) => year.id === cloneSourceYearId)) {
      shikshaMitraToast.error({ message: 'Please select a source academic year.' });
      return;
    }

    try {
      const sourceList = await fetchSourceTerms({
        academicYearId: cloneSourceYearId,
        pageSize: 1000,
        includeArchived: false,
      }).unwrap();
      const paymentTermIds = sourceList.items.map((term) => term.id);

      if (paymentTermIds.length === 0) {
        shikshaMitraToast.error({ message: 'No payment terms found in the source year.' });
        return;
      }

      await clonePaymentTerms({
        sourceAcademicYearId: cloneSourceYearId,
        targetAcademicYearId,
        paymentTermIds,
      }).unwrap();
      shikshaMitraToast.success({ message: 'Payment terms cloned successfully.' });
      cloneDialog.onFalse();
      setCloneSourceYearId('');
    } catch {
      shikshaMitraToast.error({ message: 'Failed to clone payment terms.' });
    }
  }, [
    cloneDialog,
    clonePaymentTerms,
    cloneSourceYearId,
    cloneSourceYears,
    fetchSourceTerms,
    targetAcademicYearId,
  ]);

  const handlePublishConfirm = useCallback(async () => {
    if (!publishTarget) return;

    try {
      const detail = await fetchPaymentTermById(publishTarget.id).unwrap();
      const draftVersion = detail.versions.find(
        (version) =>
          version.status === 'Draft' && version.versionNumber === publishTarget.currentVersionNumber
      );

      if (!draftVersion) {
        shikshaMitraToast.error({ message: 'The draft version is no longer available.' });
        setPublishTarget(null);
        return;
      }

      await publishVersion({
        paymentTermId: publishTarget.id,
        versionId: draftVersion.id,
      }).unwrap();
      shikshaMitraToast.success({
        message: `Version ${draftVersion.versionNumber} of "${publishTarget.name}" published successfully.`,
      });
      setPublishTarget(null);
    } catch {
      shikshaMitraToast.error({ message: 'Failed to publish the payment term version.' });
    }
  }, [fetchPaymentTermById, publishTarget, publishVersion]);

  const handleArchiveConfirm = useCallback(
    async (reason: string) => {
      if (!archiveTarget) return;

      try {
        await archivePaymentTerm({
          paymentTermId: archiveTarget.id,
          body: { reason },
        }).unwrap();
        shikshaMitraToast.success({
          message: `Payment term "${archiveTarget.name}" archived successfully.`,
        });
        setArchiveTarget(null);
      } catch (error) {
        const { errorCode } = parseApiProblemDetail(error);
        shikshaMitraToast.error({
          message:
            errorCode === 'Finance:PaymentTerm:000037'
              ? BOARD_DEFAULT_REPLACEMENT_MESSAGE
              : 'Failed to archive the payment term.',
        });
      }
    },
    [archivePaymentTerm, archiveTarget]
  );

  const handleRestore = useCallback(async () => {
    if (!restoreTarget || restoreState.isLoading) return;
    const term = restoreTarget;
    try {
      await restorePaymentTerm(term.id).unwrap();
      shikshaMitraToast.success({
        message: `Payment term "${term.name}" restored successfully.`,
      });
      setRestoreTarget(null);
    } catch {
      shikshaMitraToast.error({ message: 'Failed to restore the payment term.' });
    }
  }, [restorePaymentTerm, restoreTarget, restoreState.isLoading]);

  const actionLoading =
    deleteState.isLoading ||
    publishState.isLoading ||
    archiveState.isLoading ||
    restoreState.isLoading;

  return (
    <Box sx={{ height: '100%', minHeight: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
      <FinanceSetupManagerHeader
        editorOpen={
          addPaymentTermDrawer.value ||
          cloneDialog.value ||
          Boolean(publishTarget || archiveTarget || restoreTarget) ||
          actionLoading ||
          cloneState.isLoading
        }
        description="Configure board-period installment schedules, billing dates, and versioned Draft/Active terms."
        heading="Payment Terms"
        links={[
          { name: 'Finance', href: '/finance/dashboard' },
          { name: 'Fees', href: '/finance/fee-collection' },
          { name: 'Settings' },
          { name: 'Payment Terms' },
        ]}
      />

      <Card sx={{ p: 1 }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          alignItems={{ xs: 'stretch', md: 'center' }}
          justifyContent="space-between"
          spacing={1}
        >
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            alignItems={{ xs: 'stretch', sm: 'center' }}
            spacing={1}
          >
            <FormControl size="small" sx={{ width: { xs: '100%', sm: 220 } }}>
              <InputLabel id="payment-term-board-filter-label">Education Board</InputLabel>
              <Select
                labelId="payment-term-board-filter-label"
                label="Education Board"
                value={selectedBoardId}
                disabled={boardsLoading || boards.length === 0}
                onChange={(event) => {
                  setSelectedBoardId(event.target.value);
                  setTableQuery((current) => ({ ...current, page: 1 }));
                }}
              >
                {boards.map((board) => (
                  <MenuItem key={board.id} value={board.id}>
                    {board.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Stack>

          <Stack direction="row" spacing={1}>
            {/* {canClone ? (
              <Button
                onClick={cloneDialog.onTrue}
                size="small"
                startIcon={<Iconify icon="mdi:content-copy" />}
                variant="outlined"
              >
                Clone Previous Year
              </Button>
            ) : null} */}
            {createAction}
          </Stack>
        </Stack>
      </Card>

      {paymentTermPage.isError ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => paymentTermPage.refetch()}>
              Retry
            </Button>
          }
        >
          Unable to load payment terms.
        </Alert>
      ) : null}

      <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <PaymentTermTable
          emptyAction={paymentTermPage.isError ? undefined : createAction}
          data={paymentTermPage.data?.items ?? []}
          totalCount={paymentTermPage.data?.totalCount ?? 0}
          loading={paymentTermPage.isLoading || paymentTermPage.isFetching}
          page={tableQuery.page}
          rowsPerPage={tableQuery.pageSize}
          searchTerm={tableQuery.search}
          filters={tableQuery.filters}
          onFiltersChange={(filters) =>
            setTableQuery((current) => ({ ...current, page: 1, filters }))
          }
          onPaginationChange={(page, pageSize) =>
            setTableQuery((current) => ({ ...current, page, pageSize }))
          }
          onSearchChange={(search) => setTableQuery((current) => ({ ...current, page: 1, search }))}
          onView={(term) => setDetailsTarget({ id: term.id, tab: 'details' })}
          onVersionHistory={(term) => setDetailsTarget({ id: term.id, tab: 'versions' })}
          onEdit={(term) => {
            setSelectedPaymentTerm(mapListItemToPaymentTerm(term));
            addPaymentTermDrawer.onTrue();
          }}
          onDelete={(term) => {
            if (!canDelete || !canDeletePaymentTerm(term)) return;
            setSelectedPaymentTerm(mapListItemToPaymentTerm(term));
            deletePaymentTermDialog.onTrue();
          }}
          onPublish={setPublishTarget}
          onArchive={setArchiveTarget}
          onRestore={setRestoreTarget}
          canView={canView}
          canEdit={canEdit}
          canPublish={canPublish}
          canArchive={canArchive}
          canRestore={canRestore}
          canDelete={canDelete}
          actionLoading={actionLoading}
        />
      </Box>

      <PaymentTermForm
        open={addPaymentTermDrawer.value}
        onClose={handleClose}
        editData={selectedPaymentTerm}
      />

      <PaymentTermDetailsDrawer
        open={Boolean(detailsTarget)}
        paymentTermId={detailsTarget?.id ?? null}
        initialTab={detailsTarget?.tab ?? 'details'}
        onClose={() => setDetailsTarget(null)}
      />

      <FinanceSettingDeleteDialog
        open={deletePaymentTermDialog.value}
        title="Delete Payment Term"
        onClose={() => {
          deletePaymentTermDialog.onFalse();
          setSelectedPaymentTerm(null);
        }}
        onDelete={
          canDelete && selectedPaymentTermId
            ? () => deletePaymentTerm(selectedPaymentTermId).unwrap()
            : undefined
        }
        successMessage="Payment term deleted successfully."
      >
        Delete payment term <strong>{selectedPaymentTerm?.paymentTermName}</strong>? Only an
        unused first draft can be deleted.
      </FinanceSettingDeleteDialog>

      <ConfirmDialog
        open={Boolean(publishTarget)}
        icon={null}
        onClose={() => setPublishTarget(null)}
        title="Activate Payment Term"
        content={
          <>
            Activate <strong>{publishTarget?.name}</strong> using version{' '}
            <strong>v{publishTarget?.currentVersionNumber}</strong>? Once active, this schedule is
            available for fee structures.
          </>
        }
        action={
          <LoadingButton
            startIcon={<Iconify icon="mdi:check-circle-outline" />}
            variant="contained"
            size="small"
            loading={publishState.isLoading}
            onClick={handlePublishConfirm}
          >
            Activate
          </LoadingButton>
        }
      />

      {archiveTarget && (
        <ArchivePaymentTermDialog
          name={archiveTarget.name}
          onClose={() => setArchiveTarget(null)}
          onArchive={handleArchiveConfirm}
        />
      )}

      <ConfirmDialog
        open={Boolean(restoreTarget)}
        icon={null}
        title="Restore Payment Term"
        onClose={() => setRestoreTarget(null)}
        disableCancel={restoreState.isLoading}
        content={
          <>
            Restore <strong>{restoreTarget?.name}</strong>? Its status will return to Draft or
            Active, based on its saved version.
          </>
        }
        action={
          <LoadingButton
            size="small"
            variant="contained"
            loading={restoreState.isLoading}
            onClick={handleRestore}
            startIcon={<Iconify icon="mdi:archive-arrow-up-outline" />}
          >
            Restore
          </LoadingButton>
        }
      />
      <Dialog
        open={cloneDialog.value}
        onClose={cloneState.isLoading ? undefined : cloneDialog.onFalse}
        disableEscapeKeyDown={cloneState.isLoading}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ p: 3 }}>Clone Previous Year Payment Terms</DialogTitle>
        <DialogContent sx={{ px: 3, pb: 3, pt: '8px !important' }}>
          <Stack spacing={3}>
            <FormControl fullWidth size="small">
              <InputLabel id="clone-payment-term-year-label" shrink>
                Source Academic Year
              </InputLabel>
              <Select
                labelId="clone-payment-term-year-label"
                label="Source Academic Year"
                displayEmpty
                disabled={cloneState.isLoading || yearsQuery.isFetching || !cloneSourceYears.length}
                value={cloneSourceYearId}
                onChange={(event) => setCloneSourceYearId(event.target.value)}
              >
                <MenuItem value="" disabled>
                  Select an academic year
                </MenuItem>
                {cloneSourceYears.map((year) => (
                  <MenuItem key={year.id} value={year.id}>
                    {year.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            {yearsQuery.isError ? (
              <Alert
                severity="error"
                action={
                  <Button size="small" onClick={() => yearsQuery.refetch()}>
                    Retry
                  </Button>
                }
              >
                Unable to load source academic years.
              </Alert>
            ) : yearsQuery.isFetching ? (
              <FinanceListSkeleton label="Loading academic years" rows={1} />
            ) : !cloneSourceYears.length ? (
              <Box>No other academic years are available to clone.</Box>
            ) : !previousYear && !cloneSourceYear ? (
              <Box>No previous academic year is available. Select another source year.</Box>
            ) : null}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 3, gap: 1, borderTop: 1, borderColor: 'divider' }}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<Iconify icon="mdi:close" />}
            onClick={cloneDialog.onFalse}
            disabled={cloneState.isLoading}
          >
            Cancel
          </Button>
          <LoadingButton
            size="small"
            variant="contained"
            loading={cloneState.isLoading}
            startIcon={<Iconify icon="mdi:content-copy" />}
            disabled={!cloneSourceYear || yearsQuery.isFetching || yearsQuery.isError}
            onClick={handleCloneSubmit}
          >
            Clone Now
          </LoadingButton>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default PaymentTerm;
