'use client';

import type { RootState } from 'src/redux/store';
import type { IData, IParams, IColumn } from 'src/components/customizabaleTable/types';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { LoadingButton } from '@mui/lab';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import { hasGrantedPermission } from 'src/utils/permissions';
import { FinanceImpactDialog } from 'src/screens/finance/components/FinanceImpactDialog';
import ShakingTextField from 'src/components/shaking-text-field';
import CustomizableTable from 'src/components/customizabaleTable';
import { FormSectionCard } from 'src/components/form-section-card';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useId, useRef, useMemo, useState, useCallback } from 'react';
import { useFinanceFormClose } from 'src/hooks/use-finance-form-close';
import { financePaths, financePermissions } from 'src/constants/finance-menu';
import { financeNameSchema, sanitizeFinanceName } from 'src/utils/finance-name';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { BackPopUpChecked } from 'src/components/back-popup-check/BackPopUpCheck';
import { DetailGrid, DetailField } from 'src/screens/finance/components/detail-view';
import { useGetFinanceRoutingOptionsQuery } from 'src/redux/finance/financeRoutingApi';
import FinancePrerequisiteState from 'src/screens/finance/components/FinancePrerequisiteState';
import { serializeFinanceTableFilters } from 'src/screens/finance/components/financeTableQuery';
import { FinanceSettingAddButton } from 'src/screens/finance/settings/components/FinanceSettingAddButton';
import { setupOptionsMissing } from 'src/screens/finance/settings/components/financeSetupPrerequisites';
import { getFinanceSettingErrorMessage } from 'src/screens/finance/settings/components/finance-setting-error';
import { FinanceSetupManagerHeader } from 'src/screens/finance/setup/embedding/FinanceSetupManagerHeader';
import { useRefreshFinancePrerequisites } from 'src/screens/finance/hooks/useRefreshFinancePrerequisites';
import {
  Box,
  Chip,
  Stack,
  Button,
  Switch,
  TextField,
  Typography,
  DialogActions,
  FormControlLabel,
} from '@mui/material';
import {
  type ChargeCategoryUsage,
  type ChargeCategoryExistingUsesUpdate,
  useGetChargeCategoriesQuery,
  usePutChargeCategoryMutation,
  usePostChargeCategoryMutation,
  useDeleteChargeCategoryMutation,
  useLazyGetChargeCategoryUsageQuery,
  useGetChargeCategoryVersionImpactQuery,
  usePatchChargeCategoryStatusMutation,
} from 'src/redux/finance/chargeCategory';

import { FinanceLifecycleImpact, usageCount } from '../components/FinanceLifecycleImpact';
import { FinanceVersionImpactDialog } from '../components/FinanceVersionImpactDialog';

const ARCHIVE_REASON_MAX_LENGTH = 500;

const FinanceChargeCategory = () => {
  const addDialog = useBoolean();
  const editDialog = useBoolean();
  const confirm = useBoolean();

  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [selectedEntry, setSelectedEntry] = useState<any>(null);
  const [selectedDetails, setSelectedDetails] = useState<IData | null>(null);

  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const auth = useSelector((state: RootState) => state.auth);
  const categoryPermissions = financePermissions.fees.settings.chargeCategoryActions;
  const canView = hasGrantedPermission(auth.permissions, categoryPermissions.view);
  const canAdd = hasGrantedPermission(auth.permissions, categoryPermissions.add);
  const canEdit = hasGrantedPermission(auth.permissions, categoryPermissions.edit);
  const canChangeStatus = hasGrantedPermission(auth.permissions, categoryPermissions.changeStatus);
  const canDelete = hasGrantedPermission(auth.permissions, categoryPermissions.delete);
  const canReviewCharges = hasGrantedPermission(
    auth.permissions,
    financePermissions.fees.chargeActions.view
  );
  const academicYearId = currentYear?.id ?? '';
  const getRowAction = useCallback(
    (row: IData) => ({
      label: `View ${row.name}`,
      onClick: () => setSelectedDetails(row),
    }),
    []
  );

  const [queryParams, setQueryParams] = useState({ page: 1, pageSize: 10, search: '' });
  const [filters, setFilters] = useState<IParams['filters']>([]);

  const handleServerPagination = useCallback((page: number, rowsPerPage: number) => {
    setQueryParams((prev) => ({ ...prev, page, pageSize: rowsPerPage }));
  }, []);

  const handleServerSearch = useCallback((search: string) => {
    setQueryParams((prev) => ({ ...prev, search, page: 1 }));
  }, []);

  // Get charge categories data
  const { data, isLoading, isFetching, isError } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetChargeCategoriesQuery,
    params: {
      academicYearId,
      page: queryParams.page,
      pageSize: queryParams.pageSize,
      search: queryParams.search || undefined,
      filters: serializeFinanceTableFilters(filters),
    },
    options: { skip: !academicYearId },
  });

  const [deleteChargeCategory, { isLoading: isDeleting }] = useDeleteChargeCategoryMutation();
  const [getCategoryUsage] = useLazyGetChargeCategoryUsageQuery();
  const [deletionUsage, setDeletionUsage] = useState<ChargeCategoryUsage | null>(null);
  const [isCheckingUsage, setIsCheckingUsage] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const deletionDescriptionId = useId();
  const isCategoryInUse = deletionUsage && !deletionUsage.canDelete;
  const chargeUsage = deletionUsage ? [
    { label: 'Charges', count: deletionUsage.chargeCount },
    { label: 'Student assignments', count: deletionUsage.studentAssignmentCount },
  ] : [];
  const isDeletionBusy = isCheckingUsage || isDeleting;
  const deleteInFlight = useRef(false);
  const [patchChargeCategoryStatus, { isLoading: isStatusLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: usePatchChargeCategoryStatusMutation,
  });

  const statusConfirm = useBoolean();
  const [statusData, setStatusData] = useState<any>(null);
  const [deactivationReason, setDeactivationReason] = useState('');

  const handleOpenStatusConfirm = async (row: any) => {
    setStatusData(row);
    setDeactivationReason('');
    setDeletionUsage(null);
    setDeleteError('');
    statusConfirm.onTrue();
    if (row.isActive) await checkDeletionUsage(row.id);
  };

  const nextStatus = statusData ? !statusData.isActive : false;
  const archiveBlocker = !nextStatus && deletionUsage?.hasOpenCharges
    ? 'Resolve pending approvals and outstanding charges in Fees > Charges before archiving this category.'
    : undefined;

  const checkDeletionUsage = async (id: string) => {
    setIsCheckingUsage(true);
    setDeleteError('');
    try {
      const usage = await getCategoryUsage(id, false).unwrap();
      setDeletionUsage(usage);
    } catch (error) {
      setDeletionUsage(null);
      setDeleteError(`Unable to check charge dependencies. ${getFinanceSettingErrorMessage(error, 'Try again.')}`);
    } finally {
      setIsCheckingUsage(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedEntry?.id || !deletionUsage?.canDelete || deleteInFlight.current) return;
    deleteInFlight.current = true;
    setDeleteError('');
    try {
      await deleteChargeCategory({ chargeCategoryId: selectedEntry.id }).unwrap();
      shikshaMitraToast.success({ message: 'Charge category deleted successfully' });
      confirm.onFalse();
      setSelectedEntry(null);
      setDeletionUsage(null);
    } catch (error) {
      const problem = parseApiProblemDetail(error);
      if (problem.errorCode === 'Finance:Charge:010028') {
        await checkDeletionUsage(selectedEntry.id);
      } else {
        setDeleteError(
          getFinanceSettingErrorMessage(
            error,
            'Could not delete the charge category. Refresh the list to check it before retrying.',
            problem
          )
        );
      }
    } finally {
      deleteInFlight.current = false;
    }
  };
  // Handle edit action
  const handleEdit = (item: any) => {
    setSelectedItem(item);
    editDialog.onTrue();
  };

  // Handle delete action
  const handleDeleteAction = (item: any) => {
    setSelectedEntry(item);
    setDeletionUsage(null);
    confirm.onTrue();
    checkDeletionUsage(item.id);
  };

  const handleCloseDeleteDialog = () => {
    if (isDeletionBusy || deleteInFlight.current) return;
    confirm.onFalse();
    setSelectedEntry(null);
    setDeletionUsage(null);
    setDeleteError('');
  };

  // Handle add new item
  const handleAdd = () => {
    setSelectedItem(null);
    addDialog.onTrue();
  };

  /**
   * Handles closing the charge category dialog
   */
  const { handleClose: handleDialogClose, confirmation: discardConfirmation } = useFinanceFormClose(
    addDialog.value || editDialog.value,
    () => {
      addDialog.onFalse();
      editDialog.onFalse();
      setSelectedItem(null);
    }
  );

  const columns: IColumn[] = useMemo(
    () => [
      {
        id: 'name',
        label: 'Name',
        rowHeader: true,
        filterType: 'string' as const,
        width: 200,
        minWidth: 170,
        isSort: true,
        isFilter: true,
        align: 'left',
        sticky: true,
        stickyPosition: 'left',
      },
      {
        id: 'incomeCategoryName',
        isFilter: true,
        label: 'Income Category',
        filterType: 'string' as const,
        width: 220,
        minWidth: 180,
        align: 'left',
        render: (_value: unknown, row: any) =>
          row.isAccountingReady ? row.incomeCategoryName || '-' : 'Income Category required',
      },
      {
        id: 'isApprovalRequired',
        isFilter: true,
        label: 'Approval Required',
        filterType: 'enum' as const,
        enumOptions: [
          { label: 'Yes', value: 1 },
          { label: 'No', value: 0 },
        ],
        width: 170,
        minWidth: 160,
        align: 'left',
        render: (_value, row) => (row.isApprovalRequired === false ? 'No' : 'Yes'),
      },
      {
        id: 'description',
        label: 'Description',
        filterType: 'string' as const,
        width: 260,
        minWidth: 180,
        isSort: true,
        isFilter: true,
        align: 'left',
        render: (value) => (
          <CustomTooltip title={typeof value === 'string' ? value : ''}>
            <Typography variant="body2" noWrap tabIndex={0} sx={{ maxWidth: 260 }}>
              {value || '-'}
            </Typography>
          </CustomTooltip>
        ),
      },
      {
        id: 'isActive',
        isFilter: true,
        label: 'Status',
        filterType: 'enum' as const,
        enumOptions: [
          { label: 'Active', value: 1 },
          { label: 'Archived', value: 0 },
        ],
        width: 110,
        minWidth: 100,
        align: 'left',
        sticky: true,
        stickyPosition: 'right',
        render(value: boolean, row: any) {
          return (
            <Chip
              size="small"
              label={row.isActive ? 'Active' : 'Archived'}
              color={row.isActive ? 'success' : 'default'}
              variant="soft"
            />
          );
        },
      },
      {
        id: 'actions',
        label: 'Actions',
        width: 120,
        minWidth: 120,
        isSort: false,
        isFilter: false,
        align: 'left',
        sticky: true,
        stickyPosition: 'right',
        excludeFromExport: true,
        render(value, row: any) {
          return (
            <AdaptiveThreeDotsActions
              directActionLimit={3}
              placement="right-top"
              actions={[
                ...(canEdit && row.isActive
                  ? [
                      {
                        id: 'edit',
                        label: 'Edit',
                        icon: 'solar:pen-bold',
                        onClick: () => handleEdit(row),
                      },
                    ]
                  : []),
                ...(canDelete && row.isActive
                  ? [
                      {
                        id: 'delete',
                        label: 'Delete',
                        icon: 'solar:trash-bin-trash-bold',
                        color: 'error.main',
                        onClick: () => handleDeleteAction(row),
                      },
                    ]
                  : []),
                ...(canChangeStatus
                  ? [
                      {
                        id: 'status',
                        label: !row.isActive ? 'Restore' : 'Archive',
                        icon: !row.isActive
                          ? 'mdi:archive-arrow-up-outline'
                          : 'mdi:archive-outline',
                        disabled: isStatusLoading,
                        onClick: () => handleOpenStatusConfirm(row),
                      },
                    ]
                  : []),
              ]}
            />
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canChangeStatus, canDelete, canEdit, isStatusLoading]
  );

  const createAction = canAdd ? (
    <FinanceSettingAddButton onClick={handleAdd}>Charge Category</FinanceSettingAddButton>
  ) : undefined;

  return (
    <Box
      sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, minWidth: 0 }}
    >
      {discardConfirmation}
      <FinanceSetupManagerHeader
        editorOpen={addDialog.value || editDialog.value || confirm.value}
        description="This screen displays all created charge Category, helping the school manage additional fees or penalties that can be applied to students"
        heading="Charge Category"
        links={[
          { name: 'Finance', href: '/finance/dashboard' },
          { name: 'Fees', href: '/finance/charge-management' },
          { name: 'Settings' },
          { name: 'Charge Category' },
        ]}
        action={createAction}
      />

      <CustomizableTable
        tableId="charge-category-table"
        tableTitle="Charge Categories"
        wrapperProps={{ sx: { flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' } }}
        tableContainerProps={{ sx: { height: 1 } }}
        noDataText="No charge categories found."
        emptyAction={academicYearId && !isError ? createAction : undefined}
        isLoading={isLoading || isFetching}
        columns={columns}
        data={data?.items || []}
        getRowAction={canView ? getRowAction : undefined}
        serverSideFilter
        filters={filters}
        onServerFilter={(next) => {
          setFilters(next);
          setQueryParams((current) => ({ ...current, page: 1 }));
        }}
        serverSidePagination
        serverSideSearch
        totalCount={data?.totalCount}
        page={queryParams.page - 1}
        rowsPerPage={queryParams.pageSize}
        searchTerm={queryParams.search}
        onServerPagination={handleServerPagination}
        onServerSearch={handleServerSearch}
        searchFieldProps={{ placeholder: 'Search' }}
      />

      {canView && selectedDetails && (
        <CustomDialog
          open
          hasForm={false}
          guardUnsavedChanges={false}
          title={selectedDetails.name}
          handleClose={() => setSelectedDetails(null)}
          maxWidth="sm"
        >
          <DialogScrollContent>
            <Box sx={{ containerType: 'inline-size' }}>
              <DetailGrid desktopColumns={2}>
                <DetailField
                  label="Status"
                  value={
                    <Chip
                      size="small"
                      label={selectedDetails.isActive ? 'Active' : 'Archived'}
                      color={selectedDetails.isActive ? 'success' : 'default'}
                      variant="soft"
                    />
                  }
                />
                <DetailField
                  label="Approval required"
                  value={selectedDetails.isApprovalRequired === false ? 'No' : 'Yes'}
                />
                <DetailField
                  label="Income category"
                  value={
                    selectedDetails.isAccountingReady
                      ? selectedDetails.incomeCategoryName
                      : 'Income category required'
                  }
                />
                {selectedDetails.versionNumber && (
                  <DetailField label="Version" value={String(selectedDetails.versionNumber)} />
                )}
                <DetailField label="Description" value={selectedDetails.description} fullWidth />
              </DetailGrid>
            </Box>
          </DialogScrollContent>
        </CustomDialog>
      )}

      {/* Add/Edit Dialog */}
      <CustomDialog
        open={addDialog.value || editDialog.value}
        maxWidth="sm"
        guardUnsavedChanges={false}
        handleClose={() => handleDialogClose()}
        title={
          <Box display="flex" flexDirection="row" gap={0.75} alignItems="center">
            <Typography variant="h6">
              {selectedItem ? 'Update Charge Category' : 'Add Charge Category'}
            </Typography>
            <CustomTooltip
              subtleShadow
              arrow
              placement="right"
              sx={{ textAlign: 'justify' }}
              title="Set the category name, income category, and whether new charges require approval."
            >
              <Iconify icon="lucide:info" sx={{ cursor: 'pointer' }} color="info.main" />
            </CustomTooltip>
          </Box>
        }
      >
        {(addDialog.value || editDialog.value) && (
          <ChargeCategoryDialog
            open={addDialog.value || editDialog.value}
            onClose={handleDialogClose}
            editData={selectedItem}
          />
        )}
      </CustomDialog>

      <FinanceImpactDialog
        open={confirm.value}
        onClose={handleCloseDeleteDialog}
        disableCancel={isDeletionBusy}
        icon={<Iconify icon={isCategoryInUse ? GlobalIcons.warning : GlobalIcons.delete} width={24} color={isCategoryInUse ? 'warning.main' : 'error.main'} />}
        title="Delete Charge Category?"
        cancelText={isCategoryInUse ? 'Close' : 'Cancel'}
        content={
          <Stack spacing={2} sx={{ overflowWrap: 'anywhere' }}>
            {isCheckingUsage ? (
              <Typography id={deletionDescriptionId} variant="body2" role="status">
                Checking charge dependencies…
              </Typography>
            ) : isCategoryInUse ? (
              <>
                <Typography id={deletionDescriptionId} variant="body2">
                  <strong>{deletionUsage.categoryName}</strong> cannot be deleted{' '}
                  {deletionUsage.hasProtectedReferences
                    ? 'while linked to version history or Transport billing.'
                    : 'because it is linked to existing charges.'}
                </Typography>
                <FinanceLifecycleImpact
                  usages={chargeUsage}
                  blocker={deletionUsage.hasProtectedReferences
                    ? undefined
                    : 'Remove or reassign unused charge references before deleting this category. Retain posted charges and their history.'}
                />
                {deletionUsage.chargeNames.length > 0 && (
                  <FinanceLifecycleImpact usages={deletionUsage.chargeNames} usageLabel="Related charges" />
                )}
              </>
            ) : deletionUsage ? (
              <Typography id={deletionDescriptionId} variant="body2">
                Delete <strong>{deletionUsage.categoryName}</strong>? This action cannot be undone.
              </Typography>
            ) : null}
            {deleteError && (
              <Typography
                id={deletionUsage ? undefined : deletionDescriptionId}
                variant="body2"
                color="error"
                role="alert"
              >
                {deleteError}
              </Typography>
            )}
          </Stack>
        }
        action={
          isCategoryInUse ? (
            canReviewCharges ? (
              <Button
                href={financePaths.fees.charges}
                size="small"
                variant="contained"
                color="inherit"
                startIcon={<Iconify icon={GlobalIcons.eye} />}
              >
                Review charges
              </Button>
            ) : null
          ) : deleteError && !deletionUsage ? (
            <Button
              type="button"
              size="small"
              variant="contained"
              color="inherit"
              startIcon={<Iconify icon={GlobalIcons.refresh} />}
              onClick={() => {
                if (selectedEntry?.id) checkDeletionUsage(selectedEntry.id);
              }}
            >
              Retry
            </Button>
          ) : (
            <LoadingButton
              type="button"
              startIcon={<Iconify icon={GlobalIcons.delete} />}
              variant="contained"
              color="error"
              size="small"
              disabled={isCheckingUsage || !deletionUsage?.canDelete}
              loading={isDeleting}
              onClick={handleDelete}
            >
              Delete
            </LoadingButton>
          )
        }
      />
      {/* Status Confirmation Dialog */}
      <FinanceImpactDialog
        open={statusConfirm.value}
        icon={nextStatus ? 'info' : 'warning'}
        disableCancel={isStatusLoading || (!nextStatus && isCheckingUsage)}
        disableEscapeKeyDown={isStatusLoading || (!nextStatus && isCheckingUsage)}
        disableBackdropClick={!nextStatus || isStatusLoading}
        onClose={() => {
          if (isStatusLoading || (!nextStatus && isCheckingUsage)) return;
          statusConfirm.onFalse();
          setStatusData(null);
          setDeactivationReason('');
          setDeletionUsage(null);
          setDeleteError('');
        }}
        cancelText={archiveBlocker ? 'Close' : 'Cancel'}
        title={nextStatus ? 'Restore Charge Category' : 'Archive Charge Category?'}
        content={
          <Stack spacing={2}>
            <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
              {nextStatus && 'Restore '}
              <strong>{statusData?.name}</strong>
              {nextStatus
                ? '?'
                : archiveBlocker
                  ? ' has pending approvals or outstanding charges.'
                  : ' will be unavailable for new charges until restored. Existing charges will keep this category.'}
            </Typography>
            {!nextStatus && isCheckingUsage && <Typography role="status">Checking charge dependencies…</Typography>}
            {!nextStatus && deletionUsage && (
              <>
                <FinanceLifecycleImpact usages={chargeUsage} blocker={archiveBlocker} />
                {deletionUsage.chargeNames.length > 0 && (
                  <FinanceLifecycleImpact usages={deletionUsage.chargeNames} usageLabel="Related charges" />
                )}
              </>
            )}
            {!nextStatus && deleteError && <Typography role="alert" color="error">{deleteError}</Typography>}
            {!nextStatus && !archiveBlocker && (
              <TextField
                fullWidth
                multiline
                minRows={2}
                size="small"
                label="Archive reason"
                required
                error={deactivationReason.length > 0 && !deactivationReason.trim()}
                helperText={
                  deactivationReason.length > 0 && !deactivationReason.trim()
                    ? 'Archive reason is required.'
                    : undefined
                }
                value={deactivationReason}
                onChange={(event) => setDeactivationReason(event.target.value)}
                slotProps={{ htmlInput: { maxLength: ARCHIVE_REASON_MAX_LENGTH } }}
              />
            )}
          </Stack>
        }
        action={
          archiveBlocker ? null : !nextStatus && deleteError && !deletionUsage ? (
            <Button type="button" size="small" startIcon={<Iconify icon={GlobalIcons.refresh} />} onClick={() => statusData && checkDeletionUsage(statusData.id)}>
              Retry
            </Button>
          ) : <LoadingButton
            type="button"
            startIcon={<Iconify icon={nextStatus ? 'mdi:restore' : 'mdi:archive-outline'} />}
            loading={isStatusLoading}
            disabled={!nextStatus && (isCheckingUsage || !deletionUsage || !deactivationReason.trim())}
            variant="contained"
            color={nextStatus ? 'primary' : 'inherit'}
            size="small"
            onClick={async () => {
              if (!statusData || isStatusLoading || (!nextStatus && (!deletionUsage || archiveBlocker))) return;
              setDeleteError('');
              try {
                await patchChargeCategoryStatus({
                  id: statusData.id,
                  body: {
                    isActive: nextStatus,
                    reason: nextStatus ? null : deactivationReason.trim() || null,
                  },
                }).unwrap();
                shikshaMitraToast.success({
                  message: `Charge Category ${nextStatus ? 'restored' : 'archived'} successfully`,
                });
                statusConfirm.onFalse();
                setStatusData(null);
                setDeactivationReason('');
              } catch (error) {
                if (parseApiProblemDetail(error).errorCode === 'Finance:Charge:ChargeCategoryArchiveInUse') {
                  await checkDeletionUsage(statusData.id);
                } else {
                  setDeleteError(getFinanceSettingErrorMessage(error, 'Could not update the charge category.'));
                }
              }
            }}
          >
            {nextStatus ? 'Restore' : 'Archive'}
          </LoadingButton>
        }
      />
    </Box>
  );
};

export default FinanceChargeCategory;

interface ChargeCategoryDialogProps {
  open: boolean;
  onClose: (e: any, isSubmit: boolean) => void;
  editData?: any | null;
}

interface ChargeCategoryFormValues {
  chargeName: string;
  description: string;
  incomeCategoryId: string;
  isApprovalRequired: boolean;
}

export const ChargeCategoryDialog = ({ open, onClose, editData }: ChargeCategoryDialogProps) => {
  const { currentYear } = useSelector((state: RootState) => state.globalState);

  const [pendingFormValues, setPendingFormValues] = useState<ChargeCategoryFormValues | null>(null);
  const saveInFlight = useRef(false);

  const incomeCategoryQuery = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetFinanceRoutingOptionsQuery,
    params: {
      academicYearId: currentYear?.id,
      page: 1,
      pageSize: 100,
      operation: 'charge-category',
    },
    options: { skip: !currentYear?.id || !open },
  });

  const { data: incomeCategoryData, isLoading: incomeCategoryLoading } = incomeCategoryQuery;
  const missingIncomeCategory = setupOptionsMissing(
    incomeCategoryQuery,
    !!currentYear?.id && open,
    editData?.incomeCategoryId
  );
  const refreshPrerequisites = () => {
    if (!incomeCategoryQuery.isUninitialized) incomeCategoryQuery.refetch?.();
  };
  useRefreshFinancePrerequisites(refreshPrerequisites, open);

  const incomeCategoryOptions = useMemo(
    () =>
      (incomeCategoryData?.items ?? []).map((category: any) => ({
        id: category.id,
        displayName: category.name,
      })),
    [incomeCategoryData]
  );

  // PUT mutation for updating
  const [putChargeCategory, { isLoading: putLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: usePutChargeCategoryMutation,
  });
  // POST mutation for creating
  const [postChargeCategory, { isLoading: postLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: usePostChargeCategoryMutation,
  });

  const { data: chargeCategoriesData } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetChargeCategoriesQuery,
    params: {
      academicYearId: currentYear?.id,
    },
    options: {
      skip: !currentYear?.id || !open,
    },
  });

  const existingNames = useMemo(
    () =>
      new Set<string>(
        (chargeCategoriesData?.items ?? []).map((t: any) => t.name.trim().toLowerCase())
      ),
    [chargeCategoriesData]
  );
  const existingNamesRef = useRef<Set<string>>(new Set());
  existingNamesRef.current = existingNames;

  // Form validation schema using Yup
  const validationSchema = useMemo(
    () =>
      Yup.object().shape({
        chargeName: financeNameSchema('Charge Category Name')
          .required('Charge Category Name is required')
          .test('unique-charge-category', 'This charge category name already exists', (value) => {
            if (!value?.trim()) return true;
            const trimmed = value.trim().toLowerCase();
            // Allow saving the same name when editing the current record
            if (editData && editData.name.trim().toLowerCase() === trimmed) return true;
            return !existingNamesRef.current.has(trimmed);
          }),
        description: Yup.string().optional(),
        incomeCategoryId: Yup.string().required('Income Category is required'),
      }),
    [editData]
  );

  // Initialize formik form with initial values and submit handler
  const formik = useFormik<ChargeCategoryFormValues>({
    initialValues: {
      chargeName: editData?.name || '',
      description: editData?.description || '',
      incomeCategoryId: editData?.incomeCategoryId || '',
      isApprovalRequired: editData?.isApprovalRequired ?? true,
    },
    validationSchema,
    enableReinitialize: true,
    onSubmit: async (values) => {
      if (missingIncomeCategory) return;
      if (editData?.id) {
        setPendingFormValues(values);
        return;
      }

      await performSubmission(values);
    },
  });

  // Perform the actual form submission
  const performSubmission = async (
    values: ChargeCategoryFormValues,
    existingUses?: ChargeCategoryExistingUsesUpdate,
    refreshUsage?: () => void
  ) => {
    if (missingIncomeCategory || saveInFlight.current) return;
    saveInFlight.current = true;
    try {
      const payload = {
        name: values.chargeName,
        isApprovalRequired: values.isApprovalRequired,
        description: values.description || '',
        incomeCategoryId: values.incomeCategoryId,
      };

      if (editData?.id) {
        await putChargeCategory({
          chargeCategoryId: editData.id,
          body: { ...payload, ...existingUses },
        }).unwrap();
        shikshaMitraToast.success({
          message: existingUses
            ? `New version of ${values.chargeName} created and existing uses updated.`
            : `New version of ${values.chargeName} created`,
        });
      } else {
        await postChargeCategory({
          academicYearId: currentYear?.id,
          body: payload,
        }).unwrap();
        shikshaMitraToast.success({
          message: `${values.chargeName} Charge Category Added Successfully`,
        });
      }
      onClose(null, true);
    } catch (error) {
      if (
        parseApiProblemDetail(error).errorCode === 'Finance:Charge:ChargeCategoryVersionImpactChanged'
      ) {
        refreshUsage?.();
      }
      shikshaMitraToast.error({
        message: getFinanceSettingErrorMessage(
          error,
          editData ? 'Could not create a new charge category version.' : 'Could not create the charge category.'
        ),
      });
    } finally {
      saveInFlight.current = false;
    }
  };

  // Handle dialog cancellation and form reset
  const handleClose = () => {
    onClose(null, false);
  };

  return (
    <Box>
      <BackPopUpChecked initialValues={formik.initialValues} currentValues={formik.values}>
        <DialogScrollContent>
          {missingIncomeCategory ? (
            <FinancePrerequisiteState
              requirements={[{ key: 'income-category' }]}
              onRefresh={refreshPrerequisites}
            />
          ) : (
            <FormSectionCard
              title="Charge Category Details"
              icon={GlobalIcons.receiptIcon}
              descriptionTooltip="Name and describe this category, choose its income category, and set whether charges require approval."
            >
              <Stack spacing={1.5}>
                {/* Charge Category Name Field */}
                <ShakingTextField
                  error={!!(formik.touched.chargeName && formik.errors.chargeName) || false}
                >
                  <TextField
                    size="small"
                    value={formik.values.chargeName}
                    name="chargeName"
                    fullWidth
                    label="Charge Category Name *"
                    onChange={(e: any) => {
                      const onlyLetters = sanitizeFinanceName(e.target.value)
                        .replace(/^\s+/g, '')
                        .trimStart();
                      const newName = onlyLetters
                        .split(' ')
                        .map(
                          (word: string) =>
                            word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
                        )
                        .join(' ');
                      formik.setFieldValue('chargeName', newName);
                    }}
                    onBlur={formik.handleBlur}
                    error={formik.touched.chargeName && Boolean(formik.errors.chargeName)}
                    inputProps={{ maxLength: 40 }}
                    helperText={
                      (formik.touched.chargeName && typeof formik.errors.chargeName === 'string'
                        ? formik.errors.chargeName
                        : undefined) || undefined
                    }
                  />
                </ShakingTextField>

                {/* Income category determines the income account used when the charge is collected. */}
                <ShakingTextField
                  error={
                    !!(formik.touched.incomeCategoryId && formik.errors.incomeCategoryId) || false
                  }
                >
                  <CustomSelect
                    name="incomeCategoryId"
                    label="Income Category *"
                    options={incomeCategoryOptions}
                    value={formik.values.incomeCategoryId || ''}
                    labelKey="displayName"
                    valueKey="id"
                    isLoading={incomeCategoryLoading}
                    onChange={(value) => formik.setFieldValue('incomeCategoryId', value)}
                    onBlur={() => formik.setFieldTouched('incomeCategoryId', true)}
                    error={
                      formik.touched.incomeCategoryId && Boolean(formik.errors.incomeCategoryId)
                    }
                    helperText={
                      (formik.touched.incomeCategoryId && formik.errors.incomeCategoryId
                        ? (formik.errors.incomeCategoryId as string)
                        : incomeCategoryOptions.some(
                              (category: any) =>
                                category.id === formik.values.incomeCategoryId &&
                                category.displayName.trim().toLowerCase() === 'none'
                            )
                          ? 'None excludes collections from Accounts income.'
                          : undefined) || undefined
                    }
                  />
                </ShakingTextField>

                <Box>
                  <FormControlLabel
                    sx={{ m: 0 }}
                    label="Approval Required"
                    control={
                      <Switch
                        name="isApprovalRequired"
                        checked={formik.values.isApprovalRequired}
                        onChange={(_, checked) =>
                          formik.setFieldValue('isApprovalRequired', checked)
                        }
                      />
                    }
                  />
                </Box>

                {/* Description Field */}
                <ShakingTextField
                  error={!!(formik.touched.description && formik.errors.description) || false}
                >
                  <TextField
                    multiline
                    rows={3}
                    size="small"
                    value={formik.values.description}
                    name="description"
                    fullWidth
                    label="Description"
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                  />
                </ShakingTextField>
              </Stack>
            </FormSectionCard>
          )}
        </DialogScrollContent>
      </BackPopUpChecked>

      {/* Dialog action buttons */}
      <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
        <Button
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          size="small"
          variant="outlined"
          onClick={handleClose}
        >
          Cancel
        </Button>
        <LoadingButton
          size="small"
          type="submit"
          variant="contained"
          disabled={missingIncomeCategory}
          loading={postLoading || putLoading}
          startIcon={
            <Iconify
              icon={editData ? GlobalIcons.edit : GlobalIcons.submit}
              width={editData ? 16 : 20}
              height={editData ? 16 : 20}
            />
          }
          onClick={(e: any) => {
            formik.handleSubmit(e);
          }}
        >
          {editData ? 'Update' : 'Submit'}
        </LoadingButton>
      </DialogActions>

      {editData?.id && pendingFormValues && (
        <ChargeCategoryVersionImpact
          categoryId={editData.id}
          categoryName={editData.name}
          saving={putLoading}
          onCancel={() => {
            if (!saveInFlight.current) setPendingFormValues(null);
          }}
          onSave={(existingUses, refreshUsage) =>
            performSubmission(pendingFormValues, existingUses, refreshUsage)
          }
        />
      )}
    </Box>
  );
};

function ChargeCategoryVersionImpact({
  categoryId,
  categoryName,
  saving,
  onCancel,
  onSave,
}: {
  categoryId: string;
  categoryName: string;
  saving: boolean;
  onCancel: () => void;
  onSave: (existingUses?: ChargeCategoryExistingUsesUpdate, refreshUsage?: () => void) => void;
}) {
  const impact = useGetChargeCategoryVersionImpactQuery(categoryId, {
    refetchOnMountOrArgChange: true,
  });
  const transportCount = impact.currentData?.updatableTransportConfigurationCount ?? 0;
  const studentCount = impact.currentData?.updatableStudentChargeCount ?? 0;
  const updateCount = transportCount + studentCount;
  const token = impact.currentData?.existingUsesToken;
  const updates = [
    studentCount > 0 ? `Shows the new category name on ${usageCount(studentCount, 'student charge')}.` : '',
    transportCount > 0
      ? `Updates ${usageCount(transportCount, 'published Transport fee configuration')} for future billing.`
      : '',
  ].filter(Boolean);

  return (
    <FinanceVersionImpactDialog
      name={categoryName}
      usages={impact.currentData?.usageAreas ?? []}
      canUpdateExisting={updateCount > 0 && !!token}
      requireReason
      reasonTarget={studentCount > 0 ? 'existing uses' : 'published uses'}
      impactDetails={[
        'Future use keeps existing charge labels and Transport links.',
        ...updates,
        'Saved category versions, amounts, and accounting details stay as recorded.',
      ].join(' ')}
      loading={impact.isFetching}
      error={impact.isError}
      saving={saving}
      onRetry={impact.refetch}
      onCancel={onCancel}
      onSave={(updateExisting, reason) => {
        if (!updateExisting) {
          onSave();
        } else if (token && updateCount > 0 && reason) {
          onSave(
            {
              updateExistingUses: true,
              expectedExistingUseCount: updateCount,
              existingUsesToken: token,
              changeReason: reason,
            },
            impact.refetch
          );
        }
      }}
    />
  );
}
